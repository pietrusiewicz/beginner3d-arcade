const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const http=require('node:http')
const fs=require('node:fs/promises')
const path=require('node:path')
const root=path.resolve(__dirname,'../../..')
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.jpg':'image/jpeg'}
async function test(){
 const server=http.createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://127.0.0.1'),pathname=decodeURIComponent(url.pathname)
   const file=path.resolve(root,'.'+pathname+(pathname.endsWith('/')?'index.html':''))
   if(!file.startsWith(root+path.sep))throw Error('outside fixture')
   const body=await fs.readFile(file);res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(body)
  }catch{res.writeHead(404);res.end()}
 })
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 const url='http://127.0.0.1:'+server.address().port
 let browser
 try{
  browser=await chromium.launch({...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:process.env.CI?{}:{channel:'chrome'}),args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  await page.addInitScript(()=>localStorage.setItem('rr-assist','1'))
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  await page.goto(url+'/games/road-racer/?route=gizycko')
  await page.waitForFunction(()=>typeof previous!=='undefined'&&previous==='menu')
  await page.evaluate(()=>localStorage.setItem('virsliga-career-v1',JSON.stringify({version:1,competition:'test',highlights:{fixture:'Goal'},results:{fixture:{}},trainingDays:['2026-04-04']})))
  await page.reload();await page.locator('#rr-loading').waitFor({state:'hidden',timeout:120000})
  const checkHeader=async()=>{
   assert(await page.locator('#arcade-header').isVisible())
   assert(await page.locator('#arcade-header a').isVisible())
   assert(!await page.locator('#race-hud').isVisible())
   const [back,center,xp]=await Promise.all(['#arcade-header a','.arcade-center','#arcade-xp'].map(sel=>page.locator(sel).boundingBox()))
   assert(back.x+back.width<=center.x&&center.x+center.width<=xp.x)
  }
  await checkHeader()
  assert.equal(await page.locator('#arcade-xp').textContent(),'17 XP')
  if(process.argv[2])await page.screenshot({path:process.argv[2]+'/arcade-header-desktop.png'})
  await page.click('#go')
  assert(!await page.locator('#arcade-header').isVisible())
  assert(await page.locator('#race-hud').isVisible())
  await page.keyboard.press('Escape')
  await checkHeader()
  await page.click('#go')
  const result=await page.evaluate(()=>{
   keys.add('KeyW');for(let i=0;i<18000&&state==='drive';i++)step(.01)
   return {state,t,best}
  })
  assert.equal(result.state,'finish');assert(result.t<=50);assert.equal(result.best,result.t)
  await checkHeader()
  assert.equal(await page.locator('#arcade-xp').textContent(),'27 XP')
  await page.reload();await page.locator('#rr-loading').waitFor({state:'hidden',timeout:120000})
  assert.equal(await page.locator('#arcade-xp').textContent(),'27 XP')
  // Arcade catalog uses the same local save and XP module.
  await page.click('#arcade-header a')
  await page.waitForURL(url+'/')
  assert.equal(await page.locator('#arcade-xp').textContent(),'27 XP')
  await page.goto(url+'/games/road-racer/?route=goldap')
  await page.waitForFunction(()=>typeof previous!=='undefined'&&previous==='menu')
  assert.equal(await page.locator('#arcade-xp').textContent(),'27 XP')
  for(const size of [{width:390,height:844},{width:320,height:480},{width:844,height:390}]){
   await page.setViewportSize(size);await checkHeader()
   await page.locator('#go').scrollIntoViewIfNeeded()
   assert(await page.locator('#go').isVisible())
  }
  await page.setViewportSize({width:390,height:844})
  if(process.argv[2])await page.screenshot({path:process.argv[2]+'/arcade-header-mobile.png'})
  await page.click('#go')
  assert(!await page.locator('#arcade-header').isVisible());assert(await page.locator('#pause').isVisible())
  await page.click('#pause');await checkHeader()
  assert.deepEqual(errors,[])
  console.log('Road Racer Arcade header (menu/pause/finish, compact mobile), real finish XP, reload and catalog sync OK')
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve))}
}
test()
