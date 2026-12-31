const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
async function test(){
 const b=await chromium.launch({...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:process.env.CI?{}:{channel:'chrome'}),args:['--enable-unsafe-swiftshader']})
 try{
  const p=await b.newPage({viewport:{width:1280,height:820},hasTouch:true,offline:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  const url=pathToFileURL(__dirname+'/../index.html').href
  await p.goto(url+'?route=gizycko')
  await p.click('#tab-routes');await p.click('#route-map-open');await p.waitForFunction(()=>!document.querySelector('#rr-custom-start').disabled)
  const map=p.locator('#rr-custom-map'),scale=()=>map.evaluate(el=>360/el.viewBox.baseVal.width)
  const point=async n=>p.locator('[data-node="'+n+'"]').evaluate(el=>{
    const pt=new DOMPoint(+el.getAttribute('cx'),+el.getAttribute('cy')).matrixTransform(el.getScreenCTM())
    return [pt.x,pt.y]
  })
  const box=await map.boundingBox(),x=Math.round(box.x+box.width*.45),y=Math.round(box.y+box.height*.46)
  const anchor=()=>map.evaluate((el,[x,y])=>{const a=new DOMPoint(x,y).matrixTransform(el.getScreenCTM().inverse());return [a.x,a.y]},[x,y])
  const old=await anchor()
  await p.mouse.move(x,y);await p.mouse.wheel(0,-195)
  await p.waitForFunction(()=>document.querySelector('#rr-custom-map').viewBox.baseVal.width<300)
  const after=await anchor()
  assert(Math.hypot(after[0]-old[0],after[1]-old[1])<.01)
  await p.mouse.down();await p.mouse.move(x+26,y+24,{steps:5});await p.mouse.up()
  assert(Math.abs((await anchor())[0]-old[0])>5)
  assert.equal(await p.inputValue('#rr-custom-start'),'')
  await map.focus();await p.keyboard.press('0');assert.equal(await scale(),1)
  await p.keyboard.press('+');await p.keyboard.press('ArrowRight')
  assert((await scale())>1)
  await p.click('#rr-zoom-reset')
  for(const [area,a,c] of [['goldap',1682532551,11827449458],['wegorzewo',1821679454,1837862302]]){
   await p.selectOption('#rr-area',area);await p.waitForFunction(()=>!document.querySelector('#rr-custom-start').disabled)
   await p.click('#rr-zoom-in')
   async function select(id){
    await map.focus()
    for(let i=0;i<14;i++){
      const [u,v]=await point(id)
      if(u<box.x+7||u>box.x+box.width-7||v<box.y+7||v>box.y+box.height-7)
        await p.keyboard.press(u<box.x+7?'ArrowLeft':u>box.x+box.width-7?'ArrowRight':v<box.y+7?'ArrowUp':'ArrowDown')
      else {await p.mouse.click(u,v);return}
    }
    throw Error('marker out of viewport')
   }
   await select(a);await select(c)
   assert(await p.isEnabled('#rr-custom-drive'))
   const labels=await map.evaluate(el=>{
    const b=el.getBoundingClientRect()
    return [...el.querySelectorAll('#rr-custom-markers text')].filter(n=>n.getClientRects().length).map(n=>{
     const r=n.getBoundingClientRect()
     return r.left>=b.left&&r.top>=b.top&&r.right<=b.right&&r.bottom<=b.bottom
    })
   })
   assert(labels.length&&labels.every(Boolean))
   const ids=await p.evaluate(()=>['start','finish'].map(k=>document.querySelector('#rr-custom-'+k).value))
   console.log(area,ids,await scale())
   if(process.argv[2])await p.screenshot({path:process.argv[2]+'/zoom-'+area+'.png'})
   if(area==='wegorzewo')p.once('dialog',d=>d.accept());await p.click('#rr-custom-drive')
   await p.waitForFunction(()=>typeof previous!=='undefined'&&route.custom&&previous==='menu')
   assert.deepEqual(await p.evaluate(()=>[String(route.start),String(route.finish)]),ids)
   await p.click('#go');await p.click('#pause')
   await p.click('#tab-routes');await p.click('#route-map-open');await p.waitForFunction(()=>!document.querySelector('#rr-custom-start').disabled)
   await p.click('#rr-custom-clear')
  }
  await p.setViewportSize({width:390,height:844})
  await map.scrollIntoViewIfNeeded()
  const mb=await map.boundingBox(),cx=mb.x+mb.width/2,cy=mb.y+mb.height/2
  const client=await p.context().newCDPSession(p)
  const send=(type,pts)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y],id)=>({x,y,id}))})
  await send('touchStart',[[cx-35,cy],[cx+35,cy]])
  await send('touchMove',[[cx-78,cy],[cx+78,cy]])
  await send('touchEnd',[])
  await p.waitForFunction(()=>document.querySelector('#rr-custom-map').viewBox.baseVal.width<210)
  await send('touchStart',[[cx,cy]]);await send('touchMove',[[cx+32,cy-24]]);await send('touchEnd',[])
  assert.equal(await p.inputValue('#rr-custom-start'),'')
  assert.equal(await p.inputValue('#rr-custom-finish'),'')
  if(process.argv[2])await p.screenshot({path:process.argv[2]+'/pinch.png'})
  await p.tap('#rr-zoom-reset')
  await p.waitForFunction(()=>document.querySelector('#rr-custom-map').viewBox.baseVal.width===360)
  assert.equal(await scale(),1)
  await p.touchscreen.tap(...await point(1821679454))
  assert(await p.inputValue('#rr-custom-start'))
  assert.deepEqual(errors,[])
  console.log('Wheel anchor, pan, keyboard, reset, two areas, touch pinch and tap OK')
 }finally{await b.close()}
}
test()
