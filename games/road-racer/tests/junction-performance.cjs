const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
async function test(){
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  for(const mobile of [false,true]){
   const label=mobile?'phone':'desktop'
   const p=await b.newPage({offline:true,viewport:mobile?{width:390,height:844}:{width:1160,height:670},isMobile:mobile,hasTouch:mobile})
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   await p.goto(pathToFileURL(__dirname+'/../index.html').href+'?free=wegorzewo')
   await p.waitForFunction(()=>typeof previous!=='undefined'&&previous==='menu')
   await p.click('#go')
   const result=await p.evaluate(async()=>{
    // Repeat the same turn through Książęca. Keep the production clock,
    // map, physics and renderer running. Only choose the key inputs here.
    const a=roam.pose,n=roam.net
    const intervals=[],calls=[],triangles=[]
    let turned=false,prev,peak=0,worst=0,worstAt=0
    const t0=performance.now()
    while(s<59&&performance.now()-t0<11000){
     const now=await new Promise(requestAnimationFrame)
     if(prev!==undefined){
      if(now-prev>worst){worst=now-prev;worstAt=s}
      intervals.push(now-prev)
      calls.push(renderer.info.render.calls)
      triangles.push(renderer.info.render.triangles)
     }
     prev=now
     keys.clear()
     if(v<8)keys.add('KeyW')
     if(s>=31.5&&!turned){
      if(Math.abs(a.yaw-n.heading)<1.38)keys.add('KeyA')
      else turned=true
     }
     peak=Math.max(peak,v)
    }
    keys.clear()
    const stats=a=>{a.sort((x,y)=>x-y);return [a[a.length>>1],a[Math.floor(a.length*.95)],a.at(-1)].map(n=>+n.toFixed(2))}
    return {s,worstAt,peak,blocked:a.blocked,street:a.edge.name,frames:intervals.length,over50:intervals.filter(d=>d>50.01).length,ms:stats(intervals),calls:stats(calls),triangles:stats(triangles)}
   })
   console.log(label,b.version(),JSON.stringify(result))
   assert(result.s>=59&&!result.blocked&&result.street==='Książęca')
   // The old whole-city batches submitted over 78k triangles on this turn.
   assert(result.triangles[1]<65000&&result.calls[1]<=130)
   if(process.argv[2])await p.screenshot({path:process.argv[2]+'/drive-'+label+'.png'})
   assert.deepEqual(errors,[])
   await p.close()
  }
 }finally{await b.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
