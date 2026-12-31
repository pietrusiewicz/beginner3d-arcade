const {test}=require('node:test'),assert=require('node:assert/strict'),M=require('../match-view.js');
for(const team of ['home','away'])for(const scenario of ['through','cross','wing'])test(`${scenario} ${team}: movement and timing control acquisition`,()=>{
 let st=M.tacticalStart(scenario,team);const frozen=M.tacticalStep(st,{x:0,y:0},.016,true);assert.equal(frozen.result,null);
 for(let i=0;i<470&&!st.result;i++){const t=st.role==='support'?st.to:st.ball,dx=t.x-st.player.x,dy=t.y-st.player.y;st=M.tacticalStep(st,{x:dx/Math.max(1,Math.hypot(dx,dy)),y:dy/Math.max(1,Math.hypot(dx,dy))},.016,Math.hypot(dx,dy)<4);}
 assert.equal(st.result,'won');assert.deepEqual(st.ball,st.player);assert.equal(M.tacticalStep(st,{x:1,y:0},1),st);
 const view=M.tacticalData(st);assert.deepEqual((team==='home'?view.home:view.away)[9],st.player);
 let missed=M.tacticalStart(scenario,team);for(let i=0;i<150;i++)missed=M.tacticalStep(missed,{x:0,y:0},1);assert.equal(missed.result,'missed');assert.equal(missed.elapsed,8);
});