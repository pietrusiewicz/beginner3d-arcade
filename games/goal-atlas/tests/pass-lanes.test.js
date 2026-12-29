const M=require("../penalty-model.js"),test=require("node:test"),assert=require("node:assert/strict");test("short and through lanes reach different receivers with physical outcomes",()=>{
 for(const scenario of ["through","cross","wing"]){
  const layout=M.layoutFor({id:"r1m1",kind:"shot",scenario}),options=M.passOptions(layout);
  assert.equal(options.length,2);assert.notDeepEqual(options[0].target,options[1].target);assert(options[1].target.z>options[1].position.z);
  for(const opt of options){
   const from=layout.origin,p=M.clamp(Math.hypot(opt.target.x-from.x,opt.target.z-from.z)/18+.22,.35,.77);
   const shot=M.passLane(layout,p,opt,null);assert.deepEqual(shot.to,opt.target);assert.deepEqual(shot.follow.from,opt.target);assert.equal(shot.result,shot.follow.result==="Goal"?"Assist":"Pass completed");
   const weak=M.passLane(layout,.01,opt,null);assert.equal(weak.result,"Missed pass");assert.notDeepEqual(weak.to,opt.target);
   const block=M.passLane(layout,p,opt,{x:(from.x+opt.target.x)/2,z:(from.z+opt.target.z)/2});assert.equal(block.result,"Intercepted");
  }
 }
 assert.equal(M.passOptions(M.layoutFor(null)).length,0);
});