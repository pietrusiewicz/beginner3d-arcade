const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const dir=path.join(__dirname,'../games/road-racer'),distance=(a,b)=>Math.hypot((b[0]-a[0])*111195*Math.cos(a[1]*Math.PI/180),(b[1]-a[1])*111195);
const context=vm.createContext({window:{},GlobalRoutes:{distance},T:{MathUtils:{clamp:(x,a,b)=>Math.max(a,Math.min(b,x))}}});
const load=f=>vm.runInContext(fs.readFileSync(f,'utf8'),context);
load(path.join(dir,'dk63-graph.js'));const g=vm.runInContext('DK63_GRAPH',context),nodes=new Map(g.nodes.map(n=>[n[0],n]));
load(path.join(dir,'stream-window.js'));load(path.join(dir,'free-drive.js'));load(path.join(dir,'global-gps.js'));
const W=context.window.RollingWindowPrototype,arms=new Map(),edges=[];
for(const w of g.ways)if(w.direction===0)for(const [u,v] of w.segments){let e={id:w.id,u,v,w,len:distance(nodes.get(u).slice(2),nodes.get(v).slice(2))};edges.push(e);for(const n of [u,v]){if(!arms.has(n))arms.set(n,[]);arms.get(n).push(e)}}
const root=[...arms.keys()].find(id=>arms.get(id).length===1),seen=new Set(),parent=new Map(),dist=new Map([[root,0]]),queue=[root];
for(const u of queue){if(seen.has(u))continue;seen.add(u);for(const e of arms.get(u)||[]){const v=e.u===u?e.v:e.u;if(seen.has(v)||dist.has(v))continue;dist.set(v,dist.get(u)+e.len);parent.set(v,{u,e});queue.push(v)}}
let goal=[...dist].sort((a,b)=>b[1]-a[1])[0][0],route=[];while(parent.has(goal)){const {u,e}=parent.get(goal);route.unshift({...e,from:u,to:goal});goal=u}
assert(route.length>20);
// Four overlapping 500m square actual OSM extracts. No synthetic road or interpolated OSM node.
function tile(center,token){const k=111195*Math.cos(center[1]*Math.PI/180),inside=id=>{const p=nodes.get(id).slice(2);return Math.abs((p[0]-center[0])*k)<=250&&Math.abs((p[1]-center[1])*111195)<=250};const list=edges.filter(e=>inside(e.u)&&inside(e.v)),ids=new Set(list.flatMap(e=>[e.u,e.v])),ways=new Map();for(const e of list){if(!ways.has(e.id))ways.set(e.id,{...e.w,segments:[]});ways.get(e.id).segments.push([e.u,e.v])}if(!list.length)return null;return {token,center,graph:{onlineArea:true,city:'Offline actual DK63',nodes:[...ids].map(id=>nodes.get(id)),ways:[...ways.values()]},map:{blocks:[],pilot:[],road:[]},keys:new Set(list.map(e=>W.edgeKey(e.id,e.u,e.v)))}}
// Find 4 successive centres with shared real edges and a sufficiently dense route segment.
let picked=null;
for(let i=0;i<route.length-10&&!picked;i++){
 const tiles=[tile(nodes.get(route[i].from).slice(2),'A')];if(!tiles[0]?.keys.has(W.edgeKey(route[i].id,route[i].u,route[i].v)))continue;
 const joins=[];let cursor=i;
 for(let t=1;t<4;t++){
  let d=0,j=cursor;while(j<route.length&&d<330)d+=route[j++].len;
  if(j>=route.length)break;
  const next=tile(nodes.get(route[j].from).slice(2),'ABCD'[t]),prev=tiles.at(-1);if(!next)break;
  const key=e=>W.edgeKey(e.id,e.u,e.v);const join=route.findIndex((e,n)=>n>=cursor&&n<j&&prev.keys.has(key(e))&&next.keys.has(key(e))&&route.slice(cursor,n+1).every(q=>prev.keys.has(key(q))));
  if(join<0||!route.slice(join,j+1).every(q=>next.keys.has(key(q)))||!route.slice(j).some(e=>next.keys.has(key(e))&&!prev.keys.has(key(e))))break;
  tiles.push(next);joins.push(join);cursor=j;
 }
 if(tiles.length===4)picked={i,tiles,joins,last:cursor};
}
assert(picked,'No four real overlapping extracts');const {i,tiles,joins,last}=picked;
context.lon=nodes.get(route[i].from)[2];context.lat=nodes.get(route[i].from)[3];
const key=e=>({id:e.id,u:e.from,v:e.to});const win=W.create(tiles[0],key(route[i]));
let net=vm.runInContext('freeNetwork',context)(win.current.graph),edge=net.spawn,pose={x:edge.u.x,z:edge.u.z,yaw:net.heading,speed:8,distance:0};
const evidence=[];let next=0;
for(let n=i;n<=last;n++){
 const e=route[n],find=()=>[...net.roads].find(x=>W.edgeKey(x.id,x.u.id,x.v.id)===W.edgeKey(e.id,e.u,e.v));const current=find();assert(current,'Route edge unavailable '+n);
 const a=current.u.id===e.from?current.u:current.v,b=current.u.id===e.to?current.u:current.v;
 // Advance through production nearest-road geometry at sub-metre steps; continuous pose and edge state.
 for(let step=1,steps=Math.ceil(current.len/.5);step<=steps;step++){
  const x=a.x+(b.x-a.x)*step/steps,z=a.z+(b.z-a.z)*step/steps,hit=net.nearest(x,z,edge);
  assert(hit.gap<=net.limit&&!hit.end);pose.distance+=Math.hypot(x-pose.x,z-pose.z);pose.x=x;pose.z=z;edge=hit.edge;pose.yaw=Math.atan2(a.x-b.x,a.z-b.z);
 }
 if(joins[next]===n){const before={...pose},old=win.current;const currentKey={id:current.id,u:e.from,v:e.to};const result=win.append(tiles[next+1],currentKey);net=vm.runInContext('freeNetwork',context)(result.data.graph);edge=find();assert(edge&&net.nearest(pose.x,pose.z,edge).gap<.15);assert.deepEqual(pose,before);assert(result.data.active.length<=3);assert(result.added>0);evidence.push({atOSMNode:e.to,active:result.data.active,added:result.added,edges:result.data.count,distance:Math.round(pose.distance),speed:pose.speed});next++}
}
assert.equal(next,3);assert.deepEqual([...win.current.active],['B','C','D']);assert(pose.distance>900);
// The production GPS cannot promise directions beyond the loaded graph; verify its honest failure and comeback.
const gps=context.window.GlobalGPS,originalGoal=route[i].from,finalGoal=route[last].to;
assert(!win.current.graph.nodes.some(n=>n[0]===originalGoal));assert.throws(()=>gps.preview(win.current.graph,originalGoal),/Cel poza/);
const guidance=gps.preview(win.current.graph,finalGoal);assert(guidance.meters>0&&guidance.ids.at(-1)===finalGoal);
const tip=[...net.nodes].find(n=>n.edges.length===1),endEdge=tip.edges[0],sign=tip===endEdge.v?1:-1;
assert(net.nearest(tip.x+sign*endEdge.dx,tip.z+sign*endEdge.dz,endEdge).end,'Unloaded boundary is still a physical end');
const previous=win.current;const disconnected={...tiles[0],token:'unreachable'};assert.throws(()=>win.append(disconnected,key(route[last])));assert.equal(win.current,previous);
console.log(JSON.stringify({fixture:g.attribution,centres:tiles.map(t=>t.center),evidence,totalM:Math.round(pose.distance),failureAtomic:true,boundary:true,gpsLoadedMeters:Math.round(guidance.meters),gpsEvictedGoalRejected:true,maxActive:3},null,2));

