// Run after any shell asset change: node tests/build-offline-shell.cjs <road-racer directory>
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const dir=path.resolve(process.argv[2]||path.join(__dirname,'../games/road-racer')),read=n=>fs.readFileSync(path.resolve(dir,n));
const text=n=>read(n).toString('utf8').replace(/\r\n/g,'\n'),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const entry='index.html',html=text(entry),boot=text('bootstrap.js'); // extract existing lazy script version expression
const marker="el.src=name+'?v='+(",i=boot.indexOf(marker),j=boot.indexOf(');el.async',i);assert(i>=0&&j>i);
const version=Function('k','return ('+boot.slice(i+marker.length,j)+')');
const dynamic=['motorway/network.js','directed-roads.js','route-catalog.js','menu-shell.js','route-picker.js','map-viewport.js','custom-route-picker.js','vendor/three.min.js','global-routes.js','global-areas.js','global-route-picker.js','offline-region-manager.js','local-map-packs.js','online-signs.js','global-gps.js','north.js','route.js','houses.js','world.js','free-city.js','free-drive.js','engine-audio.js','game.js','stream-graph.js','stream-window.js','stream-rolling-controller.js','stream-controller.js','custom-routes.js','regional-map-data.js','regional-overview.js'];
const shared=fs.existsSync(path.resolve(dir,'../assets/osm-scene-kit.js'))?'../assets/':'../../assets/';dynamic.push(shared+'osm-scene-kit.js',shared+'terrain-grid.js','online-terrain.js');
const links=[...html.matchAll(/(?:src|href)="([^"#]+\.(?:js|css)\?[^"#]+)"/g)].map(m=>m[1]);
const files=[entry,...links,...dynamic.map(n=>n+'?v='+version(n.slice(0,-3))),'offline-regions.json','terrain-credits.html'];
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8'};
const records=[...new Set(files)].map(n=>{const f=n.split('?')[0],type=types[path.extname(f)];assert(type,n);const bytes=Buffer.from(text(f),'utf8');return{path:n,bytes:bytes.length,sha256:sha(bytes),type}});
const m={schema:'rr-shell-v1',version:'off-'+sha(Buffer.from(JSON.stringify(records))).slice(0,16),index:entry,files:records};fs.writeFileSync(path.join(dir,'offline-shell.json'),JSON.stringify(m,null,2)+'\n');console.log(m.version,records.length,records.reduce((s,f)=>s+f.bytes,0),'bytes');
