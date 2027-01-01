const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {localGameServer}=require('./local-test-server.cjs')
async function run(){
 const site=await localGameServer()
 const b=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE,args:['--enable-unsafe-swiftshader']})
 try{
 for(const mobile of [false,true]){
  const ctx=await b.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile})
  const p=await ctx.newPage()
  p.setDefaultTimeout(30000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  ctx.on('request',r=>{if(!r.url().startsWith(site.origin+'/'))errors.push(r.url())})
  const tap=s=>mobile?p.tap(s):p.click(s)
  async function settings(){
   await p.goto(site.url)
   await tap('#tab-settings');await tap('#rr-map-storage')
   await p.waitForSelector('#rr-offline-list .rr-offline-row')
   assert.equal(await p.locator('#rr-offline-list .rr-offline-row').count(),6)
  }
  try{
   await settings()
   for(const title of ['Elbląg','Giżycko','Węgorzewo','Lipawa','Kłajpeda','Interlaken']){
    const row='#rr-offline-list .rr-offline-row:has-text("'+title+'")'
    await tap(row+' button:text("Pobierz region")')
    await p.waitForSelector(row+' button:text("Graj offline")')
    await p.waitForFunction(()=>navigator.serviceWorker.controller!==null)
    await ctx.setOffline(true)
    await tap(row+' button:text("Graj offline")')
    await p.waitForURL(/pack=/)
    await p.waitForFunction(()=>typeof roam!=='undefined'&&!!roam)
    if(await p.evaluate(()=>state!=='drive'))await tap('#go')
    await p.waitForFunction(()=>state==='drive')
    console.log(mobile,title,await p.evaluate(()=>[freeGraph.city,roam.net.roads.size]))
    await p.screenshot({path:title+'-'+mobile+'.png'})
    await ctx.setOffline(false)
    await settings()
    await tap(row+' button:text("Usuń region")')
    await p.waitForSelector(row+' button:text("Pobierz region")')
   }
  }catch(e){console.error((await p.locator('body').innerText()).slice(-1000));throw e}
  assert.deepEqual(errors,[])
  await ctx.close()
 }
 }finally{await b.close();await site.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