if(process.argv.includes('--emit')){
 const ctx=vm.runInNewContext(fs.readFileSync(path.join(dir,'context-dk63.js'),'utf8')+';mapOSM');
 const metas=[];
 for(let t=0;t<tiles.length;t++){
  const tile=tiles[t],k=111195*Math.cos(tile.center[1]*Math.PI/180),inside=(x,y)=>Math.abs((x-tile.center[0])*k)<=250&&Math.abs((y-tile.center[1])*111195)<=250;
  tile.map.blocks=ctx.blocks.filter(row=>{for(let q=0;q<row[1].length;q+=2)if(!inside(row[1][q]/1e7,row[1][q+1]/1e7))return false;return true});
  const start=t===0?route[i]:route[joins[t-1]];const data=W.assemble([tile],key(start));tile.graph=data.graph;tile.map=data.map;delete tile.keys;
  fs.writeFileSync(path.join(dir,'rolling-demo-'+tile.token.toLowerCase()+'.js'),'/* Real OSM DK63 data, © OpenStreetMap contributors, ODbL 1.0; offline bounded 500m extract. */\nwindow.RollingDemoTile='+JSON.stringify(tile)+';\n');
  metas.push({token:tile.token,center:tile.center,seam:t===0?null:route[joins[t-1]].to,blocks:tile.map.blocks.length});
 }
 fs.writeFileSync(path.join(dir,'rolling-demo-meta.js'),'/* Offline bounded test; no public provider calls. */\nwindow.RollingDemoMeta='+JSON.stringify({tiles:metas,goal:finalGoal,route:route.slice(i,last+1).map(e=>({id:e.id,from:e.from,to:e.to}))})+';\n');
 console.log('emitted',JSON.stringify(metas));
}