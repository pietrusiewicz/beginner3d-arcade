const {test}=require("node:test");
const assert=require("node:assert/strict");
const M=require("../penalty-model");
const near=(a,b,tol=1e-6)=>assert(Math.abs(a-b)<tol,`${a} vs ${b}`);
const neutral=()=>.5,centre={side:0,high:false};
test("gravity and initial horizontal inertia remain continuous through defender contact",()=>{
 const from={x:-3,z:-2},target=M.aim(2.2,1.3),clear=M.shoot(target,.7,0,centre,neutral,"normal",from);
 const t=clear.duration*.3,impact=M.ball(clear,t);
 const blocked=M.shoot(target,.7,0,centre,neutral,"normal",from,{x:impact.x,z:impact.z});
 assert.equal(blocked.result,"Blocked");near(blocked.duration,t);
 for(let i=0;i<20;i++){const a=M.ball(clear,t*i/20),b=M.ball(blocked,t*i/20);near(a.x,b.x);near(a.y,b.y);near(a.z,b.z);}
 const step=.01,p=M.ball(clear,.1),q=M.ball(clear,.1+step),r=M.ball(clear,.1+2*step);
 near((r.y-2*q.y+p.y)/step**2,-9.81,1e-5);near(r.z-2*q.z+p.z,0);
 const next=M.ball(blocked,t+.05);
 assert(next.z<impact.z&&next.x>impact.x,"blocked ball preserves reflected and lateral movement");
 assert(Math.hypot(next.x-impact.x,next.y-impact.y,next.z-impact.z)<1);
});
test("keeper rebound falls, bounces and eventually rolls to rest",()=>{
 const shot=M.shoot(M.aim(0,.8),.6,0,centre,neutral);
 assert.equal(shot.result,"Saved");
 const heights=[];for(let i=0;i<300;i++)heights.push(M.ball(shot,shot.duration+i*.01).y);
 assert(heights.every(h=>h>=.11));
 const first=heights.findIndex(h=>h<.12);assert(first>0&&Math.max(...heights.slice(first+2,first+40))>.15);
 const a=M.ball(shot,shot.duration+10),b=M.ball(shot,shot.duration+11);near(a.y,.11);near(a.z,b.z);
 near(M.ballSpin(shot,shot.duration+10),M.ballSpin(shot,shot.duration+11));
});
test("goal remains inside net; frame misses rebound; high power keeps shorter flight",()=>{
 const a=M.shoot(M.aim(2.6,1.8),.5,0,centre,neutral),b=M.shoot(M.aim(2.6,1.8),.75,0,centre,neutral);
 assert.equal(a.result,"Goal");assert.equal(b.result,"Goal");assert(b.duration<a.duration);
 for(const shot of [a,b])for(let i=0;i<200;i++){const p=M.ball(shot,shot.duration+i*.02);assert(p.z>=11-1e-8&&p.z<=12.29+1e-8&&p.y<=2.33+1e-8&&Math.abs(p.x)<=3.55+1e-8);}
 const post=M.shoot(M.aim(3.66,1),.6,0,centre,neutral);assert.equal(post.result,"Miss");assert(post.frame);assert(M.ball(post,post.duration+.03).z<11);
 const bar=M.shoot(M.aim(0,2.44),.6,0,centre,neutral);assert.equal(bar.result,"Miss");assert(bar.frame);assert(M.ball(bar,bar.duration+.03).z<11);
});
test("passes lose rolling speed; intercepted pass follows same path; weak shots stop on the turf",()=>{
 const layout=M.layoutFor({kind:"shot",id:"r1m1",scenario:"through"}),opt=M.passOptions(layout)[0],p=M.passPower(layout.origin,opt.target);
 const shot=M.passLane(layout,p,opt,null);
 const d=t=>Math.hypot(M.ball(shot,t).x-shot.from.x,M.ball(shot,t).z-shot.from.z);
 const t=shot.passDuration/4;
 assert(d(t)-d(0)>d(2*t)-d(t));assert(d(2*t)-d(t)>d(3*t)-d(2*t));
 const defender={x:(shot.from.x+shot.to.x)/2,z:(shot.from.z+shot.to.z)/2};
 const stopped=M.passLane(layout,p,opt,defender);
 assert.equal(stopped.result,"Intercepted");const a=M.ball(shot,stopped.duration*.9),b=M.ball(stopped,stopped.duration*.9);
 near(a.x,b.x);near(a.z,b.z);near(M.ball(stopped,stopped.duration).x,defender.x);
 near(M.ballSpin(shot,shot.passDuration),M.ballSpin(shot,shot.passDuration+shot.settle*.5));
 const weak=M.openShot(M.aim(2,1.5),.01,{x:0,z:-5});assert(weak.short);
 assert.deepEqual(M.ball(weak,weak.duration+1),M.ball(weak,weak.duration+2));
 near(M.ball(weak,weak.duration).y,.11);
});
