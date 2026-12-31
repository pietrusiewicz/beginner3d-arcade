const {chromium}=require('playwright-core');const assert=require('node:assert/strict');
const http=require('node:http'),fs=require('node:fs/promises'),path=require('node:path');
const root=path.resolve(__dirname,'..'),out=process.argv[2];
const server=http.createServer(async(req,res)=>{try{const pathname=new URL(req.url,'http://127.0.0.1').pathname;if(pathname==="/assets/arcade-gait.js"){res.writeHead(200,{"Content-Type":"text/javascript"});res.end(await fs.readFile(path.resolve(root,"../../assets/arcade-gait.js")));return;}const file=path.resolve(root,'.'+new URL(req.url,'http://127.0.0.1').pathname);if(!file.startsWith(root+path.sep))throw Error();const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png'};res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});res.end(await fs.readFile(file));}catch{res.end();}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});try{for(const mobile of [false,true]){
const label=mobile?'phone':'desktop',p=await b.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},hasTouch:mobile,isMobile:mobile});
const errors=[];p.on('pageerror',e=>errors.push(e.message));const cdp=await p.context().newCDPSession(p);
await p.goto(origin+'/career.html');const token='1234567890abcdef';
await p.evaluate(token=>{const C=CareerModel;let s=C.advance(C.fresh('goldingen'),C.KICKOFF);s=C.startHighlight(s,token);localStorage.setItem('virsliga-career-v1',JSON.stringify(s));},token);
await p.goto(origin+'/index.html?highlight='+token);await p.selectOption('#pk-speed','4');
const shot=async n=>{if(out)await p.screenshot({path:out+'/'+label+'-'+n+'.png'});};
const data=()=>p.locator('#penalties').evaluate(e=>({...e.dataset}));
async function move(k,ms){if(!mobile){await p.keyboard.down(k);await p.waitForTimeout(ms);await p.keyboard.up(k);}else{let r=await p.locator('#pk-movement [data-move='+k+']').boundingBox();await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x+r.width/2,y:r.y+r.height/2}]});await p.waitForTimeout(ms);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}}
const roles=['support','intercept','press'];
for(const role of roles){await p.waitForSelector('#penalties[data-match-phase=waiting]');await p.click('#pk-start-action');await p.waitForSelector('#penalties[data-match-phase=tactical][data-offball-role='+role+']');
 await p.evaluate(()=>{window.__tacticalFrames=[];let last;function sample(t){if(document.querySelector('#penalties').dataset.matchPhase!=='tactical')return;if(last)window.__tacticalFrames.push(t-last);last=t;requestAnimationFrame(sample);}requestAnimationFrame(sample);});await shot(role+'-initial');
 const first=await data();let now=first;
 if(role==='intercept'&&!mobile){await p.waitForSelector('#penalties[data-offball-result=missed]');}
 else {for(let i=0;i<36;i++){now=await data();if(now.offballNear==='true'||now.offballResult)break;const dx=Number(now.offballTargetX)-Number(now.offballX),dy=Number(now.offballTargetY)-Number(now.offballY);const k=Math.abs(dx)>=Math.abs(dy)?(dx>0?'KeyD':'KeyA'):(dy>0?'KeyS':'KeyW');await move(k,110);}now=await data();assert.notEqual(now.offballX+now.offballY,first.offballX+first.offballY);assert.equal(now.offballNear,'true',role+' near');await shot(role+'-reachable');if(mobile)await p.tap('#pk-tactical-action');else await p.keyboard.press('Space');await p.waitForSelector('#penalties[data-offball-result=won]');await shot(role+'-won');}
 const observed=await data();assert.equal(observed.offballResult,role==='intercept'&&!mobile?'missed':'won');

 if(observed.offballResult==="missed"){
  await p.waitForSelector('#penalties[data-match-phase=intro]');assert.notEqual((await data()).matchPhase,"ready");
  console.log(label,role,"failed acquisition resumed match without shot");continue;
 }
 await require("./build-up.cjs")(p,mobile,false);
 await p.waitForSelector('#penalties[data-match-phase=ready]');const frames=await p.evaluate(()=>window.__tacticalFrames.sort((a,b)=>a-b));console.log(label,role,observed.offballResult,'frames',frames.length,'p50',frames[Math.floor(frames.length*.5)],'p95',frames[Math.floor(frames.length*.95)]);
 if(mobile)await p.tap('#pk-pass');else await p.keyboard.press('KeyQ');await p.waitForSelector('#penalties[data-match-phase=result]');console.log(label,role,'attack',await p.textContent('#pk-feedback'));await shot(role+'-attack');}
 await p.waitForSelector('#pk-final:not([hidden])');assert.match(await p.textContent('#pk-score'),/90'/);await shot('final');await p.click('#pk-back');await p.waitForURL(/career\.html/);const s=await p.evaluate(()=>JSON.parse(localStorage.getItem('virsliga-career-v1')));const events=Object.values(s.highlights)[0];assert.equal(events.length,3);assert.equal(s.pending,null);assert(events.every(e=>e.offBall));assert.equal(events.filter(e=>e.offBall==='won').length,mobile?3:2);assert.deepEqual(errors,[]);await p.reload();assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('virsliga-career-v1'))),s);console.log(label,'saved',JSON.stringify(events));await p.close();}
}finally{await b.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1;});