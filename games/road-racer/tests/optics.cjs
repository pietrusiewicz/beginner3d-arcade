// Same road station and camera targets for every speed. A throttle controller
// holds the requested speed, leaving the game clock and integrator untouched.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
async function test(){
 const b=await chromium.launch({...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:process.env.CI?{}:{channel:'chrome'}),args:['--enable-unsafe-swiftshader']})
 try{
  for(const mobile of [false,true]){
   const label=mobile?'phone':'desktop'
   const p=await b.newPage({offline:true,viewport:mobile?{width:390,height:844}:{width:1160,height:670},isMobile:mobile,hasTouch:mobile})
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   await p.goto(pathToFileURL(__dirname+'/../index.html').href+'?route=wegorzewo')
   await p.waitForFunction(()=>typeof previous!=='undefined'&&previous==='menu')
   await p.click('#tab-settings');await p.click('#assist');await p.click('#go')
   await p.evaluate(()=>{step(countdown);t=12})
   const shot=async name=>{if(process.argv[2])await p.screenshot({path:process.argv[2]+'/'+label+'-'+name+'.png'})}
   for(const kmh of [60,100,140]){
    const data=await p.evaluate(async target=>{
     state='drive';s=11812;v=target/3.6;x=angle=steer=shiftTime=0
     gear=target===60?2:target===100?3:4
     rpm=v*rpmRatio[gear-1];gas=.25;chaseOffset=null
     const ms=[],calls=[],tris=[]
     let start,prev,metres=0,hud=0,now
     for(let i=0;i<380;i++){
      if(v*3.6<target)keys.add('KeyW');else keys.delete('KeyW')
      now=await new Promise(requestAnimationFrame)
      if(i<20)continue
      const cur={x:car.position.x,z:car.position.z,now}
      if(prev){
       ms.push(now-prev.now);metres+=Math.hypot(cur.x-prev.x,cur.z-prev.z)
       hud+=Number(document.querySelector('#speed').textContent)*(now-prev.now)
       calls.push(renderer.info.render.calls);tris.push(renderer.info.render.triangles)
      }else start=now
      prev=cur
      if(now-start>=3000)break
     }
     keys.clear()
     // Freeze just the comparison shot. Measure projected travel of a fixed
     // reference at a fixed 4.16 m lateral offset during 1/60 s, in CSS pixels.
     s=11838;v=target/3.6;t=12;chaseOffset=null;draw()
     const point=distance=>frame(s+distance).at(4.16,.012).project(camera)
     const a=point(3),c=point(3-v/60)
     const flow=Math.hypot((a.x-c.x)*innerWidth,(a.y-c.y)*innerHeight)/2
     state=previous='pause'
     const stats=a=>{a.sort((x,y)=>x-y);return [a[a.length>>1],a[Math.floor(a.length*.95)],a.at(-1)].map(n=>+n.toFixed(2))}
     return {target,hud:hud/(now-start),kmh:metres*3600/(now-start),metres,elapsed:now-start,flow,fov:camera.fov,ms:stats(ms),calls:stats(calls),triangles:stats(tris)}
    },kmh)
    console.log(label,JSON.stringify(data))
    assert(Math.abs(data.hud-kmh)<1&&Math.abs(data.kmh-data.hud)<2&&data.flow>0)
    await shot(kmh)
   }
   for(const d of [22088,9980]){
    const stats=await p.evaluate(d=>{
     state='drive';s=d;v=100/3.6;gear=3;rpm=v*rpmRatio[2];chaseOffset=null
     draw();state=previous='pause'
     return {center:car.position.clone().project(camera).x,clearance:camera.position.y-ground(camera.position.x,camera.position.z)}
    },d)
    console.log(label,JSON.stringify({station:d,...stats}))
    assert(Math.abs(stats.center)<.5&&stats.clearance>2)
    await shot('km'+d)
   }
   assert.deepEqual(errors,[])
   await p.close()
  }
 }finally{await b.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
