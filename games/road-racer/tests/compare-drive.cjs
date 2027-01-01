// Freeze only the next animation callback while capturing the exact same
// physics step in the reference build and the candidate. Never set car pose.
const {chromium}=require('playwright-core')
const {localGameServer}=require('./local-test-server.cjs')
const assert=require('node:assert/strict')
const path=require('node:path')
async function run(){
 const site=await localGameServer()
 const browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE,args:['--enable-unsafe-swiftshader']})
 try{
 for(const mobile of [false,true]){
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile})
  const p=await context.newPage()
  const tap=s=>mobile?p.tap(s):p.click(s)
  await p.addInitScript(()=>{
   const raf=window.requestAnimationFrame.bind(window)
   window.requestAnimationFrame=f=>raf(t=>{if(!window.holdDriveFrame||f.name!=='tick')f(t)})
  })
  await p.goto(site.url)
  await tap('#tab-settings');await tap('#rr-map-storage');await p.selectOption('#rr-kind','road')
  await tap('#motor-east button:text("Pobierz")')
  await p.waitForSelector('#motor-east button:text("Wybierz")')
  await p.waitForFunction(()=>navigator.serviceWorker.controller!==null)
  await context.setOffline(true)
  await p.goto(site.url+'?free=online&pack=motor-east&start=0&play=1')
  await p.waitForFunction(()=>typeof roam!=='undefined'&&state==='drive')
  for(const distance of [204,508,612]){
   const result=await p.evaluate(distance=>{
    window.holdDriveFrame=true
    keys.add('KeyW')
    for(let j=0;j<5000&&roam.pose.cursor.metres<distance;j++){
     const p=roam.pose,e=p.edge
     const turn=roam.net.next(e).find(r=>r.w.kind.endsWith('_link'))
     const a=turn&&e.len-p.cursor.offset<8?-Math.PI/2-turn.angle:-Math.PI/2-e.angle+Math.atan2(p.lateral-(e.w.kind.endsWith('_link')?0:1.7),24)
     const d=Math.atan2(Math.sin(a-p.yaw),Math.cos(a-p.yaw))
     keys.delete('KeyA');keys.delete('KeyD')
     if(Math.abs(d)>.004)keys.add(d>0?'KeyA':'KeyD')
     step(.01)
    }
    keys.clear();draw()
    const q=roam.pose
    return {metres:q.cursor.metres,x:q.x,z:q.z,y:q.y,way:q.edge.id,v}
   },distance)
   assert(Math.abs(result.metres-distance)<.31)
   console.log(mobile,distance,JSON.stringify(result))
   await p.screenshot({path:path.join(process.env.RR_CAPTURE,'fixed-'+distance+'-'+(mobile?'touch':'desktop')+'.png')})
  }
  await context.close()
 }
 }finally{await browser.close();await site.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
