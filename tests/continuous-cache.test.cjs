const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const dir=path.join(__dirname,'../games/road-racer'),read=f=>fs.readFileSync(path.join(dir,f),'utf8'),tile=id=>vm.runInNewContext(read('rolling-demo-'+id+'.js')+';window.RollingDemoTile',{window:{}});
const hash=p=>{let h=2166136261;for(const c of JSON.stringify(p.map(v=>+v.toFixed(5)))){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return(h>>>0).toString(36)};
const store=()=>{const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}},persist=store();let network=0,clock=100000;
function make(session,online){const ctx=vm.createContext({window:null,addEventListener(){},sessionStorage:session,localStorage:persist,navigator:{onLine:online},Date:{now:()=>clock},URLSearchParams,URL});ctx.window=ctx;for(const f of ['global-routes.js','global-areas.js'])vm.runInContext(read(f),ctx);ctx.GlobalRoutes.fetchBounded=async()=>{network++;throw Error('HTTP504')};return ctx.GlobalAreas}
(async()=>{const a=tile('a'),b=tile('b');for(const t of [a,b]){t.token=hash(t.center);t.time=clock}
 const first=store();first.setItem('rr-online-area-v1',JSON.stringify([a,b]));const online=make(first,true);assert((await online.generate(a.center)).token===a.token);assert((await online.generate(b.center)).token===b.token);
 const fresh=make(store(),false);assert((await fresh.generate(a.center)).token===a.token);assert((await fresh.generate(b.center)).token===b.token);assert.equal(network,0);
 const keys=new Set(a.graph.ways.flatMap(w=>w.segments.map(([x,y])=>w.id+':'+Math.min(x,y)+':'+Math.max(x,y)))),shared=new Set(a.graph.nodes.map(n=>n[0]));let seam;
 for(const w of b.graph.ways)for(const [x,y] of w.segments){if(keys.has(w.id+':'+Math.min(x,y)+':'+Math.max(x,y)))continue;if(shared.has(x))seam=x;else if(shared.has(y))seam=y}
 assert(seam);const hit=await fresh.adjacent(b.center,{graph:a.graph,active:[a.token]},undefined,seam);assert.equal(hit.token,b.token);assert.equal(network,0);await assert.rejects(fresh.generate([0,0]),/Brak sieci/);assert.equal(network,0);
 clock+=13*60*60*1000;await assert.rejects(fresh.generate(a.center),/Brak sieci/);assert.equal(network,0);console.log('Real DK63 saved areas: durable reload, exact neighboring seam offline, uncached/expired unavailable, zero provider requests PASS')
})().catch(e=>{console.error(e);process.exitCode=1});
