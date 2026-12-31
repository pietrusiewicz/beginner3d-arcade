const assert=require("node:assert/strict");
// Play the actual visible controls, never mutate model state.
module.exports=async function buildUp(page,mobile,acquire=true){
 const data=()=>page.locator("#penalties").evaluate(el=>({...el.dataset}));
 const cdp=mobile?await page.context().newCDPSession(page):null;
 async function move(k,ms){
  if(!mobile){await page.keyboard.down(k);await page.waitForTimeout(ms);await page.keyboard.up(k);}
  else{const r=await page.locator("#pk-movement [data-move="+k+"]").boundingBox();await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:r.x+r.width/2,y:r.y+r.height/2}]});await page.waitForTimeout(ms);await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});}
 }
 async function action(){if(mobile)await page.tap("#pk-tactical-action");else await page.keyboard.press("Space");}
 async function towards(d,ms=90){
  const dx=Number(d.offballTargetX)-Number(d.offballX),dy=Number(d.offballTargetY)-Number(d.offballY);
  const vertical=d.offballStage==="advance"&&Math.abs(dy)>2;
  const horizontal=!vertical&&Math.abs(dx)>=Math.abs(dy);
  const duration=d.offballStage==="advance"?Math.min(900,Math.max(120,Math.abs(horizontal?dx:dy)*48)):ms;
  await move(horizontal?(dx>0?"KeyD":"KeyA"):(dy>0?"KeyS":"KeyW"),duration);
 }
 if(acquire){
  await page.waitForSelector("#penalties[data-offball-stage=acquire][data-match-phase=tactical]");
  for(let i=0;i<42;i++){const d=await data();if(d.offballNear==="true"||d.offballResult)break;await towards(d);}
  assert.equal((await data()).offballNear,"true");await action();
  await page.waitForSelector("#penalties[data-offball-result=won]");
 }
 const won=await data();
 await page.waitForSelector("#penalties[data-offball-stage=advance][data-match-phase=tactical]");
 const initial=await data();
 assert.equal(initial.offballX,won.offballX);assert.equal(initial.offballY,won.offballY);
 if(initial.offballRole==="intercept"){
  await action();await page.waitForFunction(()=>!document.querySelector("#pk-tactical-action").disabled||document.querySelector("#penalties").dataset.progressResult);
 }
 for(let i=0;i<44;i++){
  const d=await data();if(d.progressResult||d.matchPhase!=="tactical")break;await towards(d,85);
 }
 const final=await data();assert.equal(final.progressResult,"advanced",JSON.stringify(final));
 assert.notEqual(final.offballX,initial.offballX);
 return final;
};
