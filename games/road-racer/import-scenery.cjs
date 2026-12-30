// node import-scenery.cjs localities.json cover.json
const fs=require('node:fs'),assert=require('node:assert/strict'),T=require('./vendor/three.min.js')
const read=file=>fs.readFileSync(file,'utf8')
const routes=Function(read(__dirname+'/north.js')+read(__dirname+'/route.js').split('const routeParams')[0]+';return [...routes,northRoute]')()
const areas=JSON.parse(read(process.argv[2])),cover=JSON.parse(read(process.argv[3]))
function rings(o){
  return (o.members||[o]).filter(m=>m.geometry).map(m=>m.geometry.map(p=>[p.lon,p.lat]))
}
const boundary=id=>areas.elements.find(o=>o.type==='relation'&&o.id===id)
const data={source:'© OpenStreetMap contributors, ODbL 1.0',snapshots:[areas,cover].map(d=>d.osm3s.timestamp_osm_base),
  goldap:rings(boundary(2970193)),localities:[],land:[]}
const route=routes.at(-1),[,,lon,lat]=route.points[0]
const xy=(x,y)=>new T.Vector3((x-lon)*111195*Math.cos(lat*Math.PI/180),0,(lat-y)*111195)
const curve=new T.CatmullRomCurve3(route.points.map(([,,x,y])=>xy(x,y)))
curve.arcLengthDivisions=60000
const len=curve.getLength()
function polygon(obj){
  const edges=[],bounds=new T.Box3()
  for(const part of rings(obj)){
    let a
    for(const point of part){
      const b=xy(...point)
      bounds.expandByPoint(b)
      if(a)edges.push([a,b])
      a=b
    }
  }
  return p=>{
    if(!bounds.containsPoint(p))return false
    let inside=false
    for(const [a,b] of edges){
      if((a.z>p.z)!==(b.z>p.z)&&p.x<a.x+(b.x-a.x)*(p.z-a.z)/(b.z-a.z))inside=!inside
    }
    return inside
  }
}
const road=Array.from({length:Math.floor(len)+1},(_,i)=>curve.getPointAt(i/len))
for(const [id,node] of [[2946559],[3208499],[3208500],[327496516,3009667266],[327679320,31519115],[1064296525,2842013630],[2979009]]){
  const obj=node?cover.elements.find(o=>o.id===id):boundary(id)
  const place=node?areas.elements.find(o=>o.id===node):obj
  const contains=polygon(obj)
  if(node)assert(contains(xy(place.lon,place.lat)))
  const distances=[]
  let prev=contains(road[0])
  road.forEach((p,i)=>{
    const on=contains(p)
    if(on!==prev)distances.push([i,on])
    prev=on
  })
  assert.equal(distances.length,[2946559,2979009].includes(id)?1:2)
  for(const [d,entry] of distances){
    let source=node?'residential':'admin',distance=d,ref=id
    if(id===2946559){
      const marker=areas.elements.find(o=>o.id===2981324091)
      assert(marker.tags.name===place.tags.name&&marker.tags.traffic_sign==='city_limit')
      distance=road.findIndex(p=>p.distanceTo(xy(marker.lon,marker.lat))<1)
      assert(distance>0&&distance<d)
      source='city_limit';ref=marker.id
    }
    data.localities.push({distance,label:place.tags.name,exit:!entry,source,ref,node})
  }
}
const land=cover.elements.map(o=>({kind:o.tags.natural||o.tags.landuse,test:polygon(o),id:o.id}))
for(const side of [-1,1]){
  let last
  for(let d=0;d<len;d+=20){
    const f=curve.getTangentAt(d/len),r=new T.Vector3(-f.z,0,f.x)
    const hits=[18,42,85].map(x=>{
      const p=road[d].clone().addScaledVector(r,side*x)
      return land.find(a=>a.test(p))
    })
    const hit=hits.find(a=>a?.kind==='water'||a?.kind==='wetland')||hits.find(Boolean)
    if(!hit){last=null;continue}
    if(last&&last[4]===hit.id)last[2]=d+20
    else data.land.push(last=[side,d,d+20,hit.kind,hit.id])
  }
}
console.table(data.localities)
console.log(data.land.length,data.land.filter(a=>a[3]==='water'||a[3]==='wetland'))
fs.writeFileSync(__dirname+'/scenery.js','const sceneryOSM = '+JSON.stringify(data).replaceAll('],[','],\n[')+';\n')
