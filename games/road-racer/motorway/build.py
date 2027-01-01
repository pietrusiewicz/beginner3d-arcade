"""python build.py extract.pbf west south east north > pack.json (pyosmium)"""
import sys, json, osmium, math
west,south,east,north=map(float,sys.argv[2:])
assert 0<east-west<=.5 and 0<north-south<=.4
nodes={}
ways={}
rules=[]
classes={'motorway','trunk','primary','secondary','tertiary'}
allowed=classes|{c+'_link' for c in classes}|{'unclassified','residential'}
class Roads(osmium.SimpleHandler):
    def way(self,w):
        t=w.tags
        kind=t.get('highway')
        if kind not in allowed or t.get('area')=='yes': return
        if next((t[k] for k in ('motorcar','motor_vehicle','vehicle','access') if k in t),'yes') not in ('yes','permissive','designated'): return
        if any('conditional' in tag.k for tag in t): return
        raw=t.get('oneway:motorcar',t.get('oneway:motor_vehicle',t.get('oneway')))
        if raw is None: raw='yes' if kind=='motorway' or t.get('junction')=='roundabout' else 'no'
        d={'yes':1,'true':1,'1':1,'-1':-1,'reverse':-1,'no':0,'false':0,'0':0}.get(raw)
        if d is None: return
        bridge=t.get('bridge','no')!='no'
        tunnel=t.get('tunnel','no')!='no'
        try: layer=int(t.get('layer',str(int(bridge)-int(tunnel))))
        except ValueError: return
        prev=None
        edges=[]
        for n in w.nodes:
            if not n.location.valid() or not (west<n.lon<east and south<n.lat<north):
                prev=None
                continue
            nodes[n.ref]=(n.lon,n.lat)
            if prev and prev!=n.ref: edges.append([prev,n.ref])
            prev=n.ref
        if edges:
            row=dict(kind=kind,ref=t.get('ref',''),d=d,layer=layer,bridge=bridge,tunnel=tunnel,edges=edges)
            if kind.startswith(('motorway','trunk')):
                for k in ('lanes','turn:lanes','destination','destination:ref','destination:lanes','destination:ref:lanes','shoulder'):
                    if t.get(k): row[k]=t[k]
            ways[w.id]=row
    def relation(self,r):
        if r.tags.get('type')!='restriction': return
        if set(r.tags.get('except','').split(';')) & {'motorcar','motor_vehicle','vehicle'}: return
        tag=r.tags.get('restriction:motorcar',r.tags.get('restriction:motor_vehicle',r.tags.get('restriction','')))
        via=[m.ref for m in r.members if m.role=='via' and m.type=='n']
        targets=[m.ref for m in r.members if m.role=='to']
        for m in r.members:
            if m.role=='from' and m.ref in ways:
                if len(via)!=1 or not tag.startswith(('only_','no_')) or not targets:
                    ways[m.ref]['blocked']=True
                else: rules.append([m.ref,via[0],targets,tag])
Roads().apply_file(sys.argv[1],locations=True,idx='flex_mem')

# Keep only sparse OSM wood boundaries and tree rows near the selected
# network. Geometry is decoration and cannot create a road edge.
near=set()
woods=[]
def cell(x,y):
    return int(x*200),int(y*333)
for w in ways.values():
    if not w['kind'].startswith(('motorway','trunk')):continue
    for a,b in w['edges']:
        i,j=cell(*nodes[a])
        for ii in range(i-1,i+2):
            for jj in range(j-1,j+2):near.add((ii,jj))

class Woods(osmium.SimpleHandler):
    def way(self,w):
        if w.tags.get('natural') not in ['tree_row','wood'] and w.tags.get('landuse')!='forest':return
        row=[]
        for pt in w.nodes:
            if not pt.location.valid() or cell(pt.lon,pt.lat) not in near:
                if len(row)>=4:woods.append(row)
                row=[]
                continue
            x,y=round(pt.lon*1e5),round(pt.lat*1e5)
            if not row or math.hypot((x-row[-2])*.65,y-row[-1])>10:row.extend([x,y])
        if len(row)>=4:woods.append(row)

Woods().apply_file(sys.argv[1],locations=True,idx='flex_mem')
json.dump(dict(nodes=nodes,ways=ways,rules=rules,woods=woods),sys.stdout,separators=(',',':'))
