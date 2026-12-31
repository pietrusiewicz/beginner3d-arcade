const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
async function test(){
 const browser=await chromium.launch({...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:process.env.CI?{}:{channel:'chrome'}),args:['--enable-unsafe-swiftshader']})
 try{
  const p=await browser.newPage({viewport:{width:1280,height:720},offline:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  const url=pathToFileURL(__dirname+'/../index.html').href
  const shot=async n=>{if(process.argv[2])await p.screenshot({path:process.argv[2]+'/'+n+'.png'})}
  await p.goto(url+'?route=gizycko')
  await p.click('#tab-routes');await p.click('#route-map-open')
  await p.selectOption('#rr-area','wegorzewo')
  for(const id of [1821679454,1837862302]){
   const rect=await p.locator('[data-node="'+id+'"]').boundingBox()
   await p.mouse.click(rect.x+rect.width/2,rect.y+rect.height/2)
  }
  await shot('weg-picker')
  await p.click('#rr-custom-drive')
  await p.waitForFunction(()=>typeof previous!=='undefined'&&previous==='menu'&&route.custom&&route.city==='Węgorzewo')
  assert(await p.evaluate(()=>route.recordKey.startsWith('rr-weg-custom')&&!assisted))
  await p.click('#tab-settings');await shot('assist-off')
  await p.click('#keyboard');await p.click('#go')
  await p.keyboard.down('w');await p.waitForFunction(()=>v>10)
  await p.keyboard.down('ArrowRight');await p.waitForFunction(()=>steer>.4)
  await p.keyboard.up('ArrowRight');await p.keyboard.up('w')
  await shot('weg-blocks')
  assert(await p.evaluate(()=>$('#mini-blocks').getAttribute('d').length>300&&$('#mini-streets').getAttribute('d').length>100))
  await p.goto(url+'?route=wegorzewo')
  await p.click('#go')
  const result=await p.evaluate(()=>{
    step(countdown)
    const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
    const init=pos=>{s=pos;angle=x=steer=0;v=15;contact=0;keys.clear()}
    let straight,bend
    for(let d=120;d<lengthM-100;d+=5){
      const turn=Math.abs(wrap(frame(d+35).yaw-frame(d).yaw))
      if(turn<.0002&&!straight)straight=d
      if(turn>.25&&turn<.33&&!bend)bend=d
    }
    function run(start,drive){
      init(start)
      const yaw=frame(s).yaw
      let deviation=0,error=0
      while(s<start+35){
        const ahead=wrap(frame(s+7).yaw-frame(s).yaw)
        keys.clear()
        if(drive){
          const correction=angle+ahead+x*.045
          if(Math.abs(correction)>.018)keys.add(correction>0?'KeyA':'KeyD')
        }
        v=15;step(.01)
        if(contact)break
        deviation=Math.max(deviation,Math.abs(x))
        error=Math.max(error,Math.abs(wrap(frame(s).yaw-angle-yaw)))
      }
      return {deviation,error,contact}
    }
    return {straight,bend,neutral:run(straight,false),free:run(bend,false),turned:run(bend,true)}
  })
  console.log(result)
  assert(result.neutral.deviation<.15&&result.free.error<.0001)
  assert(result.free.deviation>1&&result.turned.deviation<result.free.deviation*.6)
  await p.goto(url+'?route=gizycko')
  await p.evaluate(()=>localStorage.setItem('rr-01','47'))
  await p.reload();await p.locator('#rr-loading').waitFor({state:'hidden',timeout:120000})
  assert.equal(await p.evaluate(()=>best),0)
  await p.click('#go')
  await p.evaluate(()=>{step(countdown);s=lengthM-.1;v=14;t=41;step(.02)})
  await p.click('#tab-settings');await p.click('#assist')
  assert.equal(await p.evaluate(()=>best),47)
  await p.reload();await p.locator('#rr-loading').waitFor({state:'hidden',timeout:120000})
  assert(await p.evaluate(()=>assisted&&best===47&&modeTime(route.recordKey)===47))
  await p.click('#tab-settings');await p.click('#assist');await p.click('#mouse');await p.click('#go')
  await p.mouse.move(600,400);await p.mouse.down();await p.waitForFunction(()=>v>4)
  await p.mouse.move(720,400);await p.waitForFunction(()=>steer>.15)
  await p.mouse.up()
  assert(await p.evaluate(()=>!assisted&&best<42&&storedTime('rr-01')===best))
  const touch=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,offline:true})
  touch.on('pageerror',e=>errors.push(e.message))
  await touch.goto(url+'?route=wegorzewo')
  await touch.tap('#go')
  const client=await touch.context().newCDPSession(touch)
  async function finger(key,id){
    const r=await touch.locator('[data-key="'+key+'"]').boundingBox()
    return {x:r.x+r.width/2,y:r.y+r.height/2,id}
  }
  const gas=await finger('KeyW',1),right=await finger('KeyD',2)
  await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[gas]})
  await touch.waitForFunction(()=>v>10)
  assert(await touch.evaluate(()=>controls==='touch-mode'&&!assisted&&$('#altitude').textContent.includes('n.p.m.')))
  await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[gas,right]})
  await touch.waitForFunction(()=>steer>.4)
  await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await touch.waitForFunction(()=>steer<.02)
  if(process.argv[2])await touch.screenshot({path:process.argv[2]+'/manual-mobile.png'})
  await touch.tap('#pause')
  await touch.tap('#tab-settings')
  assert(await touch.isDisabled('#assist'))
  await touch.close()
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
}
test()
