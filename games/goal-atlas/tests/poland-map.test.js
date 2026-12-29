const {test}=require("node:test");
const assert=require("node:assert/strict");
const catalog=require("../catalog/football-catalog.js");
const map=require("../assets/poland-map-data.js");
const scenery=require("../assets/stadium-scenes.js");
const polish=catalog.competitions.filter(c=>c.countryCode==="PL");
const border=[...map.outline.matchAll(/([\d.]+),([\d.]+)/g)].map(m=>[+m[1],+m[2]]);
function inside(x,y){
 let hit=false;
 for(let i=0,j=border.length-1;i<border.length;j=i++){
  const a=border[i],b=border[j];
  if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])hit=!hit;
 }
 return hit;
}
test("a real Polish outline and all catalogue clubs have town centres within it",()=>{
 assert(border.length>250);
 const clubs=polish.flatMap(l=>l.clubs);
 assert.equal(clubs.length,178);
 for(const c of clubs){
  const point=map.points[c.id],town=map.towns[c.id];
  assert(point&&town,c.id);assert(inside(...point),c.id+" is outside Poland");
  assert(town[2].startsWith("GeoNames"));
 }
 assert.notDeepEqual(map.points["pl-wm-tecza-biskupiec"],map.points["pl-wm-ossa-biskupiec-pomorski"]);
 assert.notDeepEqual(map.points["pl-wm-gks-colet-kozlowo"],map.points["pl-wm-start-kozlowo"]);
 const [x,y,w,h]=map.regionBox;
 for(const c of polish.filter(l=>l.id.startsWith("pl-wm-")).flatMap(l=>l.clubs)){
  const [u,v]=map.points[c.id];assert(u>=x&&u<=x+w&&v>=y&&v<=y+h,c.id);
 }
});
test("club surroundings are deterministic, distinct, and scaled by competition",()=>{
 const top=polish.find(l=>l.id==="pl-ekstraklasa-2026"),small=polish.find(l=>l.id==="pl-wm-b-2-2026");
 const a=scenery.forClub(top.clubs[0],top),b=scenery.forClub(top.clubs[1],top),c=scenery.forClub(small.clubs[0],small);
 assert.equal(a.kind,"urban");assert.equal(c.kind,"local");
 assert.equal(a.svg,scenery.forClub(top.clubs[0],top).svg);
 assert.notEqual(a.svg,b.svg);assert.notEqual(a.svg,c.svg);
 for(const scene of [a,b,c]){assert.match(scene.svg,/Illustrative football surroundings/);assert(!scene.svg.includes("<image"));}
});
