const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {localGameServer}=require('./local-test-server.cjs')
async function run(){
 const site=await localGameServer()
 const browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE})
 try{
 for(const mobile of [false,true]){
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile})
  const p=await context.newPage(),errors=[],requests=[]
  p.on('pageerror',e=>errors.push(e.message))
  context.on('request',r=>requests.push(r.url()))
  await p.goto(site.url.replace('index.html','motorway/index.html'))
  await p.evaluate(async()=>{await navigator.serviceWorker.ready})
  await p.waitForFunction(()=>navigator.serviceWorker.controller!==null)
  await p.waitForSelector('#info:text("Brak danych")')
  const packs=[['east','S7'],['south','S51'],['coast','A1']]
  for(const [id] of packs){
   await p.selectOption('#region',id)
   await p.click('#save')
   await p.waitForSelector('#start:visible')
  }
  await context.setOffline(true)
  await p.reload()
  await p.waitForSelector('#start:visible')
  await p.locator('#gas').focus()
  if(mobile){
   const session=await context.newCDPSession(p),r=await p.locator('#gas').boundingBox()
   await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x+10,y:r.y+10}]})
   await p.waitForFunction(()=>car.metres>1)
   await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  }else{
   await p.keyboard.down('ArrowUp');await p.waitForFunction(()=>car.metres>1);await p.keyboard.up('ArrowUp')
  }
  const count=requests.length
  for(const [id,ref] of packs){
   await p.selectOption('#region',id)
   await p.waitForFunction(ref=>car&&net.starts.some(e=>e.w.ref===ref),ref)
   const result=await p.evaluate(ref=>{
    const main=e=>['motorway','trunk'].includes(e.w.kind)
    const link=e=>e.w.kind.endsWith('_link')
    const starts=net.starts.filter(e=>main(e)&&e.w.ref===ref)
    const runs=starts.map(e=>{
     const c=drive(net,e),bridges=new Set(),cells=new Set()
     c.move(-20);if(c.metres!==0)throw Error('reverse')
     while(!c.end&&c.metres<30000){
      const f=c.edge
      if(f.w.d&&net.edges.some(g=>g.id===f.id&&g.a===f.b&&g.b===f.a))throw Error('wrong way')
      if(f.w.bridge)bridges.add(f.id)
      cells.add([Math.floor(f.x/500),Math.floor(f.y/500)].join())
      c.move(f.len)
     }
     return [Math.round(c.metres),bridges.size,cells.size]
    })
    for(const entry of [true,false]){
     const from=net.edges.find(e=>(entry?link(e):main(e)&&e.w.ref===ref)&&net.next(e).some(f=>entry?main(f)&&f.w.ref===ref:link(f)))
     const c=drive(net,from)
     c.choice=net.next(from).findIndex(f=>entry?main(f)&&f.w.ref===ref:link(f))
     c.move(from.len)
     if(entry?!main(c.edge):!link(c.edge))throw Error('ramp')
    }
    const side=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)
    const end=e=>({x:e.u,y:e.v})
    const cuts=(e,f)=>side(e,end(e),f)*side(e,end(e),end(f))<0
    for(const e of net.edges.filter(e=>e.w.bridge&&e.w.ref===ref)){
     const f=net.edges.find(f=>f.w.layer<e.w.layer&&cuts(e,f)&&cuts(f,e))
     if(!f)continue
     if(net.next(e).some(g=>g.id===f.id))throw Error('false turn')
     car=drive(net,e);car.move(e.len/2);cell=''
     return {runs,crossing:[e.id,f.id]}
    }
    throw Error('missing crossing')
   },ref)
   console.log(mobile,ref,result)
   assert.equal(result.runs.length,2)
   for(const [m,b,w] of result.runs)assert(m>10000&&b>0&&w>10)
   await p.waitForFunction(()=>cell!=='')
   await p.screenshot({path:ref+(mobile?'-mobile':'-desktop')+'.png'})
  }
  assert.equal(requests.length,count)
  await p.click('#removePack')
  await p.waitForSelector('#info:text("Brak danych")')
  await p.click('#save')
  await p.waitForSelector('#info:text("Błąd")')
  assert(!requests.some(r=>!r.startsWith(site.origin+'/')))
  assert.deepEqual(errors,[])
  await context.close()
 }
 }finally{await browser.close();await site.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
