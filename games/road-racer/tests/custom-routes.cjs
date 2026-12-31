const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {localGameServer}=require('./local-test-server.cjs')
const R=require('../custom-routes.js'),T=require('../vendor/three.min.js')
const graph=JSON.parse(fs.readFileSync(__dirname+'/../road-graph.js','utf8').replace(/^const RR_OSM_GRAPH = /,'').replace(/;\s*$/,''))
const {nodes,adj}=R.index(graph)
const examples=[[1850364805,1850364965],[1850364965,1850364805],[1682532551,11827449458],[3336962901,4632483688]]
for(const [a,b] of examples){
 const r=R.build(graph,a,b,T);assert(r.ok,r.reason);assert.equal(r.ids[0],a);assert.equal(r.ids.at(-1),b)
 assert(r.length>=R.MIN&&r.length<=R.MAX)
 for(let i=1;i<r.ids.length;i++)assert(adj.get(r.ids[i-1]).some(e=>e.to===r.ids[i]))
}
assert(!R.build(graph,1850364805,5881202637,T).ok)
assert(!R.build(graph,1,2,T).ok)
const synthetic={nodes:[[1,1,22.29,54.29],[2,1,22.29,54.295]],ways:[{id:1,version:1,direction:1,segments:[[1,2]]}]}
assert(R.route(synthetic,1,2).ok);assert(!R.route(synthetic,2,1).ok)
async function test(){
 const browser=await chromium.launch({...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:process.env.CI?{}:{channel:'chrome'}),args:['--enable-unsafe-swiftshader']})
 const site=await localGameServer()
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  await site.restrict(page)
  await page.addInitScript(()=>localStorage.setItem('rr-assist','1'))
  const errors=[],requests=[]
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()))
  const url=site.url
  await page.goto(url+'?route=gizycko');await page.waitForFunction(()=>typeof previous!=='undefined'&&previous==='menu')
  await page.click('#tab-routes');await page.click('#route-map-open');await page.selectOption('#rr-area','goldap');await page.waitForFunction(()=>!document.querySelector('#rr-custom-start').disabled)
  assert(await page.locator('#rr-custom-panel').isVisible())
  assert(!await page.locator('#rr-custom-drive').isEnabled())
  async function clickNode(id){
   const circle=page.locator('#rr-custom-map [data-node="'+id+'"]')
   await circle.scrollIntoViewIfNeeded()
   const b=await circle.boundingBox();await page.mouse.click(b.x+b.width/2,b.y+b.height/2)
  }
  await clickNode(examples[2][0]);assert.equal(await page.locator('#rr-custom-start').inputValue(),String(examples[2][0]))
  await page.waitForFunction(()=>document.querySelector('#rr-custom-available').textContent.includes('dostępnych met'))
  assert.equal(await page.locator('#rr-custom-map [data-node="'+examples[2][1]+'"]').getAttribute('fill'),'#b6d59f')
  await clickNode(examples[2][1]);assert.equal(await page.locator('#rr-custom-finish').inputValue(),String(examples[2][1]))
  assert(await page.locator('#rr-custom-drive').isEnabled())
  assert((await page.locator('#rr-custom-status').textContent()).includes('1,47 km'))
  if(process.argv[2])await page.screenshot({path:process.argv[2]+'/custom-route-desktop.png'})
  await page.click('#rr-custom-drive')
  await page.waitForFunction(()=>typeof previous!=='undefined'&&route.custom&&previous==='menu')
  assert.equal(await page.evaluate(()=>route.start),examples[2][0])
  assert.equal(await page.evaluate(()=>route.finish),examples[2][1])
  assert.equal(await page.locator('#xp-goal').textContent(),'Trasa własna · rekord lokalny, bez XP')
  let results=[]
  for(const [a,b] of examples){
   if(!await page.evaluate(([a,b])=>route.start===a&&route.finish===b,[a,b])){
    await page.goto(url+'?route=custom&start='+a+'&finish='+b)
    await page.waitForFunction(()=>typeof previous!=='undefined'&&route.custom&&previous==='menu')
   }
   await page.click('#go')
   const result=await page.evaluate(()=>{
    let drift=0,mapError=0,maxCameraX=0
    x=1;keys.add('KeyW')
    for(let i=0;i<18000&&state==='drive';i++){
     step(.01);drift=Math.max(drift,Math.abs(x-1))
     if(i%300===0){draw();maxCameraX=Math.max(maxCameraX,Math.abs(car.position.clone().project(camera).x))}
    }
    return {start:route.start,finish:route.finish,lengthM,s,state,best,t,drift,maxCameraX,record:localStorage.getItem(route.recordKey),wayCount:route.ways.length}
   })
   assert.equal(result.state,'finish');assert.equal(result.s,result.lengthM);assert.equal(result.drift,0)
   assert(result.maxCameraX<.5);assert.equal(Number(result.record),result.best)
   assert.equal(result.start,a);assert.equal(result.finish,b)
   results.push(result)
  }
  assert.equal(new Set(results.map(r=>r.record)).size,4)
  // Reopen the last custom pair; pause preserves state if route change cancelled.
  await page.click('#go');await page.keyboard.down('w');await page.waitForFunction(()=>v>2);await page.keyboard.up('w')
  await page.keyboard.press('Escape')
  const paused=await page.evaluate(()=>({s,t,v,state,route:route.start}))
  await page.click('#tab-routes');await page.click('#route-map-open');await page.waitForFunction(()=>!document.querySelector('#rr-custom-start').disabled)
  assert.equal(await page.locator('#rr-custom-start').inputValue(),String(examples.at(-1)[0]))
  await page.click('#rr-custom-clear')
  await page.selectOption('#rr-custom-start',String(examples[0][0]))
  await page.selectOption('#rr-custom-finish',String(examples[0][1]))
  page.once('dialog',d=>d.dismiss());await page.click('#rr-custom-drive')
  assert.deepEqual(await page.evaluate(()=>({s,t,v,state,route:route.start})),paused)
  assert(await page.locator('#route-map-picker').isVisible())
  await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>state),'pause')
  await page.setViewportSize({width:390,height:844});await page.click('#tab-routes');await page.click('#route-map-open');await page.waitForFunction(()=>!document.querySelector('#rr-custom-start').disabled)
  if(process.argv[2])await page.screenshot({path:process.argv[2]+'/custom-route-mobile.png'})
  await page.click('#rr-custom-clear')
  await page.selectOption('#rr-custom-start',String(examples[0][0]))
  await page.selectOption('#rr-custom-finish','5881202637')
  assert(!await page.locator('#rr-custom-drive').isEnabled())
  await page.selectOption('#rr-custom-finish',String(examples[0][1]))
  assert(await page.locator('#rr-custom-drive').isEnabled())
  page.once('dialog',d=>d.accept());await page.click('#rr-custom-drive')
  await page.waitForFunction(()=>typeof previous!=='undefined'&&route.custom&&route.start===1850364805&&previous==='menu')
  assert.equal(await page.evaluate(()=>s),0)
  assert.equal(await page.evaluate(()=>Number(localStorage.getItem(route.recordKey))),results[0].best)
  // Malformed custom URLs safely fall back to Giżycko rather than corrupting state.
  await page.goto(url+'?route=custom&start=1&finish=2')
  await page.waitForFunction(()=>typeof previous!=='undefined'&&previous==='menu')
  assert.equal(await page.evaluate(()=>route.id),'gizycko')
  await page.click('#tab-routes');await page.selectOption('#route-select','goldap')
  await page.waitForFunction(()=>typeof previous!=='undefined'&&route.id==='goldap'&&previous==='menu')
  assert.deepEqual(errors,[]);assert(requests.every(u=>u.startsWith(site.origin+'/')||u.startsWith('data:')))
  console.log(results.map(({start,finish,lengthM,wayCount,best,drift})=>({start,finish,lengthM,wayCount,best,drift})))
  console.log('Actual start/finish map clicking, four completed custom races, bidirectional and multi-road routes, local saves, safe pause, mobile and invalid input OK')
 }finally{await browser.close();await site.close()}
}
test()
