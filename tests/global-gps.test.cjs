const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const root=path.join(__dirname,'../games/road-racer'),ctx={console,URL,JSON,Date,Map,Set,Math,Number,Array}
ctx.window=ctx;vm.createContext(ctx)
for(const name of ['global-routes.js','global-gps.js'])vm.runInContext(fs.readFileSync(path.join(root,name),'utf8'),ctx)
const graph={nodes:[[1,0,13.4,52.5],[2,0,13.401,52.5],[3,0,13.402,52.5],[4,0,13.401,52.501]],spawn:[1,2],ways:[{id:1,name:'Main',direction:0,segments:[[1,2],[2,3]]},{id:2,name:'Side',direction:0,segments:[[2,4]]}]}
const p=ctx.GlobalGPS.choose(graph,[13.402,52.5]);assert.equal(p.id,3);assert.deepEqual(Array.from(p.ids),[1,2,3]);assert(p.meters>100);assert.throws(()=>ctx.GlobalGPS.choose(graph,[13.5,52.5]),/bliżej/)
const e={id:1,u:{id:2,x:0,z:0},v:{id:4,x:0,z:100},dx:0,dz:1,len:100};const nodes=new Map([[2,e.u],[4,e.v],[3,{id:3,x:100,z:0}]]),adj=new Map([[2,[{to:4,len:100},{to:3,len:100}]],[4,[{to:2,len:100}]],[3,[{to:2,len:100}]]]);const index={nodes,...ctx.GlobalGPS.shortest(nodes,adj,3)};
 // Browser runtime route function uses a selected goal in its closure; shortest trees alone
 // prove choosing a side road still reaches the original goal without inventing a connection.
 assert.equal(index.next.get(4),2);assert.equal(index.next.get(2),3);assert.equal(index.dist.get(4),200);assert.throws(()=>ctx.GlobalGPS.preview(graph,999),/poza/)
 console.log('GPS actual graph path, nearest-point rejection and side road reroute tree PASS')
