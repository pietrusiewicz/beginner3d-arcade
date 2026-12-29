const assert=require("node:assert/strict");

// Called on a real frozen chance so time, ball and camera are identical.
module.exports=async function checkView(page,mobile,mode,scenario){
  const button=page.locator('#pk-visual button[value="'+mode+'"]');
  const pitch=page.locator("#pk-pitch");
  const snapshot=()=>pitch.evaluate(c=>c.toDataURL());
  const before=await snapshot(), score=await page.textContent("#pk-score");
  const save=()=>page.evaluate(()=>localStorage.getItem("virsliga-career-v1"));
  const original=await save();
  assert.equal(await button.getAttribute("aria-pressed"),"false");
  if(mobile) await button.tap();
  else await button.click();
  await page.waitForFunction(old=>document.querySelector("#pk-pitch").toDataURL()!==old,before);
  assert.equal(await button.getAttribute("aria-pressed"),"true");
  const after=await snapshot();
  await page.waitForTimeout(140);
  assert.equal(await snapshot(),after,"view switch must not unfreeze play");
  assert.equal(await page.textContent("#pk-score"),score);
  assert.equal(await page.getAttribute("#penalties","data-match-phase"),"waiting");
  assert.equal(await save(),original);
  const device=mobile?"mobile":"desktop";
  await page.screenshot({path:"screenshots/"+scenario+"-"+mode+"-"+device+".png"});
};
