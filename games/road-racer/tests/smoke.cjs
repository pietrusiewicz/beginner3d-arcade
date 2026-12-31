const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')

async function test(){
  const browser=await chromium.launch({...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:process.env.CI?{}:{channel:'chrome'}),args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true})
    await page.addInitScript(()=>localStorage.setItem('rr-assist','1'))
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    const capture=async name=>{
      if(process.argv[2])await page.screenshot({path:process.argv[2]+'/'+name+'.png'})
    }
    await page.goto(pathToFileURL(__dirname+'/../index.html').href+'?route=gizycko')
    await page.waitForFunction(()=>typeof previous!=='undefined'&&previous==='menu')
    await capture('menu')
    await page.keyboard.press('Enter')
    await page.waitForFunction(()=>$('#countdown').textContent==='3')
    await page.keyboard.down('w')
    await page.waitForFunction(()=>$('#countdown').textContent==='2')
    assert(await page.evaluate(()=>!v&&!s&&!t&&countdown<=2))
    await capture('countdown')
    await page.keyboard.up('w')
    await page.keyboard.press('Escape')
    const frozen=await page.evaluate(()=>countdown)
    await page.waitForTimeout(150)
    assert.equal(await page.evaluate(()=>countdown),frozen)
    await page.keyboard.press('Escape')
    assert(await page.evaluate(left=>countdown<=left&&countdown>0,frozen))
    await page.keyboard.down('w')
    await page.waitForFunction(()=>$('#countdown').textContent==='1')
    await page.waitForFunction(()=>$('#countdown').textContent==='START')
    await capture('start')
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
    assert(await page.evaluate(()=>countdown===0&&t>0))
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
      report.tach={
        rpm,gear,v,
        needle:$('#rpm-needle').transform.baseVal.getItem(0).angle,
        aria:Number($('#tachometer').getAttribute('aria-valuenow')),
        gearText:Number($('#gear').textContent),
        speedText:Number($('#speed').textContent),
        wheels:tires.length,
        wheelSpin:tires.every(w=>Math.abs(w.rotation.x+s/.36)<1e-8),
        rearLamps:lamps.length
      }
      report.mapVisible=!$('#minimap').hidden
      report.mapProgress=parseFloat($('#mini-progress').getAttribute('stroke-dasharray'))
      return report
    })
    console.log(result)
    assert.equal(result.state,'finish')
    assert.equal(result.best,result.t)
    assert(result.maxOffset<1e-8&&result.maxAngle<1e-8)
    assert(result.carLaneError<1e-8&&Math.abs(result.cameraX)<.25)
    const d=result.tach
    assert(Math.abs(d.needle-(-135+270*d.rpm/8000))<.02)
    assert(Math.abs(d.aria-d.rpm)<1&&d.gearText===d.gear&&d.speedText===Math.round(d.v*3.6))
    assert.equal(d.wheels,4);assert(d.wheelSpin);assert.equal(d.rearLamps,2)
    assert(result.mapVisible&&result.mapProgress>.2&&result.mapProgress<.4)
    assert(await page.locator('#minimap').isVisible())
    assert(await page.locator('#transmission').isVisible())
    const noHUDOverlap=await page.evaluate(()=>{
      const map=$('#minimap').getBoundingClientRect()
      return ['#time','#pause','#sound-indicator'].every(sel=>{
        const b=$(sel).getBoundingClientRect()
        return b.bottom<=map.top||b.right<=map.left||b.left>=map.right
      })
    })
    assert(noHUDOverlap)
    await capture('race')
    await page.setViewportSize({width:390,height:844})
    await page.waitForFunction(()=>camera.aspect<1)
    async function checkLayout(){
      const mobileHUD=await page.evaluate(()=>{
        const needle=$('.speed-stack').getBoundingClientRect()
        const map=$('#minimap').getBoundingClientRect()
        const bar=$('#track').getBoundingClientRect()
        const touch=$('#touch').getBoundingClientRect()
        const buttons=[...$('#race-hud').querySelectorAll('button')].map(e=>e.getBoundingClientRect())
        return {within:needle.left>=0&&needle.right<=innerWidth&&needle.top>=0&&needle.bottom<touch.top,
          separated:map.right<bar.left&&bar.right<needle.left&&map.bottom<touch.top
            &&map.left<innerWidth*.05&&Math.abs(map.width-map.height)<1,
          right:needle.right>innerWidth*.95&&touch.top-needle.bottom<25,
          buttons:buttons.every(b=>b.right<=innerWidth&&b.bottom<needle.top)}
      })
      assert(mobileHUD.within&&mobileHUD.separated&&mobileHUD.right&&mobileHUD.buttons)
    }
    await checkLayout()
    await capture('mobile')
    await page.setViewportSize({width:844,height:390})
    await page.waitForFunction(()=>camera.aspect>2)
    await checkLayout()
    await capture('landscape')
    await page.setViewportSize({width:390,height:844})
    await page.reload();await page.locator('#rr-loading').waitFor({state:'hidden',timeout:120000})
    assert.equal(await page.evaluate(()=>best),result.best)
    await page.tap('#go')
    const gas=await page.locator('[data-key="KeyW"]').boundingBox()
    const cdp=await page.context().newCDPSession(page)
    const gasFinger={x:gas.x+12,y:gas.y+12,id:1}
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[gasFinger]})
    await page.waitForFunction(()=>$('#countdown').textContent==='2')
    assert(await page.evaluate(()=>!v&&!s&&!t&&keys.has('KeyW')))
    await capture('mobile-countdown')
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
