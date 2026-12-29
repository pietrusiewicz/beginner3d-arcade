const test=require("node:test"),assert=require("node:assert/strict");const M=require("../penalty-model.js");
test("dribble moves the real ball, closes defensive gap and can lose possession",()=>{
 const layout=M.layoutFor({kind:"open",id:"r1m1"});let ball=layout.origin,defender=M.defenderAt(layout,0);
 const moved=M.dribbleStep(layout,ball,defender,{x:1,z:0},.06);assert(moved.ball.x>ball.x);assert.equal(moved.ball.z,ball.z);assert.notDeepEqual(moved.defender,defender);
 ball=moved.ball;defender=moved.defender;let tackled=false;
 for(let i=0;i<200;i++){const next=M.dribbleStep(layout,ball,defender,{x:0,z:0},.06);ball=next.ball;defender=next.defender;if(next.tackled){tackled=true;break;}}
 assert(tackled);const shot=M.shoot(M.aim(2,1.3),.65,0,{side:-1,high:false},()=>.5,"normal",ball);assert.deepEqual(shot.from,ball);
});
