const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const dir=path.join(__dirname,'../games/road-racer'),read=f=>fs.readFileSync(path.join(dir,f),'utf8'),tile=vm.runInNewContext(read('rolling-demo-a.js')+';window.RollingDemoTile',{window:{}}),origin=tile.graph.nodes[0].slice(2),distance=(a,b)=>Math.hypot((a[0]-b[0])*111195*Math.cos(a[1]*Math.PI/180),(a[1]-b[1])*111195);
let requests=0,notice=null;tile.time=1000;let time=2000;
const ctx=vm.createContext({window:{addEventListener(){},requestIdleCallback(fn){fn()}},document:{createElement(){return {textContent:'',setAttribute(){}}},querySelector(){return {append(x){notice=x}}}},state:'drive',lat:origin[1],lon:origin[0],Date:{now:()=>time},AbortController,GlobalRoutes:{distance},GlobalAreas:{bounds(){return []},adjacent(){requests++;return Promise.reject(Error('HTTP 504'))}},T:{MathUtils:{clamp:(x,a,b)=>Math.max(a,Math.min(x,b))}}});
for(const f of ['stream-window.js','stream-rolling-controller.js','free-drive.js'])vm.runInContext(read(f),ctx);ctx.RollingWindowPrototype=ctx.window.RollingWindowPrototype;const c=ctx.window.OnlineRollingController;c.init(tile);const net=vm.runInContext('freeNetwork',ctx)(tile.graph);let pose,terminal;
for(const n of net.nodes){if(n.edges.length!==1)continue;const e=n.edges[0],other=e.u===n?e.v:e.u,ux=(n.x-other.x)/e.len,uz=(n.z-other.z)/e.len;const p={x:n.x-10*ux,z:n.z-10*uz,yaw:Math.atan2(-ux,-uz),speed:6};if(c.candidate(p,net,[tile])){pose=p;terminal=n;break}}
assert(pose,'actual eligible terminal');
(async()=>{
 let changed=false;
 c.tick(pose,net,()=>{changed=true});assert.equal(requests,0);assert(notice.textContent.includes('limit częstotliwości'));
 time=21000;const stopped={...pose,x:terminal.x,z:terminal.z,speed:0,end:true,blocked:true};
 c.tick(stopped,net,()=>{changed=true});await new Promise(r=>setImmediate(r));assert.equal(requests,1);assert.equal(changed,false);assert(notice.textContent.includes('HTTP 504'));
 time+=29000;c.tick(stopped,net,()=>{changed=true});assert.equal(requests,1);assert(notice.textContent.includes('1 s'));
 time+=1000;c.tick(stopped,net,()=>{changed=true});await new Promise(r=>setImmediate(r));assert.equal(requests,2);assert.equal(changed,false);assert(notice.textContent.includes('Bez dalszych prób tej drogi'));
 for(let i=0;i<5;i++){time+=12000;c.tick(stopped,net,()=>{changed=true})}
 assert.equal(requests,2);assert.equal(changed,false);console.log('Real DK63 terminal, simulated repeated HTTP 504: exactly one retry after 30s when stopped, no false continuation or further retry PASS');
 // A cached OSM tile does not bypass backoff when it is the real DEM provider that failed.
 let dem=0;ctx.window.driveDEM={ensure:async()=>{dem++;throw Error('DEM HTTP 504')}};ctx.GlobalAreas.cachedAdjacent=()=>tile;clockReset();
 function clockReset(){tile.time=time-20000;c.init(tile)}
 c.tick(pose,net,()=>{changed=true});await new Promise(r=>setImmediate(r));assert.equal(dem,1);assert.equal(requests,2);time+=1000;c.tick(stopped,net,()=>{changed=true});await new Promise(r=>setImmediate(r));assert.equal(dem,1);time+=29000;c.tick(stopped,net,()=>{changed=true});await new Promise(r=>setImmediate(r));assert.equal(dem,2);assert.equal(requests,2);assert(!changed);console.log('Cached road + unavailable DEM: one delayed retry, no 504 hammering or false road extension PASS');
})().catch(e=>{console.error(e);process.exitCode=1});