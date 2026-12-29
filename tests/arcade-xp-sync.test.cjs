const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
test("standalone Goal Atlas uses the exact shared Arcade XP module",()=>{
 const root=path.resolve(__dirname,"..");
 assert.equal(fs.readFileSync(path.join(root,"games/goal-atlas/assets/arcade-xp.js"),"utf8"),fs.readFileSync(path.join(root,"assets/arcade-xp.js"),"utf8"));
});
