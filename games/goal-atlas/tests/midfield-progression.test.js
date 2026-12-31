const {test}=require("node:test");
const assert=require("node:assert/strict"),M=require("../match-view");
function acquire(scenario,team){
 let s=M.tacticalStart(scenario,team);
 for(let i=0;i<470&&!s.result;i++){const t=s.role==="support"?s.to:s.ball,dx=t.x-s.player.x,dy=t.y-s.player.y;s=M.tacticalStep(s,{x:dx/Math.max(1,Math.hypot(dx,dy)),y:dy/Math.max(1,Math.hypot(dx,dy))},.016,Math.hypot(dx,dy)<4);}
 assert.equal(s.result,"won");return s;
}
function advance(state,pass=false){
 for(let i=0;i<600&&!state.result;i++){
  const dx=state.to.x-state.player.x,dy=state.to.y-state.player.y;
  state=M.progressionStep(state,{x:dx/Math.max(1,Math.hypot(dx,dy)),y:dy/Math.max(1,Math.hypot(dx,dy))},.016,pass&&i===0);
 }
 return state;
}
for(const team of ["home","away"]){
 test(team+" midfield win does not teleport: dribble or completed pass is required",()=>{
  for(const scenario of ["through","cross","wing"]){
   const recovered=acquire(scenario,team),a=M.progressionStart(recovered);
   assert.equal(a.result,null);assert.deepEqual(a.player,recovered.player);assert.deepEqual(a.ball,recovered.ball);
   assert.equal(M.progressionStep(a,{x:0,y:0},.016).result,null);
   const completed=advance(a,scenario==="cross");assert.equal(completed.result,"advanced",scenario);
   assert(team==="home"?completed.player.x>78:completed.player.x<22);
   assert.equal(M.progressionStep(completed,{x:1,y:0},.06),completed);
  }
 });
 test(team+" pass travels from midfield instead of teleporting; failed pass/possession ends attack",()=>{
  const a=M.progressionStart(acquire("cross",team));
  const launch=M.progressionStep(a,{x:0,y:0},.016,true);
  assert(launch.pass);assert.deepEqual(launch.ball,a.ball);assert.equal(launch.result,null);
  const travelling=M.progressionStep(launch,{x:0,y:0},.06,false);
  assert.notDeepEqual(travelling.ball,a.ball);assert.deepEqual(travelling.player,a.player);assert.equal(travelling.result,null);
  let challenge=a;for(let i=0;i<600&&!challenge.result;i++){const dx=challenge.defender.x-challenge.player.x,dy=challenge.defender.y-challenge.player.y;challenge=M.progressionStep(challenge,{x:dx/Math.max(1,Math.hypot(dx,dy)),y:dy/Math.max(1,Math.hypot(dx,dy))},.016,false);}assert.equal(challenge.result,"lost");
  const blocked=M.progressionStart(acquire("through",team));
  assert.equal(advance(blocked,true).result,"intercepted");
  let idle=M.progressionStart(acquire("wing",team));
  for(let i=0;i<600&&!idle.result;i++)idle=M.progressionStep(idle,{x:0,y:0},.016,false);
  assert.match(idle.result,/lost|timeout/);assert.notEqual(idle.result,"advanced");
 });
}

const P=require("../penalty-model");
for(const team of ["home","away"]){
 test(team+" crossing the depth line outside the marked ring does not trigger a shot",()=>{
  const start=M.progressionStart(acquire("wing",team));
  const player={x:start.to.x,y:start.to.y===22?47:17};
  const state={...start,player,ball:player};
  const outside=M.progressionStep(state,{x:0,y:0},.016);
  assert.equal(outside.result,null);
  assert.equal(advance(outside).result,"advanced");
 });
 test(team+" switching flanks carries the attack into the matching shooting lane",()=>{
  const start=M.progressionStart(acquire("cross",team));
  const completed=advance(start,true);
  assert.equal(completed.result,"advanced");
  assert.notEqual(Math.sign(start.player.y-32),Math.sign(completed.player.y-32));
  for(const scenario of ["wing","through","cross"]){
   const initial=P.layoutFor({kind:"shot",id:"r1m1",scenario});
   const switched=P.attackingLayout(initial,completed);
   const other=P.attackingLayout(initial,{...completed,player:{...completed.player,y:64-completed.player.y}});
   assert.equal(Math.sign(switched.origin.x),Math.sign(completed.player.y-32)*(team==="home"?1:-1));
   for(const key of ["origin","incoming","receiver","defenderStart"]){
    assert.equal(switched[key].x,-other[key].x);
    assert.equal(switched[key].z,other[key].z);
   }
   assert.equal(P.attackingLayout(initial,start),initial);
  }
 });
}
