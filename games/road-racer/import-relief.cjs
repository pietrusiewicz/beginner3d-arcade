// NODE_PATH=<directory with proj4 2.15.0> node import-relief.cjs cache [--download]
const fs=require('node:fs'),assert=require('node:assert/strict'),T=require('./vendor/three.min.js'),proj4=require('proj4')
const route=Function(fs.readFileSync(__dirname+'/north.js','utf8')+';return northRoute')()
const cache=process.argv[2]
const [,,lon,lat]=route.points[0],kx=111195*Math.cos(lat*Math.PI/180)
const xy=(x,y)=>new T.Vector3((x-lon)*kx,0,(lat-y)*111195)
const curve=new T.CatmullRomCurve3(route.points.map(([,,x,y])=>xy(x,y)))
curve.arcLengthDivisions=60000
const length=curve.getLength()
const project=proj4('EPSG:4326','+proj=tmerc +lat_0=0 +lon_0=19 +k=0.9993 +x_0=500000 +y_0=-5300000 +ellps=GRS80 +units=m +no_defs')
const en=p=>project.forward([lon+p.x/kx,lat-p.z/111195])
const path=Array.from({length:Math.ceil(length/10)+1},(_,i)=>curve.getPointAt(Math.min(1,i*10/length)))
const query=[]
for(let i=0;i<path.length;i++){
 const p=path[i],f=curve.getTangentAt(Math.min(1,i*10/length))
 for(const x of (i%5?[0]:[0,-35,35,-105,105])){
  const [e,n]=en(p.clone().addScaledVector(new T.Vector3(-f.z,0,f.x),x))
  query.push([Math.round(n),Math.round(e),i,x])
 }
}
const taken=[]
for(let i=0;i<query.length;i+=160){
 const batch=query.slice(i,i+160)
 const url='https://services.gugik.gov.pl/nmt/?request=GetHByPointList&list='+batch.map(([n,e])=>n+'%20'+e).join(',')
 const file=cache+'/points-'+i+'.txt'
 if(!fs.existsSync(file)){
  assert(process.argv.includes('--download'),file)
  console.log('Samples',i)
  require('child_process').execFileSync('curl.exe',['-fsSL','--max-time','60',url,'-o',file])
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,1100)
 }
 const pts=fs.readFileSync(file,'utf8').trim().split(',').filter(Boolean)
 assert.equal(pts.length,batch.length)
 pts.forEach((v,j)=>{
   const [n,e,h]=v.trim().split(/\s+/).map(Number)
   assert(batch[j][0]===n&&batch[j][1]===e&&h>40&&h<350,v)
   taken.push([...batch[j],Math.round(10*h)])
 })
}
const raw=taken.filter(p=>p[3]===0).map(p=>p[4])
const sides=taken.filter(p=>p[3]!==0).map(p=>p[4])
const metadata={credit:'GUGiK NMT GetHByPointList, EPSG:2180 north east',datum:'PL-KRON86-NH per GUGiK service documentation, not encoded in response',date:fs.statSync(cache+'/points-0.txt').mtime.toISOString().slice(0,10),step:10,unit:'dm',raw,sides}
console.log(raw.length,raw[0],raw.at(-1),Math.min(...raw),Math.max(...raw),sides.length)
fs.writeFileSync(__dirname+'/relief-data.js','const dkTerrain = '+JSON.stringify(metadata)+';\n')
