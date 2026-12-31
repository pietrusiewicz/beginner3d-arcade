const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {localGameServer}=require('./local-test-server.cjs')
async function test(){
 const browser=await chromium.launch({...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:process.env.CI?{}:{channel:'chrome'}),args:['--enable-unsafe-swiftshader']})
 const site=await localGameServer()
 try{
  for(const mobile of [false,true]){
   const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1160,height:720},hasTouch:mobile,isMobile:mobile})
   await site.restrict(page)
   const errors=[];page.on('pageerror',e=>errors.push(e.message))
   await page.goto(site.url+'?free=goldap')
   await page.waitForFunction(()=>typeof previous!=='undefined'&&roam&&previous==='menu')
   await page.click(mobile?'#touch-mode':'#keyboard')
   await page.click('#go')
   const result=await page.evaluate(()=>{
    const a=roam.pose,net=roam.net
    const wrap=d=>Math.atan2(Math.sin(d),Math.cos(d))
    function init(e,x,z,yaw,speed){
     state='menu';start()
     Object.assign(a,{x,z,yaw,view:yaw,bearing:yaw,speed,edge:e,blocked:false,end:false,turn:0,braking:0})
     v=Math.abs(speed);keys.clear()
    }
    const edge=(u,w)=>[...net.roads].find(e=>e.u.id===u&&e.v.id===w)
    const fixtures=[
     [3024724093,3024724095,1,-3.69,.2],
     [3024724095,1850364906,-1,-3.69,-.2],
     [1850364982,14290602470,-1,3.69,.2],
     [14290602472,1850364982,1,3.69,-.2]
    ]
    // These actual Osiedle I bends stopped the car in one production 10ms
    // substep despite a shallow scrape and a connected next road segment.
    const scrapes=fixtures.map(([u,w,dir,offset,angle])=>{
     const e=edge(u,w),t=dir===1?e.len-.5:.5
     const yaw=Math.atan2(-dir*e.dx,-dir*e.dz)+angle
     init(e,e.u.x+t*e.dx-offset*e.dz,e.u.z+t*e.dz+offset*e.dx,yaw,8)
     keys.add('KeyW')
     let blocks=0,minV=8,maxGap=0,maxMove=0
     for(let i=0;i<20;i++){
      const {x,z}=a;step(.01);blocks+=a.blocked;minV=Math.min(minV,v)
      maxGap=Math.max(maxGap,net.nearest(a.x,a.z,a.edge).gap)
      maxMove=Math.max(maxMove,Math.hypot(a.x-x,a.z-z))
     }
     keys.clear()
     return {u,w,street:e.name,blocks,minV,s,maxGap,maxMove,crossed:a.edge!==e}
    })
    // Two normal manually steered local turns, either direction.
    const turns=[[1850364906,3024724097,3024724095,8],[1850364912,11016324764,11016324763,8]].map(([id,from,to,lead])=>{
     const n=[...net.nodes].find(n=>n.id===id),arm=id=>n.edges.find(e=>e.u.id===id||e.v.id===id)
     const e=arm(from),f=arm(to),dir=n===e.v?1:-1,sign=n===f.u?1:-1
     const yaw=Math.atan2(-dir*e.dx,-dir*e.dz),aim=Math.atan2(-sign*f.dx,-sign*f.dz)
     const delta=wrap(aim-yaw),offset=Math.min(e.len-.3,20)
     init(e,n.x-dir*offset*e.dx,n.z-dir*offset*e.dz,yaw,8)
     let minV=8,turned=false,maxGap=0
     for(let i=0;i<550&&s<offset+9&&!a.blocked;i++){
      keys.clear();if(v<8)keys.add('KeyW')
      if(s>=offset-lead&&!turned){if(Math.abs(wrap(a.yaw-yaw))<Math.abs(delta)-.12)keys.add(delta>0?'KeyA':'KeyD');else turned=true}
      step(.01);minV=Math.min(minV,v);maxGap=Math.max(maxGap,net.nearest(a.x,a.z,a.edge).gap)
     }
     keys.clear()
     return {id,s,required:offset+9,minV,maxGap,blocked:a.blocked,onBranch:a.edge===f}
    })
    // An actual near-perpendicular exit over a curb must still stop.
    const straight=[...net.roads].find(e=>e.len>30),t=straight.len/2
    const yaw=Math.atan2(-straight.dx,-straight.dz)-1.5
    init(straight,straight.u.x+t*straight.dx-3.69*straight.dz,straight.u.z+t*straight.dz+3.69*straight.dx,yaw,8)
    keys.add('KeyW');step(.01);keys.clear()
    const hard={blocked:a.blocked,end:a.end,v,gap:net.nearest(a.x,a.z,a.edge).gap}
    // An actual unavailable road tip must retain its visible stop barrier.
    const tip=[...net.nodes].find(n=>n.edges.length===1&&n.edges[0].len>18)
    const e=tip.edges[0],dir=tip===e.v?1:-1,angle=Math.atan2(-dir*e.dx,-dir*e.dz)
    init(e,tip.x-dir*e.dx*10,tip.z-dir*e.dz*10,angle,0)
    keys.add('KeyW');for(let i=0;i<300;i++)step(.01)
    keys.clear();draw()
    return {scrapes,turns,hard,end:{blocked:a.blocked,end:a.end,v,gap:Math.hypot(tip.x-a.x,tip.z-a.z),warning:$('#free-street').textContent}}
   })
   console.log(mobile?'phone':'desktop',JSON.stringify(result))
   assert.equal(result.scrapes.length,4)
   for(const r of result.scrapes)assert(r.street==='Osiedle I'&&!r.blocks&&r.minV>7&&r.s>1.5&&r.maxGap<=3.70001&&r.maxMove<.1&&r.crossed)
   for(const r of result.turns)assert(r.s>=r.required&&r.onBranch&&!r.blocked&&r.minV>7&&r.maxGap<=3.70001)
   assert(result.hard.blocked&&!result.hard.end&&result.hard.v===0&&result.hard.gap<=3.70001)
   assert(result.end.blocked&&result.end.end&&result.end.v===0&&result.end.gap<.15)
   assert.match(result.end.warning,/Zapora/)
   if(process.argv[2])await page.screenshot({path:process.argv[2]+'/goldap-end-'+(mobile?'phone':'desktop')+'.png'})
   assert.deepEqual(errors,[])
   await page.close()
  }
 }finally{await browser.close();await site.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
