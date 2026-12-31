"use strict";
const {chromium}=require("playwright-core"),assert=require("node:assert/strict"),http=require("node:http"),fs=require("node:fs/promises"),path=require("node:path");
const candidate=path.resolve(__dirname,"../.."),baseline=process.argv[2],out=process.argv[3];
async function serve(root){
 const mime={".html":"text/html",".css":"text/css",".js":"application/javascript",".svg":"image/svg+xml",".png":"image/png"};
 const server=http.createServer(async(req,res)=>{try{
  const pathname=new URL(req.url,"http://127.0.0.1").pathname,file=path.resolve(root,"."+pathname);
  if(!file.startsWith(root+path.sep))throw Error();
  const data=await fs.readFile(file);res.writeHead(200,{"Content-Type":mime[path.extname(file)]||"application/octet-stream"});res.end(data);
 }catch{res.writeHead(404);res.end();}});
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));return {url:"http://127.0.0.1:"+server.address().port+"/games/holiday-trip/index.html",close:()=>new Promise(r=>server.close(r))};
}
async function inspect(browser,site,mobile,label,streamed){
 const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},hasTouch:mobile,isMobile:mobile});
 const errors=[],bad=[];page.on("pageerror",e=>errors.push(e.message));page.on("response",r=>{if(r.status()>=400)bad.push(r.status()+" "+r.url())});
 const shot=async n=>{if(out)await page.screenshot({path:path.join(out,label+"-"+n+".png")})};
 await page.goto(site.url);await page.click("#depart");
 const initial=await page.evaluate(streamed=>{
  const begin=performance.now();document.querySelector("#skip").click();const buildMs=performance.now()-begin;
  function geometry(){let bytes=0,triangles=0,meshes=0;scene.traverse(o=>{if(!o.geometry)return;meshes++;const g=o.geometry;triangles+=(g.index?g.index.count:g.attributes.position.count)/3;for(const a of Object.values(g.attributes))bytes+=a.array.byteLength;if(g.index)bytes+=g.index.array.byteLength});return {bytes,triangles,meshes};}
  return {buildMs,...geometry(),chunks:streamed?mapStream.snapshot():null};
 },streamed);
 assert.equal(await page.locator("#dialog-title").textContent(),"Dzień dobry, podróżniku!");
 if(streamed){assert.equal(initial.chunks.loaded,1);await page.waitForFunction(()=>mapStream.snapshot().queued===0);}
 await page.getByRole("button",{name:"Zwiedzam",exact:true}).click();
 await page.waitForTimeout(200);
 const warm=await page.evaluate(async streamed=>{
  const samples=[];let previous;
  for(let i=0;i<100;i++){const t=await new Promise(requestAnimationFrame);if(previous!==undefined)samples.push(t-previous);previous=t;}
  samples.sort((a,b)=>a-b);
  let bytes=0,triangles=0,meshes=0;scene.traverse(o=>{if(!o.geometry)return;meshes++;const g=o.geometry;triangles+=(g.index?g.index.count:g.attributes.position.count)/3;for(const a of Object.values(g.attributes))bytes+=a.array.byteLength;if(g.index)bytes+=g.index.array.byteLength});
  return {p50:samples[49],p95:samples[94],bytes,triangles,meshes,calls:renderer.info.render.calls,drawTriangles:renderer.info.render.triangles,gpuGeometries:renderer.info.memory.geometries,chunks:streamed?mapStream.snapshot():null};
 },streamed);
 assert.equal(await page.locator("#map-svg").getAttribute("data-roads"),"134");
 assert.equal(await page.locator("#map-svg").getAttribute("data-buildings"),"176");
 await shot("tpp");
 await page.click("#camera-mode");await page.waitForFunction(()=>document.querySelector("#world").dataset.camera==="fpp");await shot("fpp");
 await page.click("#camera-mode");await page.waitForFunction(()=>document.querySelector("#world").dataset.camera==="tpp");
 console.log(label,"initial/warm",JSON.stringify({initial,warm}));
 let transit=null;
 if(streamed){
  // Choose a genuine unobstructed cardinal walk from the real spawn, then
  // cross a tile by holding normal desktop / mobile movement controls.
  const walk=await page.evaluate(()=>{
   const origin=[state.x,state.z],left=HolidayMap.map.bounds[0],top=HolidayMap.map.bounds[2];
   const cell=p=>[Math.floor((p[0]-left)/80),Math.floor((p[1]-top)/80)].join(":");
   let best=null;
   for(const [key,dx,dz] of [["right",1,0],["left",-1,0],["up",0,-1],["down",0,1]]){
    let p=origin;
    for(let i=0;i<100;i++)p=HolidayMap.move(...p,dx*.4,dz*.4);
    if(cell(p)!==cell(origin)){const d=Math.hypot(p[0]-origin[0],p[1]-origin[1]);if(!best||d>best.distance)best={key,origin,cell:cell(origin),distance:d};}
   }
   return best;
  });
  assert(walk,"expected an open path crossing the spawn tile");
  const controls={right:"d",left:"a",up:"w",down:"s"};
  if(mobile){
   const el=page.locator("[data-move="+walk.key+"]"),box=await el.boundingBox(),cdp=await page.context().newCDPSession(page);
   await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2}]});
   await page.waitForFunction(w=>{const [l,,t]=HolidayMap.map.bounds;return [Math.floor((state.x-l)/80),Math.floor((state.z-t)/80)].join(":")!==w.cell;},walk,{timeout:15000});
   await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  }else{
   await page.keyboard.down(controls[walk.key]);await page.waitForFunction(w=>{const [l,,t]=HolidayMap.map.bounds;return [Math.floor((state.x-l)/80),Math.floor((state.z-t)/80)].join(":")!==w.cell;},walk,{timeout:15000});await page.keyboard.up(controls[walk.key]);
  }
  await page.waitForFunction(()=>mapStream.snapshot().queued===0);await shot("walk-boundary");
  // Exercise the real swept collision and streaming hooks at an accelerated
  // walk clock using the same OSM graph as the full quest test. No teleports.
  transit=await page.evaluate(()=>{
   const map=HolidayMap.map,graph=new Map(),add=(a,b)=>{const k=a.join(","),v=b.join(",");if(!graph.has(k))graph.set(k,[]);graph.get(k).push([v,Math.hypot(a[0]-b[0],a[1]-b[1])]);};
   for(const r of map.roads)for(const [a,b] of r.s){add(a,b);add(b,a);}
   const point=k=>k.split(",").map(Number),distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
   const closest=p=>[...graph.keys()].sort((a,b)=>distance(point(a),p)-distance(point(b),p))[0];
   const target=map.points.find(p=>p.id==="photo").p,last=closest(target);
   const costs=new Map([[last,0]]),prior=new Map(),pending=new Set([last]);
   // The closest clipped footway may be disconnected. Pick a reachable
   // nearby road from the destination component, without crossing buildings.
   while(pending.size){const k=[...pending].sort((a,b)=>costs.get(a)-costs.get(b))[0];pending.delete(k);for(const [n,d] of graph.get(k)||[]){const c=costs.get(k)+d;if(c<(costs.get(n)??Infinity)){costs.set(n,c);prior.set(n,k);pending.add(n);}}}
   const origin=[state.x,state.z];
   function clearPath(p){let a=origin;const d=distance(a,p),steps=Math.ceil(d/.35);for(let i=1;i<=steps;i++){const t=i/steps,q=[origin[0]+(p[0]-origin[0])*t,origin[1]+(p[1]-origin[1])*t];if(HolidayMap.blocked(...q))return false;a=q;}return true;}
   const first=[...costs.keys()].sort((a,b)=>distance(point(a),origin)-distance(point(b),origin)).find(k=>clearPath(point(k)));
   if(!first)throw Error("no accessible mapped connected route");
   const route=[first];while(route.at(-1)!==last)route.push(prior.get(route.at(-1)));
   const waypoints=route.map(point);waypoints.push(target);
   const before=mapStream.snapshot();let disposalEvents=0;
   for(const g of scene.children.filter(g=>g.userData.chunk))g.traverse(o=>{if(o.geometry)o.geometry.addEventListener("dispose",()=>disposalEvents++);});
   let travelled=0,steps=0;
   for(const p of waypoints){
    for(let i=0;i<3000;i++){
     const d=distance([state.x,state.z],p);if(d<1.6)break;
     const step=Math.min(.38,d),dx=(p[0]-state.x)*step/d,dz=(p[1]-state.z)*step/d;
     const move=HolidayMap.move(state.x,state.z,dx,dz),m=distance([state.x,state.z],move);
     if(m<.01)throw Error("blocked mapped path "+p);
     [state.x,state.z]=move;travelled+=m;steps++;mapStream.update(state.x,state.z);
    }
   }
   for(let i=0;i<80;i++)mapStream.update(state.x,state.z);
   player.position.set(state.x,0,state.z);
   const after=mapStream.snapshot(),ids=scene.children.filter(g=>g.userData.chunk).map(g=>g.userData.chunk);
   const close=HolidayMapChunks.partition(map).query(state.x,state.z,138).map(c=>c.id);
   return {before,after,disposalEvents,travelled,steps,at:distance([state.x,state.z],target),unique:ids.length===new Set(ids).size&&ids.length===after.loaded,nearCovered:close.every(id=>after.ids.includes(id)),blocked:HolidayMap.blocked(state.x,state.z)};
  });
  assert(transit.travelled>150&&transit.at<9&&!transit.blocked);
  assert(transit.after.created>transit.before.created&&transit.after.disposed>0&&transit.disposalEvents>0);
  assert(transit.unique&&transit.nearCovered&&transit.after.loaded<transit.after.total);
  await page.waitForTimeout(350);await shot("far-chunks");
  assert(await page.locator("#interact").isEnabled());await page.click("#interact");
  await page.getByRole("button",{name:"Zapisz zdjęcie",exact:true}).click();
  assert.equal(await page.locator("#progress").textContent(),"1 / 3");
 }
 assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);
 await page.close();
 return {initial,warm,transit};
}
(async()=>{
 const sites=[await serve(candidate)];if(baseline)sites.push(await serve(path.resolve(baseline)));
 const b=await chromium.launch({...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{channel:"chrome"}),args:["--enable-unsafe-swiftshader"]});
 try{
  for(const mobile of [false,true]){
   const label=mobile?"phone":"desktop",base=baseline?await inspect(b,sites[1],mobile,label+"-baseline",false):null,now=await inspect(b,sites[0],mobile,label+"-streamed",true);
   console.log(label,JSON.stringify({base,now}));
   if(base){
    assert(now.initial.bytes<base.initial.bytes*.4);
    assert(now.warm.bytes<base.warm.bytes*.7);
    assert(now.warm.drawTriangles<base.warm.drawTriangles);
   }
  }
 }finally{await b.close();for(const s of sites)await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
