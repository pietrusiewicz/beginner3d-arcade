const assert=require('node:assert/strict')
const {network,drive}=require('../motorway/network')
global.network=network
global.window={}
require('../directed-roads')
for(const [pack,ref] of [['east','S7'],['south','S51'],['coast','A1']]){
 const data=require(require('path').resolve(process.env.RR_MAPS,'packs/osm-20261231-v2/motor-'+pack+'/roads.json'))
 const n=window.DirectedRoads.prepare(data,0,pack).graph.directed
 const byNode=new Map(),ids=new Set()
 for(const e of n.edges){
  if(!byNode.has(e.a))byNode.set(e.a,[])
  byNode.get(e.a).push(e)
  ids.add([e.id,e.a,e.b].join())
 }
 let prohibited=0,directed=0
 for(const e of n.edges){
  if(e.w.d){assert(!ids.has([e.id,e.b,e.a].join()));directed++}
  const choices=n.next(e)
  for(const f of choices){assert.equal(e.b,f.a);assert.notEqual(f.b,e.a)}
  for(const [from,via,to,tag] of data.rules){
   if(e.id!==from||via!==e.b)continue
   for(const f of byNode.get(via)||[]){
    if(f.id===e.id||to.includes(f.id)===tag.startsWith('only_'))continue
    assert(!choices.includes(f));prohibited++
   }
  }
 }
 assert(prohibited>0&&directed>0)
 const side=(e,x,y)=>(e.u-e.x)*(y-e.y)-(e.v-e.y)*(x-e.x)
 const cuts=(a,b)=>side(a,b.x,b.y)*side(a,b.u,b.v)<0
 const height=(a,b)=>{
  const t=side(b,a.x,a.y)/(side(b,a.x,a.y)-side(b,a.u,a.v))
  return window.DirectedRoads.profile(a,t)
 }
 let crossing
 for(const a of n.edges.filter(e=>e.w.bridge&&e.w.ref===ref)){
  const b=n.edges.find(e=>e.w.layer<a.w.layer&&cuts(a,e)&&cuts(e,a))
  if(!b)continue
  assert(!n.next(a).includes(b)&&!n.next(b).includes(a))
  crossing=[a.id,b.id,height(a,b)-height(b,a)]
  assert(crossing[2]>4)
  break
 }
 assert(crossing)
 console.log({pack,directed,prohibited,crossing})
}
const n=network({nodes:{1:[1,1],2:[1,2]},ways:{5:{kind:'trunk',d:-1,edges:[[1,2]]}},rules:[]})
assert.equal(n.edges.length,1)
assert.equal(n.starts[0].a,2)
const c=drive(n,n.starts[0])
c.move(-1);assert.equal(c.metres,0)
