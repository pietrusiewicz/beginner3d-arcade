const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
async function test(){
 const b=await chromium.launch({...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:process.env.CI?{}:{channel:'chrome'}),args:['--enable-unsafe-swiftshader']})
 try{
  const p=await b.newPage({viewport:{width:1160,height:670},offline:true})
  p.setDefaultNavigationTimeout(90000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  for(const query of ['route=wegorzewo','free=wegorzewo']){
   const free=query.startsWith('free')
   await p.goto(pathToFileURL(__dirname+'/../index.html').href+'?'+query)
   await p.click('#go')
   if(!free)await p.evaluate(()=>{step(countdown);t=1})
   if(!free){
    const checks=await p.evaluate(()=>{
     // Test both windings of a concave footprint. Its projected roof area
     // must match the plan, and its peak must respect the height budget.
     const plan=[[0,0],[12,0],[12,4],[5,4],[5,9],[0,9]].map(([x,y])=>new T.Vector2(x,y))
     const area=Math.abs(T.ShapeUtils.area(plan)),errors=[]
     for(const ring of [plan,[...plan].reverse()]){
      let total=0,peak=0
      gableRoof(ring,4,2,(a,b,c,wall)=>{
       if(!wall)total+=Math.abs(T.ShapeUtils.area([a[0],b[0],c[0]]))
       peak=Math.max(peak,a[1],b[1],c[1])
      })
      errors.push(Math.abs(area-total),Math.abs(peak-6))
     }
     const rect=[[0,0],[12,0],[12,8],[0,8]].map(([x,y])=>new T.Vector2(x,y))
     const hip=[]
     for(const form of ['hipped','pyramidal']){
      let actual=0,peak=0,invalid=false
      const faces=[]
      buildingRoof(rect,4,2,form,(a,b,c,wall)=>{
       if(!wall){faces.push([a,b,c]);actual+=Math.abs(T.ShapeUtils.area([a[0],b[0],c[0]]))}
       peak=Math.max(peak,a[1],b[1],c[1])
      })
      roofChimney(rect,faces,6,(a,b,c)=>{
       for(const [p,h] of [a,b,c])if(p.x<0||p.x>12||p.y<0||p.y>8||h>6)invalid=true
      })
      hip.push(Math.abs(actual-96),Math.abs(peak-6),Number(invalid))
     }
     const atlas=facadeTexture(),uvValid=[]
     for(let mode=0;mode<4;mode++)for(let floors=1;floors<=4;floors++)for(let bays=1;bays<=4;bays++){
      const uv=facadeUV(floors,bays,mode)
      uvValid.push(uv.length===4&&uv.flat().every(v=>v>0&&v<1))
     }
     return {maxError:Math.max(...errors,...hip),facadeOK:atlas.image.width===1024&&atlas.image.height===1024&&uvValid.every(Boolean),clearance:Math.min(...buildings.map(b=>b.clearance)),count:buildings.length}
    })
    console.log(checks)
    assert(checks.maxError<1e-6&&checks.facadeOK&&checks.clearance>=7&&checks.count>350)
   }
   for(const at of free?['city']:[145,4205,4965,9990,13100,22090]){
    const stats=await p.evaluate(async d=>{
     if(d!=='city'){s=d;v=0;angle=x=steer=0;chaseOffset=null}
     draw()
     const times=[]
     for(let i=0;i<42;i++)times.push(await new Promise(requestAnimationFrame))
     const ms=times.slice(3).map((a,i)=>a-times[i+2]).sort((a,b)=>a-b)
     const {calls,triangles}=renderer.info.render
     return {d,calls,triangles,median:Math.round(ms[19]),p95:Math.round(ms[37])}
    },at)
    console.log(JSON.stringify(stats))
    assert(stats.triangles>0)
    if(process.argv[2])await p.screenshot({path:process.argv[2]+'/km-'+at+'.png'})
   }
  }
  assert.deepEqual(errors,[])
 }finally{await b.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
