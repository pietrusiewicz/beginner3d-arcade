const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const http=require('node:http'),fs=require('node:fs/promises'),path=require('node:path')
const root=path.resolve(__dirname,'..')
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'}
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
  for(const mobile of [false,true]){
   const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},hasTouch:mobile,isMobile:mobile})
   const errors=[],bad=[]
   page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)bad.push(r.url()+' '+r.status())})
   await page.route('**/*',r=>r.request().url().startsWith(url+'/')||r.request().url().startsWith('data:')?r.continue():r.abort())
   await page.addInitScript(()=>localStorage.setItem('rr-assist','1'))
   const shots=process.argv[2]
   const verify=async(name,xp)=>{
    const bar=page.locator('.arcade-game-header');assert(await bar.isVisible())
    const layout=await bar.evaluate((bar)=>{
     const rect=e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}}
     return {bar:rect(bar),back:rect(bar.querySelector('.arcade-back')),title:rect(bar.querySelector('.arcade-game-title')),xp:bar.querySelector('.xp-badge')?rect(bar.querySelector('.xp-badge')):null,bg:getComputedStyle(bar).backgroundColor,titleColor:getComputedStyle(bar.querySelector('.arcade-game-title')).color,link:bar.querySelector('.arcade-back').href,width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth}
    })
    assert.equal(layout.bar.height,mobile?54:60)
    assert.equal(layout.bg,'rgb(27, 43, 35)');assert.equal(layout.titleColor,'rgb(244, 236, 218)')
    assert.equal(layout.link,url+'/');assert(!layout.overflow)
    assert(layout.back.right<=layout.title.left&&(!layout.xp||layout.title.right<=layout.xp.left))
    assert(Math.abs((layout.title.left+layout.title.right)/2-layout.width/2)<1)
    assert.equal(!!layout.xp,xp)
    if(xp)assert.match(await page.textContent('#arcade-xp'),/^\d+ XP$/)
    if(shots)await page.screenshot({path:shots+'/'+name+'-header-'+(mobile?'phone':'desktop')+'.png'})
    console.log(name,mobile?'phone':'desktop',layout.bar.height,layout.bg,'XP',xp)
    return layout
   }
   await page.goto(url+'/games/road-racer/');await page.locator('#rr-loading').waitFor({state:'hidden',timeout:120000})
   const rr=await verify('road-racer',true)
   assert((await page.locator('aside').boundingBox()).y>=rr.bar.bottom)
   await page.click('#go');await page.waitForFunction(()=>typeof previous!=='undefined'&&previous==='menu')
   await page.click('#go');assert(!await page.locator('#arcade-header').isVisible());assert(await page.locator('#race-hud').isVisible())
   await page.click('#pause');await page.locator('#arcade-header').waitFor({state:'visible'})
   await page.click('[data-arcade-back]');await page.waitForURL(url+'/')
   await page.goto(url+'/games/goal-atlas/');await page.waitForURL('**/games/goal-atlas/career.html')
   await page.locator('#career-setup').waitFor({state:'visible'})
   await page.selectOption('#career-club','talsi');await page.click('#start-career')
   await verify('goal-atlas',true)
   await page.click('#tab-player');assert(await page.locator('#my-player').isVisible())
   await page.click('#record-training');assert.equal(await page.textContent('#arcade-xp'),'2 XP')
   await page.click('#tab-hub');assert(await page.locator('#hub').isVisible())
   await page.click('[data-arcade-back]');await page.waitForURL(url+'/')
   await page.goto(url+'/games/goal-atlas/?mode=maze')
   const maze=await verify('goal-atlas-legacy',true)
   assert((await page.locator('#main-menu>.panel').boundingBox()).y>=maze.bar.bottom)
   assert.equal(await page.textContent('#arcade-xp'),'2 XP')
   await page.locator('#maze-options summary').click();await page.click('[data-action="start"]')
   assert(await page.locator('#game-screen').isVisible());assert(!await page.locator('#arcade-header').isVisible())
   await page.click('#hud-quit')
   await page.locator('#arcade-header').waitFor({state:'visible'})
   await page.click('[data-arcade-back]');await page.waitForURL(url+'/')
   await page.goto(url+'/games/holiday-trip/');const ht=await verify('holiday-trip',false)
   await page.click('#depart');await page.getByRole('button',{name:'Pomiń podróż',exact:true}).click();await page.locator('#play').waitFor({state:'visible'})
   const scene=await page.locator('#play').boundingBox()
   assert(Math.abs(scene.y-ht.bar.bottom)<1)
   await page.getByRole('button',{name:'Zwiedzam',exact:true}).click();await page.click('#camera-mode');await page.waitForFunction(()=>document.querySelector('#world').dataset.camera==='fpp');assert(await page.locator('#world canvas').isVisible())
   assert(await page.locator('#arcade-header').isVisible())
   await page.click('[data-arcade-back]');await page.waitForURL(url+'/')
   // Integrated airport is a real separate FPP world; retain header and full controls.
   await page.goto(url+'/games/holiday-trip/')
   await page.click('[data-kind="plane"]');await page.click('#depart')
   await page.getByRole('button',{name:'Zaczynam',exact:true}).click()
   await page.waitForFunction(()=>document.querySelector('#world').dataset.stage==='departure'&&document.querySelector('#world').dataset.camera==='fpp')
   const airport=await verify('holiday-airport',false)
   assert(Math.abs((await page.locator('#play').boundingBox()).y-airport.bar.bottom)<1)
   assert(await page.locator('#world canvas').isVisible());assert(await page.locator('#airport-skip').isVisible())
   await page.click('#camera-mode');await page.waitForFunction(()=>document.querySelector('#world').dataset.camera==='tpp')
   await page.click('#camera-mode');await page.waitForFunction(()=>document.querySelector('#world').dataset.camera==='fpp')
   await page.click('[data-arcade-back]');await page.waitForURL(url+'/')
   assert.deepEqual(errors,[]);assert.deepEqual(bad,[])
   await page.close()
  }
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve))}
}
test().catch(e=>{console.error(e);process.exitCode=1})
