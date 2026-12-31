// Manual opt-in only. Never run this network test in automated CI.
if(process.env.RR_LIVE!=="1"){console.log("Set RR_LIVE=1 to run two human-selected live public route checks.");process.exit(0)}
const {chromium}=require('playwright-core')
const {localGameServer}=require('./local-test-server.cjs')
const assert=require('node:assert/strict')
const path=require('node:path')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 const site=await localGameServer()
 try{
  for(const [label,mobile,start,finish] of [
   ['paris',false,'48.87182, 2.30110','48.86983, 2.30739'],
   ['nyc',true,'40.75715, -73.986148','40.75276, -73.98934']
  ].filter(t=>!process.env.RR_LIVE_CASE||t[0]===process.env.RR_LIVE_CASE)){
   const page=await b.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile})
   const external=[],errors=[];page.on('pageerror',e=>errors.push(e.message))
   page.on('request',r=>{if(!r.url().startsWith(site.origin+'/'))external.push(r.url())})
   await page.route('**/*',route=>{
    const u=new URL(route.request().url())
    return u.origin===site.origin||['tile.openstreetmap.org','routing.openstreetmap.de'].includes(u.hostname)?route.continue():route.abort()
   })
   await page.goto(site.url);await page.locator('#rr-loading').waitFor({state:'hidden',timeout:120000})
   assert.equal(external.length,0,'no external initial requests')
   await page.click('#tab-routes');await page.click('#route-map-open');assert.equal(external.length,0)
   await page.click('#rr-global-tab');await page.locator('#rr-global-map').waitFor()
   if(!mobile){
    await page.fill('#rr-global-center','48.8711, 2.3040');await page.click('#rr-global-jump')
    await page.click('#rr-global-in');await page.click('#rr-global-in');await page.waitForTimeout(600)
    const r=await page.locator('#rr-global-map').boundingBox()
    await page.mouse.click(r.x+85,r.y+145);await page.mouse.click(r.x+378,r.y+286)
   }else{
    await page.fill('#rr-global-center',start);await page.click('#rr-global-jump')
    await page.fill('#rr-global-start',start);await page.fill('#rr-global-finish',finish)
   }
   await page.click('#rr-global-plan')
   await page.waitForFunction(()=>!document.querySelector('#rr-global-plan').disabled,{timeout:35000})
   const status=await page.textContent('#rr-global-status')
   console.log(label,status,'external requests',external.length,'errors',errors)
   if(process.argv[2])await page.screenshot({path:path.join(process.argv[2],label+'-map.png')})
   if(!(await page.isEnabled('#rr-global-drive'))){console.log('LIVE BLOCKER',status);throw Error(status)}
   await page.click('#rr-global-drive');await page.waitForFunction(()=>typeof previous!=='undefined'&&route.online,{timeout:120000})
   const info=await page.evaluate(()=>({lengthM,points:route.points.length,source:route.source,buildingCount:buildings.length,road:mapOSM.road.length,elevation:elevation(20),online:route.online}))
   console.log(label,info);assert(info.online&&info.lengthM>=350&&info.lengthM<=8000&&info.buildingCount===0&&info.elevation===0)
   await page.click('#go')
   await page.waitForFunction(()=>state==='drive',{timeout:30000})
   // Advance actual production drive logic, without changing speed/track geometry.
   const run=await page.evaluate(()=>{let i=0;while(i++<800&&state==='drive'&&s<60){keys.clear();keys.add('KeyW');step(.01)}keys.clear();draw();return {s,v,state,condition}})
   console.log(label,'drive',run)
   assert(run.s>=60&&run.v>0)
   if(process.argv[2])await page.screenshot({path:path.join(process.argv[2],label+'-drive.png')})
   console.log(label,'page errors',errors);assert.deepEqual(errors,[])
   await page.close()
  }
 }finally{await site.close();await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
