const {chromium}=require('playwright-core')
const {localGameServer}=require('./local-test-server.cjs')
const assert=require('node:assert/strict')
async function run(){
 const site=await localGameServer()
 const b=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE,args:['--enable-unsafe-swiftshader']})
 try{
 for(const mobile of [false,true]){
  const ctx=await b.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile})
  const p=await ctx.newPage(),errors=[],requests=[]
  p.on('pageerror',e=>errors.push(e.message));ctx.on('request',r=>requests.push(r.url()))
  const tap=s=>mobile?p.tap(s):p.click(s)
  const client=await ctx.newCDPSession(p)
  async function press(code,on){
   if(!mobile)return on?p.keyboard.down(code):p.keyboard.up(code)
   const r=await p.locator('[data-key="'+code+'"]').boundingBox()
   return client.send('Input.dispatchTouchEvent',{type:on?'touchStart':'touchEnd',touchPoints:on?[{x:r.x+r.width/2,y:r.y+r.height/2}]:[]})
  }
  try{
   await p.goto(site.url)
   await tap('#tab-settings');await tap('#rr-map-storage');await p.selectOption('#rr-kind','road')
   for(const id of ['east','south','coast']){
    await tap('#motor-'+id+' button:text("Pobierz")')
    await p.waitForSelector('#motor-'+id+' button:text("Wybierz")')
   }
   await p.waitForFunction(()=>navigator.serviceWorker.controller!==null)
   await tap('#motor-east button:text("Wybierz")')
   assert(!await p.isChecked('#motor-guidance'))
   await ctx.setOffline(true)
   await tap('#motor-east button:text("Jedź")')
   await p.waitForURL(/pack=motor-east/)
   await p.reload()
   await p.waitForFunction(()=>typeof roam!=='undefined'&&state==='drive')
   await press('KeyW',true);await p.waitForFunction(()=>v>4);await press('KeyW',false)
   const initial=await p.evaluate(()=>roam.pose.yaw)
   await press('KeyD',true);await p.waitForFunction(y=>roam.pose.yaw<y-.025,initial);await press('KeyD',false)
   console.log('input',mobile,initial,await p.evaluate(()=>roam.pose.yaw))
   for(const [id,ref,i] of [['south','S51',3],['coast','A1',3]]){
    await p.goto(site.url+'?free=online&pack=motor-'+id+'&start='+i+'&play=1')
    await p.waitForFunction(()=>typeof roam!=='undefined'&&state==='drive')
    const result=await p.evaluate(()=>{
     const n=roam.net,p=roam.pose,c=p.cursor,obj=car
     if(n.guidance)throw Error('guidance enabled')
     let maxPitch=0,maxYaw=0,seams=0,exit=0
     const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
     for(let j=0;j<18000;j++){
      const e=p.edge,next=n.next(e).find(r=>r.w.kind.endsWith('_link'))
      const ramp=e.w.kind.endsWith('_link')
      const select=!ramp&&next&&e.len-c.offset<11
      const desired=select?-Math.PI/2-next.angle:-Math.PI/2-e.angle+Math.atan2(p.lateral-(ramp?0:1.6),16)
      const diff=wrap(desired-p.yaw)
      keys.clear()
      if(v<20)keys.add('KeyW')
      if(Math.abs(diff)>.004)keys.add(diff>0?'KeyA':'KeyD')
      const oldPitch=p.cameraPitch,oldYaw=p.view,before=v
      step(.01)
      maxPitch=Math.max(maxPitch,Math.abs(p.cameraPitch-oldPitch))
      maxYaw=Math.max(maxYaw,Math.abs(wrap(p.view-oldYaw)))
      if(Math.floor(p.x/500)+','+Math.floor(p.z/500)!==n.cell){
       roam.render(false,1);seams++
       if(car!==obj||p.cursor!==c||v<before-.2)throw Error('reset')
      }
      if(ramp&&!exit)exit=c.metres
      if(exit&&c.metres>exit+31)break
     }
     keys.clear();draw()
     return {exit,metres:c.metres,way:p.edge.id,kind:p.edge.w.kind,maxPitch,maxYaw,seams}
    })
    console.log(ref,mobile,result)
    assert(result.exit&&result.metres>result.exit+30&&result.kind.endsWith('_link'))
    assert(result.seams&&result.maxPitch<.01&&result.maxYaw<.04)
    await p.screenshot({path:ref+'-manual-exit-'+(mobile?'touch':'desktop')+'.png'})
   }
   assert.deepEqual(errors,[]);assert(!requests.some(r=>!r.startsWith(site.origin+'/')))
  }catch(e){console.error((await p.locator('body').innerText()).slice(-700));throw e}
  await ctx.close()
 }
 }finally{await b.close();await site.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
