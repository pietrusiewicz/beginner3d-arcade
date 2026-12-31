const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs/promises'),path=require('node:path');
const root=process.env.QA_ROOT,out=process.env.QA_OUT;
async function main(){
 const server=http.createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost'),f=path.resolve(root,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));if(!f.startsWith(root+path.sep))throw Error('outside');const b=await fs.readFile(f);res.writeHead(200,{'Content-Type':({'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png'})[path.extname(f)]||'application/octet-stream'});res.end(b)}catch{res.writeHead(404);res.end()}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{for(const mobile of [false,true]){const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},hasTouch:mobile,isMobile:mobile}),errors=[],bad=[],tiles=[],external=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.url().startsWith(url)&&r.status()>=400)bad.push(r.url())});page.on('request',r=>{const f=r.url().match(/rolling-demo-([a-d])\.js/);if(f)tiles.push(f[1]);if(r.url().includes('overpass'))external.push(r.url())});
 const tap=async(sel)=>mobile?page.locator(sel).tap():page.locator(sel).click();await page.route('https://tile.openstreetmap.org/**',r=>r.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>'}));await page.route('https://overpass.private.coffee/**',r=>r.abort());await page.goto(url+'/games/road-racer/');await page.locator('#rr-loading').waitFor({state:'hidden',timeout:120000});await tap('#tab-free');await tap('#rr-open-online-area');await tap('#rr-rolling-demo');await page.waitForURL('**/*global=rolling-demo*');await page.locator('#rr-loading').waitFor({state:'hidden',timeout:120000});await page.waitForFunction(()=>typeof roam!=='undefined'&&roam&&previous==='menu');assert.deepEqual(tiles,['a']);await tap(mobile?'#touch-mode':'#keyboard');await tap('#go');await page.waitForFunction(()=>state==='drive');
 const evidence=await page.evaluate(async()=>{
 // Browser deterministic steering harness: actual physics and rendering, no position/speed reset between chunks.
 const original=requestAnimationFrame;window.requestAnimationFrame=()=>0;await new Promise(r=>setTimeout(r,40));
 const p=roam.pose,route=RollingDemoMeta.route;let prevActive=onlineAreaData.active.join(''),evidence=[];const initial={x:p.x,z:p.z,s};
 try{for(const [i,r] of route.entries()){
  let edge=[...roam.net.roads].find(e=>e.id===r.id&&[e.u.id,e.v.id].includes(r.from)&&[e.u.id,e.v.id].includes(r.to));if(!edge)throw Error('Missing route '+i);const target=edge.u.id===r.to?edge.u:edge.v;
  let tries=0,steps=0;while(Math.hypot(target.x-p.x,target.z-p.z)>.35){if(++tries>2500)throw Error('Driving stuck at '+i+' '+JSON.stringify({x:p.x,z:p.z,target:target.id,gap:Math.hypot(target.x-p.x,target.z-p.z),blocked:p.blocked}));const d=Math.hypot(target.x-p.x,target.z-p.z);p.yaw=p.bearing=Math.atan2(p.x-target.x,p.z-target.z);steer=0;keys.clear();if(p.speed<7)keys.add('KeyW');roam.drive(Math.min(.05,d/Math.max(1,p.speed+1)));if(p.blocked)throw Error('Boundary/collision before expected at '+i);
   if(++steps%15===0||d<1){draw();await new Promise(r=>setTimeout(r,1));const current=onlineAreaData.active.join('');if(current!==prevActive){evidence.push({active:current,s,pose:{x:p.x,z:p.z,v:p.speed},status:document.querySelector('#rr-stream-status').textContent,roads:roam.net.roads.size});prevActive=current}}
  }
  draw();await new Promise(r=>setTimeout(r,1));
 }
 keys.clear();draw();return {initial,evidence,final:{x:p.x,z:p.z,s,v:p.speed,active:onlineAreaData.active,status:document.querySelector('#rr-stream-status').textContent,blocked:p.blocked}}
 }finally{keys.clear();window.requestAnimationFrame=original;requestAnimationFrame(tick)}
 });
 console.log(JSON.stringify({mobile,evidence,tiles,external,errors,bad},null,2));assert.equal(evidence.evidence.length,3);assert.deepEqual(evidence.final.active,['B','C','D']);assert(evidence.final.s-evidence.initial.s>900&&!evidence.final.blocked);assert.deepEqual(tiles,['a','b','c','d']);assert.deepEqual(external,[]);assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);await page.screenshot({path:path.join(out,'rolling-'+(mobile?'phone':'desktop')+'.png')});await page.close();
 }}finally{await browser.close();await new Promise(r=>server.close(r))}
}main().catch(e=>{console.error(e);process.exitCode=1});
