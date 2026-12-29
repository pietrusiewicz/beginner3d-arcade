// Build only the game's public files. Never overwrite an existing directory.
const { mkdirSync, cpSync } = require("node:fs");
const { resolve } = require("node:path");
const root = resolve(__dirname, "..");
const site = resolve(root, "_site");
mkdirSync(site);
mkdirSync(resolve(site,"catalog"));
for (const path of [
  "index.html", "style.css", "game-clock.js", "latvia-map-data.js",
  "season-map.js", "svg-minimap.js", "touch-controls.js", "script.js",
  "penalty-model.js", "stadium.js", "penalty-view.js", "penalty.js", "penalty.css", "match-view.js",
  "career.html", "career.css", "career-model.js", "career.js",
  "assets", "sounds", "catalog/football-catalog.js", "catalog/football.json"
]) {
  cpSync(resolve(root, path), resolve(site, path), {recursive:true});
}
