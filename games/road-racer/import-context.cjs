// node import-context.cjs footprints.json blocks.json nearby.json cover.json
const fs=require('node:fs')
const sources=process.argv.slice(2).map(f=>JSON.parse(fs.readFileSync(f)))
const lake=sources.pop().elements.find(o=>o.id===74492&&o.type==='relation')
const shore=lake.members.map(m=>m.geometry.slice(0,-1).map(p=>[p.lon,p.lat]))
const road=new Map(),blocks=new Map(),pilot=[]
for(const src of sources){
 for(const w of src.elements){
  if(w.type!=='way'||!w.geometry||!w.geometry.every(Boolean))continue
  const p=w.geometry.flatMap(v=>[Math.round(v.lon*1e7),Math.round(v.lat*1e7)])
  const t=w.tags
  if(t.building&&t.building!=='no'&&w.nodes[0]===w.nodes.at(-1)&&p.length>=8){
    blocks.set(w.id,p.slice(0,-2))
    if(src===sources[0]){
      const height=/^\d+(\.\d+)?\s*m?$/.test(t.height)?parseFloat(t.height):0
      const levels=Number(t['building:levels'])||0
      pilot.push([w.id,height,levels,t.building,t['roof:shape']||''])
    }
  }else if(t.highway&&/^(primary|secondary|tertiary|residential|unclassified|living_street|service|trunk)(_link)?$/.test(t.highway)){
    road.set(w.id,p)
  }
 }
}
const data={shore,credit:'© OpenStreetMap contributors, ODbL 1.0',sources:sources.map(d=>d.osm3s.timestamp_osm_base),pilot,blocks:[...blocks],road:[...road]}
fs.writeFileSync(__dirname+'/context.js','const mapOSM = '+JSON.stringify(data).replaceAll('],[' ,'],\n[')+';\n')
console.log(pilot.length,blocks.size,road.size,data.sources)
