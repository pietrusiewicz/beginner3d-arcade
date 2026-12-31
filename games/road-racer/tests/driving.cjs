// End-to-end wall-clock run. No simulation stepping or audio output changes.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
async function test(){
  const browser=await chromium.launch({
    ...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:process.env.CI?{}:{channel:'chrome'}),
    args:['--enable-unsafe-swiftshader']
  })
  try{
    // SwiftShader runs the full drive at a smaller framebuffer on CI.
    const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:process.env.CI ? 0.5 : 1})
    await page.addInitScript(()=>localStorage.setItem('rr-assist','1'))
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    await page.goto(pathToFileURL(__dirname+'/../index.html').href+'?route=gizycko')
    await page.click('#go')
    await page.waitForFunction(()=>engine.context?.state==='running')
    await page.evaluate(()=>{
      const meter=engine.context.createAnalyser()
      meter.fftSize=4096
      engine.output.connect(meter)
      const wave=new Float32Array(meter.fftSize)
      window.measure=()=>{
        meter.getFloatTimeDomainData(wave)
        const rms=Math.sqrt(wave.reduce((sum,a)=>sum+a*a,0)/wave.length)
        return {rms,peak:wave.reduce((p,a)=>Math.max(p,Math.abs(a)),0),rpm,gear,v,load,brake}
      }
    })
    const sample=()=>page.evaluate(()=>window.measure())
    await page.waitForTimeout(500)
    const idle=await sample()
    await page.keyboard.down('w')
    await page.waitForFunction(()=>v>24)
    const pull=await sample()
    await page.keyboard.up('w')
    const released=await page.evaluate(()=>({v,t}))
    // Slow software WebGL can advance less than half a simulated second in
    // 520 ms of wall time. Observe a fixed simulated interval in the real
    // animation loop, long enough for the native throttle ramp to settle.
    await page.waitForFunction(start=>t>=start+1.1,released.t,{timeout:15000})
    const coast=await sample()
    await page.keyboard.down('s')
    await page.waitForFunction(()=>v===0&&gear===1)
    await page.keyboard.up('s')
    const stop=await sample()
    console.log({idle,pull,coast,stop})
    assert(idle.rms>.0005&&pull.rms>idle.rms&&coast.rms<pull.rms)
    assert(coast.v<released.v&&coast.load<.1&&stop.gear===1)
    assert([idle,pull,coast,stop].every(a=>a.peak<1))
    await page.keyboard.press('Escape')
    await page.click('#reset')
    await page.keyboard.down('w')
    await page.evaluate(()=>{
      const trace=window.trace={gears:[],cuts:0,peak:0,drift:0,frames:0}
      function record(){
        if(state!=='drive')return
        trace.frames++
        if(trace.gears.at(-1)!==gear)trace.gears.push(gear)
        if(gear>1&&shiftTime>0&&load<.5)trace.cuts++
        trace.peak=Math.max(trace.peak,measure().peak)
        trace.drift=Math.max(trace.drift,Math.abs(x))
        requestAnimationFrame(record)
      }
      record()
    })
    await page.waitForFunction(()=>s>305,null,{timeout:90000})
    if(process.argv[2])await page.screenshot({path:process.argv[2]+'/driving.png'})
    await page.waitForFunction(()=>state==='finish',null,{timeout:150000})
    await page.keyboard.up('w')
    const run=await page.evaluate(()=>({...trace,t,best,s,lengthM}))
    console.log(run)
    assert.deepEqual(run.gears,[1,2,3,4,5])
    assert(run.cuts>0&&run.drift===0&&run.peak<1&&run.s===run.lengthM&&run.best===run.t)
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
test()
