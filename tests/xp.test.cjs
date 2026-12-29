const test=require("node:test");
const assert=require("node:assert/strict");
const {readXP,points}=require("../assets/arcade-xp.js");
const save=(competition,highlights,results,trainingDays=[])=>({version:1,competition,highlights,results,trainingDays});
function storage(entries){const o=Object.entries(entries);return {length:o.length,key:i=>o[i]?.[0],getItem:k=>entries[k]??null};}
test("XP only includes confirmed highlights, goals/assists and unique training dates",()=>{
  assert.equal(points(save("a",{m1:"Goal",m2:"Assist",m3:"Blocked",pending:"Goal",bad:"other"},{m1:{},m2:{},m3:{},bad:{}},["2026-04-04","2026-04-04","bad"])),42);
});
test("active league overrides archived duplicate, and unrelated keys are ignored",()=>{
  const a=JSON.stringify(save("a",{m1:"Goal"},{m1:{}},["2026-04-04"]));
  const b=JSON.stringify(save("b",{m1:"Miss"},{m1:{}}));
  assert.equal(readXP(storage({"goal-atlas-competition-save:a":a,"goal-atlas-competition-save:b":b,"virsliga-career-v1":a,"other":a})),27);
  assert.equal(readXP(storage({"virsliga-career-v1":"bad"})),0);
});
