const M=require("../career-model.js"),P=require("../penalty-model.js"),test=require("node:test"),assert=require("node:assert/strict");
test("three distinct opportunities score consecutively, save once, retain legacy data",()=>{
 let s=M.advance(M.fresh("goldingen"),M.KICKOFF),m=M.highlight(s);const chances=M.chancesFor(s,m);
 assert.deepEqual(chances.map(x=>x.scenario),["through","cross","wing"]);
 const layouts=chances.map(x=>P.layoutFor({...m,...x}));assert.equal(new Set(layouts.map(x=>JSON.stringify(x.origin))).size,3);
 const events=chances.map((x,i)=>({minute:x.minute,outcome:["Goal","Assist","Miss"][i]}));
 let token="1234567890abcdef";s=M.startHighlight(s,token);
 assert.equal(M.finishHighlight(s,token,events.slice(0,1)),s);
 const done=M.finishHighlight(s,token,events);assert.equal(M.playerStats(done).appearances,1);assert.equal(M.playerStats(done).goals,1);assert.equal(M.playerStats(done).assists,1);
 const score=M.scoreAt(s,m,90,events);assert.deepEqual(done.results[m.id],score);
 assert.deepEqual(M.restore(JSON.parse(JSON.stringify(done))),done);assert.equal(M.finishHighlight(done,token,events),done);
 assert.equal(M.scoreAt(s,m,chances[0].minute-1,events).homeGoals,M.scoreAt(s,m,chances[0].minute-1,[]).homeGoals);
});
test("open shot is deterministic, uses actual position and delayed keeper",()=>{
 const from={x:-3,z:2},a=P.openShot(P.aim(2.8,1.8),.7,from),b=P.openShot(P.aim(2.8,1.8),.7,from);
 assert.deepEqual(a,b);assert.deepEqual(a.from,from);assert.equal(a.plan.react,.18);assert(P.contactTime<P.runTime);
 assert.equal(P.openShot(P.aim(4,2.4),.7,from).result,"Miss");
 assert.notEqual(P.openShot(P.aim(0,.8),.6,from).result,"Goal");
 const weak=P.openShot(P.aim(2.8,1.8),.03,from);assert.equal(weak.result,"Miss");assert(weak.toZ<11);assert.deepEqual(P.ball(weak,weak.duration+1),P.ball(weak,weak.duration));
});