// Derive lightweight, conservative regional views from the existing OSM extract.
// Run after import-context.cjs, import-road-graph.cjs or import-north.cjs.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8')
const extract=(name,variable)=>vm.runInNewContext(read(name)+';'+variable)
const original=extract('context.js','mapOSM')
const small=vm.runInNewContext(read('route.js').split('const routeParams')[0]+';routes')
const dk=extract('north.js','northRoute')
const graphGoldap=extract('road-graph.js','RR_OSM_GRAPH')
const graphWeg=extract('weg-graph.js','WEG_GRAPH')
const T=require('./vendor/three.min.js')
const routes=[...small,dk]
const catalog=routes.map(({id,city,name,recordKey,points})=>{
 const [,,lon,lat]=points[0], k=111195*Math.cos(lat*Math.PI/180)
 const curve=new T.CatmullRomCurve3(points.map(([,,x,y])=>new T.Vector3((x-lon)*k,0,(lat-y)*111195)))
 curve.arcLengthDivisions=id==='wegorzewo'?60000:4000
 return {id,city,name,recordKey,distanceM:curve.getLength(),points:points.map(([,,x,y])=>[0,0,x,y])}
})
fs.writeFileSync(path.join(__dirname,'route-catalog.js'),'// Derived OSM route previews and distances. Not driving geometry.\nconst routes = '+JSON.stringify(catalog)+';\nconst route=routes[0], northRoute=routes.at(-1);\n')
const bbox=points=>[Math.min(...points.map(p=>p[2])),Math.min(...points.map(p=>p[3])),Math.max(...points.map(p=>p[2])),Math.max(...points.map(p=>p[3]))]
const merge=(a,b)=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])]
const bounds={gizycko:bbox(small[0].points),goldap:merge(bbox(small[1].points),graphGoldap.bbox),olecko:bbox(small[2].points),wegorzewo:graphWeg.bbox,dk63:bbox(dk.points)}
function overlaps(coords,[w,s,e,n]){
 let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity
 for(let i=0;i<coords.length;i+=2){const x=coords[i]/1e7,y=coords[i+1]/1e7;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)}
 return minX<=e&&maxX>=w&&minY<=n&&maxY>=s
}
for(const [area,b] of Object.entries(bounds)){
 // Generous >1km padding covers the 7x7 100m minimap cells, player
 // shoulders, local streets and whole building polygons at boundaries.
 const box=[b[0]-.025,b[1]-.015,b[2]+.025,b[3]+.015]
 const blocks=original.blocks.filter(([,p])=>overlaps(p,box)),ids=new Set(blocks.map(([id])=>id))
 const data={shore:area==='dk63'?original.shore:[],credit:original.credit,sources:original.sources,
  pilot:area==='dk63'?original.pilot.filter(([id])=>ids.has(id)):[],blocks,road:original.road.filter(([,p])=>overlaps(p,box))}
 if(area==='dk63'&&data.pilot.length!==original.pilot.length)throw Error('DK63 pilot buildings must be retained')
 fs.writeFileSync(path.join(__dirname,'context-'+area+'.js'),'// Derived regional extract; source context.js, '+original.credit+'\nconst mapOSM = '+JSON.stringify(data)+';\n')
 console.log(area,blocks.length,data.road.length,JSON.stringify(data).length)
}
