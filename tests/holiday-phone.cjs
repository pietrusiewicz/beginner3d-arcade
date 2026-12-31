const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs/promises'),path=require('node:path');
const root=process.env.QA_ROOT||path.resolve(__dirname,'..'),prefix=process.env.QA_PREFIX||'/games',shots=process.env.QA_SHOTS;
async function main(){
 const server=http.createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost'),f=path.resolve(root,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));if(!f.startsWith(root+path.sep))throw Error('outside');const b=await fs.readFile(f);res.writeHead(200,{'Content-Type':({'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml'})[path.extname(f)]||'application/octet-stream'});res.end(b)}catch{res.writeHead(404);res.end()}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{for(const mobile of [false,true]){const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},hasTouch:mobile,isMobile:mobile});const errors=[],bad=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)bad.push(r.url())});
 const cdp=mobile?await page.context().newCDPSession(page):null;
 const tap=async(sel)=>mobile?page.locator(sel).tap():page.locator(sel).click();
 const dlg=async(name)=>page.getByRole('button',{name,exact:true}).click();
 const shot=async(name)=>{if(shots)await page.screenshot({path:shots+'/'+name+'-'+(mobile?'phone':'desktop')+'.png'})};
 const stage=async(s)=>page.waitForFunction(s=>document.querySelector('#world').dataset.stage===s,s);
 const walk=async(target)=>{if(mobile){const b=await page.locator('[data-move=up]').boundingBox();await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]})}else await page.keyboard.down('w');
 try{await page.waitForFunction(t=>Number(document.querySelector('#map-player')?.dataset.z)<t,target,{timeout:35000})}finally{if(mobile)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await page.keyboard.up('w')}};
 const openPhone=async()=>{if(mobile)await tap('#phone-open');else await page.keyboard.press('p');await page.locator('#game-phone').waitFor({state:'visible'})};
 const closePhone=async()=>{if(mobile)await tap('#phone-close');else await page.keyboard.press('Escape');await page.locator('#game-phone').waitFor({state:'hidden'});assert.equal(await page.locator('#phone-open').getAttribute('aria-expanded'),'false')};
 const prepare=async(kind)=>{await page.goto(url+prefix+'/holiday-trip/');await tap('[data-kind='+kind+']');await tap('#depart');await dlg('Zaczynam');await stage(kind==='plane'?'departure':'pickup-'+kind);assert(!await page.locator('#map-svg').isVisible());};
 for(const [kind,wallet] of [['car','30 €'],['coach','36 €'],['plane','23 €']]){
 await prepare(kind);await openPhone();await tap('[data-phone-app=travel]');assert.equal(await page.textContent('#phone-wallet'),wallet);assert.match(await page.textContent('#phone-route'),/Lipawa/);await shot(kind+'-travel');await tap('#phone-home');await tap('[data-phone-app=map]');assert(await page.locator('#map-svg').isVisible());await closePhone();
 if(kind==='car'){await walk(7);await tap('#interact');await dlg('Jestem gotowy');await walk(-5.5);await tap('#interact');await dlg('Wsiadam');await stage('ride-car');await dlg('Ruszamy');await openPhone();await tap('[data-phone-app=travel]');assert.equal(await page.textContent('#phone-wallet'),wallet);const clock=await page.textContent('#clock');await page.waitForTimeout(700);assert.equal(await page.textContent('#clock'),clock);await tap('#phone-home');await tap('[data-phone-app=map]');assert(!await page.locator('#map-svg').isVisible());await closePhone();await tap('#airport-skip');}
 else if(kind==='plane'){await tap('#airport-skip');await dlg('Tak, jedź do Lipawy')}
 else await tap('#airport-skip');
 await stage('lipawa');await dlg('Zwiedzam');assert(!await page.locator('#map-svg').isVisible());
 if(kind==='coach'){
 await shot('city-clear');if(!mobile){await page.locator('#world').click({position:{x:700,y:380}});await page.waitForFunction(()=>document.pointerLockElement!==null);};await openPhone();assert.equal(await page.evaluate(()=>document.pointerLockElement===null),true);await shot('phone-home');await tap('[data-phone-app=map]');assert(await page.locator('#map-svg').isVisible());const zoom=Number(await page.locator('#map-svg').getAttribute('data-zoom'));await tap('#map-zoom-in');assert.equal(Number(await page.locator('#map-svg').getAttribute('data-zoom')),zoom+1);await tap('#map-overview');assert.equal(await page.locator('#map-svg').getAttribute('data-follow'),'false');await tap('#map-next-target');await shot('phone-overview');await tap('#map-overview');assert.equal(await page.locator('#map-svg').getAttribute('data-follow'),'true');await shot('phone-follow');
 const before=await page.locator('#map-player').getAttribute('data-z'),cam=await page.locator('#world').getAttribute('data-camera');await page.keyboard.press('v');await page.keyboard.down('w');await page.waitForTimeout(500);await page.keyboard.up('w');assert.equal(await page.locator('#map-player').getAttribute('data-z'),before);assert.equal(await page.locator('#world').getAttribute('data-camera'),cam);
 await closePhone();await tap('#camera-mode');await page.waitForFunction(c=>document.querySelector('#world').dataset.camera!==c,cam);await walk(Number(before)-1);await openPhone();await tap('[data-phone-app=map]');assert.notEqual(await page.locator('#map-player').getAttribute('data-z'),before);await closePhone();
 }
 console.log(mobile?'mobile':'desktop',kind,'PASS');
 }
 assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);await page.close();
 }}finally{await browser.close();await new Promise(r=>server.close(r))}
}
main().catch(e=>{console.error(e);process.exitCode=1});