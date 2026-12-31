const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const dir=path.join(__dirname,'../games/road-racer'),read=f=>fs.readFileSync(path.join(dir,f),'utf8'),tile=vm.runInNewContext(read('rolling-demo-a.js')+';window.RollingDemoTile',{window:{}}),origin=tile.graph.nodes[0].slice(2);
let requests=0,notice=null,time=20000;tile.time=1000;
const ctx=vm.createContext({window:{onlineAreaData:tile,addEventListener(){},requestIdleCallback(fn){fn()}},document:{createElement(){return {textContent:'',setAttribute(){}}},querySelector(){return {append(x){notice=x}}}},state:'drive',lat:origin[1],lon:origin[0],Date:{now:()=>time},performance:{now:()=>time},requestIdleCallback(fn){fn()},AbortController,GlobalAreas:{adjacent(){requests++;return requests===1?Promise.reject(Error('Usługa zwróciła HTTP 504.')):Promise.resolve({})}},T:{MathUtils:{clamp:(x,a,b)=>Math.max(a,Math.min(x,b))}}});
for(const f of ['free-drive.js','stream-controller.js'])vm.runInContext(read(f),ctx);
const c=ctx.window.GlobalStreamController,net=vm.runInContext('freeNetwork',ctx)(tile.graph);let pose,terminal;
for(const n of net.nodes){if(n.edges.length!==1)continue;const e=n.edges[0],other=e.u===n?e.v:e.u,ux=(n.x-other.x)/e.len,uz=(n.z-other.z)/e.len;const p={x:n.x-10*ux,z:n.z-10*uz,yaw:Math.atan2(-ux,-uz),speed:6};if(c.candidate(p,net,tile)){pose=p;terminal=n;break}}
assert(pose,'actual eligible terminal');
(async()=>{let changed=0;const extend=()=>{changed++;return {added:1}};c.tick(pose,net,extend);await new Promise(r=>setImmediate(r));assert.equal(requests,1);assert.equal(changed,0);assert(notice.textContent.includes('HTTP 504'));
const stopped={...pose,x:terminal.x,z:terminal.z,speed:0,end:true,blocked:true};time+=29000;c.tick(stopped,net,extend);assert.equal(requests,1);assert(notice.textContent.includes('1 s'));time+=1000;
c.tick(stopped,net,extend);await new Promise(r=>setImmediate(r));assert.equal(requests,2);assert.equal(changed,1);assert(notice.textContent.includes('Dołączono obszar'));
for(let i=0;i<5;i++){time+=12000;c.tick(stopped,net,extend)}assert.equal(requests,2);assert.equal(changed,1);console.log('Single-neighbor mode: HTTP 504 then one successful retry while stopped, no extra requests PASS')})().catch(e=>{console.error(e);process.exitCode=1});
