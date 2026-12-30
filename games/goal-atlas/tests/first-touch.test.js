const test=require("node:test"),assert=require("node:assert/strict");
const M=require("../penalty-model"),C=require("../career-model");

test("First touch, shot and pass meet the ball with distinct follow-throughs",()=>{
  const pose=(progress,flight,trap,pass)=>M.kickPose(progress,flight,false,{x:0,z:0},0,0,{x:0,z:0},0,true,trap,pass);
  const contact=pose(1,0,0,false).right;
  assert.deepEqual(pose(1,0,0,true).right,contact);
  assert.deepEqual(pose(0,0,1,false).right,contact);
  assert(pose(1,.15,0,true).right[1]<pose(1,.15,0,false).right[1]);
  assert(M.turn(3,-3,.02,0)>3);
  assert(Math.abs(Math.sin(M.turn(3,-3,.02,1)+3))<1e-8);
});
test("A quick pass reaches a free runner but cannot bypass a defender",()=>{
  for(const scenario of ["through","cross","wing"]){
    const l=M.layoutFor({kind:"shot",id:"r1m1",scenario});
    for(const option of M.passOptions(l)){
      const power=M.passPower(l.origin,option.target);
      assert.match(M.passLane(l,power,option,null).result,/Assist|Pass completed/);
      const blocker={x:(l.origin.x+option.target.x)/2,z:(l.origin.z+option.target.z)/2};
      const shot=M.passLane(l,power,option,blocker);
      assert.equal(shot.result,"Intercepted");
      assert.match(M.outcomeHint(shot),/other runner/);
    }
  }
});
test("Every competition can simulate and reload the opening round",()=>{
  assert.equal(C.competitions.length,15);
  for(const league of C.competitions){
    const state=C.fresh(league.clubs[0].id,league.id);
    const played=C.simulate(C.advance(state,C.roundsFor(state)[0].day));
    assert(Object.keys(played.results).length>0,league.id);
    assert.deepEqual(C.restore(JSON.parse(JSON.stringify(played))),played,league.id);
  }
});
