const {chromium}=require('playwright-core')
const {localGameServer}=require('./local-test-server.cjs')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const fixture=n=>fs.readFileSync(path.join(__dirname,'fixtures',n+'.json'),'utf8')
async function test(){
 const b=await chromium.launch({...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:process.env.CI?{}:{channel:'chrome'}),args:['--enable-unsafe-swiftshader']})
 const site=await localGameServer()
 try{
  for(const mobile of [false,true]){
   const page=await b.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile})
   const errors=[],external=[];let routes=0,context=0,fail=true
   page.on('pageerror',e=>errors.push(e.message))
   // Offline/reproducible tests use previously returned, attributed public road
   // fixtures, never call the real providers. Blank tile is test-only.
   await page.route('**/*',r=>{
    const u=new URL(r.request().url());if(u.origin===site.origin)return r.continue()
    external.push(u.hostname)
    if(u.hostname==='tile.openstreetmap.org')return r.abort()
    if(u.hostname==='routing.openstreetmap.de'){
     routes++;return fail?r.abort():r.fulfill({status:200,contentType:'application/json',body:fixture(mobile?'global-nyc-osrm':'global-paris-osrm')})
    }
    if(u.hostname==='overpass.private.coffee'){
     context++;assert(r.request().method()==='POST');assert.match(r.request().postData(),/data=/)
     return r.fulfill({status:200,contentType:'application/json',body:fixture('global-paris-context')})
    }
    return r.abort()
   })
   await page.addInitScript(()=>localStorage.setItem('rr-assist','1'))
   await page.goto(site.url);await page.locator('#rr-loading').waitFor({state:'hidden',timeout:120000})
   assert.equal(external.length,0)
   await page.click('#tab-routes');await page.click('#route-map-open');assert.equal(external.length,0)
   await page.click('#rr-global-tab');await page.locator('#rr-global-map').waitFor()
   await page.waitForFunction(()=>document.querySelector('#rr-global-tiles img'))
   assert.equal(routes,0);assert.equal(context,0)
   assert(await page.locator('#rr-global-tiles img').count()<=12)
   // Actual map pan must not select a point; tap picks a street at usable zoom.
   await page.fill('#rr-global-center',mobile?'40.7550, -73.9870':'48.8711, 2.3040');await page.click('#rr-global-jump')
   const box=await page.locator('#rr-global-map').boundingBox()
   if(mobile){await page.touchscreen.tap(box.x+box.width*.36,box.y+box.height*.35)}
   else{await page.mouse.move(box.x+80,box.y+70);await page.mouse.down();await page.mouse.move(box.x+145,box.y+110);await page.mouse.up();assert.equal(await page.inputValue('#rr-global-start'),'');await page.mouse.click(box.x+100,box.y+100)}
   assert((await page.inputValue('#rr-global-start')).includes(','));await page.click('#rr-global-clear')
   const start=mobile?'40.75715, -73.986148':'48.87182, 2.30110',finish=mobile?'40.75276, -73.98934':'48.86983, 2.30739'
   await page.fill('#rr-global-start',start);await page.fill('#rr-global-finish','0, 0')
   await page.click('#rr-global-plan');await page.waitForFunction(()=>!document.querySelector('#rr-global-plan').disabled)
   assert.match(await page.textContent('#rr-global-status'),/6,5 km|granice|współrzędne/);assert.equal(routes,0)
   await page.fill('#rr-global-finish',finish);await page.click('#rr-global-plan')
   await page.waitForFunction(()=>!document.querySelector('#rr-global-plan').disabled)
   assert.match(await page.textContent('#rr-global-status'),/połączenia|CORS/);assert(await page.isDisabled('#rr-global-drive'));assert.equal(routes,1)
   fail=false;await page.waitForTimeout(1550);await page.click('#rr-global-plan')
   await page.waitForFunction(()=>!document.querySelector('#rr-global-drive').disabled)
   assert.equal(routes,2);assert.equal(context,0);assert.match(await page.textContent('#rr-global-status'),/OSRM/)
   // Repeating the same point pair reads the session cache, not the service.
   await page.click('#rr-global-plan');await page.waitForFunction(()=>!document.querySelector('#rr-global-drive').disabled)
   assert.equal(routes,2)
   if(!mobile){
    await page.click('#rr-global-context');await page.waitForFunction(()=>!document.querySelector('#rr-global-context').disabled)
    assert.equal(context,1);assert.match(await page.textContent('#rr-global-status'),/obrysów budynków/)
    await page.click('#rr-global-context');await page.waitForFunction(()=>!document.querySelector('#rr-global-context').disabled)
    assert.equal(context,1)
   }
   await page.click('#rr-global-drive');await page.waitForFunction(()=>typeof previous!=='undefined'&&route.online,{}, {timeout:120000})
   const info=await page.evaluate(()=>({lengthM,points:route.points.length,online:route.online,corridor:globalRouteData.contextLoaded,blocks:mapOSM.blocks.length,buildings:buildings.length,roads:mapOSM.road.length,alt:elevation(20)}))
   assert(info.online&&info.lengthM>=350&&info.lengthM<=8000&&info.alt===0)
   if(!mobile)assert(info.corridor&&info.blocks>0&&info.buildings>0&&info.roads>1)
   else assert(!info.corridor&&!info.buildings&&info.roads===1)
   const before=routes+context
   await page.reload();await page.waitForFunction(()=>typeof previous!=='undefined'&&route.online,{}, {timeout:120000})
   assert.equal(routes+context,before)
   // Current cached route can reopen the online map and reload with its scenery.
   await page.click('#tab-routes');await page.click('#route-map-open')
   await page.waitForFunction(()=>document.querySelector('#rr-global-tab').getAttribute('aria-pressed')==='true'&&!document.querySelector('#rr-global-drive')?.disabled)
   assert(await page.isEnabled('#rr-global-drive'));assert.equal(routes+context,before)
   await page.click('#rr-global-drive');await page.waitForFunction(()=>!document.querySelector('#route-map-picker')?.open&&typeof previous!=='undefined'&&route.online)
   assert.equal(routes+context,before)
   await page.click('#go');await page.waitForFunction(()=>state==='drive')
   const xp=await page.textContent('#arcade-xp')
   const run=await page.evaluate(()=>{let i=0;while(i++<6000&&state==='drive'){keys.clear();keys.add('KeyW');step(.01)}keys.clear();draw();return {s,v,condition,state,lengthM}})
   assert(run.state==='finish'&&run.s===run.lengthM&&run.condition===100)
   assert.equal(await page.textContent('#arcade-xp'),xp)
   assert.deepEqual(errors,[])
   console.log(mobile?'mobile':'desktop','world pilot, no preload, offline failure, cache, real-geography fixture, context and drive',info,run)
   await page.close()
  }
 }finally{await b.close();await site.close()}
}
test().catch(err=>{console.error(err);process.exitCode=1})
