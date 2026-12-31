const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {localGameServer}=require('./local-test-server.cjs')
async function test(){
 const browser=await chromium.launch({...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:process.env.CI?{}:{channel:'chrome'}),args:['--enable-unsafe-swiftshader']})
 const site=await localGameServer()
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  await site.restrict(page)
  await page.addInitScript(()=>localStorage.setItem('rr-assist','1'))
  // The smoke suite covers the complete countdown. Consume its remaining
  // simulation time before repeating the audio checks across route reloads.
  const advanceGrid=p=>p.evaluate(()=>{if(countdown>0)step(countdown)})
  const errors=[];const requests=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>requests.push(r.url()))
  const url=site.url
  await page.goto(url+'?route=gizycko')
  await page.waitForFunction(()=>typeof previous!=='undefined'&&previous==='menu')
  await page.evaluate(()=>localStorage.setItem('rr-01','101.25'))
  await page.reload();await page.locator('#rr-loading').waitFor({state:'hidden',timeout:120000})
  assert.equal(await page.evaluate(()=>best),101.25)
  let reports=[]
  for(const id of ['gizycko','goldap','olecko']){
   if(id!=='gizycko'){
    await page.click('#tab-routes');await page.selectOption('#route-select',id)
    await page.waitForFunction(id=>typeof previous!=='undefined'&&route.id===id&&previous==='menu',id)
   }
   if(process.argv[2])await page.screenshot({path:process.argv[2]+'/menu-'+id+'.png'})
   assert.equal(await page.evaluate(()=>route.id),id)
   assert.equal(await page.locator('#route-select').inputValue(),id)
   if(id!=='gizycko')assert.equal(await page.evaluate(()=>best),0)
   assert.equal(await page.evaluate(()=>engine.context),null)
   await page.click('#go')
   await page.waitForFunction(()=>engine.context&&engine.context.state==='running')
   await advanceGrid(page)
   await page.keyboard.down('w')
   await page.waitForFunction(()=>v>3)
   const startAudio=await page.evaluate(()=>{
    const analyser=engine.context.createAnalyser();analyser.fftSize=2048
    engine.output.connect(analyser);window.testAnalyser=analyser
    return {gain:engine.master.gain.value,firing:engine.osc.frequency.value}
   })
   assert(startAudio.gain>0&&startAudio.firing>30)
   await page.waitForTimeout(100)
   const rms=await page.evaluate(()=>{const a=new Float32Array(testAnalyser.fftSize);testAnalyser.getFloatTimeDomainData(a);return Math.sqrt(a.reduce((sum,v)=>sum+v*v,0)/a.length)})
   assert(rms>.001)
   await page.keyboard.up('w')
   await page.keyboard.press('Escape')
   assert(await page.evaluate(()=>!engine.active&&state==='pause'))
   await page.waitForTimeout(170)
   assert(await page.evaluate(()=>engine.master.gain.value<.005))
   await page.click('#tab-settings');await page.click('#sound-mute')
   await page.click('#go')
   await page.waitForTimeout(120)
   assert(await page.evaluate(()=>engine.muted&&engine.master.gain.value<.005))
   await page.click('#sound-indicator')
   await page.waitForTimeout(120)
   assert(await page.evaluate(()=>!engine.muted&&engine.master.gain.value>.03))
   const result=await page.evaluate(()=>{
    const report={id:route.id,lengthM,map:$('#mini-track').getAttribute('d'),ways:route.ways,maxDrift:0,gears:[],shiftDrop:false}
    keys.add('KeyW');x=1.1
    let prior=gear,priorRpm=rpm,shift=null
    for(let i=0;i<18000&&state==='drive';i++){
     step(.01)
     report.maxDrift=Math.max(report.maxDrift,Math.abs(x-1.1))
     if(gear!==prior){report.gears.push(gear);prior=gear;shift={from:priorRpm,until:i+50}}
     if(shift&&i<shift.until&&shift.from-rpm>250)report.shiftDrop=true
     priorRpm=rpm
     if(i===500){draw();report.mapProgress=parseFloat($('#mini-progress').getAttribute('stroke-dasharray'))}
    }
    return {...report,state,s,best,t,active:engine.active,key:route.recordKey}
   })
   assert.equal(result.state,'finish');assert.equal(result.s,result.lengthM)
   assert.equal(result.active,false);assert.equal(result.best,result.t)
   assert(result.maxDrift<1e-8&&result.mapProgress>0)
   assert(result.gears.length>=2&&result.shiftDrop)
   reports.push(result)
   assert.equal(await page.evaluate(()=>Number(localStorage.getItem(route.recordKey))),result.best)
   await page.click('#go');await advanceGrid(page);await page.keyboard.down('w');await page.waitForFunction(()=>v>2);await page.keyboard.up('w')
   if(process.argv[2])await page.screenshot({path:process.argv[2]+'/race-'+id+'.png'})
   await page.keyboard.press('Escape');await page.click('#reset')
   await page.evaluate(()=>menu('finish'))
  }
  assert(reports.every(r=>r.map?.startsWith("M")))
  assert.equal(new Set(reports.map(r=>r.map)).size,3)
  assert.equal(new Set(reports.map(r=>r.key)).size,3)
  const expected=reports[0].best
  await page.click('#tab-routes');await page.selectOption('#route-select','gizycko')
  await page.waitForFunction(()=>typeof previous!=='undefined'&&route.id==='gizycko'&&previous==='menu')
  assert.equal(await page.evaluate(()=>best),expected)
  // This is an application preference, so use the real same-origin server:
  // file: localStorage is implementation-defined, not a persistence contract.
  await page.click('#tab-settings');await page.locator('#sound-volume').fill('24')
  assert.equal(await page.evaluate(()=>engine.volume),.24)
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('rr-audio-v1')).volume),.24)
  await page.reload();await page.locator('#rr-loading').waitFor({state:'hidden',timeout:120000})
  assert.equal(await page.locator('#sound-volume').inputValue(),'24')
  assert.equal(await page.evaluate(()=>engine.volume),.24)
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('rr-audio-v1')).volume),.24)
  // Pause: cancel keeps the exact current run; confirmation rebuilds new route.
  await page.click('#go');await advanceGrid(page);await page.keyboard.down('w');await page.waitForFunction(()=>v>2);await page.keyboard.up('w')
  await page.keyboard.press('Escape')
  const paused=await page.evaluate(()=>({s,t,v,state,route:route.id}))
  page.once('dialog',dialog=>dialog.dismiss())
  await page.click('#tab-routes');await page.selectOption('#route-select','goldap')
  assert.deepEqual(await page.evaluate(()=>({s,t,v,state,route:route.id})),paused)
  assert.equal(await page.locator('#route-select').inputValue(),'gizycko')
  page.once('dialog',dialog=>dialog.accept())
  await page.click('#tab-routes');await page.selectOption('#route-select','goldap')
  await page.waitForFunction(()=>typeof previous!=='undefined'&&route.id==='goldap'&&previous==='menu')
  assert(await page.evaluate(()=>s===0&&t===0&&v===0))
  await page.click('#tab-routes');await page.selectOption('#route-select','gizycko')
  await page.waitForFunction(()=>typeof previous!=='undefined'&&route.id==='gizycko'&&previous==='menu')
  await page.setViewportSize({width:390,height:844})
  if(process.argv[2])await page.screenshot({path:process.argv[2]+'/mobile-menu-routes.png'})
  assert(await page.locator('#go').isVisible())
  await page.click('#tab-routes')
  assert(await page.locator('#route-select').isVisible())
  await page.click('#go')
  if(process.argv[2])await page.screenshot({path:process.argv[2]+'/mobile-racer-audio.png'})
  assert(await page.locator('#sound-indicator').isVisible())
  assert.deepEqual(errors,[])
  assert(requests.every(u=>u.startsWith(site.origin+'/')||u.startsWith('data:')))
  const fallback=await browser.newPage()
  await site.restrict(fallback)
  await fallback.addInitScript(()=>{Object.defineProperty(window,'AudioContext',{value:undefined});Object.defineProperty(window,'webkitAudioContext',{value:undefined})})
  await fallback.goto(url+'?route=gizycko')
  await fallback.click('#go');await advanceGrid(fallback);await fallback.keyboard.down('w')
  await fallback.waitForFunction(()=>v>2)
  assert(await fallback.evaluate(()=>!engine.available&&state==='drive'))
  console.log(reports.map(({id,lengthM,ways,best,gears,maxDrift})=>({id,lengthM,ways,best,gears,maxDrift})))
  console.log('Routes, independent records, real audio signal, mute, pause, volume, fallback and offline OK')
 }finally{await browser.close();await site.close()}
}
test()
