const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
async function test(){
  const browser=await chromium.launch({
    ...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:process.env.CI?{}:{channel:'chrome'}),
    args:['--enable-unsafe-swiftshader']
  })
  try{
    const page=await browser.newPage({offline:true})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    const url=pathToFileURL(__dirname+'/../index.html').href
    for(const id of ['wegorzewo','goldap','olecko','gizycko','custom&start=1682532551&finish=11827449458']){
      await page.goto(url+'?route='+id)
      await page.click('#go')
      const markers=await page.evaluate(()=>{
        step(countdown)
        return signs.filter(a=>a.label).map(a=>(a.exit?'-':'+')+a.label)
      })
      if(id==='wegorzewo')assert.deepEqual(markers,['-Węgorzewo','+Kolonia Rybacka','-Kolonia Rybacka','+Ogonki','-Ogonki','+Pozezdrze','-Pozezdrze','+Spytkowo','-Spytkowo','+Gajewo','-Gajewo','+Giżycko'])
      if(id.startsWith('custom'))assert.deepEqual(markers,['+Gołdap'])
      if(id==='goldap')assert.deepEqual(markers,['-Gołdap'])
      if(['gizycko','olecko'].includes(id))assert.deepEqual(markers,[])
      for(const size of [{width:1280,height:720},{width:390,height:844}]){
        await page.setViewportSize(size)
        const result=await page.evaluate(()=>{
          let maxError=0,maxRoadError=0,transforms=new Set()
          for(const d of [0,79.99,80,81,lengthM/2,lengthM-45,lengthM-.1]){
            s=d;x=d===81?2:0;v=0;chaseOffset=null;draw()
            const box=$('#minimap').getBoundingClientRect()
            const marker=$('#mini-player circle').getBoundingClientRect()
            const center=[(box.left+box.right)/2,(box.top+box.bottom)/2]
            maxError=Math.max(maxError,Math.hypot((marker.left+marker.right)/2-center[0],(marker.top+marker.bottom)/2-center[1]))
            const p=new DOMPoint(car.position.x*mapScale,car.position.z*mapScale).matrixTransform($('#mini-world').getScreenCTM())
            maxRoadError=Math.max(maxRoadError,Math.hypot(p.x-center[0],p.y-center[1]))
            transforms.add($('#mini-world').getAttribute('transform'))
          }
          return {id:route.id,maxError,maxRoadError,moves:transforms.size,scale:mapScale}
        })
        console.log(size.width,result,markers)
        assert.equal(result.id,id.split('&')[0])
        assert(result.maxError<.1&&result.maxRoadError<.1&&result.moves===7&&result.scale>.3)
        if(process.argv[2]&&['goldap','wegorzewo'].includes(id)){
          for(const d of id==='goldap'?[855]:[2388,3560,22040,22467]){
            await page.evaluate(d=>{s=d;chaseOffset=null;draw()},d)
            await page.screenshot({path:process.argv[2]+'/map-'+size.width+'-'+d+'.png'})
          }
        }
      }
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
test()
