// node import.cjs map.json
const fs = require('node:fs')
const {elements} = JSON.parse(fs.readFileSync(process.argv[2]))
const index = type => new Map(elements.filter(e=>e.type===type).map(e=>[e.id,e]))
const ways=index('way'), nodes=index('node')
const data={
  source:'https://api.openstreetmap.org/api/0.6/map.json?bbox=21.742,54.023,21.762,54.033',
  attribution:'© OpenStreetMap contributors, ODbL 1.0',
  ways:[], points:[]
}
for(const id of [721314092,834604452,177595067]){
  const w=ways.get(id)
  if(!w?.tags.highway || (data.points.length && data.points.at(-1)[0]!==w.nodes[0]))
    throw Error('Missing or disconnected way '+id)
  data.ways.push([id,w.version,w.timestamp,w.nodes.length])
  for(const key of w.nodes.slice(data.points.length?1:0)){
    const {version,lon,lat}=nodes.get(key)
    data.points.push([key,version,lon,lat])
  }
}
fs.writeFileSync(__dirname+'/route.js','const route = '+JSON.stringify(data,null,2)+';\n')
