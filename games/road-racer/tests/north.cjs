const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
async function test(){
  const browser=await chromium.launch({
    ...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:process.env.CI?{}:{channel:'chrome'}),
    args:['--enable-unsafe-swiftshader']
  })
  try{
    const page=await browser.newPage({viewport:{width:1366,height:768}})
    await page.addInitScript(()=>localStorage.setItem('rr-assist','1'))
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    const capture=async name=>{
      if(process.argv[2])await page.screenshot({path:process.argv[2]+'/'+name+'.png'})
    }
    await page.goto(pathToFileURL(__dirname+'/../index.html').href+'?route=gizycko')
    await page.evaluate(()=>localStorage.setItem('rr-01','41.25'))
    await page.click('#tab-routes')
    await page.click('#route-map-open')
    await page.click('#rr-preset-tab')
    await page.click('[data-route="wegorzewo"]')
    assert.match(await page.textContent('#route-map-stats'),/22,50 km/)
    await capture('north-map')
    const started=Date.now()
    await page.click('#route-map-apply')
    await page.waitForFunction(()=>typeof previous!=='undefined'&&route.id==='wegorzewo'&&previous==='menu')
    console.log('Load including navigation (ms)',Date.now()-started)
    assert.match(await page.textContent('#xp-goal'),/bez XP/)
    await page.click('#go')
    const info=await page.evaluate(()=>{
      step(countdown)
      t=1
      const bends=signs.filter(a=>a.turn)
      return {id:route.id,ways:route.ways.length,nodes:route.points.length,lengthM,clusters:clusters.length,
        warnings:bends.length,correct:bends.every(a=>{
          const before=frame(a.bend-25).yaw,after=frame(a.bend+25).yaw
          return a.distance<=a.bend-40&&Math.sign(Math.sin(before-after))===a.turn
        })}
    })
    console.log(info)
    assert(info.correct&&info.warnings>5&&info.ways===44&&info.nodes===479)
    // Keep a fixed camera pose for the visual comparison. Each impact still
    // passes through step(), including the production rail contact check.
    async function pose(name,at,side=0){
      const report=await page.evaluate(({at,side})=>{
        if(side){
          v=41;angle=.185*side;x=(railLimit-.001)*side
          step(.01)
        }
        const sign=typeof at==='string'?signs.find(a=>a.label===at):null
        s=sign?sign.distance-18:at
        v=x=angle=steer=0;chaseOffset=null;draw()
        return {condition,left:corners.get(-1).wear,right:corners.get(1).wear}
      },{at,side})
      await capture(name)
      if(name.startsWith('body-')&&process.argv[2]){
        await page.screenshot({path:process.argv[2]+'/'+name+'-detail.png',clip:{x:532,y:420,width:302,height:265}})
      }
      return report
    }
    await pose('roundabout',22080)
    await pose('north-town','Węgorzewo')
    await pose('north-board','Giżycko')
    const turns=await page.evaluate(()=>[-1,1].map(turn=>signs.find(a=>a.turn===turn&&a.distance<lengthM-1000).distance))
    await pose('north-left',turns[0]-11)
    await pose('north-right',turns[1]-11)
    const start=await pose('body-before',310)
    const hit=await pose('body-after',310,1)
    assert(start.condition===100&&hit.right>.6&&hit.left===0)
    await page.click('#pause');await page.click('#go')
    assert(await page.evaluate(()=>corners.get(1).wear>0&&corners.get(-1).wear===0))
    await page.click('#pause');await page.click('#reset')
    assert(await page.evaluate(()=>[...corners.values()].every(c=>!c.wear&&!c.scuffs.visible)&&condition===100))
    await page.evaluate(()=>{step(countdown);t=1})
    const left=await pose('body-left',310,-1)
    assert(left.left>.6&&left.right===0)
    await page.setViewportSize({width:390,height:844})
    await pose('north-mobile',turns[1]-16)
    await page.setViewportSize({width:1280,height:720})
    await page.click('#pause');await page.click('#reset')
    const result=await page.evaluate(()=>{
      keys.add('KeyW')
      let maxDrift=0,maxVisible=0,maxMapError=0,maxCameraX=0
      for(let i=0;i<65000&&state==='drive';i++){
        step(.01)
        maxDrift=Math.max(maxDrift,Math.abs(x))
        if(i%3000===0||s>lengthM-470&&s<lengthM-365&&i%10===0){
          draw()
          maxVisible=Math.max(maxVisible,clusters.filter(c=>c.batch.visible).length)
          const [a,b]=mapPoint(frame(s).p),m=$('#mini-player').transform.baseVal.getItem(0).matrix
          maxMapError=Math.max(maxMapError,Math.hypot(m.e-a,m.f-b))
          maxCameraX=Math.max(maxCameraX,Math.abs(car.position.clone().project(camera).x))
        }
      }
      return {t,s,state,best,maxDrift,maxVisible,maxMapError,maxCameraX,condition}
    })
    console.log(result)
    assert.equal(result.state,'finish')
    assert.equal(result.s,info.lengthM)
    assert(result.t>420&&result.t<440&&result.t===result.best)
    assert(result.maxDrift===0&&result.condition===100&&result.maxVisible<info.clusters*.2)
    assert(result.maxMapError<.01&&result.maxCameraX<.27)
    await capture('north-finish')
    await page.reload();await page.locator('#rr-loading').waitFor({state:'hidden',timeout:120000})
    assert.equal(await page.evaluate(()=>best),result.t)
    assert.equal(await page.evaluate(()=>localStorage.getItem('rr-01')),'41.25')
    // A real key-driven run, separate from the reproducible comparison poses.
    await page.click('#go')
    await page.keyboard.down('w')
    await page.waitForFunction(()=>v>33)
    await page.keyboard.down('d')
    await page.waitForFunction(()=>condition<100)
    await page.keyboard.up('d')
    await page.keyboard.up('w')
    assert(await page.evaluate(()=>corners.get(1).wear>0&&!corners.get(-1).wear))
    await capture('keyboard-impact')
    await page.setViewportSize({width:390,height:844})
    await capture('keyboard-mobile')
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
test()
