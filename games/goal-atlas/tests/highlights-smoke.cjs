const { chromium }=require("playwright");
const assert=require("node:assert/strict");
const http=require("node:http"),fs=require("node:fs"),path=require("node:path");
const root=path.resolve("_site");
const server=http.createServer((req,res)=>{
 const file=path.resolve(root,"."+new URL(req.url,"http://127.0.0.1").pathname);
 if(!file.startsWith(root+path.sep)){res.writeHead(404);res.end();return;}
 const ext=path.extname(file),types={".html":"text/html",".js":"text/javascript",".css":"text/css",".svg":"image/svg+xml"};
 fs.readFile(file,(err,buf)=>{res.writeHead(err?404:200,{"Content-Type":types[ext]||"application/octet-stream"});res.end(err?"Not found":buf);});
});
(async()=>{
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const origin="http://127.0.0.1:"+server.address().port;
 const browser=await chromium.launch();
 try{for(const mobile of [false,true]){
  const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},hasTouch:mobile,isMobile:mobile});
  const device=mobile?"mobile":"desktop", errors=[];page.on("pageerror",e=>errors.push(e.message));
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem("virsliga-career-v1")));
  await page.goto(origin+"/index.html");await page.waitForURL(/career\.html/);assert(await page.locator(".online-soon").isDisabled());
  await page.selectOption("#career-club","goldingen");if(await page.locator("#start-career").isVisible())await page.click("#start-career");await page.screenshot({path:"screenshots/simple-menu-"+device+".png"});
  await page.click("#tab-hub");await page.click("#advance-fixture");await page.click("#tab-hub");await page.click("#play-highlight");
  await page.waitForSelector("#penalties.active");assert.equal((await read()).results.r1m1,undefined);
  await page.click("#pk-leave");await page.waitForURL(/career\.html(?:#.*)?$/);assert.equal((await read()).pending,null);assert.equal(Object.keys((await read()).results).length,0);
  await page.click("#tab-hub");await page.click("#play-highlight");const highlightUrl=page.url();
  await page.reload();await page.waitForSelector("#penalties.active");assert.equal(Object.keys((await read()).results).length,0);
  await page.waitForSelector("#penalties.overview[data-match-phase=intro]");
  const initial=await page.locator("#pk-score").innerText(), first=await page.locator("#pk-pitch").evaluate(c=>c.toDataURL());
  await page.waitForFunction(old=>document.querySelector("#pk-score").textContent!==old,initial);
  const second=await page.locator("#pk-pitch").evaluate(c=>c.toDataURL());assert.notEqual(first,second);
  await page.click("#pk-pause");const stopped=await page.textContent("#pk-score");await page.waitForTimeout(300);assert.equal(await page.textContent("#pk-score"),stopped);await page.selectOption("#pk-speed","2");await page.click("#pk-pause");
  if(!mobile){await page.waitForFunction(()=>!document.querySelector("#pk-request").disabled);await page.click("#pk-request");assert.equal(await page.textContent("#pk-request"),"Pass requested");}
  await page.screenshot({path:"screenshots/match-overview-"+device+".png"});
  await page.waitForSelector("#penalties[data-match-phase=waiting]");
  await require("./visual-check.cjs")(page,mobile,"simple","through");
  const frozenScore=await page.textContent("#pk-score"),frozenCanvas=await page.locator("#pk-pitch").evaluate(c=>c.toDataURL());await page.waitForTimeout(3000);assert.equal(await page.textContent("#pk-score"),frozenScore);assert.equal(await page.locator("#pk-pitch").evaluate(c=>c.toDataURL()),frozenCanvas);await page.screenshot({path:"screenshots/chance-frozen-"+device+".png"});
  if(mobile)await page.tap("#pk-start-action");else await page.locator("#pk-pitch").click({position:{x:400,y:400}});
  await page.waitForSelector("#penalties[data-match-phase=receive]");
  await page.screenshot({path:"screenshots/receiving-"+device+".png"});
  await page.waitForSelector("#penalties[data-match-phase=ready][data-chance-kind=open]");assert.equal(await page.textContent("#pk-percent"),"0%");
  if(!mobile)assert(parseInt(await page.textContent("#pk-score"))<65);
  assert(await page.locator("#pk-pass").isVisible());assert.match(await page.locator("#pk-match-label").innerText(),/Through ball/i);
  await page.waitForFunction(()=>document.querySelector("#penalties").dataset.ballZ);
  const before=Number(await page.getAttribute("#penalties","data-ball-z"));
  if(mobile){const b=await page.locator("#pk-movement [data-move=KeyS]").boundingBox();const cdp=await page.context().newCDPSession(page);await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]});await page.waitForFunction(z=>Number(document.querySelector("#penalties").dataset.ballZ)<z-.25,before);await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});}else{await page.keyboard.down("KeyS");await page.waitForFunction(z=>Number(document.querySelector("#penalties").dataset.ballZ)<z-.25,before);await page.keyboard.up("KeyS");const x=Number(await page.getAttribute("#penalties","data-ball-x"));const b=await page.locator("#pk-pitch").boundingBox();await page.mouse.move(b.x+b.width*.78,b.y+b.height*.65);await page.mouse.down({button:"right"});await page.waitForFunction(old=>Number(document.querySelector("#penalties").dataset.ballX)>old+.25,x);await page.mouse.up({button:"right"});}
  await page.screenshot({path:"screenshots/highlight-"+device+".png"});
  if(mobile){
   await page.tap("#pk-pass");assert.equal(await page.textContent("#pk-shoot"),"Pass");await page.tap("#pk-pass-target");assert.equal(await page.getAttribute("#penalties","data-pass-target"),"through");
   const cdp=await page.context().newCDPSession(page),box=await page.locator("#pk-shoot").boundingBox(),finger={x:box.x+box.width/2,y:box.y+box.height/2};
   await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[finger]});
   await page.waitForFunction(()=>parseInt(document.querySelector("#pk-percent").textContent)>=60);
   await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  }else{
   assert.equal(await page.getAttribute("#pk-mouse","aria-pressed"),"true");await page.click("#pk-pass");assert.equal(await page.getAttribute("#pk-pass","aria-pressed"),"true");await page.keyboard.press("KeyE");assert.equal(await page.getAttribute("#pk-pass","aria-pressed"),"false");await page.keyboard.press("KeyE");await page.keyboard.press("KeyQ");assert.equal(await page.getAttribute("#penalties","data-pass-target"),"through");
   const target=await page.locator("#pk-pitch").evaluate(c=>{const b=c.getBoundingClientRect(),w=b.width,h=b.height,layout=PenaltyModel.layoutFor({id:"r1m1",kind:"shot",scenario:"through"}),p=PenaltyModel.passOptions(layout)[0].position,near=Math.min(h*.155,w*.29,w*.080),unit=Math.min(w*.103,h*.087,near*.57),camera=(11-layout.origin.z)*unit/(near-unit),base=h*.456,eye=(h*.685-base)/(near-unit),horizon=base-eye*unit,scale=near*camera/(camera+p.z-layout.origin.z);return {x:b.left+w/2+p.x*scale,y:b.top+horizon+(eye-.9)*scale};});await page.mouse.move(target.x,target.y);await page.waitForFunction(()=>document.querySelector("#penalties").dataset.passTarget==="short");await page.mouse.down();
   await page.waitForFunction(()=>parseInt(document.querySelector("#pk-percent").textContent)>=60);await page.screenshot({path:"screenshots/open-play-pass-charge.png"});await page.mouse.up();
  }
  await page.waitForSelector("#penalties[data-match-phase=result]");assert.equal(await page.getAttribute("#penalties","data-pass-executed"),mobile?"through":"short");
  await page.screenshot({path:"screenshots/open-play-result-"+device+".png"});
  for(const scenario of ["cross","wing"]){
    await page.waitForSelector('#penalties[data-scenario='+scenario+'][data-match-phase=waiting]');
    assert.equal(Object.keys((await read()).results).length,0);
    await require("./visual-check.cjs")(page,mobile,scenario==="cross"?"tpp":"simple",scenario);
    if(!mobile&&scenario==="wing")await require("./visual-check.cjs")(page,mobile,"tpp","wing-pass");
    if(scenario==="cross")assert(await page.locator("#pk-pitch").evaluate(c=>{const d=c.getContext("2d").getImageData(0,0,c.width,Math.floor(c.height*.2)).data;for(let i=0;i<d.length;i+=4)if(d[i]===219&&d[i+1]===245&&d[i+2]===206)return false;return true;}),"pitch marking projected into sky");
    await page.screenshot({path:"screenshots/chance-"+scenario+"-"+device+".png"});
    await page.click("#pk-start-action");
    if(!mobile&&scenario==="cross"){await page.waitForSelector('#penalties[data-scenario=cross][data-match-phase=receive]');await page.mouse.move(830,250);await page.mouse.down();await page.waitForFunction(()=>parseInt(document.querySelector("#pk-percent").textContent)>=60);await page.mouse.up();}
    else {await page.waitForSelector('#penalties[data-scenario='+scenario+'][data-match-phase=ready]');
    if(mobile){if(scenario==="cross"){await page.tap("#pk-pass");assert.equal(await page.getAttribute("#penalties","data-pass-target"),"short");await page.screenshot({path:"screenshots/pass-tpp-mobile.png"});}const cdp=await page.context().newCDPSession(page),box=await page.locator("#pk-shoot").boundingBox(),finger={x:box.x+box.width/2,y:box.y+box.height/2};await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[finger]});await page.waitForFunction(()=>parseInt(document.querySelector("#pk-percent").textContent)>=60);await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});}
    else {if(scenario==="wing"){await page.click("#pk-pass");await page.keyboard.press("KeyQ");assert.equal(await page.getAttribute("#penalties","data-pass-target"),"through");await page.screenshot({path:"screenshots/pass-tpp-desktop.png"});}await page.mouse.move(830,250);await page.mouse.down();await page.waitForFunction(()=>parseInt(document.querySelector("#pk-percent").textContent)>=60);await page.mouse.up();}}
    await page.waitForSelector('#penalties[data-scenario='+scenario+'][data-match-phase=result]');
    if(mobile&&scenario==="cross")assert.equal(await page.getAttribute("#penalties","data-pass-executed"),"short");if(!mobile&&scenario==="wing")assert.equal(await page.getAttribute("#penalties","data-pass-executed"),"through");
    await page.screenshot({path:"screenshots/result-"+scenario+"-"+device+".png"});
  }
  await page.waitForSelector("#penalties.overview[data-match-phase=outro]");
  await page.waitForSelector("#pk-final:not([hidden])");assert.match(await page.textContent("#pk-score"),/90'/);
  assert.equal(Object.keys((await read()).results).length,0); // do not credit until save
  await page.click("#pk-back");await page.waitForURL(/career\.html(?:#.*)?$/);const saved=await read();
  assert.equal(Object.keys(saved.results).length,2);assert.equal(Object.keys(saved.highlights).length,1);assert.equal(saved.pending,null);
  const results=Object.values(saved.highlights)[0];assert.equal(results.length,3);assert(results.every((e,i)=>i===0||e.minute>results[i-1].minute));assert(results.every(e=>["Goal","Miss","Saved","Blocked","Tackled","Assist","Pass completed","Intercepted","Missed pass"].includes(e.outcome)));
  assert.match(await page.textContent("#season-progress"),/1 \/ 10/);
  await page.goto(highlightUrl);await page.waitForURL(/career\.html(?:#.*)?$/);assert.deepEqual(await read(),saved);
  await page.reload();assert.deepEqual(await read(),saved);
  await page.screenshot({path:"screenshots/career-result-"+device+".png",fullPage:true});
  if(!mobile){
    // Let a closing defender actually win the ball, then quit without credit.
    await page.click("#tab-hub");await page.click("#advance-fixture");await page.click("#tab-hub");await page.click("#play-highlight");await page.selectOption("#pk-speed","4");await page.waitForSelector("#penalties[data-match-phase=waiting]");await page.keyboard.press("Enter");await page.waitForSelector("#penalties[data-chance-kind=open][data-match-phase=ready]");await page.waitForFunction(()=>document.querySelector("#pk-feedback").textContent==="Tackled",{timeout:12000});await page.screenshot({path:"screenshots/dribble-tackled.png"});await page.click("#pk-leave");await page.waitForURL(/career\.html(?:#.*)?$/);assert.equal(Object.keys((await read()).results).length,2);
    // Use the canonical simulation model for test setup, then exercise the actual rare penalty screen.
    await page.evaluate(()=>{const C=CareerModel;let s=C.restore(JSON.parse(localStorage.getItem("virsliga-career-v1")));while(C.nextRound(s)){s=C.advance(s,C.nextRound(s).day);if(C.highlight(s)?.kind==="penalty")break;s=C.simulate(s);}localStorage.setItem("virsliga-career-v1",JSON.stringify(s));});
    await page.reload();await page.click("#tab-hub");await page.click("#play-highlight");await page.waitForSelector("#penalties[data-match-phase=waiting]");await page.click("#pk-start-action");await page.waitForSelector("#penalties[data-chance-kind=penalty][data-match-phase=ready]");assert(await page.locator("#pk-pass").isHidden());assert(await page.locator("#pk-pass-target").isHidden());
    await page.screenshot({path:"screenshots/rare-penalty-desktop.png"});await page.click("#pk-leave");await page.waitForURL(/career\.html(?:#.*)?$/);
  }
  await page.goto(origin+"/index.html?training=penalties");await page.waitForSelector("#penalties[data-match-phase=ready]");assert(await page.locator("#pk-start-action").isHidden());
  assert.deepEqual(errors,[]);await page.close();
 }}finally{await browser.close();server.close();}
})().catch(err=>{console.error(err);server.close();process.exitCode=1;});
