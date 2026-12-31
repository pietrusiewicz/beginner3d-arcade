const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs/promises'),path=require('node:path');
const root=process.env.QA_ROOT||path.resolve(__dirname,'..'),prefix=process.env.QA_PREFIX||'/games',shots=process.env.QA_SHOTS;
async function main(){
const server=http.createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost'),f=path.resolve(root,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));if(!f.startsWith(root+path.sep))throw Error('outside');const b=await fs.readFile(f);res.writeHead(200,{'Content-Type':({'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml'})[path.extname(f)]||'application/octet-stream'});res.end(b)}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try{for(const mobile of [false,true]){const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},hasTouch:mobile,isMobile:mobile});const errors=[],bad=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)bad.push(r.url())});
const cdp=mobile?await page.context().newCDPSession(page):null;
const tap=async(sel)=>mobile?page.locator(sel).tap():page.locator(sel).click();
const dialog=async(name)=>{await page.getByRole('button',{name,exact:true}).click()};
const stage=async(s)=>page.waitForFunction(s=>document.querySelector('#world').dataset.stage===s,s);
const walk=async(target)=>{if(mobile){const b=await page.locator('[data-move=up]').boundingBox();await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]})}else await page.keyboard.down('w');
try{await page.waitForFunction(t=>Number(document.querySelector('#map-player')?.dataset.z)<t,target,{timeout:35000})}finally{if(mobile)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await page.keyboard.up('w')}}
const shot=async(name)=>{if(shots)await page.screenshot({path:shots+'/'+name+'-'+(mobile?'phone':'desktop')+'.png'})};
for(const kind of ['car','coach','plane']){await page.goto(url+prefix+'/holiday-trip/');await tap('[data-kind='+kind+']');await tap('#depart');await dialog('Zaczynam');await stage(kind==='plane'?'departure':'pickup-'+kind);
await page.waitForFunction(()=>document.querySelector('#world').dataset.camera==='fpp');
await shot(kind+'-pickup');await walk(kind==='plane'?8:7);await tap('#interact');await dialog(kind==='plane'?'Potwierdź':'Jestem gotowy');
await walk(kind==='plane'?-14.6:-5.5);await tap('#interact');await dialog(kind==='plane'?'Wejdź na pokład':'Wsiadam');await stage('ride-'+kind);await dialog('Ruszamy');await page.waitForFunction(()=>parseInt(document.querySelector('#clock').textContent)>3);await shot(kind+'-cabin');assert.equal(await page.locator('#world').getAttribute('data-camera'),'fpp');await tap('#camera-mode');await page.waitForFunction(()=>document.querySelector('#world').dataset.camera==='tpp');await shot(kind+'-exterior');await tap('#camera-mode');await page.waitForFunction(()=>document.querySelector('#world').dataset.camera==='fpp');
await tap('#airport-skip');if(kind==='plane'){await stage('transfer');await dialog('Zaczynam');await tap('#airport-skip');await dialog('Tak, jedź do Lipawy')}
await stage('lipawa');await dialog('Zwiedzam');assert.equal(await page.textContent('#wallet'),({car:30,coach:36,plane:23})[kind]+' €');assert(await page.locator('#world canvas').isVisible());await tap('#pause');await dialog('Zacznij od nowa');assert(await page.locator('#menu').isVisible());console.log(mobile?'mobile':'desktop',kind,'PASS')}
assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);await page.close()}}finally{await browser.close();await new Promise(r=>server.close(r))}}
main().catch(e=>{console.error(e);process.exitCode=1});