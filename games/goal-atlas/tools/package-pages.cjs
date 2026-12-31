// Build only the game's public files. Never overwrite an existing directory.
const { mkdirSync, cpSync, readFileSync, writeFileSync } = require("node:fs");
const { resolve } = require("node:path");
const root = resolve(__dirname, "..");
const site = resolve(root, "_site");
mkdirSync(site);
mkdirSync(resolve(site,"catalog"));
for (const path of [
  "index.html", "style.css", "game-clock.js", "latvia-map-data.js",
  "season-map.js", "svg-minimap.js", "touch-controls.js", "script.js",
  "penalty-model.js", "stadium.js", "penalty-view.js", "penalty.js", "penalty.css", "match-view.js",
  "full-match.html", "full-match.css", "full-match-model.js", "full-match.js",
  "career.html", "career.css", "career-model.js", "career.js",
  "assets", "sounds", "catalog/football-catalog.js", "catalog/football.json"
]) {
  cpSync(resolve(root, path), resolve(site, path), {recursive:true});
}

// Standalone build owns a copy of the one source asset; source repository keeps it shared.
cpSync(resolve(root,"../../assets/arcade-gait.js"),resolve(site,"assets/arcade-gait.js"));
for(const name of ["index.html","full-match.html"]){const page=resolve(site,name);writeFileSync(page,readFileSync(page,"utf8").replace("../../assets/arcade-gait.js","assets/arcade-gait.js"));}

// Standalone export carries the canonical shared header alongside local assets.
cpSync(resolve(root,"../../assets/arcade-header.css"),resolve(site,"assets/arcade-header.css"));
for(const name of ["career.html","index.html"]){
  const html=resolve(site,name);
  writeFileSync(html,readFileSync(html,"utf8").replace("../../assets/arcade-header.css","assets/arcade-header.css"));
}
