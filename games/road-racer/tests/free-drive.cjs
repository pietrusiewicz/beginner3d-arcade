const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {localGameServer}=require('./local-test-server.cjs')
const {openWorld}=require('./world-menu-fixture.cjs')
async function test(){
 const b=await chromium.launch({...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:process.env.CI?{}:{channel:'chrome'}),args:['--enable-unsafe-swiftshader']})
 const site=await localGameServer()
 try{
  const p=await b.newPage({viewport:{width:1160,height:720},hasTouch:true})
  await site.restrict(p)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  const url=site.url
  const shot=async n=>{if(process.argv[2])await p.screenshot({path:process.argv[2]+'/'+n+'.png'})}
  await p.goto(url+'?route=olecko')
  await p.evaluate(()=>{localStorage.setItem('rr-02-olecko','26');localStorage.setItem('rr-assist','1')})
  await p.reload();await p.click('#tab-free');await shot('free-menu')
  const saved=await p.evaluate(()=>[JSON.stringify(localStorage),$('#arcade-xp').textContent])
  assert.equal(await p.locator('[data-free],a[href*="cat=1"]').count(),0)
  assert(await p.locator('#rr-open-online-area').isVisible())
  await p.goto(url+'?route=olecko&free=wegorzewo')
  await p.waitForFunction(()=>typeof previous!=='undefined'&&roam&&previous==='menu')
  await p.click('#keyboard')
  await p.click('#go')
  assert(await p.isHidden('#timing')&&await p.isHidden('#track')&&await p.isHidden('#mini-finish'))
  await p.keyboard.down('w')
  await p.waitForFunction(()=>s>12)
  await shot('free-start')
  await p.keyboard.up('w')
  const released=await p.evaluate(()=>v)
  await p.waitForFunction(old=>v<old-.4,released)
  await p.keyboard.down('s')
  await p.waitForFunction(()=>roam.pose.speed<-.4)
  await p.keyboard.up('s')
  await p.keyboard.press('Escape')
  const paused=await p.evaluate(()=>[s,roam.pose.x,roam.pose.z])
  await p.waitForTimeout(100)
  assert.deepEqual(await p.evaluate(()=>[s,roam.pose.x,roam.pose.z]),paused)
  await p.click('#go')
  await p.keyboard.press('u')
  await p.waitForFunction(()=>!roam.pose.turn)
  assert(await p.evaluate(()=>Math.cos(roam.pose.yaw-roam.net.heading)<-.995))
  for(const sign of [-1,1]){
    const report=await p.evaluate(sign=>{
      // Run the same 10 ms input integration from the native reset each time.
      state='menu';start()
      const a=roam.pose,n=roam.net,wrap=d=>Math.atan2(Math.sin(d),Math.cos(d))
      let maxMove=0,maxGap=0,turned=false,slip=0
      for(let i=0;i<1100&&s<58;i++){
        keys.clear()
        if(v<8)keys.add('KeyW')
        if(s>=31.5&&!turned){
          if(Math.abs(wrap(a.yaw-n.heading))<1.38)keys.add(sign<0?'KeyA':'KeyD')
          else turned=true
        }
        const {x,z}=a
        step(.01)
        maxMove=Math.max(maxMove,Math.hypot(a.x-x,a.z-z))
        maxGap=Math.max(maxGap,n.nearest(a.x,a.z,a.edge).gap)
        slip=Math.max(slip,Math.abs(wrap(a.yaw-a.bearing)))
      }
      keys.clear();draw()
      return {street:a.edge.name,ids:[a.edge.u.id,a.edge.v.id],from:n.towards.id,s,t,maxMove,maxGap,slip,blocked:a.blocked,steer,turn:wrap(a.yaw-n.heading),state}
    },sign)
    console.log(report)
    assert(report.ids.includes(2010658607)&&report.ids.includes(sign<0?2010658606:1954828901))
    assert(report.t===0&&report.s>=58&&report.state==='drive'&&!report.blocked&&report.maxMove<.09&&report.maxGap<3.71&&Math.abs(report.steer)<.01)
    await shot(sign<0?'free-left':'free-right')
  }
  // Two real acute junctions previously reported a curb strike inside a
  // connected arm. Apply steering in 10 ms steps from each OSM approach.
  for(const [id,from,to,lead,until] of [[3337867570,10147104543,10147104542,10.75,16],[2480674783,3159322976,2480674781,10.25,30]]){
    const turn=await p.evaluate(({id,from,to,lead,until})=>{
      state='menu';start()
      const a=roam.pose,n=[...roam.net.nodes].find(n=>n.id===id)
      const arm=id=>n.edges.find(e=>e.u.id===id||e.v.id===id)
      const e=arm(from),f=arm(to),dir=n===e.v?1:-1,sign=n===f.u?1:-1
      const yaw=Math.atan2(-dir*e.dx,-dir*e.dz),aim=Math.atan2(-sign*f.dx,-sign*f.dz)
      const delta=Math.atan2(Math.sin(aim-yaw),Math.cos(aim-yaw)),offset=Math.min(e.len-.3,20)
      Object.assign(a,{edge:e,x:n.x-dir*offset*e.dx,z:n.z-dir*offset*e.dz,speed:8,yaw,view:yaw,bearing:yaw})
      v=8
      let maxMove=0,maxGap=0,turned=false
      for(let i=0;i<450&&s<until&&!a.blocked;i++){
        keys.clear()
        if(v<8)keys.add('KeyW')
        if(s>=offset-lead&&!turned){
          if(Math.abs(a.yaw-yaw)<Math.abs(delta)-.12)keys.add(delta>0?'KeyA':'KeyD')
          else turned=true
        }
        const {x,z}=a
        step(.01)
        maxMove=Math.max(maxMove,Math.hypot(a.x-x,a.z-z))
        maxGap=Math.max(maxGap,roam.net.nearest(a.x,a.z,a.edge).gap)
      }
      keys.clear();draw()
      return {id,s,v,blocked:a.blocked,onBranch:a.edge===f,maxMove,maxGap}
    },{id,from,to,lead,until})
    console.log(turn)
    assert(turn.s>=until&&turn.onBranch&&!turn.blocked&&turn.v>7&&turn.maxMove<.09&&turn.maxGap<=3.70001)
    await shot('junction-'+id)
  }
  const curb=await p.evaluate(()=>{
    state='menu';start()
    const a=roam.pose,e=a.edge
    const test=(offset,speed)=>{
      const yaw=Math.atan2(-e.dx,-e.dz)+offset
      Object.assign(a,{x:e.u.x+e.dx*40-e.dz*3.69,z:e.u.z+e.dz*40+e.dx*3.69,
        yaw,bearing:yaw,view:yaw,speed,edge:e,blocked:false})
      v=Math.abs(speed)
      const {x,z}=a
      step(.01)
      return {v,blocked:a.blocked,gap:roam.net.nearest(a.x,a.z,e).gap,move:Math.hypot(a.x-x,a.z-z)}
    }
    return [test(-.22,15),test(.22,-5),test(-1.5,15)]
  })
  console.log({curb})
  for(const sample of curb.slice(0,2))assert(!sample.blocked&&sample.v>4&&sample.gap<=3.7&&sample.move<=.15)
  assert(curb[2].blocked&&curb[2].v===0)
  const boundary=await p.evaluate(()=>{
    state='menu';start()
    // Place a fixture before a real dead end. No test hooks in the game.
    const tip=[...roam.net.nodes].find(n=>n.edges.length===1&&n.edges[0].len>18)
    const e=tip.edges[0],dir=tip===e.v?1:-1,yaw=Math.atan2(-dir*e.dx,-dir*e.dz)
    Object.assign(roam.pose,{edge:e,x:tip.x-dir*e.dx*10,z:tip.z-dir*e.dz*10,speed:0,yaw,bearing:yaw,view:yaw})
    draw()
    const warning=document.querySelector('#free-street').textContent
    v=0;keys.clear();keys.add('KeyW')
    for(let i=0;i<300;i++)step(.01)
    keys.clear();draw()
    return {warning,tip:tip.id,gap:Math.hypot(tip.x-roam.pose.x,tip.z-roam.pose.z),end:roam.pose.end,v}
  })
  console.log(boundary)
  assert.match(boundary.warning,/Koniec sieci|Droga niedostępna/)
  assert.match(await p.textContent('#free-street'),/Zapora/)
  assert(boundary.end&&boundary.gap<.15&&boundary.v===0)
  await shot('free-end')
  await p.click('#free-turn');await p.waitForFunction(()=>roam.pose.turn===0)
  await p.keyboard.down('ArrowUp');await p.waitForFunction(()=>v>7)
  await p.keyboard.up('ArrowUp');await p.keyboard.down('Space');await p.waitForFunction(()=>v===0);await p.keyboard.up('Space')
  assert(await p.evaluate(()=>!roam.pose.blocked&&t===0))
  await p.click('#pause')
  p.once('dialog',d=>d.dismiss());await p.click('#leave-free')
  assert(await p.evaluate(()=>state==='pause'&&!!roam))
  p.once('dialog',d=>d.accept());await p.click('#leave-free')
  await p.waitForFunction(()=>typeof previous!=='undefined'&&!roam&&route.id==='olecko')
  const restored=await p.evaluate(()=>[JSON.stringify(localStorage),$('#arcade-xp').textContent])
  // A control preference is not a record.
  function records(s){const o=JSON.parse(s);delete o['rr-controls'];return o}
  assert.deepEqual(records(restored[0]),records(saved[0]));assert.equal(restored[1],saved[1])
  await p.click('#go');assert(await p.isVisible('#timing')&&await p.isVisible('#track'))
  await p.click('#pause');await openWorld(p)
  await p.click('#route-map-close')
  assert(await p.evaluate(()=>state==='pause'&&!roam&&route.id==='olecko'))
  await p.goto(url+'?route=olecko&free=goldap')
  await p.waitForFunction(()=>typeof previous!=='undefined'&&roam&&freeGraph===RR_OSM_GRAPH)
  await p.setViewportSize({width:390,height:844});await p.tap('#touch-mode');await p.tap('#go')
  const c=await p.context().newCDPSession(p)
  const r=await p.locator('[data-key="KeyW"]').boundingBox()
  await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x+r.width/2,y:r.y+r.height/2}]})
  await p.waitForFunction(()=>s>10)
  await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await shot('free-mobile')
  assert(await p.evaluate(()=>t===0&&roam.net.nodes.size===202))
  assert.deepEqual(errors,[])
  console.log('Free Drive forks, coasting, reverse, handbrake, boundary, U turn, pause, return, touch, XP OK')
 }finally{await b.close();await site.close()}
}
test()
