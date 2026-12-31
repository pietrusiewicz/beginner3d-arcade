const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const root=path.join(__dirname,'../games/road-racer')
const ctx={console,URL,JSON,Date,Map,Set,Math,Number,Array,TextDecoder,AbortController,setTimeout,clearTimeout}
ctx.window=ctx
const values=new Map();ctx.sessionStorage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)}
vm.createContext(ctx)
for(const name of ['global-routes.js','global-areas.js'])vm.runInContext(fs.readFileSync(path.join(root,name),'utf8'),ctx)
const center=[13.4,52.5],p=(x,y)=>({lon:center[0]+x/(111195*Math.cos(center[1]*Math.PI/180)),lat:center[1]+y/111195})
const way=(id,nodes,points,tags={})=>({type:'way',id,nodes,geometry:points.map(([x,y])=>p(x,y)),tags:{highway:'residential',...tags}})
 // Synthetic unit fixture only: never included in the live game or used for browser QA.
const elements=[
 way(101,[1,2,3],[[0,-175],[0,0],[0,175]]),
 way(102,[2,4],[[0,0],[175,0]]),
 way(103,[2,5],[[0,0],[-175,0]],{oneway:'yes'}),
 way(104,[2,6],[[0,0],[-125,-125]],{access:'private'}),
 way(105,[2,7],[[0,0],[-125,125]],{service:'driveway'}),
 way(106,[2,8],[[0,0],[0,-230]],{tunnel:'yes'}),
 way(107,[2,9],[[0,0],[100,100]]),{type:'node',id:9,tags:{barrier:'gate'}},
 {type:'way',id:110,tags:{building:'yes'},geometry:[[40,40],[50,40],[50,50],[40,50],[40,40]].map(([x,y])=>p(x,y))}
]
async function test(){
 const a=ctx.GlobalAreas.build(elements,center);assert.equal(a.graph.ways.length,2);assert.equal(a.roads,3);assert.equal(a.junctions,1);assert.equal(a.map.blocks.length,1);assert(a.meters>500);assert.deepEqual(Array.from(a.graph.ways.map(w=>w.id)).sort(),[101,102])
 let requests=0;ctx.GlobalRoutes.fetchBounded=async(url,opt,signal)=>{requests++;assert.equal(opt.method,'POST');assert.match(decodeURIComponent(opt.body),/out body geom/);return {elements}}
 const first=await ctx.GlobalAreas.generate(center);const second=await ctx.GlobalAreas.generate(center);assert.equal(first.token,second.token);assert.equal(requests,1);assert.equal(ctx.GlobalAreas.load(first.token).roads,3);assert.throws(()=>ctx.GlobalAreas.load('bad'),/wygasła/);assert.throws(()=>ctx.GlobalAreas.build([],center),/Brak połączonej/)
 const b=ctx.GlobalAreas.bounds(center);assert(Math.abs((b[2]-b[0])*111195-500)<.001);assert(Math.abs((b[3]-b[1])*111195*Math.cos(center[1]*Math.PI/180)-500)<.001)
 console.log('Online area: bounds, genuine topology contract, private/one-way/barrier exclusion, session cache and empty rejection PASS')
}
test().catch(e=>{console.error(e);process.exitCode=1})
