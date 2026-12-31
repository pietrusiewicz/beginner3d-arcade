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
   await page.goto(site.url);await page.locator('#rr-loading').waitFor({state:'hidden',timeout:120000})
   const bytes=[...new Set(requests.filter(x=>x.endsWith('.js')))].reduce((s,x)=>s+fs.statSync(path.resolve(__dirname,'../../..','.'+x)).size,0)
   assert(bytes<60000);assert(!requests.some(r=>/graph\.js|regional-map-data\.js|three\.min\.js/.test(r)))
   await page.click('#tab-routes');await page.click('#route-map-open')
   await page.locator('#route-city-map .rr-regional-road path').waitFor({state:'attached'})
   assert.equal(await page.locator('#route-city-map [data-regional-route]').count(),4)
   assert.equal(await page.locator('#route-city-map [data-area]').count(),3)
   const box=page.locator('#route-city-map svg'),old=await box.getAttribute('viewBox')
   await page.locator('.rr-map-region [data-zoom="in"]').click();assert.notEqual(await box.getAttribute('viewBox'),old)
   await box.focus();const zoomed=await box.getAttribute('viewBox');await page.keyboard.press('ArrowRight');assert.notEqual(await box.getAttribute('viewBox'),zoomed)
   await page.locator('.rr-map-region [data-zoom="reset"]').click()
   if(process.argv[2])await page.screenshot({path:process.argv[2]+'/regional-'+(mobile?'phone':'desktop')+'.png'})
   await page.click('#rr-custom-tab');await page.waitForFunction(()=>!document.querySelector('#rr-custom-start').disabled)
   await page.click('#rr-region-open')
   assert(await page.isVisible('#rr-custom-region'))
   await page.click('#rr-custom-region [data-route="olecko"]');assert.match(await page.textContent('#rr-custom-status'),/Brak dostępnej/)
   await page.click('#rr-custom-region [data-route="gizycko"]')
   await page.waitForFunction(()=>document.querySelector('#rr-area').value==='gizycko'&&!document.querySelector('#rr-custom-start').disabled)
   assert(requests.some(r=>r.endsWith('gizycko-graph.js')));assert(!requests.some(r=>r.endsWith('road-graph.js')))
   // Actual valid OSM start / finish, click the nodes via screen projection on desktop; use accessible selects on mobile.
   if(!mobile){
    for(const id of [762020500,2614501881]){
     const p=await page.locator('[data-node="'+id+'"]').evaluate(n=>{const p=new DOMPoint(n.cx.baseVal.value,n.cy.baseVal.value).matrixTransform(n.getScreenCTM());return {x:p.x,y:p.y}})
     await page.mouse.click(p.x,p.y)
    }
   }else{await page.selectOption('#rr-custom-start','762020500');await page.selectOption('#rr-custom-finish','2614501881')}
   assert(await page.isEnabled('#rr-custom-drive'));assert.match(await page.textContent('#rr-custom-status'),/0,49 km/)
   if(process.argv[2])await page.screenshot({path:process.argv[2]+'/gizycko-'+(mobile?'phone':'desktop')+'.png'})
   await page.click('#rr-custom-drive')
   await page.waitForURL(/route=custom.*area=gizycko|area=gizycko.*route=custom/)
   await page.locator('#rr-loading').waitFor({state:'hidden',timeout:120000})
   await page.waitForFunction(()=>typeof previous!=='undefined'&&route.custom&&route.city==='Giżycko')
   await page.click('#go')
   await page.waitForFunction(()=>state==='drive',{timeout:30000})
   assert.deepEqual(errors,[])
   console.log(mobile?'mobile':'desktop','Giżycko route loaded, regional pan/zoom, supported limits, no request/page errors; menu JS',bytes)
   await page.close()
  }
 }finally{await site.close();await browser.close()}
}
test()
