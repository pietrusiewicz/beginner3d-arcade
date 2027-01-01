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
   for(const [id,index,ref,exit] of [['east',0,'S7',true],['east',0,'S7',false],['south',1,'S51',false],['coast',2,'A1',false]]){
    await p.goto(site.url+'?free=online&pack=motor-'+id+'&start='+index+'&play=1')
    await p.waitForFunction(()=>typeof roam!=='undefined'&&state==='drive')
    if(exit){
     await p.evaluate(()=>{
      keys.add('KeyW')
      for(let j=0;j<6000&&roam.pose.cursor.metres<508;j++){
       const p=roam.pose,a=-Math.PI/2-p.edge.angle+Math.atan2(p.lateral-1.7,24)
       const d=Math.atan2(Math.sin(a-p.yaw),Math.cos(a-p.yaw))
       keys.delete('KeyD');keys.delete('KeyA')
       if(Math.abs(d)>.004)keys.add(d>0?'KeyA':'KeyD')
       step(.01)
      }
      keys.clear();draw()
     })
     await p.screenshot({path:'sign-'+(mobile?'touch':'desktop')+'.png'})
     await p.reload()
     await p.waitForFunction(()=>typeof roam!=='undefined'&&state==='drive')
    }
    const count=requests.length
    // This test driver feeds only gas and steering keys, never pose, edge or fork choice.
    const result=await p.evaluate(({exit,ref})=>{
     const p=roam.pose,n=roam.net,obj=car
     if(n.guidance||p.edge.w.ref!==ref)throw Error('wrong mode')
     keys.add('KeyW')
     const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
     let first,bridge=false,maxStep=0
     for(let i=0;i<22000;i++){
      const e=p.edge,before=v,x=p.x,z=p.z
      const a=-Math.PI/2-e.angle
      const next=n.next(e).find(r=>r.w.kind.endsWith('_link'))
      const wantExit=exit&&next&&e.len-p.cursor.offset<8
      const desired=wantExit?-Math.PI/2-next.angle:a+Math.atan2(p.lateral-(e.w.kind.endsWith('_link')?0:1.7),24)
      const err=wrap(desired-p.yaw)
      keys.delete('KeyA');keys.delete('KeyD')
      if(Math.abs(err)>.004)keys.add(err>0?'KeyA':'KeyD')
      step(.01)
      maxStep=Math.max(maxStep,Math.hypot(p.x-x,p.z-z))
      if(n.cell!==Math.floor(p.x/500)+','+Math.floor(p.z/500)){
       roam.render(false,1)
       if(!first)first=[before,v]
       if(v<before-.1||obj!==car||p!==roam.pose)throw Error('reset')
      }
      if(p.edge.w.bridge&&p.y>4)bridge=true
      if(p.cursor.metres>(exit?612:800)&&bridge&&first)break
     }
     keys.clear();draw()
     return {m:p.cursor.metres,kind:p.edge.w.kind,way:p.edge.id,first,bridge,maxStep,windows:n.windows}
    },{exit,ref})
    console.log('manual',mobile,ref,exit,JSON.stringify(result))
    assert(result.bridge&&result.first&&result.maxStep<.34&&result.m>(exit?610:799))
    assert.equal(result.kind.endsWith('_link'),exit)
    assert.equal(requests.length,count)
    await p.screenshot({path:ref+'-manual-'+(exit?'exit':'main')+'-'+(mobile?'touch':'desktop')+'.png'})
   }
   // Use a gas/brake/steering-only driver to exercise real on-ramps.
   for(const [id,i,ref] of [['east',5,'S7'],['south',12,'S51'],['coast',8,'A1']]){
    await p.goto(site.url+'?free=online&pack=motor-'+id+'&start='+i+'&play=1')
    await p.waitForFunction(()=>typeof roam!=='undefined'&&state==='drive')
    const entry=await p.evaluate(ref=>{
     const n=roam.net,p=roam.pose
     if(n.guidance||!p.edge.w.kind.endsWith('_link'))throw Error('invalid feeder')
     let joined=0
     for(let j=0;j<6500;j++){
      keys.clear()
      const a=-Math.PI/2-p.edge.angle+Math.atan2(p.lateral,8)
      const d=Math.atan2(Math.sin(a-p.yaw),Math.cos(a-p.yaw))
      if(Math.abs(d)>.006)keys.add(d>0?'KeyA':'KeyD')
      if(v<12)keys.add('KeyW')
      step(.01)
      if(!joined&&p.edge.w.ref===ref)joined=p.cursor.metres
      if(joined&&p.cursor.metres>joined+35)break
     }
     keys.clear();draw()
     return [joined,p.cursor.metres,p.edge.w.ref,p.edge.id]
    },ref)
    console.log('manual entry',mobile,id,entry)
    assert(entry[0]>0&&entry[1]>entry[0]+34&&entry[2]===ref)
    await p.screenshot({path:ref+'-entry-'+(mobile?'touch':'desktop')+'.png'})
   }
   assert.deepEqual(errors,[]);assert(!requests.some(r=>!r.startsWith(site.origin+'/')))
  }catch(e){console.error((await p.locator('body').innerText()).slice(-700));throw e}
  await ctx.close()
 }
 }finally{await b.close();await site.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
