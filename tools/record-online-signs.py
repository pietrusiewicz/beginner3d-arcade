"""Reproducible bounded Overpass-shaped replay from actual dated OSM PBF, ODbL 1.0; no provider request."""
import hashlib,json,math,sys,osmium as o
from pathlib import Path
root=Path(__file__).resolve().parents[1];pbf=Path(sys.argv[1]);sha=hashlib.sha256(pbf.read_bytes()).hexdigest()
assert sha=='80b7ea8f301345ff2c863e1a39741c69368599784add712dcf1c3e69247cd3da'
centers={'weg-a':[21.7555673,54.2037231],'weg-b':[21.7595828,54.2018835],'weg-c':[21.7636689,54.1995793],'weg-d':[21.767229,54.1973018],'gizycko':[21.77882,54.03206],'gizycko-stop':[21.79965,54.03658],'weg-town-limit':[21.7562188,54.2281034],'banie':[22.03622,54.2468]}
def bounds(c):
 x,y=c;dx=250/(111195*math.cos(math.radians(y)));dy=250/111195;return [x-dx,y-dy,x+dx,y+dy]
boxes={k:bounds(c) for k,c in centers.items()};results={k:[] for k in centers}
def inside(p,b):return p and b[0]<=p[0]<=b[2] and b[1]<=p[1]<=b[3]
# Preserve only actual geometry/access/sign tags consumed by the game. Do not
# include unrelated address/owner tags in the recorded QA fixture.
keys={'highway','building','name','junction','bridge','tunnel','oneway','access','vehicle','motor_vehicle','motorcar','service','place','traffic_sign','direction','traffic_sign:direction','barrier','maxspeed'}
def relevant(t):return {k:v for k,v in t.items() if k in keys or k.startswith('maxspeed:') or k in ('oneway:conditional','access:conditional','motor_vehicle:conditional','motorcar:conditional')}
for w in o.FileProcessor(str(pbf),o.osm.WAY|o.osm.NODE).with_locations().with_filter(o.filter.EntityFilter(o.osm.WAY)).with_filter(o.filter.KeyFilter('highway','building')):
 t=dict(w.tags)
 if 'building' not in t and t.get('highway') not in ('primary','secondary','tertiary','unclassified','residential','living_street','service') and t.get('junction') not in ('roundabout','circular'):continue
 pts=[[n.lon,n.lat] if n.location.valid() else None for n in w.nodes]
 if not pts or any(p is None for p in pts):continue
 for k,b in boxes.items():
  if any(inside(p,b) for p in pts):results[k].append({'type':'way','id':w.id,'nodes':[n.ref for n in w.nodes],'geometry':[{'lon':x,'lat':y} for x,y in pts],'tags':relevant(t)})
for n in o.FileProcessor(str(pbf),o.osm.NODE).with_filter(o.filter.KeyFilter('traffic_sign','highway','place','barrier','access','motor_vehicle','motorcar')):
 t=dict(n.tags)
 if not any(k in t for k in ('traffic_sign','barrier','access','motor_vehicle','motorcar')) and t.get('highway') not in ('stop','give_way','city_limit') and not(t.get('place') and t.get('name')):continue
 for k,b in boxes.items():
  if inside([n.lon,n.lat],b):results[k].append({'type':'node','id':n.id,'lon':n.lon,'lat':n.lat,'tags':relevant(t)})
data={'source':'https://download.geofabrik.de/europe/poland/warminsko-mazurskie-261230.osm.pbf','sha256':sha,'license':'ODbL 1.0','chunks':{k:{'center':centers[k],'elements':v} for k,v in results.items()}}
(root/'tests/fixtures/online-signs-osm.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf8')
for k,v in results.items():print(k,len(v),'sign nodes',[(x['id'],x['tags']) for x in v if x['type']=='node' and ('traffic_sign' in x['tags'] or x['tags'].get('highway') in ('stop','give_way'))])
