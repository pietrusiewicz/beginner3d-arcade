// Optional wall-clock drive. Requires at least 8 min 23 s, no simulated steps.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
async function test(){
  const browser=await chromium.launch({
    ...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:process.env.CI?{}:{channel:'chrome'}),
    args:['--enable-unsafe-swiftshader']
  })
  try{
    const page=await browser.newPage({viewport:{width:960,height:540}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(pathToFileURL(__dirname+'/../index.html').href)
    await page.click('#tab-routes')
    await page.selectOption('#route-select','wegorzewo')
    await page.waitForFunction(()=>typeof previous!=='undefined'&&route.id==='wegorzewo'&&previous==='menu')
    await page.click('#go')
    await page.keyboard.down('w')
    await page.evaluate(()=>{
      const stats=window.runStats={frames:0,drift:0,intervals:[],maxTriangles:0}
      let prev=performance.now()
      function record(now){
        if(state!=='drive')return
        stats.frames++
        stats.drift=Math.max(stats.drift,Math.abs(x))
        stats.maxTriangles=Math.max(stats.maxTriangles,renderer.info.render.triangles)
        stats.intervals.push(now-prev);prev=now
        requestAnimationFrame(record)
      }
      requestAnimationFrame(record)
    })
    for(const target of [100,5500,11000,16500,21500,22068,22495]){
      await page.waitForFunction(d=>s>=d,target,{timeout:600000})
      console.log(await page.evaluate(()=>({state,s,t,gear,v,x,frames:runStats.frames,elapsed:performance.now()})))
      if(process.argv[2]&&[5500,11000,22068].includes(target)){
        await page.screenshot({path:process.argv[2]+'/km-'+target+'.png'})
      }
    }
    await page.waitForFunction(()=>state==='finish')
    await page.keyboard.up('w')
    const result=await page.evaluate(()=>{
      const {frames,intervals,drift,maxTriangles}=runStats
      intervals.sort((a,b)=>a-b)
      return {t,s,best,condition,frames,drift,maxTriangles,p50:intervals[frames>>1],
        p95:intervals[Math.floor(.95*frames)],max:intervals.at(-1),elapsed:performance.now()}
    })
    console.log(result)
    assert(result.t>480&&result.t<550&&result.t===result.best&&result.condition===100&&!result.drift)
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
test()
