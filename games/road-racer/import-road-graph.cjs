// node import-road-graph.cjs map.json
const weg=process.argv[3]==='wegorzewo'
// No usernames, raw API metadata, or other non-road OSM elements are stored.
const fs=require('node:fs')
const bbox=weg?[21.743,54.195,21.765,54.211]:[22.280,54.287,22.300,54.303]
const {elements}=JSON.parse(fs.readFileSync(process.argv[2]))
const nodes=new Map(elements.filter(e=>e.type==='node').map(n=>[n.id,n]))
const known=new Set([...(weg?['primary','primary_link']:[]),'secondary','secondary_link','tertiary','tertiary_link','residential','unclassified'])
const forbidden=new Set(['no','private','destination','customers','delivery','agricultural','forestry'])
const badSurface=new Set(['unpaved','compacted','gravel','ground','dirt','earth','sand','mud'])
const used=new Set(),ways=[]
const inside=n=>n&&n.lon>=bbox[0]&&n.lon<=bbox[2]&&n.lat>=bbox[1]&&n.lat<=bbox[3]
for(const w of elements.filter(e=>e.type==='way')){
 const t=w.tags||{}
 if(!known.has(t.highway)||[t.access,t.vehicle,t.motor_vehicle,t.motorcar].some(x=>forbidden.has(x))||badSurface.has(t.surface))continue
 if(t.oneway&&!['yes','no','1','-1','true','false'].includes(t.oneway))continue
 let direction=t.oneway==='-1'?-1:['yes','1','true'].includes(t.oneway)||t.junction==='roundabout'&&t.oneway!=='no'?1:0
 const segments=[]
 for(let i=1;i<w.nodes.length;i++){
  const a=nodes.get(w.nodes[i-1]),b=nodes.get(w.nodes[i])
  if(!inside(a)||!inside(b)||a.id===b.id)continue
  segments.push([a.id,b.id]);used.add(a.id);used.add(b.id)
 }
 if(segments.length)ways.push({id:w.id,version:w.version,timestamp:w.timestamp,name:t.name||'',direction,segments})
}
const data={version:1,city:weg?'Węgorzewo':'Gołdap',bbox,source:weg?'https://api.openstreetmap.org/api/0.6/map.json?bbox='+bbox:'https://api.openstreetmap.org/api/0.6/map.json?bbox=22.280,54.287,22.300,54.303',attribution:'© OpenStreetMap contributors, ODbL 1.0',nodes:[...used].sort((a,b)=>a-b).map(id=>{const n=nodes.get(id);return [id,n.version,n.lon,n.lat]}),ways:ways.sort((a,b)=>a.id-b.id)}
fs.writeFileSync(__dirname+(weg?'/weg-graph.js':'/road-graph.js'),(weg?'const WEG_GRAPH = ':'const RR_OSM_GRAPH = ')+JSON.stringify(data)+';\n')
console.log(data.nodes.length+' nodes / '+ways.length+' ways / '+ways.reduce((n,w)=>n+w.segments.length,0)+' segments')
