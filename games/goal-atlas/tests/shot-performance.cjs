// A deliberately paced browser smoke test. No machine-specific FPS threshold.
const {chromium}=require("playwright-core");
const assert=require("node:assert/strict");
const http=require("node:http"),fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,"..");
const server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,"http://127.0.0.1").pathname;
  if(pathname==="/assets/arcade-gait.js"){res.writeHead(200,{"Content-Type":"text/javascript"});res.end(fs.readFileSync(path.resolve(root,"../../assets/arcade-gait.js")));return;}
  const file=path.resolve(root,"."+new URL(req.url,"http://127.0.0.1").pathname);
  if(!file.startsWith(root+path.sep)){res.writeHead(404);res.end();return;}
  const types={".html":"text/html",".js":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".json":"application/json",".webp":"image/webp"};
  fs.readFile(file,(err,buf)=>{res.writeHead(err?404:200,{"Content-Type":types[path.extname(file)]||"application/octet-stream"});res.end(err?"Not found":buf);});
});
(async()=>{
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const origin="http://127.0.0.1:"+server.address().port;
  const browser=await chromium.launch(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{});
  try {
    for(const mobile of [false,true]){
      const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},deviceScaleFactor:mobile?2:1,hasTouch:mobile,isMobile:mobile});
      const errors=[];page.on("pageerror",error=>errors.push(error.message));
      // Drop selected animation callbacks while the test runs, simulating a
      // display unable to maintain 60 Hz. Do not touch the simulation's clock.
      await page.addInitScript(()=>{
        const frame=window.requestAnimationFrame, cancel=window.cancelAnimationFrame;
        const pending=new Map();let sequence=0,last=0;
        window.requestAnimationFrame=function(fn){
          if(fn.name!=="tick")return frame(fn);
          const id=-(++sequence);
          function paced(now){
            if(now-last<34){pending.set(id,frame(paced));return;}
            pending.delete(id);last=now;fn(now);
          }
          pending.set(id,frame(paced));return id;
        };
        window.cancelAnimationFrame=function(id){if(id<0){const actual=pending.get(id);if(actual!==undefined)cancel(actual);pending.delete(id);}else cancel(id);};
      });
      page.setDefaultTimeout(20000);
      if(!mobile)await page.goto(origin+"/index.html?training=penalties");
      else{
        await page.goto(origin+"/index.html");await page.waitForURL(/career\.html/);
        await page.selectOption("#career-club","goldingen");
        if(await page.locator("#start-career").isVisible())await page.click("#start-career");
        await page.click("#tab-hub");await page.click("#advance-fixture");await page.click("#tab-hub");await page.click("#play-highlight");
        await page.selectOption("#pk-speed","4");
        await page.waitForSelector("#penalties[data-match-phase=waiting]");await page.tap("#pk-start-action");await require("./build-up.cjs")(page,true);
      }
      await page.waitForSelector("#penalties[data-match-phase=ready]");
      await page.waitForSelector('#pk-pitch[data-actor-detail="reduced"]');
      if(mobile)await page.waitForFunction(()=>{const c=document.querySelector("#pk-pitch");return c.width===c.clientWidth&&c.height===c.clientHeight;});
      await page.evaluate(()=>{
        window.shotPhases=[];
        const s=document.querySelector("#penalties");
        new MutationObserver(()=>{const phase=s.dataset.matchPhase;if(phase!==window.shotPhases.at(-1))window.shotPhases.push(phase);}).observe(s,{attributes:true,attributeFilter:["data-match-phase"]});
      });
      if(mobile){
        const cdp=await page.context().newCDPSession(page),box=await page.locator("#pk-shoot").boundingBox();
        await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2}]});
        await page.waitForFunction(()=>parseInt(document.querySelector("#pk-percent").textContent)>=60);
        await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
      }else{
        const box=await page.locator("#pk-pitch").boundingBox();
        await page.mouse.move(box.x+box.width*.64,box.y+box.height*.32);await page.mouse.down();
        await page.waitForFunction(()=>parseInt(document.querySelector("#pk-percent").textContent)>=60);await page.mouse.up();
      }
      await page.waitForSelector("#penalties[data-match-phase=result]");
      const phases=await page.evaluate(()=>window.shotPhases);
      assert(phases.includes("run")&&phases.includes("flight")&&phases.includes("result"),JSON.stringify(phases));
      assert(phases.indexOf("run")<phases.indexOf("flight")&&phases.indexOf("flight")<phases.indexOf("result"));
      assert.deepEqual(errors,[]);
      console.log(mobile?"mobile open-play":"desktop penalty","reduced detail, ordered shot phases and result OK");
      await page.close();
    }
  }finally{await browser.close();server.close();}
})().catch(err=>{console.error(err);server.close();process.exitCode=1;});
