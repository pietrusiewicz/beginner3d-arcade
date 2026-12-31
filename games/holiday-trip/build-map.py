"""Reproducibly convert an OSM XML map export to a bounded offline scene."""
import json, math, sys, pathlib, xml.etree.ElementTree as ET
ROOT=pathlib.Path(__file__).parent
S,W,N,E=56.5100,20.9990,56.5146,21.0058
LAT,LON=(S+N)/2,(W+E)/2
SX=111320*math.cos(math.radians(LAT)); SZ=111320
bounds=[round((W-LON)*SX,2),round((E-LON)*SX,2),round((LAT-N)*SZ,2),round((LAT-S)*SZ,2)]
def xy(lat,lon): return [(lon-LON)*SX,(LAT-lat)*SZ]
def rounded(p):return [round(x,2) for x in p]
def tags(e):return {t.attrib['k']:t.attrib['v'] for t in e.findall('tag')}
def clip_poly(ps):
    for axis,limit,sign in [(0,bounds[0],1),(0,bounds[1],-1),(1,bounds[2],1),(1,bounds[3],-1)]:
        out=[]
        if not ps:break
        q=ps[-1]
        for p in ps:
            qa=(q[axis]-limit)*sign>=0;pa=(p[axis]-limit)*sign>=0
            if qa!=pa:
                t=(limit-q[axis])/(p[axis]-q[axis]);out.append([q[i]+t*(p[i]-q[i]) for i in [0,1]])
            if pa:out.append(p)
            q=p
        ps=out
    return ps
def clip_segment(a,b):
    t0,t1=0,1;dx=b[0]-a[0];dy=b[1]-a[1]
    for p,q in [(-dx,a[0]-bounds[0]),(dx,bounds[1]-a[0]),(-dy,a[1]-bounds[2]),(dy,bounds[3]-a[1])]:
        if abs(p)<1e-10:
            if q<0:return None
            continue
        r=q/p
        if p<0:t0=max(t0,r)
        else:t1=min(t1,r)
        if t0>t1:return None
    return [rounded([a[0]+dx*t0,a[1]+dy*t0]),rounded([a[0]+dx*t1,a[1]+dy*t1])]
def area(ps):return abs(sum(a[0]*b[1]-a[1]*b[0] for a,b in zip(ps,ps[1:]+ps[:1]))/2)
def numeric(s):
    try:return float(s.removesuffix(' m'))
    except (ValueError,AttributeError):return None
raw=ET.parse(sys.argv[1]).getroot()
nodes={n.attrib['id']:xy(float(n.attrib['lat']),float(n.attrib['lon'])) for n in raw.findall('node')}
roads=[]; buildings=[]; water=[]; green=[]
road_widths={'primary':9,'secondary':8,'tertiary':7,'residential':5.5,'unclassified':5,'service':3.5,'living_street':4,'pedestrian':3.5,'footway':1.8,'cycleway':2.2,'path':1.6,'steps':1.8,'track':3}
for e in raw.findall('way'):
    t=tags(e); id=int(e.attrib['id']); refs=[n.attrib['ref'] for n in e.findall('nd')]; ps=[nodes[n] for n in refs if n in nodes]
    if len(ps)<2:continue
    if t.get('highway') in road_widths and t.get('access') not in ('private','no'):
        segments=[v for a,b in zip(ps,ps[1:]) if (v:=clip_segment(a,b)) and v[0]!=v[1]]
        if segments:roads.append({'id':id,'name':t.get('name',''),'kind':t['highway'],'w':min(15,max(1.2,numeric(t.get('width')) or road_widths[t['highway']])),'s':segments})
    if refs[0]!=refs[-1]:continue
    polygon=clip_poly(ps[:-1])
    if len(polygon)<3 or area(polygon)<3:continue
    poly=[rounded(p) for p in polygon]
    if 'building' in t:
        h=numeric(t.get('height'));levels=numeric(t.get('building:levels'))
        source='height' if h else ('levels' if levels else 'estimate')
        height=min(35,max(2.2,h or (levels*3 if levels else (3.4 if t['building'] in ('garage','shed','garages') else 6.3))))
        buildings.append({'id':id,'p':poly,'h':round(height,2),'heightSource':source,'name':t.get('name',''),'kind':t['building']})
    elif t.get('natural')=='water':water.append({'id':id,'p':poly,'name':t.get('name','Tirdzniecības kanāls')})
    elif t.get('landuse') in ('grass','forest','recreation_ground','meadow') or t.get('leisure') in ('park','garden') or t.get('natural') in ('wood','scrub'):
        green.append({'id':id,'p':poly})
# These quest markers are game placements on or beside mapped public roads; not OSM amenities.
points=[
 {'id':'return','name':'Punkt powrotu · Kūrmājas prospekts','p':rounded(xy(56.510281,20.999787))},
 {'id':'map','name':'Tablica z mapą · Kūrmājas prospekts','p':rounded(xy(56.510445,21.001233))},
 {'id':'museum','name':'Liepājas muzejs','p':rounded(xy(56.510599,21.002125))},
 {'id':'photo','name':'Nabrzeże · Tirdzniecības kanāls','p':rounded(xy(56.514053,21.002735))}
]
data={'source':'https://api.openstreetmap.org/api/0.6/map?bbox=20.9955,56.5085,21.0105,56.5165','sourceDate':'2026-12-31','license':'ODbL 1.0','bbox':[W,S,E,N],'center':[LON,LAT],'bounds':bounds,'roads':roads,'buildings':buildings,'water':water,'green':green,'points':points}
(ROOT/'liepaja-map.js').write_text('/* © OpenStreetMap contributors (ODbL 1.0); projected/clipped offline extract. */\nwindow.HOLIDAY_OSM='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
print({k:len(data[k]) for k in ('roads','buildings','water','green')},'bounds',bounds,'points',points)
