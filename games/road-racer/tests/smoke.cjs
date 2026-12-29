const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')

async function test(){
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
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
    await page.keyboard.up('w')
    await page.keyboard.press('Escape')
    assert(await page.evaluate(()=>state==='pause'&&s>0))
    await page.keyboard.press('Escape')
    await page.keyboard.down('ArrowDown')
    await page.waitForFunction(()=>v===0)
    await page.keyboard.up('ArrowDown')
    // Drive with a simple look-ahead controller using the same physics as the game.
    const result=await page.evaluate(()=>{
      menu('menu');start()
      const drive=target=>{
        for(let i=0;i<10000&&state==='drive'&&s<target;i++){
          keys.clear();keys.add('KeyW')
          const a=frame(s).yaw-frame(s+v*.45).yaw
          const control=1.8*Math.sin(a)-x*.18-angle*.8
          if(Math.abs(control)>.04)keys.add(control>0?'KeyD':'KeyA')
          step(.01)
        }
      }
      drive(lengthM)
      const report={state,t,best,lengthM}
      start();drive(128)
      draw()
      return report
    })
    console.log(result)
    assert.equal(result.state,'finish')
    assert.equal(result.best,result.t)
    await capture('race')
    await page.setViewportSize({width:390,height:844})
    await page.waitForFunction(()=>camera.aspect<1)
    await capture('mobile')
    await page.reload()
    assert.equal(await page.evaluate(()=>best),result.best)
    await page.tap('#go')
    const gas=await page.locator('[data-key="KeyW"]').boundingBox()
    const cdp=await page.context().newCDPSession(page)
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:gas.x+12,y:gas.y+12}]})
    await page.waitForFunction(()=>v>1)
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    await page.waitForFunction(()=>!keys.size)
    assert.deepEqual(errors,[])
    console.log('OK')
  }finally{await browser.close()}
}
test()
