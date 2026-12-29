const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')

async function test(){
  const browser=await chromium.launch({...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:process.env.CI?{}:{channel:'chrome'}),args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    const capture=async name=>{
      if(process.argv[2])await page.screenshot({path:process.argv[2]+'/'+name+'.png'})
    }
    await page.goto(pathToFileURL(__dirname+'/../index.html').href)
    await page.waitForFunction(()=>previous==='menu')
    await capture('menu')
    await page.keyboard.press('Enter')
    await page.keyboard.down('w')
    await page.waitForFunction(()=>v>4)
    await page.keyboard.down('d')
    await page.waitForFunction(()=>steer>.1&&x>.04)
    await page.keyboard.up('d')
    await page.keyboard.down('a')
    await page.waitForFunction(()=>steer<-.1&&angle<0)
    await page.keyboard.up('a')
    await page.keyboard.up('w')
    await page.keyboard.press('Escape')
    assert(await page.evaluate(()=>state==='pause'&&s>0))
    await page.keyboard.press('Escape')
    await page.keyboard.down('ArrowDown')
    await page.waitForFunction(()=>v===0)
    await page.keyboard.up('ArrowDown')
    // Neutral keyboard steering follows the centreline through the entire mapped route.
    const result=await page.evaluate(()=>{
      menu('menu');start()
      const drive=target=>{
        let maxOffset=0,maxAngle=0
        for(let i=0;i<12000&&state==='drive'&&s<target;i++){
          keys.clear();keys.add('KeyW');step(.01)
          maxOffset=Math.max(maxOffset,Math.abs(x));maxAngle=Math.max(maxAngle,Math.abs(angle))
        }
        return {maxOffset,maxAngle}
      }
      const neutral=drive(lengthM)
      const report={state,t,best,lengthM,...neutral}
      start();drive(395);draw()
      report.carLaneError=car.position.distanceTo(frame(s).at(x))
      report.cameraX=car.position.clone().project(camera).x
      report.mapVisible=!$('#minimap').hidden
      report.mapProgress=parseFloat($('#mini-progress').getAttribute('stroke-dasharray'))
      return report
    })
    console.log(result)
    assert.equal(result.state,'finish')
    assert.equal(result.best,result.t)
    assert(result.maxOffset<1e-8&&result.maxAngle<1e-8)
    assert(result.carLaneError<1e-8&&Math.abs(result.cameraX)<.25)
    assert(result.mapVisible&&result.mapProgress>.2&&result.mapProgress<.4)
    assert(await page.locator('#minimap').isVisible())
    assert(await page.locator('#transmission').isVisible())
    await capture('race')
    await page.setViewportSize({width:390,height:844})
    await page.waitForFunction(()=>camera.aspect<1)
    await capture('mobile')
    await page.reload()
    assert.equal(await page.evaluate(()=>best),result.best)
    await page.tap('#go')
    const gas=await page.locator('[data-key="KeyW"]').boundingBox()
    const cdp=await page.context().newCDPSession(page)
    const gasFinger={x:gas.x+12,y:gas.y+12,id:1}
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[gasFinger]})
    await page.waitForFunction(()=>v>1)
    assert(await page.locator('#minimap').isVisible())
    const right=await page.locator('[data-key="KeyD"]').boundingBox()
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[gasFinger,{x:right.x+12,y:right.y+12,id:2}]})
    await page.waitForFunction(()=>keys.has('KeyD')&&x>.03)
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    await page.waitForFunction(()=>!keys.size)
    assert.deepEqual(errors,[])
    console.log('OK')
  }finally{await browser.close()}
}
test()
