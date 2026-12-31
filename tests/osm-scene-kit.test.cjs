const test=require('node:test'),assert=require('node:assert/strict');
const K=require('../assets/osm-scene-kit'),T=require('../games/road-racer/vendor/three.min.js'),kit=K.createThree(T,{});
const rectangle=[[0,0],[12,0],[12,8],[0,8]],concave=[[0,0],[12,0],[12,4],[5,4],[5,8],[0,8]];
function polygonArea(a,b,c){return Math.abs((b[0].x-a[0].x)*(c[0].y-a[0].y)-(b[0].y-a[0].y)*(c[0].x-a[0].x))/2;}
function geometry(data){const faces=[];const spec=kit.emitBuilding(data,(...face)=>faces.push(face));return {spec,faces};}
for(const footprint of [rectangle,[...rectangle].reverse(),concave,[...concave].reverse()])for(const roof of ['flat','gabled','hipped','pyramidal'])test(`${footprint.length} vertices / ${roof}: deterministic, bounded geometry`,()=>{
 const input={id:12345,footprint,heightMeters:11.2,heightSource:'height',levels:3,kind:'apartments',roof,baseY:2};const snapshot=JSON.stringify(input);const first=geometry(input),second=geometry(input);
 assert.equal(snapshot,JSON.stringify(input));assert.deepEqual(first,second);assert.equal(first.spec.height,11.2);assert.equal(first.spec.heightSource,'height');assert.equal(first.spec.floors,3);assert.equal(first.spec.roofForm,roof);assert.equal(first.spec.appearance,'stylized');
 assert(first.faces.some(f=>f[4]==='facade'));const roofFaces=first.faces.filter(f=>f[4]==='roof');assert(roofFaces.length>0);assert(Math.abs(roofFaces.reduce((a,f)=>a+polygonArea(...f),0)-K.footprintArea(footprint))<1e-5);
 const points=first.faces.flatMap(f=>f.slice(0,3));assert(points.every(([p,y,u=0,v=0])=>[p.x,p.y,y,u,v].every(Number.isFinite)&&y>=1.99&&y<=13.2001));
 assert(points.every(([p])=>p.x>=0&&p.x<=12&&p.y>=0&&p.y<=8));
});
test('mapped tags and provenance remain explicit; missing tags are stylized',()=>{
 const mapped=K.describeBuilding({footprint:rectangle,id:42,tags:{building:'garage',height:'4','building:levels':'1','roof:shape':'flat'}});assert.equal(mapped.height,4);assert.equal(mapped.heightSource,'height');assert.equal(mapped.floorsSource,'levels');assert(mapped.utility);assert.equal(mapped.rise,0);
 const fallback=K.describeBuilding({footprint:rectangle,id:42,kind:'house',heightMeters:6.3,heightSource:'estimate'});assert.equal(fallback.height,6.3);assert.equal(fallback.heightSource,'estimate');assert.equal(fallback.roofSource,'stylized');assert.equal(fallback.floorsSource,'estimate');
 const irregular=K.describeBuilding({footprint:concave,id:7,heightMeters:10,roof:'hipped'});assert.equal(irregular.taggedRoof,'hipped');assert.equal(irregular.renderedRoofForm,'gabled');
});
test('window is a genuine bounded wall opening with recessed glass/reveals and a finite triangle budget',()=>{
 const ring=rectangle.map(([x,z])=>new T.Vector2(x,z)),faces=[],budget={left:1},shape={levels:1,bays:3,mode:0,floor:0};
 const count=kit.emitFacade(ring[0],ring[1],kit.facadeUV(1,3,0),0,3.2,0xdfc79e,shape,ring,budget,(...f)=>faces.push(f));
 assert.equal(count,1);assert.equal(budget.left,0);assert(faces.length<32);
 const rays=(x,y)=>{const ray=new T.Ray(new T.Vector3(x,y,-1),new T.Vector3(0,0,1));return faces.map(f=>{const [a,b,c]=f.slice(0,3).map(([v,h])=>new T.Vector3(v.x,h,v.y));return ray.intersectTriangle(a,b,c,false,new T.Vector3())}).filter(Boolean).map(p=>p.z).sort((a,b)=>a-b)};
 const opening=rays(12*.46,3.2*.55);assert(opening.length&&opening[0]>.12&&opening[0]<=.321,'glass must be behind wall, not flat at exterior');
 const masonry=rays(12*.1,3.2*.55);assert(masonry.length&&Math.abs(masonry[0])<1e-8,'adjacent facade stays on real footprint');
 assert(faces.filter(f=>f[4]==='plain').some(f=>new Set(f.slice(0,3).map(v=>v[0].y)).size>1),'real reveal crosses wall depth');
 const noBudget=[];assert.equal(kit.emitFacade(ring[0],ring[1],kit.facadeUV(1,3,0),0,3.2,0xdfc79e,shape,ring,budget,(...f)=>noBudget.push(f)),0);assert.equal(noBudget.length,2);
 const reversed=geometry({id:12345,footprint:[...rectangle].reverse(),levels:3,heightMeters:11.2,roof:'flat'});assert(reversed.faces.some(f=>f[4]==='plain'&&f.slice(0,3).some(([p])=>p.x>0&&p.x<12&&p.y>0&&p.y<8)));
});
