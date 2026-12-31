"""Regional time trials, © OpenStreetMap contributors (ODbL 1.0).
https://www.openstreetmap.org/copyright
Run here with Python 3 and osmium==4.4.0:
    python import-mazury.py warminsko-mazurskie-261230.osm.pbf
Download the dated Geofabrik extract specified below. No network at runtime.
The input hash pins the manually verified approach nodes and restriction schema.
Only shared OSM node IDs connect roads. Each clipped run stays separate.
"""
import hashlib
from collections import defaultdict
import math
import osmium as o,json,sys
src=sys.argv[1]
with open(src,'rb') as raw:
    if hashlib.sha256(raw.read()).hexdigest()!='80b7ea8f301345ff2c863e1a39741c69368599784add712dcf1c3e69247cd3da':
        raise ValueError('Expected the dated Geofabrik 261230 PBF')
ways=[];places=[];barriers=[];rules=[]
bbox=(21.71,53.95,22.555,54.32)
def inside(p):
 return p.valid() and bbox[0]<=p.lon<=bbox[2] and bbox[1]<=p.lat<=bbox[3]
for w in o.FileProcessor(src,o.osm.WAY|o.osm.NODE).with_locations().with_filter(o.filter.EntityFilter(o.osm.WAY)).with_filter(o.filter.TagFilter(*[('highway',k) for k in ['primary','secondary','primary_link','secondary_link','tertiary','tertiary_link']])):
 pts=[[n.ref,n.lon,n.lat] if inside(n.location) else None for n in w.nodes]
 if any(pts): ways.append([w.id,w.version,str(w.timestamp),dict(w.tags),pts])
ids={w[0] for w in ways}
for r in o.FileProcessor(src,o.osm.RELATION).with_filter(o.filter.TagFilter(('type','restriction'))):
 if any(m.type=='w' and m.ref in ids for m in r.members):rules.append([r.id,dict(r.tags),[[m.type,m.ref,m.role] for m in r.members]])
for n in o.FileProcessor(src,o.osm.NODE).with_filter(o.filter.KeyFilter('place','barrier','access','motor_vehicle','motorcar','vehicle')):
 if inside(n.location):
  if n.tags.get('place') in ('town','city','village'):places.append([n.id,n.lon,n.lat,n.tags.get('name')])
  barriers.append([n.id,dict(n.tags)])
def allowed(tags):
    for k in ('motorcar','motor_vehicle','vehicle','access'):
        if k+':conditional' in tags: return False
        if k in tags: return tags[k] in ('yes','designated','permissive')
    return True

blocked={i for i,t in barriers if not allowed(t) or t.get('barrier','no') not in ('no','toll_booth','cattle_grid')}
roads=[]
coords={}
adj=defaultdict(set)
for i,v,ts,t,pts in ways:
    if t['highway'].startswith('tertiary'):
        pts=[p if p and 21.755<=p[1]<=22.28 and 54.047<=p[2]<=54.29 else None for p in pts]
    if not allowed(t) or t.get('area')=='yes': continue
    if any(k.endswith((':forward',':backward',':conditional')) and k.split(':')[0] in ('access','motor_vehicle','motorcar','vehicle','oneway') for k in t): continue
    one=next((t[k] for k in ('oneway:motorcar','oneway:motor_vehicle','oneway:vehicle','oneway') if k in t),'yes' if t.get('junction')=='roundabout' else 'no')
    direction={'yes':1,'true':1,'1':1,'-1':-1,'no':0,'false':0,'0':0}.get(one)
    if direction is None: continue
    part=[]
    for pt in pts+[None]:
        if not pt or pt[0] in blocked:
            if len(part)>1: roads.append([i,v,ts,direction,t.get('ref',t.get('name','')),part])
            part=[]
            continue
        a,x,y=pt
        coords[a]=[a,None,x,y]
        if part:
            adj[a].add(part[-1])
            adj[part[-1]].add(a)
        part.append(a)

def component(a):
    seen={a}
    stack=[a]
    while stack:
        for b in adj[stack.pop()]:
            if b not in seen:
                seen.add(b)
                stack.append(b)
    return seen

keep=component(4402645122)  # Węgorzewo
roads=[w for w in roads if w[-1][0] in keep]
ids={w[0] for w in roads}
restrictions=[]
for i,t,members in rules:
    if 'motorcar' in t.get('except',''): continue
    kind=t.get('restriction:motorcar',t.get('restriction:motor_vehicle',t.get('restriction','')))
    via=[(k,a) for k,a,r in members if r=='via']
    for _,a,r in members:
        if r!='from' or a not in ids: continue
        for _,b,s in members:
            if s!='to' or (b not in ids and not kind.startswith('only_')): continue
            assert len(via)==1 and kind.startswith(('no_','only_'))
            k,c=via[0]
            if c in (keep if k=='n' else ids):
                restrictions.append([i,kind,a,k,c,b])

# The routing state tracks the incoming way across one via edge.
for _,_,_,k,c,_ in restrictions:
    if k=='w':
        assert sum(len(w[-1])-1 for w in roads if w[0]==c)==1
labels={}
for pid,x,y,name in places:
    if name not in ('Węgorzewo','Giżycko','Gołdap','Olecko','Banie Mazurskie','Pozezdrze','Kowale Oleckie','Wydminy','Kruklanki','Budry','Węgielsztyn'): continue
    def dist(a):
        return math.hypot((coords[a][2]-x)*.587,coords[a][3]-y)*111195
    a=min(sorted(keep),key=dist)
    if dist(a)<2300: labels[a]=name
# Two usable approaches avoid very tight urban turns in the 3D ribbon.
del labels[5062442302],labels[13146976261]
labels.update({1839795000:'Gołdap · zachód',2794314339:'Gołdap · południe',14507195208:'Giżycko · dojazd'})
assert labels.keys()<=keep
stops=set(labels)|{a for a in keep if len(adj[a])!=2}
for *_,path in roads:
    d=0
    for a,b in zip(path,path[1:]):
        d+=math.hypot((coords[a][2]-coords[b][2])*.587,coords[a][3]-coords[b][3])*111195
        if d>=350: stops.add(b)
        if b in stops: d=0
data=dict(area='mazury',city='Mazury',regional=True,version=1,bbox=bbox,places=labels,
          stops=sorted(stops),nodes=[coords[a] for a in sorted(keep)],ways=roads,restrictions=restrictions,
          source='https://download.geofabrik.de/europe/poland/warminsko-mazurskie/warminsko-mazurskie-261230.osm.pbf',attribution='© OpenStreetMap contributors · ODbL 1.0')
print(len(keep),len(roads),len(stops),len(restrictions))
with open('mazury-graph.js','w',encoding='utf-8',newline='\n') as f:
    f.write('// Generated by import-mazury.py · © OpenStreetMap contributors · ODbL 1.0\nconst MAZURY_GRAPH=')
    json.dump(data,f,ensure_ascii=False,separators=(',',':'))
    f.write("""
MAZURY_GRAPH.ways=MAZURY_GRAPH.ways.map(([id,version,timestamp,direction,name,path])=>({
 id,version,timestamp,direction,name,segments:path.slice(1).map((b,i)=>[path[i],b])
}))
if(typeof module==='object')module.exports=MAZURY_GRAPH
""")
