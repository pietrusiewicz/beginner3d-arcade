// node import.cjs map.json [gizycko|goldap|olecko]
// Refresh only one known route; version/direction recorded in route definitions.
const fs=require('node:fs')
const file=__dirname+'/route.js'
const existing=fs.readFileSync(file,'utf8').replaceAll('\r','')
const end=existing.indexOf(';\nconst routeParams')
if(end<0)throw Error('Missing routes data')
const routes=JSON.parse(existing.slice('const routes = '.length,end))
const id=process.argv[3]||'gizycko', route=routes.find(r=>r.id===id)
if(!route)throw Error('Unknown route '+id)
const {elements}=JSON.parse(fs.readFileSync(process.argv[2]))
const index=type=>new Map(elements.filter(e=>e.type===type).map(e=>[e.id,e]))
const ways=index('way'),nodes=index('node')
const data={...route,ways:[],points:[]}
for(const [wid] of route.ways){
  const w=ways.get(wid)
  if(!w?.tags.highway)throw Error('Missing road '+wid)
  const chain=id==='goldap'?[...w.nodes].reverse():w.nodes
  if(data.points.length&&data.points.at(-1)[0]!==chain[0])throw Error('Disconnected way '+wid)
  data.ways.push([wid,w.version,w.timestamp,w.nodes.length])
  for(const key of chain.slice(data.points.length?1:0)){
    const n=nodes.get(key)
    if(!n||!Number.isFinite(n.lon)||!Number.isFinite(n.lat))throw Error('Missing node '+key)
    data.points.push([key,n.version,n.lon,n.lat])
  }
}
Object.assign(route,data)
fs.writeFileSync(file,'const routes = '+JSON.stringify(routes,null,2)+existing.slice(end))
