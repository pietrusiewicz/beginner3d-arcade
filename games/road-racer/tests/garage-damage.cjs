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
    await page.locator('#rr-loading').waitFor({state:'hidden',timeout:120000})
    await page.waitForFunction(()=>typeof previous!=='undefined'&&previous==='menu')
    assert.equal(await page.locator('canvas').count(),1)
    assert(await page.isVisible('#mouse')&&await page.isVisible('#preview canvas'))
    await page.click('#mouse')
    assert(await page.evaluate(()=>mouseMode))
    await capture('garage')
    await page.click('[data-show="settings"]')
    await page.click('#mouse')
    await capture('settings')
    await page.reload();await page.locator('#rr-loading').waitFor({state:'hidden',timeout:120000})
    assert(await page.evaluate(()=>mouseMode))
    await page.click('[data-show="routes"]')
    await capture('routes')
    await page.click('#route-map-open')
    assert(await page.isVisible('#rr-custom-panel'))
    await page.keyboard.press('Escape')
    await page.click('#tab-garage')
    await page.click('#go')
    const results=await page.evaluate(()=>{
      const sample=(speed,side=1,heading=.19)=>{
        menu('menu');start();countdown=0;s=145
        x=side*(railLimit-.001);angle=side*heading;v=speed
        step(.01)
        return {condition,v}
      }
      const slow=sample(7),skim=sample(40,1,.02),medium=sample(23),fast=sample(40,-1)
      keys.add('KeyA')
      for(let i=0;i<80;i++)step(.01)
      const scrape=condition
      keys.clear()
      x=3.5;angle=steer=0;step(.01)
      x=-railLimit;angle=-.31;step(.01)
      const second=condition
      function acceleration(health,lane){
        condition=health;x=lane;angle=steer=0;gear=3;v=24;rpm=5600;gas=1;shiftTime=0
        keys.add('KeyW');step(.01);keys.clear()
        return (v-24)*100
      }
      const normal=acceleration(100,0),shoulder=acceleration(100,4),damaged=acceleration(second,0)
      draw()
      return {slow,skim,medium,fast,scrape,second,normal,shoulder,damaged}
    })
    console.log(results)
    const {slow,skim,medium,fast,scrape,second,normal,shoulder,damaged}=results
    assert(slow.condition===100&&skim.condition===100)
    assert(fast.condition<medium.condition&&medium.condition<100)
    assert.equal(scrape,fast.condition)
    assert(second<scrape&&damaged<normal&&normal===shoulder)
    await capture('impact')
    await page.click('#pause')
    assert.equal(await page.textContent('#service'),'Stan '+second+'%')
    await page.click('#go')
    assert.equal(await page.evaluate(()=>condition),second)
    await page.click('#pause')
    await page.click('#reset')
    assert(await page.evaluate(()=>condition===100&&contact===0&&countdown>0))
    await page.click('#pause')
    await page.click('#tab-settings')
    await page.click('#touch-mode')
    await page.reload();await page.locator('#rr-loading').waitFor({state:'hidden',timeout:120000})
    for(const [width,height] of [[320,480],[844,390],[390,844]]){
      await page.setViewportSize({width,height})
      for(const tab of ['routes','settings','garage']){
        await page.click('#tab-'+tab)
        assert(await page.evaluate(()=>document.querySelector('aside').scrollWidth<=innerWidth))
      }
    }
    await capture('garage-mobile')
    await page.click('#go')
    assert(await page.isVisible('#touch'))
    assert.deepEqual(errors,[])
    console.log('Garage, controls, OSM, barrier response, pause, restart and mobile OK')
  }finally{await browser.close()}
}
test()
