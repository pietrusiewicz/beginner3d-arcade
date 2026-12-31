const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {localGameServer}=require('./local-test-server.cjs')
const fs=require('node:fs'),path=require('node:path')
async function test(){
 const browser=await chromium.launch({...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{channel:'chrome'}),args:['--enable-unsafe-swiftshader']})
 const site=await localGameServer()
 try{
  for(const mobile of [false,true]){
   const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile})
   await site.restrict(page);const errors=[],requests=[]
   page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});page.on('request',r=>requests.push(new URL(r.url()).pathname))
   await page.addInitScript(()=>localStorage.setItem('rr-assist','1'))
   await page.goto(site.url);await page.locator('#rr-loading').waitFor({state:'hidden',timeout:120000})
   const bytes=[...new Set(requests.filter(x=>x.endsWith('.js')))].reduce((s,x)=>s+fs.statSync(path.resolve(__dirname,'../../..','.'+x)).size,0)
   assert(bytes<65000);assert(!requests.some(r=>/graph\.js|regional-map-data\.js|three\.min\.js|world\.js/.test(r)))
   await page.click('#tab-routes');await page.click('#route-map-open');await page.click('#rr-custom-tab')
   await page.waitForFunction(()=>!document.querySelector('#rr-custom-start').disabled)
   await page.click('#rr-intercity');await page.waitForFunction(()=>document.querySelector('#rr-area').value==='dk63'&&!document.querySelector('#rr-custom-start').disabled)
   assert(requests.some(r=>r.endsWith('dk63-graph.js')));assert(!requests.some(r=>r.endsWith('context-dk63.js')))
   const start=mobile?'1837799461':'1954759841',finish=mobile?'1954759841':'2615694481'
   assert.match(await page.locator('#rr-custom-start option[value="'+start+'"]').textContent(),mobile?/Giżycko/:/Węgorzewo/)
   assert.match(await page.locator('#rr-custom-finish option[value="'+finish+'"]').textContent(),mobile?/Węgorzewo/:/Giżycko/)
   await page.selectOption('#rr-custom-start',start);await page.selectOption('#rr-custom-finish',finish)
   assert(await page.isEnabled('#rr-custom-drive'));assert.match(await page.textContent('#rr-custom-status'),/22,[0-9]+ km/)
   if(process.argv[2])await page.screenshot({path:process.argv[2]+'/intercity-map-'+(mobile?'phone':'desktop')+'.png'})
   const at=Date.now();await page.click('#rr-custom-drive')
   await page.waitForURL(/area=dk63/)
   await page.locator('#rr-loading').waitFor({state:'hidden',timeout:120000})
   await page.waitForFunction(()=>typeof previous!=='undefined'&&route.custom&&route.corridor)
   const result=await page.evaluate(()=>({lengthM,ctx:!!mapOSM.road.length,relief:!!relief,refStart:corridorRefStart,refEnd:corridorRefEnd,start:route.start,finish:route.finish,direction:corridorDirection,meshes:clusters.length}))
   assert(result.lengthM>20000&&result.ctx&&result.relief&&result.direction===(mobile?-1:1))
   console.log(mobile?'mobile':'desktop','load ms',Date.now()-at,'initial JS bytes',bytes,result)
   await page.click('#go')
   await page.evaluate(()=>{step(countdown);t=1;v=0;draw()})
   if(process.argv[2])await page.screenshot({path:process.argv[2]+'/intercity-start-'+(mobile?'phone':'desktop')+'.png'})
   const run=await page.evaluate(()=>{
    keys.add('KeyW');let mid=false,maxVisible=0,altitudeMin=1e6,altitudeMax=-1e6
    for(let i=0;i<85000&&state==='drive';i++){
     step(.01)
     if(!mid&&s>=lengthM/2){draw();mid=true;break}
    }
    return {mid,s,state,condition,altitude:relief.height(s),groundGap:camera.position.y-ground(camera.position.x,camera.position.z)}
   })
   assert(run.mid&&run.s>10000&&run.state==='drive'&&Number.isFinite(run.altitude)&&run.groundGap>0)
   if(process.argv[2])await page.screenshot({path:process.argv[2]+'/intercity-mid-'+(mobile?'phone':'desktop')+'.png'})
   const end=await page.evaluate(()=>{
    for(let i=0;i<85000&&state==='drive';i++)step(.01)
    draw();keys.clear();return {s,lengthM,state,t,condition}
   })
   assert.equal(end.state,'finish');assert.equal(end.s,end.lengthM);assert.deepEqual(errors,[])
   console.log(mobile?'mobile':'desktop','production step simulation completed',end,'midpoint',run)
   if(process.argv[2])await page.screenshot({path:process.argv[2]+'/intercity-finish-'+(mobile?'phone':'desktop')+'.png'})
   await page.close()
  }
 }finally{await site.close();await browser.close()}
}
test()
