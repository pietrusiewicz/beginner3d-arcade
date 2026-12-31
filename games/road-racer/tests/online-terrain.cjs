// Usage: node tests/online-terrain.cjs OUTPUT_DIRECTORY (see terrain-credits.html).
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const {localGameServer}=require('./local-test-server.cjs')
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const out=path.resolve(process.argv[2]),gateway=process.env.RR_SIMULATE_GATEWAY504==='1'
function choose(file){
 const {bounds:b,elements}=JSON.parse(fs.readFileSync(path.join(out,file+'.json')))
 const nodes=new Map(elements.filter(e=>e.type==='node').map(n=>[n.id,n]))
 const ways=elements.filter(e=>e.type==='way'&&(e.tags?.highway||e.tags?.building))
  .map(({id,nodes:ids,tags})=>({type:'way',id,nodes:ids,tags,geometry:ids.map(i=>({lat:nodes.get(i).lat,lon:nodes.get(i).lon}))}))
 function extract([s,w,n,e]){
  const inside=p=>p.lat>=s&&p.lat<=n&&p.lon>=w&&p.lon<=e
  return [...ways.filter(a=>a.geometry.some(inside)),...[...nodes.values()].filter(p=>p.tags&&inside(p))]
 }
 const ctx=vm.createContext({window:null,addEventListener(){},T:{MathUtils:{clamp:(x,a,b)=>Math.max(a,Math.min(x,b))}}});ctx.window=ctx
 for(const f of ['global-routes','global-areas','free-drive','stream-rolling-controller'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f+'.js'),'utf8'),ctx)
 let best
 for(let i=2;i<=8;i++)for(let j=3;j<=7;j++){
  const center=[b.minlon+i*(b.maxlon-b.minlon)/10,b.minlat+j*(b.maxlat-b.minlat)/10].map(v=>+v.toFixed(5))
  try{
   const first=ctx.GlobalAreas.build(extract(ctx.GlobalAreas.bounds(center)),center)
   const [, ,lon,lat]=first.graph.nodes[0];Object.assign(ctx,{lon,lat})
   const net=ctx.freeNetwork(first.graph),e=net.spawn
   const p={x:e.u.x+e.dx*Math.max(0,e.len-38),z:e.u.z+e.dz*Math.max(0,e.len-38),yaw:net.heading,speed:5}
   const target=ctx.OnlineRollingController.candidate(p,net,[first]);if(!target)continue
   const adj=ctx.GlobalAreas.build(extract(ctx.GlobalAreas.bounds(target.center)),target.center,new Set(first.graph.nodes.map(v=>v[0])))
   const keys=new Set(first.graph.ways.flatMap(w=>w.segments.map(e=>e.join())))
   if(!adj.graph.ways.some(w=>w.segments.some(e=>e.includes(target.id)&&!keys.has(e.join()))))continue
   const score=100*Math.abs(e.dz)+Math.min(e.len,50)-.4*first.map.blocks.length
   if(!best||best.score<score)best={score,center,extract}
  }catch(e){if(e.name!=='Error')throw e}
 }
 assert(best,'no eligible pair '+file);return best
}
async function main(){
 const site=await localGameServer(),browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 const cached=new Map()
 try{
  for(const name of ['inn','low']){
   const {center,extract}=choose(name)
   for(const mobile of [false,true]){
    const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile})
    p.setDefaultTimeout(16000)
    const errors=[],tiles=[]
    p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
    p.on('console',m=>{if(m.type()==='error'&&!unavailable&&!(gateway&&/504/.test(m.text())))errors.push(m.text().slice(0,320))})
    let queries=0,unavailable=false
    await p.route('**/*',async r=>{
     const req=r.request(),url=req.url()
     if(url.startsWith(site.origin+'/'))return r.continue()
     if(url.startsWith('https://tile.openstreetmap.org/'))return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>'})
     if(url.startsWith('https://overpass.private.coffee/')){
      const q=new URLSearchParams(req.postData()).get('data')
      const box=q.match(/way\(([-.\d,]+)\)/)[1].split(',').map(Number)
      queries++
      if(gateway&&queries===2)return r.fulfill({status:504,headers:{'Access-Control-Allow-Origin':'*'}})
      return r.fulfill({json:{elements:extract(box)},headers:{'Access-Control-Allow-Origin':'*'}})
     }
     if(url.startsWith('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/')){
      tiles.push(url)
      if(unavailable)return r.fulfill({status:503,headers:{'Access-Control-Allow-Origin':'*'}})
      if(cached.has(url))return r.fulfill({body:cached.get(url),contentType:'image/png',headers:{'Access-Control-Allow-Origin':'*'}})
      const file=path.join(out,url.split('/').slice(-3).join('-'))
      const response=fs.existsSync(file)?null:await r.fetch()
      const bytes=response?await response.body():fs.readFileSync(file)
      if(response){assert(response.ok());assert.equal(response.headers()['content-type'],'image/png');assert.equal(response.headers()['access-control-allow-origin'],'*');fs.writeFileSync(file,bytes)}
      cached.set(url,bytes)
      return r.fulfill({body:bytes,contentType:'image/png',headers:{'Access-Control-Allow-Origin':'*'}})
     }
     errors.push(url);return r.abort()
    })
    const click=selector=>mobile?p.tap(selector):p.click(selector)
    await p.goto(site.url);await p.locator('#rr-loading').waitFor({state:'hidden'})
    assert.equal(tiles.length,0)
    await click('#tab-free');await click('#rr-open-online-area');await click('#rr-area-advanced summary')
    await p.fill('#rr-global-start',center.slice().reverse().join(', '))
    await click('#rr-global-rolling-opt');await p.selectOption('#rr-prepared-coverage','1');await click('#rr-global-area-generate')
    await p.waitForFunction(()=>!document.querySelector('#rr-global-area-drive').disabled)
    assert.equal(tiles.length,4)
    const start=Date.now()
    await click('#rr-global-area-drive');await p.waitForURL(/free=online/)
    await p.waitForFunction(()=>typeof previous!=='undefined'&&previous==='menu')
    console.log(name,mobile,center,'load',Date.now()-start,tiles.length,await p.evaluate(()=>window.driveDEM&&[driveDEM.min,driveDEM.max,driveDEM.datum,driveDEM.metresPerPixel]))
    assert.equal(tiles.length,4)
    assert(await p.evaluate(()=>!!window.driveDEM))
    await click(mobile?'#touch-mode':'#keyboard');await click('#go');await p.waitForFunction(()=>state==='drive')
    const tag=path.join(out,name+(mobile?'-mobile':'-desktop'))
    await p.screenshot({path:tag+'.png'})
    const result=await p.evaluate(async(gateway)=>{
     const p=roam.pose,grid=driveDEM.grid
     const raw=Date.now;Date.now=()=>raw()+11000
     const old=roam.net
     const before=[p.x,p.z,grid.sample(p.x,p.z)]
     OnlineRollingController.tick({...p,speed:5},old,roam.extend)
     if(gateway){
      for(let i=0;i<120&&!document.querySelector('#rr-stream-status')?.textContent.includes('HTTP 504');i++)await new Promise(r=>setTimeout(r,40))
      if(old!==roam.net||!document.querySelector('#rr-stream-status')?.textContent.includes('HTTP 504'))throw Error('Missing 504 state')
      Date.now=()=>raw()+39000;OnlineRollingController.tick({...p,speed:0,end:true},old,roam.extend)
      if(old!==roam.net||!document.querySelector('#rr-stream-status')?.textContent.includes('HTTP 504'))throw Error('Retry too soon')
      Date.now=()=>raw()+45000;OnlineRollingController.tick({...p,speed:0,end:true},old,roam.extend)
     }
     for(let i=0;i<120&&old===roam.net;i++)await new Promise(r=>setTimeout(r,40))
     Date.now=raw
     const after=[p.x,p.z,driveDEM.grid.sample(p.x,p.z)]
     return {before,after,added:roam.net.roads.size-old.roads.size,notice:document.querySelector('#rr-stream-status')?.textContent}
    },gateway)
    console.log(result);assert(result.added>0);assert.deepEqual(result.before,result.after)
    const cdp=mobile?await p.context().newCDPSession(p):null
    if(mobile){
     const b=await p.locator('[data-key="KeyW"]').boundingBox()
     await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]})
    }else await p.keyboard.down('w')
    await p.waitForFunction(()=>roam.pose.speed>3)
    const stats=await p.evaluate(async()=>{
     let gap=0,clear=Infinity,min=Infinity,max=-Infinity
     const g=driveDEM.grid,ray=new THREE.Raycaster(),road=scene.children.find(m=>m.name==='online-road')
     const frames=[]
     let last=performance.now(),meshGap=0
     for(let i=0;i<40;i++){
      await new Promise(requestAnimationFrame)
      const now=performance.now();frames.push(now-last);last=now
      const {x,y,z}=car.position
      ray.set(new THREE.Vector3(x,y+5,z),new THREE.Vector3(0,-1,0))
      const hits=ray.intersectObject(road,false)
      if(!hits.length)throw Error('Missing road under car')
      meshGap=Math.max(meshGap,Math.abs(y-hits[0].point.y))
      gap=Math.max(gap,Math.abs(y-g.sample(x,z)))
      clear=Math.min(clear,camera.position.y-g.sample(camera.position.x,camera.position.z))
      min=Math.min(min,y);max=Math.max(max,y)
     }
     return {gap,meshGap,clear,min,max,speed:roam.pose.speed,p95:frames.sort((a,b)=>a-b)[37]}
    })
    if(mobile)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    else await p.keyboard.up('w')
    await p.screenshot({path:tag+'-drive.png'})
    console.log(stats);assert(stats.meshGap<.002&&stats.gap<.001&&stats.clear>1&&stats.max>stats.min)
    assert.equal(queries,gateway?3:2);assert.equal(tiles.length,4);assert.deepEqual(errors,[])
    await click('#free-turn')
    await p.waitForFunction(()=>!roam.pose.turn&&roam.pose.speed===0)
    await p.waitForTimeout(700)
    await p.screenshot({path:tag+'-reverse.png'})
    if(!mobile&&name==='low'){
     unavailable=true
     await p.reload();await p.waitForFunction(()=>typeof previous!=='undefined'&&previous==='menu')
     assert(await p.evaluate(()=>driveDEM===null&&document.querySelector('footer').textContent.includes('Brak DEM')))
     await click('#go');await p.waitForFunction(()=>state==='drive')
     console.log('Unavailable DEM: playable flat fallback')
    }
    assert.deepEqual(errors,[])
    await p.close()
   }
  }
 }finally{await browser.close();await site.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
