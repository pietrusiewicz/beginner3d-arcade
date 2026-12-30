// node import-north.cjs overpass.json
const fs=require('node:fs'),assert=require('node:assert/strict')
const query='[out:json][timeout:45];(way["highway"]["ref"~"(^|;)63(;|$)"](54.048,21.749,54.205,21.877);way["highway"]["name"~"^(Rondo Solidarności|Aleja 1 Maja)$"](54.046,21.776,54.050,21.781););out meta geom;is_in(54.2037231,21.7555673)->.a;area.a[boundary=administrative][name="Węgorzewo"];out tags;is_in(54.0461022,21.7765355)->.b;area.b[boundary=administrative][name="Giżycko"];out tags;'
function build({elements,osm3s}){
  const graph=new Map()
  for(const way of elements.filter(w=>w.type==='way')){
    const {tags,nodes,geometry}=way
    if([tags.access,tags.motor_vehicle,tags.vehicle].some(a=>['no','private'].includes(a)))continue
    assert(nodes.length===geometry.length)
    const forward=tags.oneway!=='-1'
    const reverse=tags.oneway==='-1'||(!['yes','true','1'].includes(tags.oneway)&&tags.junction!=='roundabout')
    for(const dir of [1,-1]){
      if(dir===1?!forward:!reverse)continue
      const start=dir===1?nodes[0]:nodes.at(-1),end=dir===1?nodes.at(-1):nodes[0]
      if(!graph.has(start))graph.set(start,[])
      graph.get(start).push({end,way,dir})
    }
  }
  const first=1954759841,last=2615694481
  const queue=[first],seen=new Map([[first,null]])
  for(const node of queue){
    for(const edge of graph.get(node)||[]){
      if(seen.has(edge.end))continue
      seen.set(edge.end,{node,...edge});queue.push(edge.end)
    }
  }
  assert(seen.has(last),'OSM path disconnected')
  const steps=[],points=[],ways=[]
  for(let n=last;n!==first;n=seen.get(n).node)steps.unshift(seen.get(n))
  for(const {way:w,dir} of steps){
    ways.push([w.id,w.version,w.timestamp,w.nodes.length,dir,w.tags.name||'',w.tags.oneway||w.tags.junction||''])
    const line=w.nodes.map((id,i)=>[id,null,w.geometry[i].lon,w.geometry[i].lat])
    if(dir<0)line.reverse()
    if(points.length)assert.deepEqual(points.at(-1),line.shift())
    points.push(...line)
  }
  assert.deepEqual(points[0],[first,null,21.7555673,54.2037231])
  assert.deepEqual(points.at(-1),[last,null,21.7765355,54.0461022])
  const areas=elements.filter(e=>e.type==='area'&&e.tags.admin_level==='8').map(e=>[e.id,e.tags.name])
  assert.deepEqual(areas,[[3602946559,'Węgorzewo'],[3602979009,'Giżycko']])
  assert.equal(new Set(points.map(p=>p[0])).size,points.length)
  return {id:'wegorzewo',city:'Węgorzewo',name:'Do Giżycka · DK63',recordKey:'rr-dk63-v1',
    source:'https://overpass-api.de/api/interpreter',query,attribution:'© OpenStreetMap contributors, ODbL 1.0',
    snapshot:osm3s.timestamp_osm_base,areas,ways,points}
}
if(require.main===module){
  const data=build(JSON.parse(fs.readFileSync(process.argv[2],'utf8')))
  fs.writeFileSync(__dirname+'/north.js','const northRoute = '+JSON.stringify(data).replaceAll('],[','],\n[')+';\n')
  console.log(data.snapshot,data.ways.length,data.points.length)
}
module.exports={build,query}
