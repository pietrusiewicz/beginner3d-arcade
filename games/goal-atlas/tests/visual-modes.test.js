const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"), vm=require("node:vm"), path=require("node:path");
const M=require("../penalty-model.js"), ArcadeGait=require("../../../assets/arcade-gait.js");
const catalog=require("../catalog/football-catalog.js");

// Exercise the actual view with a recording canvas. Coordinates below are CSS
// pixels, including on high-density screens. No production test hooks.
function fixture(width,height,dpr) {
  const buttons=["tpp","simple"].map(value=>({value,addEventListener(){},setAttribute(){}}));
  const trace={};
  let points=[];
  const ctx=new Proxy({
    beginPath(){points=[];},
    lineTo(x,y){points.push([x,y]);},
    arc(x,y){trace.target=[x,y];},
    fill(){
      if(this.fillStyle==="#fffdf0" && points.length===12){
        trace.ball=points[0].map((n,i)=>(n+points[6][i])/2);
      }
    },
    createLinearGradient:()=>({addColorStop(){}}),
    createRadialGradient:()=>({addColorStop(){}})
  },{get:(obj,key)=>obj[key]??(()=>{})});
  const canvas={clientWidth:width,clientHeight:height,getContext:()=>ctx,
    focus(){},getBoundingClientRect:()=>({left:0,top:0})};
  const env=vm.createContext({PenaltyModel:M,ArcadeGait,window:{FootballCatalog:catalog},devicePixelRatio:dpr,
    document:{createElement:()=>canvas,getElementById:()=>({querySelectorAll:()=>buttons})}});
  for(const file of ["stadium.js","penalty-view.js"]){
    vm.runInContext(fs.readFileSync(path.join(__dirname,"..",file),"utf8"),env);
  }
  return {view:env.penaltyView(canvas),buttons,trace,
    profile:vm.runInContext("GoalAtlasStadium.profile",env)};
}

test("ground profiles use the club colour and vary by competition",()=>{
  const {profile}=fixture(1280,800,1);
  const local=catalog.competitions.find(c=>c.id==="lv-3-west-2026").clubs[0];
  const premier=catalog.competitions.find(c=>c.id==="lv-virsliga-2026").clubs[0];
  const team=c=>({name:c.name,primary:c.color});
  assert.equal(profile(team(local)).accent,local.color);
  assert.notEqual(profile(team(local)).tier,profile(team(premier)).tier);
});

for(const size of [[1280,800,1],[390,844,2],[844,390,2]]){
  test("TPP and Simple preserve aim, dribble and flight at "+size.join("×"),()=>{
    const {view,buttons,trace}=fixture(...size);
    const club={name:"Training",primary:"#ffffff",secondary:"#252321"};
    for(const scenario of ["penalty","through","cross","wing"]){
      const layout=M.layoutFor({kind:scenario==="penalty"?"penalty":"open",scenario,id:"r1m1"});
      view.resize(layout);
      const target=M.aim(1.7,1.42),plan={side:1,high:true};
      const state={club,target,now:1,run:0,plan,flight:0,heading:0,walk:0,walkBlend:0};
      const shot=M.shoot(target,.7,0,plan,()=>.5,"normal",layout.origin);
      const captures=buttons.map(button=>{
        button.onclick();
        view.render(state);
        const aim=view.targetAt(...trace.target);
        assert.ok(Math.hypot(aim.x-target.x,aim.y-target.y)<1e-8);
        const ground=view.groundAt(size[0]/2,size[1]*.685);
        const expectedX=layout.kind==="open"?0:layout.origin.x*.55;
        assert.ok(Math.hypot(ground.x-expectedX,ground.z-layout.origin.z)<1e-8);
        const positions=[trace.target,trace.ball,view.groundAt(size[0]*.78,size[1]*.65)];
        for(const t of [0,.25,.5,.75,1]){
          trace.ball=null;
          view.render({...state,shot,run:1,flight:t*shot.duration});
          assert.ok(trace.ball?.every(Number.isFinite));
          positions.push(trace.ball);
        }
        return positions;
      });
      assert.deepEqual(captures[0],captures[1]);
    }
  });
}
