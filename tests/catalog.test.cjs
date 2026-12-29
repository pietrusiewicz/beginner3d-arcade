const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
test("catalog filter, search and empty state",()=>{
  const handlers={};
  const input={value:"",addEventListener:(event,fn)=>handlers[event]=fn};
  const cards=[{dataset:{category:"sport",title:"Virsliga Maze 3D piłka nożna"}},{dataset:{category:"puzzle",title:"Tech 2048"}}];
  const buttons=["all","sport","puzzle"].map(filter=>({dataset:{filter},classList:{toggle(){}},setAttribute(){},addEventListener(event,fn){this.click=fn}}));
  const count={},empty={},feature={};
  const doc={querySelector:s=>({"#game-search":input,"#game-count":count,"#no-games":empty,"#featured":feature}[s]),querySelectorAll:s=>s===".card[data-category]"?cards:buttons};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,"../assets/catalog.js"),"utf8"),{document:doc});
  assert.equal(count.textContent,"2 gry");
  buttons[1].click(); assert.equal(cards[0].hidden,false); assert.equal(cards[1].hidden,true); assert.equal(count.textContent,"1 gra");
  buttons[0].click(); input.value="2048"; handlers.input(); assert.equal(cards[0].hidden,true); assert.equal(cards[1].hidden,false); assert.equal(feature.hidden,true);
  input.value="unavailable"; handlers.input(); assert.equal(empty.hidden,false); assert.equal(count.textContent,"0 gier");
});
test("2048 standalone UI renders board and resets on click",()=>{
  function element(){return {children:[],dataset:{},hidden:false,classList:{add(){}},setAttribute(){},append(...nodes){this.children.push(...nodes)},replaceChildren(node){this.children=node.children},addEventListener(event,fn){this[event]=fn},focus(){}}}
  const board=element(),score=element(),best=element(),status=element(),reset=element();
  const buttons=["left","up","right","down"].map(direction=>Object.assign(element(),{dataset:{gameDirection:direction}}));
  const nodes={"[data-game-board]":board,"[data-game-score]":score,"[data-game-best]":best,"[data-game-status]":status,"[data-game-reset]":reset};
  const panel=Object.assign(element(),{querySelector:s=>nodes[s],querySelectorAll:()=>buttons});
  const document={querySelector:s=>s==="#tech2048"?panel:null,createDocumentFragment:element,createElement:element};
  const values=()=>board.children.map(n=>Number(n.dataset.value));
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,"../games/tech2048/game.js"),"utf8"),{document,localStorage:{getItem:()=>null,setItem(){}},Math});
  assert.equal(board.children.length,16);assert.equal(values().filter(Boolean).length,2);
  const old=values();let moved=false;for(const button of buttons){button.click();if(JSON.stringify(values())!==JSON.stringify(old)){moved=true;break}}
  assert.equal(moved,true);reset.click();assert.equal(score.textContent,0);assert.equal(values().filter(Boolean).length,2);
});