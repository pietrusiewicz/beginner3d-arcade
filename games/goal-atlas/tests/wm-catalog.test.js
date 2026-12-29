const M=require("../career-model.js");
const assert=require("node:assert/strict"),test=require("node:test");
test("WMZPN catalogue: verified teams in every level and separate reserve identities",()=>{
 const groups=M.competitions.filter(c=>c.id.startsWith("pl-wm-"));
 assert.equal(groups.length,12);
 const counts={"iv":16,"ko-1":16,"ko-2":16,"a-1":14,"a-2":13,"a-3":14,"a-4":14,"b-1":11,"b-2":12,"b-3":12,"b-4":11,"b-5":11};
 const ids=new Set();
 for(const [suffix,count] of Object.entries(counts)){
  const c=M.competition("pl-wm-"+suffix+"-2026");
  assert.equal(c.clubs.length,count);assert.equal(c.season,"2026/27");
  assert(["https://wmzpn.pl/","https://www.laczynaspilka.pl/"].some(prefix=>c.source.startsWith(prefix)));
  assert(!c.sourceLabel.includes("may be incomplete"));
  if(["a-2","b-2","b-3","b-4"].includes(suffix))assert(c.sourceLabel.includes("PZPN — confirmed"));
  for(const club of c.clubs){assert(!ids.has(club.id));ids.add(club.id);assert.equal(club.mapX,null);}
 }
 assert.equal(ids.size,160);
 for(const [suffix,clubId] of [["b-1","vegoria-ii-wegorzewo"],["b-1","start-kruklanki"],["a-1","pogon-ryn"],["ko-1","vegoria-wegorzewo"],["iv","mamry-gizycko"]]){
  const id="pl-wm-"+suffix+"-2026",club="pl-wm-"+clubId;
  assert(M.clubsFor(id).some(c=>c.id===club));assert.equal(M.fresh(club,id).club,club);
 }
});
test("Every regional group generates a full simulated home-and-away season within calendar limits",()=>{
 for(const c of M.competitions.filter(c=>c.id.startsWith("pl-wm-"))){
  let s=M.fresh(undefined,c.id),rounds=M.roundsFor(s);
  const n=c.clubs.length,pairs=new Set();
  assert.equal(rounds.length,2*(n-n%2+(n%2?1:-1)));
  for(const r of rounds){
   assert(r.day>=c.kickoff&&r.day<=c.end);
   assert.equal(new Set(r.matches.flatMap(m=>[m.home,m.away])).size,n-n%2);
   for(const m of r.matches){const pair=m.home+">"+m.away;assert(!pairs.has(pair));pairs.add(pair);}
   s=M.advance(s,r.day);assert.equal(s.day,r.day);s=M.simulate(s);
  }
  assert.equal(pairs.size,n*(n-1));assert(M.standings(s).every(row=>row.p===2*(n-1)));
  assert.deepEqual(M.restore(JSON.parse(JSON.stringify(s))),s);
 }
});

test("PZPN verification replaces six inactive directory entries with current group members",()=>{
 const expected={"b-3":["lks-ii-roznowo","olimpia-ii-olsztynek"],"b-4":["drweca-ii-nowe-miasto-lubawskie","mlode-lwy-mszanowo","gks-colet-ii-kozlowo","gks-ii-grunwald"]};
 for(const [suffix,ids] of Object.entries(expected)) for(const id of ids) assert(M.clubsFor("pl-wm-"+suffix+"-2026").some(c=>c.id==="pl-wm-"+id));
 for(const removed of ["omulew-ii-wielbark","zryw-jedwabno","czarni-ii-rudzienice","polonia-ii-ilowo","mks-ii-dzialdowo","zamek-ii-szymbark"]) assert(!M.club("pl-wm-"+removed));
});
