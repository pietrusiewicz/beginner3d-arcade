const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {localGameServer}=require('./local-test-server.cjs')
async function run(){
 const site=await localGameServer()
 const browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE,args:['--enable-unsafe-swiftshader']})
 try{
 for(const mobile of [false,true]){
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile})
  const p=await context.newPage(),errors=[],requests=[]
  p.setDefaultTimeout(12000)
  p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  context.on('request',r=>requests.push(r.url()))
  const tap=s=>mobile?p.tap(s):p.click(s)
  try{
  await p.goto(site.url)
  await tap('#tab-settings');await tap('#rr-map-storage');await p.selectOption('#rr-kind','road')
  for(const id of ['east','south','coast']){
   await tap('#motor-'+id+' button:text("Pobierz")')
   await p.waitForSelector('#motor-'+id+' button:text("Wybierz")')
  }
  await p.waitForFunction(()=>navigator.serviceWorker.controller!==null)
  await tap('#motor-east button:text("Wybierz")')
  await context.setOffline(true)
  await p.check('#motor-guidance');await tap('#motor-east button:text("Jedź")')
  await p.waitForURL(/pack=motor-east/)
  await p.waitForFunction(()=>typeof roam!=='undefined'&&state==='drive')
  await p.reload()
  await p.waitForFunction(()=>typeof roam!=='undefined'&&state==='drive')
  console.log('ready',mobile)
  const client=await context.newCDPSession(p)
  async function pedal(on){
   if(!mobile)return on?p.keyboard.down('w'):p.keyboard.up('w')
   const r=await p.locator('[data-key="KeyW"]').boundingBox()
   return client.send('Input.dispatchTouchEvent',{type:on?'touchStart':'touchEnd',touchPoints:on?[{x:r.x+r.width/2,y:r.y+r.height/2}]:[]})
  }
  for(const [id,ref,i] of [['east','S7',0],['east','S7',1],['south','S51',1],['south','S51',3],['coast','A1',2],['coast','A1',3]]){
   if(id!=='east'||i)await p.goto(site.url+'?free=online&pack=motor-'+id+'&start='+i+'&play=1&guidance=1')
   await p.waitForFunction(()=>typeof roam!=='undefined'&&state==='drive')
   const count=requests.length
   assert.equal(await p.evaluate(()=>roam.pose.edge.w.ref),ref)
   await p.keyboard.down('s');await p.evaluate(()=>{for(let i=0;i<100;i++)step(.01)})
   await p.keyboard.up('s')
   assert.equal(await p.evaluate(()=>roam.pose.speed),0)
   await pedal(true)
   await p.waitForFunction(()=>roam.pose.cursor.metres>1)
   const proof=await p.evaluate(()=>{
    const n=roam.net,p=roam.pose,c=p.cursor,obj=car
    let maxVertices=0,maxJump=0,first=null,bridges=new Set(),before=null
    function advance(){
     const x=p.x,z=p.z,old=v,cell=n.cell
     step(.01)
     if(Math.hypot(x-p.x,z-p.z)>.38||p!==roam.pose||car!==obj||c!==p.cursor)throw Error('discontinuous')
     if(Math.floor(p.x/500)+','+Math.floor(p.z/500)!==cell){
      roam.render(false,1)
      if(old>1&&v<old-.1)throw Error('speed reset')
      maxJump=Math.max(maxJump,Math.hypot(x-p.x,z-p.z))
      if(!first)first=[old,v]
      maxVertices=Math.max(maxVertices,n.vertices)
     }
    }
    while(!c.end&&c.metres<30000&&p.edge.w.ref===n.spawn.w.ref){
     if(p.edge.w.bridge)bridges.add(p.edge.id)
     advance()
     if(c.metres>100&&v===0&&!c.end)throw Error('stall')
    }
    draw()
    if(!first||!bridges.size||c.metres<10000)throw Error('short run')
    return {m:Math.round(c.metres),windows:n.windows,first,maxJump,maxVertices,bridges:bridges.size,geo:renderer.info.memory.geometries}
   })
   console.log(mobile,id,i,JSON.stringify(proof))
   await pedal(false)
   assert.equal(requests.length,count)
   if((id==='east'&&i===0)||(id==='south'&&i===1)||(id==='coast'&&i===2)){
    await p.reload()
    await p.waitForFunction(()=>typeof roam!=='undefined'&&state==='drive')
    await pedal(true)
    await p.waitForFunction(()=>keys.has('KeyW'))
    await p.evaluate(()=>{
     for(let i=0;i<30000&&!roam.pose.edge.w.bridge;i++)step(.01)
     if(!roam.pose.edge.w.bridge)throw Error('bridge missing')
     draw()
    })
    await pedal(false)
    await p.screenshot({path:ref+'-3d-'+mobile+'.png'})
   }
  }
  // Start on an actual feeder and merge into the main carriageway.
  for(const [id,idx,ref] of [['east',2,'S7'],['south',4,'S51'],['coast',4,'A1']]){
   await p.goto(site.url+'?free=online&pack=motor-'+id+'&start='+idx+'&play=1&guidance=1')
   await p.waitForFunction(()=>typeof roam!=='undefined'&&state==='drive')
   await pedal(true)
   await p.waitForFunction(()=>keys.has('KeyW'))
   console.log('entry',mobile,ref,await p.evaluate(ref=>{
    const c=roam.pose.cursor
    if(!c.edge.w.kind.endsWith('_link'))throw Error('start')
    for(let i=0;i<5000&&c.edge.w.ref!==ref;i++)step(.01)
    draw()
    if(c.edge.w.ref!==ref)throw Error('merge')
    return [c.metres,c.edge.id]
   },ref))
   await pedal(false)
  }
  await p.goto(site.url+'?free=online&pack=motor-east&start=0&play=1&guidance=1')
  await p.waitForFunction(()=>typeof roam!=='undefined'&&state==='drive')
  if(mobile)await tap('#free-turn')
  else await p.keyboard.press('u')
  assert.equal(await p.evaluate(()=>roam.pose.cursor.choice),1)
  await pedal(true)
  await p.waitForFunction(()=>keys.has('KeyW'))
  const seam=await p.evaluate(()=>{
   const n=roam.net,p=roam.pose
   // Accelerate only to 166 m. Let requestAnimationFrame carry the car across.
   for(let j=0;j<3000&&p.cursor.metres<166;j++)step(.01)
   draw()
   window.oldCar=car;window.oldPose=p
   return [n.windows,v,p.cursor.metres]
  })
  await p.waitForFunction(w=>roam.net.windows>w,seam[0],{timeout:60000})
  const after=await p.evaluate(()=>[roam.net.windows,v,roam.pose.cursor.metres,oldCar===car&&oldPose===roam.pose])
  console.log('live seam',mobile,seam,after)
  assert(after[3]&&after[1]>=seam[1]-.1&&after[2]>seam[2])
  console.log('exit',mobile,await p.evaluate(()=>{
   for(let j=0;j<3000&&roam.pose.cursor.metres<650;j++)step(.01)
   draw()
   if(!roam.pose.edge.w.kind.endsWith('_link'))throw Error('exit')
   return [s,roam.pose.edge.id]
  }))
  await pedal(false)
  await p.screenshot({path:'exit-'+mobile+'.png'})
  await p.goto(site.url+'?free=online&pack=motor-missing&start=0&play=1&guidance=1')
  await p.waitForSelector('#rr-loading-retry:visible')
  assert(await p.locator('#rr-loading').innerText().then(t=>t.includes('Nieznany wycinek')))
  assert(!requests.some(r=>!r.startsWith(site.origin+'/')))
  await p.screenshot({path:'start-'+mobile+'.png'})
  }catch(e){console.error(await p.locator('body').innerText(),requests.slice(-6));throw e}
  assert.deepEqual(errors,[])
  await context.close()
 }
 }finally{await browser.close();await site.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
