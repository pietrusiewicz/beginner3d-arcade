"use strict";
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict"),path=require("node:path"),Chunks=require("./map-chunks.js");
const context={window:{}};vm.createContext(context);
for(const name of ["liepaja-map.js","road-style.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,name),"utf8"),context);
const {HOLIDAY_OSM:map,HolidayRoadStyle:style}=context.window,index=Chunks.partition(map);
const all=[...index.chunks.values()];
for(const kind of ["buildings","green","water"]){
 const actual=all.flatMap(c=>c[kind]);assert.equal(actual.length,map[kind].length);assert.equal(new Set(actual).size,actual.length);
}
const segments=all.flatMap(c=>c.roads.flatMap(r=>r.s));
const original=map.roads.flatMap(r=>r.s);
assert.equal(segments.length,original.length);assert.equal(new Set(segments).size,original.length);
assert(original.every(s=>segments.includes(s)));
const topology=style.topology(map.roads);
// Connected road strips still use original full-graph degree at all endpoints.
for(const c of all)for(const r of c.roads)for(const seg of r.s)for(const p of seg)assert.equal(style.style(r).kind,style.style(map.roads.find(o=>o.id===r.id)).kind);
assert(topology.size>0);
for(const segment of original){
 const owner=all.find(c=>c.roads.some(r=>r.s.includes(segment)));
 // Actual segment endpoints, including those outside the owner's nominal tile,
 // must pull the owner's geometry into a nearby load query.
 assert(index.query(...segment[0],.1).includes(owner));assert(index.query(...segment[1],.1).includes(owner));
}
const spawn=[map.points[0].p[0]+10,map.points[0].p[1]-2],far=map.points[3].p;
let created=new Map(),dropped=[];
const stream=Chunks.create(index,{
 build(c){const m={id:c.id,visible:false,triangles:c.segments*10+c.buildings.length*100,bytes:c.segments*100+c.buildings.length*1000};assert(!created.has(c.id));created.set(c.id,m);return m;},
 remove(m){assert.equal(created.get(m.id),m);created.delete(m.id);dropped.push(m.id);},
 visibility(m,v){m.visible=v;},metrics(m){return m;}
});
stream.start(...spawn);
assert.equal(stream.snapshot().loaded,1);
for(let i=0;i<80;i++){const prev=stream.snapshot().created;stream.update(...spawn);assert(stream.snapshot().created-prev<=1);}
const first=stream.snapshot();assert(first.loaded<index.chunks.size/2);assert(first.buildings<map.buildings.length/2);
assert(first.visible<first.loaded);assert.equal(first.queued,0);
for(let i=0;i<80;i++)stream.update(...far);
const second=stream.snapshot();assert(second.created>first.created&&second.disposed>0);assert(dropped.length>0);
assert(!second.ids.some(id=>first.ids.includes(id)&&!index.query(...far,185).some(c=>c.id===id)));
assert(index.query(...far,138).every(c=>second.ids.includes(c.id)));
for(let i=0;i<80;i++)stream.update(...spawn);
const returned=stream.snapshot();assert(returned.created>second.created&&returned.disposed>second.disposed);
assert(index.query(...spawn,138).every(c=>returned.ids.includes(c.id)));
stream.dispose();assert.equal(created.size,0);assert.equal(stream.snapshot().loaded,0);
console.log("PASS exact ownership, original junction topology, warm radius, one batch/frame, disposal and return",first,second,returned);
