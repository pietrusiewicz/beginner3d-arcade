const assert=require('node:assert/strict')
const {chunks}=require('../../../tests/fixtures/online-signs-osm.json')
// Actual recorded road geometry, not an external provider or fabricated route.
async function openWorld(page){
 await page.click('#tab-free')
 assert.equal(await page.locator('[data-free],a[href*="cat=1"]').count(),0)
 await page.route('https://tile.openstreetmap.org/**',r=>r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>'}))
 await page.click('#rr-open-online-area')
 await page.locator('#rr-world-play').waitFor({state:'visible'})
 assert(await page.locator('.rr-map-tabs').isHidden())
 assert(await page.locator('#rr-global-rolling-opt').isChecked())
 assert(!(await page.locator('#rr-global-stream-opt').isChecked()))
 assert(!(await page.locator('#rr-area-advanced').getAttribute('open')))
}
async function launchWorld(page){
 const {center,elements}=chunks['weg-a'];let calls=0
 await page.route('https://overpass.private.coffee/**',r=>{
  calls++;assert.equal(r.request().method(),'POST');assert.match(r.request().postData(),/highway/)
  return r.fulfill({contentType:'application/json',body:JSON.stringify({elements})})
 })
 assert(await page.locator('#rr-world-play').isDisabled());assert(await page.locator('#rr-global-area-generate').isDisabled())
 await page.click('#rr-area-advanced summary');await page.fill('#rr-global-center',center[1]+', '+center[0]);await page.click('#rr-global-jump');await page.click('#rr-area-advanced summary');await page.locator('#rr-global-map').click()
 assert(await page.locator('#rr-world-play').isDisabled());assert.equal(calls,0)
 await page.selectOption('#rr-prepared-coverage','1');await page.click('#rr-global-area-generate');await page.waitForFunction(()=>!document.querySelector('#rr-world-play').disabled);assert.equal(calls,1)
 await page.click('#rr-world-play')
 await page.waitForURL(u=>u.searchParams.get('free')==='online'&&u.searchParams.get('stream')==='2'&&['0','1'].includes(u.searchParams.get('dem'))&&u.searchParams.get('prepared')==='1'&&u.searchParams.get('play')==='1'&&!!u.searchParams.get('global'))
 assert.equal(calls,1)
}
module.exports={openWorld,launchWorld}
