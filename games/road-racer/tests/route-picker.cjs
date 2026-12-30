const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
async function test(){
 const browser=await chromium.launch({...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:process.env.CI?{}:{channel:'chrome'}),args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  await page.addInitScript(()=>localStorage.setItem('rr-assist','1'))
  const errors=[],requests=[]
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()))
  await page.goto(pathToFileURL(__dirname+'/../index.html').href)
  await page.waitForFunction(()=>typeof previous!=='undefined'&&previous==='menu')
  await page.evaluate(()=>localStorage.setItem('rr-02-goldap','40.25'))
  const open=async()=>{await page.click('#tab-routes');await page.click('#route-map-open');await page.click('#rr-preset-tab')}
  const marker=id=>page.locator('.rr-city-marker[data-route="'+id+'"]')
  const dialog=page.locator('#route-map-picker')
  await open();assert(await dialog.isVisible())
  const pos=await page.evaluate(()=>Object.fromEntries([...document.querySelectorAll('.rr-city-marker')].map(e=>[e.dataset.route,{x:parseFloat(e.style.left),y:parseFloat(e.style.top)}])))
  assert(pos.gizycko.x<pos.goldap.x&&pos.goldap.x<pos.olecko.x)
  assert(pos.goldap.y<pos.gizycko.y&&pos.goldap.y<pos.olecko.y)
  const paths=[]
  for(const [id,km] of [['gizycko','1,43 km'],['goldap','1,14 km'],['wegorzewo','22,50 km'],['olecko','0,76 km']]){
   await marker(id).focus();await page.keyboard.press('Enter')
   assert(await dialog.isVisible())
   assert.equal(await marker(id).getAttribute('aria-pressed'),'true')
   assert((await page.locator('#route-map-stats').textContent()).includes(km))
   paths.push(await page.locator('#route-map-line').getAttribute('d'))
   if(id==='goldap')assert((await page.locator('#route-map-stats').textContent()).includes('0:40.25'))
   if(id==='goldap'&&process.argv[2])await page.screenshot({path:process.argv[2]+'/route-picker-desktop.png'})
  }
  assert.equal(new Set(paths).size,4)
  // Preview is independent, route only changes when applying.
  assert.equal(await page.evaluate(()=>route.id),'gizycko')
  await page.click('#route-map-apply')
  await page.waitForFunction(()=>typeof previous!=='undefined'&&route.id==='olecko'&&previous==='menu')
  assert.equal(await page.locator('#route-select').inputValue(),'olecko')
  // During active driving, the route picker and its opener are hidden.
  await page.click('#go');await page.keyboard.down('w');await page.waitForFunction(()=>v>2);await page.keyboard.up('w')
  assert(!await page.locator('#route-map-open').isVisible())
  await page.keyboard.press('Escape')
  const current=await page.evaluate(()=>({s,t,v,state,route:route.id}))
  await open();await marker('goldap').click()
  // Escape closes the picker but does NOT resume driving.
  await page.keyboard.press('Escape')
  assert(!await dialog.isVisible());assert.deepEqual(await page.evaluate(()=>({s,t,v,state,route:route.id})),current)
  await open();await marker('goldap').click()
  page.once('dialog',d=>d.dismiss())
  await page.click('#route-map-apply')
  assert(await dialog.isVisible());assert.deepEqual(await page.evaluate(()=>({s,t,v,state,route:route.id})),current)
  page.once('dialog',d=>d.accept())
  await page.click('#route-map-apply')
  await page.waitForFunction(()=>typeof previous!=='undefined'&&route.id==='goldap'&&previous==='menu')
  assert(await page.evaluate(()=>s===0&&t===0&&v===0))
  assert.equal(await page.evaluate(()=>best),40.25)
  await page.setViewportSize({width:390,height:844});await open();await marker('gizycko').click()
  if(process.argv[2])await page.screenshot({path:process.argv[2]+'/route-picker-mobile.png'})
  assert(await dialog.isVisible())
  await page.locator('#route-map-apply').scrollIntoViewIfNeeded()
  await page.click('#route-map-apply')
  await page.waitForFunction(()=>typeof previous!=='undefined'&&route.id==='gizycko'&&previous==='menu')
  // The original dropdown is still functional.
  await page.click('#tab-routes');await page.selectOption('#route-select','goldap')
  await page.waitForFunction(()=>typeof previous!=='undefined'&&route.id==='goldap'&&previous==='menu')
  assert.deepEqual(errors,[])
  assert(requests.every(u=>u.startsWith('file:')||u.startsWith('data:')))
  console.log('Offline map, precise geographic ordering, distinct route shapes, keyboard, mobile, cancellation, route records and dropdown fallback OK')
 }finally{await browser.close()}
}
test()
