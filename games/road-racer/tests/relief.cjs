const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
async function test(){
 const b=await chromium.launch({...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:process.env.CI?{}:{channel:'chrome'}),args:['--enable-unsafe-swiftshader']})
 try{
  const p=await b.newPage({viewport:{width:1160,height:670},offline:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(pathToFileURL(__dirname+'/../index.html').href+'?route=gizycko')
  await p.click('#tab-routes')
  await p.selectOption('#route-select','wegorzewo')
  await p.waitForFunction(()=>typeof previous!=='undefined'&&route.id==='wegorzewo'&&previous==='menu')
  await p.click('#go')
  const result=await p.evaluate(()=>{
    step(countdown)
    let low=Infinity,high=-Infinity,maxSlope=0,grade=0,lowAt,highAt,minGap=Infinity,maxGap=0,cameraGap=Infinity,carGap=0
    for(let d=0;d<=lengthM;d++){
      const h=relief.height(d)
      if(h<low){low=h;lowAt=d}
      if(h>high){high=h;highAt=d}
      const dy=Math.abs(relief.height(d+1)-h)
      if(dy>maxSlope){maxSlope=dy;grade=d}
      for(const x of [-5.4,-3,0,3,5.4]){
        const v=samples[d+40].at(x),gap=v.y-ground(v.x,v.z)
        minGap=Math.min(minGap,gap);maxGap=Math.max(maxGap,gap)
      }
      if(d%250===0){
        s=d;draw()
        cameraGap=Math.min(cameraGap,camera.position.y-ground(camera.position.x,camera.position.z))
        carGap=Math.max(carGap,Math.abs(car.position.y-elevation(s)))
      }
    }
    const named=buildings.filter(a=>[327076692,493922336,517014272,1362293079,1362293080].includes(a.id))
    return {low,lowAt,high,highAt,maxSlope,grade,minGap,maxGap,cameraGap,carGap,
      count:buildings.length,tagged:buildings.filter(a=>a.levels||a.height).length,
      clearance:Math.min(...buildings.map(a=>a.clearance)),named,
      bridge:relief.height(4120),under:dkTerrain.raw[412]*.1}
  })
  console.log(result)
  assert(result.minGap>0&&result.cameraGap>2&&result.carGap<.01&&result.clearance>=7)
  assert(result.high>175&&result.low<125&&result.maxSlope<.08&&result.bridge>result.under+3)
  assert(result.count>350&&result.tagged>150)
  if(process.argv[2]){
   for(const at of [result.highAt,result.lowAt,result.grade,3950,4120,13000,19600,...result.named.map(a=>Math.max(0,a.d-35))]){
    await p.evaluate(d=>{s=d;v=0;angle=x=steer=0;chaseOffset=null;draw()},at)
    await p.screenshot({path:process.argv[2]+'/relief-'+at+'.png'})
   }
  }
  await p.reload();await p.locator('#rr-loading').waitFor({state:'hidden',timeout:120000})
  await p.click('#go')
  const manual=await p.evaluate(()=>{
    if(assisted)throw Error('manual expected')
    step(countdown)
    const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
    let maxX=0,frames=0
    while(state==='drive'&&frames++<180000){
      keys.clear()
      const bend=Math.max(...[10,20,35,65].map(d=>Math.abs(wrap(frame(s+d).yaw-frame(s).yaw))))
      const target=bend>.45?9:bend>.2?15:bend>.09?21:32
      if(v<target)keys.add('KeyW')
      if(v>target+1)keys.add('KeyS')
      const ahead=wrap(frame(s+Math.max(3,v*.35)).yaw-frame(s).yaw)
      const err=angle+ahead+x*.057
      if(Math.abs(err)>.014)keys.add(err>0?'KeyA':'KeyD')
      step(.01)
      maxX=Math.max(maxX,Math.abs(x))
    }
    return {s,t,condition,maxX,state,best}
  })
  console.log(manual)
  assert(manual.state==='finish'&&manual.best===manual.t)
  assert.deepEqual(errors,[])
 }finally{await b.close()}
}
test()
