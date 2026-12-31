const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')

async function test(){
  const browser=await chromium.launch({...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:process.env.CI?{}:{channel:'chrome'}),args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    await page.addInitScript(()=>localStorage.setItem('rr-assist','1'))
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    const {mouse,keyboard}=page
    const capture=async name=>{
      if(process.argv[2])await page.screenshot({path:process.argv[2]+'/'+name+'.png'})
    }
    await page.goto(pathToFileURL(__dirname+'/../index.html').href+'?route=gizycko')
    await page.click('#tab-settings');await page.click('#mouse')
    await capture('mouse-menu')
    await page.click('#go')
    await mouse.move(860,410)
    await mouse.move(865,410)
    await mouse.down()
    await page.waitForFunction(()=>v>5)
    assert(await page.evaluate(()=>steer===0&&pedals===1))
    await mouse.move(1000,410,{steps:4})
    await page.waitForFunction(()=>steer>.12&&x>.05)
    assert(await page.evaluate(()=>{
      const cluster=$('.speed-stack').getBoundingClientRect()
      return !$('#meter')&&cluster.right>innerWidth*.95&&cluster.bottom>innerHeight*.9
        &&cluster.left>$('#track').getBoundingClientRect().right
        &&$('#minimap').getBoundingClientRect().right<$('#track').getBoundingClientRect().left
    }))
    await capture('mouse-race')
    const rightOffset=await page.evaluate(()=>x)
    await mouse.move(680,410,{steps:3})
    await page.waitForFunction(x0=>steer<-.15&&x<x0-.04,rightOffset)
    await page.waitForFunction(()=>Math.abs(steer)<.01)
    await mouse.down({button:'right'})
    await page.waitForFunction(()=>v===0)
    await mouse.up({button:'right'})
    await mouse.up()
    // Leave the canvas for the pause control and return on the opposite side.
    await page.hover('#pause')
    await mouse.move(120,320)
    assert(await page.evaluate(()=>wheel===0&&pedals===0))
    await keyboard.down('w')
    await page.waitForFunction(()=>v>3)
    await keyboard.up('w')
    await keyboard.down('s')
    await page.waitForFunction(()=>v===0)
    await keyboard.up('s')
    await mouse.down()
    await keyboard.press('Escape')
    await mouse.up()
    assert(await page.evaluate(()=>state==='pause'&&!pedals&&!wheel))
    await page.click('#tab-settings');await page.click('#keyboard')
    await page.click('#go')
    await mouse.move(640,350)
    await mouse.down()
    await mouse.move(930,350)
    await mouse.up()
    assert(await page.evaluate(()=>!mouseMode&&!wheel&&!pedals&&state==='drive'))
    // Real mouse throttle, no steering: drive the complete route at fixed steps.
    await keyboard.press('Escape')
    await page.click('#tab-settings');await page.click('#mouse');await page.click('#reset')
    await mouse.move(640,350);await mouse.down()
    await page.waitForFunction(()=>pedals===1&&wheel===0)
    const full=await page.evaluate(()=>{
      let maxOffset=0,maxAngle=0,maxCameraX=0,maxLaneError=0,maxMapError=0
      const gears=[gear],shifts=[],checkpoints=[230,395,850,1160]
      let nextCheck=0,previousGear=gear
      for(let i=0;i<12000&&state==='drive';i++){
        const priorRPM=rpm
        step(.01)
        maxOffset=Math.max(maxOffset,Math.abs(x));maxAngle=Math.max(maxAngle,Math.abs(angle))
        if(gear!==previousGear){
          gears.push(gear);shifts.push({before:priorRPM,min:rpm,step:i})
          previousGear=gear
        }
        const shift=shifts.at(-1)
        if(shift&&i-shift.step<35)shift.min=Math.min(shift.min,rpm)
        if(nextCheck<checkpoints.length&&s>=checkpoints[nextCheck]){
          draw()
          maxLaneError=Math.max(maxLaneError,car.position.distanceTo(frame(s).at(x)))
          maxCameraX=Math.max(maxCameraX,Math.abs(car.position.clone().project(camera).x))
          const [mx,my]=mapPoint(car.position)
          const translation=$('#mini-player').transform.baseVal.getItem(0).matrix
          maxMapError=Math.max(maxMapError,Math.hypot(translation.e-mx,translation.f-my))
          nextCheck++
        }
      }
      return {state,s,lengthM,maxOffset,maxAngle,maxCameraX,maxLaneError,maxMapError,gears,shifts,checkpoints:nextCheck}
    })
    await mouse.up()
    assert.equal(full.state,'finish')
    assert.equal(full.s,full.lengthM)
    assert.equal(full.checkpoints,4)
    assert(full.maxOffset<1e-8&&full.maxAngle<1e-8)
    assert(full.maxLaneError<1e-8&&full.maxCameraX<.25&&full.maxMapError<.02)
    assert.deepEqual(full.gears,[1,2,3,4,5])
    assert(full.shifts.every(shift=>shift.before-shift.min>250))
    console.log('Neutral full route:',full)
    // An intentional lane position remains fixed through bends, not snapped to the centre.
    await page.click('#go')
    await mouse.move(640,350);await mouse.down()
    await page.waitForFunction(()=>pedals===1&&wheel===0)
    const offset=await page.evaluate(()=>{
      x=1.4
      let maxDrift=0
      for(let i=0;i<12000&&state==='drive'&&s<1160;i++){step(.01);maxDrift=Math.max(maxDrift,Math.abs(x-1.4))}
      draw();return {maxDrift,s,gear,rpm}
    })
    await mouse.up()
    assert(offset.maxDrift<1e-8&&offset.s>=1160)
    assert.equal(Number(await page.locator('#gear').textContent()),offset.gear)
    assert(await page.locator('#minimap').isVisible())
    await capture('route-curve')
    // Downshift with hysteresis while braking; not merely a fixed number.
    const down=await page.evaluate(()=>{
      keys.add('KeyS')
      for(let i=0;i<800&&v>0;i++)step(.01)
      keys.delete('KeyS');draw()
      return {gear,v}
    })
    assert.deepEqual(down,{gear:1,v:0})
    assert.deepEqual(errors,[])
    console.log('Chrome mouse OK')
  }finally{await browser.close()}
}
test()
