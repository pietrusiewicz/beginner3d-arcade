const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {localGameServer}=require('./local-test-server.cjs')
const fs=require('node:fs'),path=require('node:path')
function restrictions(){
 const graph=require('../mazury-graph.js'),router=require('../custom-routes.js')
 // Isolate relation 10992162 so the real alternate path cannot bypass the turn.
 const ways=graph.ways.filter(w=>[791354451,763005868].includes(w.id))
 const ids=new Set(ways.flatMap(w=>w.segments.flat()))
 const junction={...graph,ways,nodes:graph.nodes.filter(n=>ids.has(n[0]))}
 const from=1725833730,to=7129983842
 assert.match(router.route(junction,from,to).reason,/Nie ma przejezdnego/)
 // The same 30 m path exists when ignoring the restriction, below the race minimum.
 assert.match(router.route({...junction,restrictions:[]},from,to).reason,/Za krótka/)
 assert(!router.index(graph).adj.get(to).some(e=>e.to===7129983828))
 for(const [a,b] of [[1839795000,4402645122],[12187825571,2794314339],[12187825571,14507195208]]){
  assert(router.route(graph,a,b).distance>24000)
 }
}
async function test(){
 restrictions()
 const browser=await chromium.launch({...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{channel:'chrome'}),args:['--enable-unsafe-swiftshader']})
 const site=await localGameServer()
 try{
  for(const [name,start,finish] of [
   ['desktop','4402645122','1839795000'],
   ['phone','2794314339','12187825571'],
   ['east','14507195208','12187825571']
  ]){
   const mobile=name==='phone'
   const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile})
   await site.restrict(page);const errors=[],requests=[]
   page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});page.on('request',r=>requests.push(new URL(r.url()).pathname))
   await page.addInitScript(()=>localStorage.setItem('rr-assist','1'))
   const cold=Date.now();await page.goto(site.url);await page.locator('#rr-loading').waitFor({state:'hidden',timeout:120000})
   console.log('menu ms',Date.now()-cold)
   const bytes=[...new Set(requests.filter(x=>x.endsWith('.js')))].reduce((s,x)=>s+fs.statSync(path.resolve(__dirname,'../../..','.'+x)).size,0)
   assert(bytes<60000);assert(!requests.some(r=>/graph\.js|regional-map-data\.js|three\.min\.js|world\.js/.test(r)))
   await page.click('#tab-routes');await page.click('#route-map-open');await page.click('#rr-custom-tab')
   await page.waitForFunction(()=>!document.querySelector('#rr-custom-start').disabled)
   assert(!requests.some(r=>r.endsWith('mazury-graph.js')))
   const open=Date.now()
   await page.selectOption('#rr-area','mazury')
   await page.waitForFunction(()=>document.querySelectorAll('#rr-custom-map [data-node]').length>500)
   console.log('graph ms',Date.now()-open)
   const map=page.locator('#rr-custom-map')
   await map.scrollIntoViewIfNeeded()
   const before=await map.getAttribute('viewBox')
   await page.click('#rr-zoom-in')
   await map.focus()
   const zoom=await map.getAttribute('viewBox')
   await page.keyboard.press('ArrowRight')
   assert.notEqual(await map.getAttribute('viewBox'),zoom)
   if(!mobile){
    await pick('9954253883')
    assert.equal(await page.inputValue('#rr-custom-start'),'9954253883')
    await page.selectOption('#rr-custom-start','14507195208')
    await page.selectOption('#rr-custom-finish','6458998511')
    assert(await page.isEnabled('#rr-custom-drive')) // branch to Kruklanki
    await page.click('#rr-custom-clear')
   }
   await page.click('#rr-zoom-reset')
   assert.equal(await map.getAttribute('viewBox'),before)
   async function pick(id){
    await map.scrollIntoViewIfNeeded()
    const [x,y]=await map.locator('[data-node="'+id+'"]').evaluate(dot=>{
     const p=new DOMPoint(dot.cx.baseVal.value,dot.cy.baseVal.value).matrixTransform(dot.getScreenCTM())
     return [p.x,p.y]
    })
    await (mobile?page.touchscreen.tap(x,y):page.mouse.click(x,y))
   }
   if(name==='east'){
    await page.selectOption('#rr-custom-start',start)
    await page.selectOption('#rr-custom-finish',finish)
   }else{
    await pick(start);await pick(finish)
   }
   console.log(await page.inputValue('#rr-custom-start'),await page.inputValue('#rr-custom-finish'),await page.textContent('#rr-custom-status'))
   assert.equal(await page.inputValue('#rr-custom-start'),start)
   assert.equal(await page.inputValue('#rr-custom-finish'),finish)
   assert(await page.isEnabled('#rr-custom-drive'))
   assert((await page.locator('#rr-custom-line').getAttribute('d')).length>4000)
   if(process.argv[2])await page.screenshot({path:process.argv[2]+'/mazury-map-'+name+'.png'})
   const at=Date.now();await page.click('#rr-custom-drive')
   await page.waitForURL(/area=mazury/)
   await page.locator('#rr-loading').waitFor({state:'hidden',timeout:120000})
   await page.waitForFunction(()=>typeof previous!=='undefined'&&route.custom&&route.regional)
   const result=await page.evaluate(()=>({lengthM,ctx:!!mapOSM.road.length,relief:!!relief,start:route.start,finish:route.finish,meshes:clusters.length}))
   assert.equal(String(result.start),start);assert.equal(String(result.finish),finish)
   assert(result.lengthM>30000&&result.ctx&&!result.relief)
   console.log(mobile?'mobile':'desktop','load ms',Date.now()-at,'initial JS bytes',bytes,result)
   await page.click('#go')
   await page.evaluate(()=>{step(countdown);t=1;v=0;draw()})
   if(process.argv[2])await page.screenshot({path:process.argv[2]+'/mazury-start-'+name+'.png'})
   console.log('frame ms',await page.evaluate(async()=>{
    keys.add('KeyW')
    const times=[]
    let prev=performance.now()
    for(let i=0;i<100;i++){
     await new Promise(requestAnimationFrame)
     const now=performance.now()
     if(i>=10)times.push(now-prev)
     prev=now
    }
    times.sort((a,b)=>a-b)
    return [times[45],times[85],times.at(-1)]
   }))
   if(name==='east'){
    await page.evaluate(()=>{
     const [, ,x,y]=route.points.find(n=>n[0]===2630757114)
     const px=(x-lon)*111195*Math.cos(lat*Math.PI/180),pz=(lat-y)*111195
     const junction=samples.findIndex(o=>Math.hypot(o.p.x-px,o.p.z-pz)<1)-40
     if(junction<0)throw Error('Missing DW655 junction')
     while(state==='drive'&&s<junction-22)step(.01)
     keys.clear();v=0;draw()
    })
    if(process.argv[2])await page.screenshot({path:process.argv[2]+'/mazury-turn.png'})
   }
   const run=await page.evaluate(()=>{
    keys.add('KeyW');let mid=false
    for(let i=0;i<155000&&state==='drive';i++){
     step(.01)
     if(!mid&&s>=lengthM/2){draw();mid=true;break}
    }
    return {mid,s,state,condition,groundGap:camera.position.y}
   })
   assert(run.mid&&run.s>10000&&run.state==='drive'&&run.groundGap>0)
   if(process.argv[2])await page.screenshot({path:process.argv[2]+'/mazury-mid-'+name+'.png'})
   const end=await page.evaluate(()=>{
    for(let i=0;i<155000&&state==='drive';i++)step(.01)
    draw();keys.clear();return {s,lengthM,state,t,condition}
   })
   assert.equal(end.state,'finish');assert.equal(end.s,end.lengthM);assert.deepEqual(errors,[])
   console.log(mobile?'mobile':'desktop','production step simulation completed',end,'midpoint',run)
   if(process.argv[2])await page.screenshot({path:process.argv[2]+'/mazury-finish-'+name+'.png'})
   await page.close()
  }
 }finally{await site.close();await browser.close()}
}
test()
