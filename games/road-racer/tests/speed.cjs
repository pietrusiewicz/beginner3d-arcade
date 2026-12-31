// Real-time speed calibration. No clock overrides or direct changes to car state.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
async function test(){
 const b=await chromium.launch({...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:process.env.CI?{}:{channel:'chrome'}),args:['--enable-unsafe-swiftshader']})
 try{
  const p=await b.newPage({viewport:{width:1160,height:670},offline:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(pathToFileURL(__dirname+'/../index.html').href+'?route=wegorzewo')
  await p.waitForFunction(()=>typeof previous!=='undefined'&&previous==='menu')
  await p.click('#tab-settings');await p.click('#assist');await p.click('#go')
  await p.keyboard.down('w')
  const result=await p.evaluate(async()=>{
   let origin,first,zero100,zero150,prev,at,metres=0,frames=0,maxGap=0
   const frameTime=()=>new Promise(requestAnimationFrame)
   while(state==='drive'&&t<38){
    const now=await frameTime()
    if(!origin&&countdown<=0)origin=now-t*1000
    const hud=Number(document.querySelector('#speed').textContent)
    if(!zero100&&v*3.6>=100)zero100={sim:t,wall:(now-origin)/1000}
    if(!zero150&&v*3.6>=150)zero150=t
    if(t<28)continue
    // Sum ground-plane chords between rendered positions, independently of s and v.
    const {x,z}=car.position
    if(!first){first={now,s,t,hud};prev={now,x,z}}
    metres+=Math.hypot(x-prev.x,z-prev.z)
    maxGap=Math.max(maxGap,now-prev.now)
    prev={now,x,z};frames++
    if(now-first.now>=6000){
     const seconds=(now-first.now)/1000
     at={seconds,metres,worldKmh:metres*3.6/seconds,routeMetres:s-first.s,sim:t-first.t,
      startHud:first.hud,hud,gear,rpm,frames,maxGap,fov:camera.fov}
     break
    }
   }
   return {zero100,zero150,at}
  })
  console.log(JSON.stringify(result))
  const shot=async name=>{if(process.argv[2])await p.screenshot({path:process.argv[2]+'/'+name+'.png'})}
  await shot('vmax')
  await p.keyboard.up('w');await p.keyboard.down('s')
  const stop=await p.evaluate(async()=>{
   const start=s,stamp=t
   let from
   while(v>0&&t-stamp<8){
    if(!from&&v*3.6<=100)from=s
    await new Promise(requestAnimationFrame)
   }
   return {distance:s-start,from100:s-from,seconds:t-stamp,v}
  })
  console.log(JSON.stringify(stop))
  assert.equal(stop.v,0)
  assert(result.at.gear===5&&Math.abs(result.at.startHud-result.at.hud)<=1)
  assert(Math.abs(result.at.metres-result.at.routeMetres)<1)
  assert(Math.abs(result.at.worldKmh-result.at.hud)<2)
  assert(result.zero100.sim>3.4&&result.zero100.sim<3.9&&result.zero150<7.4)
  assert(result.at.hud>=189&&result.at.hud<=193&&stop.distance<90)
  assert(stop.from100>18&&stop.from100<28)
  await p.keyboard.up('s')
  await p.setViewportSize({width:390,height:844})
  // Sample the Giżycko approach at full speed, then steer into the rail
  // with live input so the camera follows the entire lateral movement.
  const bend=await p.evaluate(()=>{
   let worst=0,minGap=Infinity
   for(let d=22035;d<22160;d+=2){
    s=d;v=53;draw()
    camera.updateMatrixWorld()
    worst=Math.max(worst,Math.abs(car.position.clone().project(camera).x))
    minGap=Math.min(minGap,camera.position.y-ground(camera.position.x,camera.position.z))
   }
   s=22090;v=53;gear=5;rpm=6680;gas=1;brake=shiftTime=blip=0;keys.add('KeyW');draw()
   return {worst,minGap,fov:camera.fov}
  })
  console.log({bend})
  assert(bend.worst<.5&&bend.minGap>2)
  await shot('bend-mobile')
  const before=await p.evaluate(()=>v)
  await p.keyboard.down('d')
  await p.waitForFunction(()=>condition<100)
  const impact=await p.evaluate(before=>({before,v,condition,contact,projected:car.position.clone().project(camera).x}),before)
  await p.keyboard.up('d')
  await shot('contact-mobile')
  console.log({impact})
  assert(impact.contact===1&&impact.condition<100&&impact.v>0&&impact.v<impact.before&&Math.abs(impact.projected)<.95)
  // Use a real uninterrupted two-way segment, without extending the graph.
  await p.goto(pathToFileURL(__dirname+'/../index.html').href+'?free=wegorzewo')
  await p.waitForFunction(()=>typeof previous!=='undefined'&&previous==='menu')
  await p.click('#go')
  const city=await p.evaluate(()=>{
   const edge=[...roam.net.roads].sort((a,b)=>b.len-a.len)[0]
   const yaw=Math.atan2(-edge.dx,-edge.dz),a=roam.pose
   Object.assign(a,{edge,x:edge.u.x+edge.dx,z:edge.u.z+edge.dz,yaw,bearing:yaw,view:yaw})
   keys.add('KeyW')
   for(let i=0;i<2000&&s<edge.len-8;i++)step(.01)
   keys.clear();draw()
   return {length:edge.len,s,t,v,blocked:a.blocked,hud:+document.querySelector('#speed').textContent}
  })
  console.log({city})
  assert(!city.blocked&&city.t===0&&city.hud===Math.round(city.v*3.6))
  assert(city.v>27&&city.v<=30)
  assert.deepEqual(errors,[])
 }finally{await b.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
