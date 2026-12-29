const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
test("catalog filter, search and empty state",()=>{
  const handlers={};
  const input={value:"",addEventListener:(event,fn)=>handlers[event]=fn};
  const cards=[{dataset:{category:"sport",title:"Goal Atlas piłka nożna"}},{dataset:{category:"racing",title:"Road Racer Mazury"}}];
  const buttons=["all","sport","racing"].map(filter=>({dataset:{filter},classList:{toggle(){}},setAttribute(){},addEventListener(event,fn){this.click=fn}}));
  const count={},empty={},feature={};
  const doc={querySelector:s=>({"#game-search":input,"#game-count":count,"#no-games":empty,"#featured":feature}[s]),querySelectorAll:s=>s===".card[data-category]"?cards:buttons};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,"../assets/catalog.js"),"utf8"),{document:doc});
  assert.equal(count.textContent,"2 gry");
  buttons[2].click(); assert.equal(cards[0].hidden,true); assert.equal(cards[1].hidden,false); assert.equal(count.textContent,"1 gra");
  buttons[1].click(); assert.equal(cards[0].hidden,false); assert.equal(cards[1].hidden,true); assert.equal(count.textContent,"1 gra");
  buttons[0].click(); input.value="goal"; handlers.input(); assert.equal(cards[0].hidden,false); assert.equal(feature.hidden,true);
  input.value="unavailable"; handlers.input(); assert.equal(empty.hidden,false); assert.equal(count.textContent,"0 gier");
});
