import json,struct,base64,hashlib,math,re,collections
from pathlib import Path
p=Path(__file__).parent

def obj(file):
 vs=[];uv=[];fs=[];grp=''
 for l in file.read_text().splitlines():
  if l.startswith('v '):vs.append(tuple(map(float,l.split()[1:])))
  elif l.startswith('vt '):uv.append(tuple(map(float,l.split()[1:3])))
  elif l.startswith('g '):grp=l[2:]
  elif l.startswith('f '):fs.append((grp,[tuple(int(a)-1 if a else -1 for a in v.split('/')[:2]) for v in l.split()[1:]]))
 return vs,uv,fs
vs,uv,fs=obj(p/'base.obj');rig=json.loads((p/'rig.game_engine.json').read_text()); raw=json.loads((p/'weights.game_engine.json').read_text())['weights']; names=list(rig)
weights=[{} for _ in vs]
for k,arr in raw.items():
 for i,w in arr:weights[i][names.index(k)]=w

def garment(key):
 d=p/'clothing'/key; pos,tex,faces=obj(d/(key+'.obj')); mapping=[];delete=set();scales=[1,1,1];mode=''
 for line in (d/(key+'.mhclo')).read_text().splitlines():
  a=line.split()
  if not a or a[0].startswith('#'):continue
  if a[0] in ('x_scale','y_scale','z_scale'):
   k='xyz'.index(a[0][0]);scales[k]=abs(vs[int(a[1])][k]-vs[int(a[2])][k])/float(a[3])
  elif a[0]=='verts':mode='verts'
  elif a[0]=='delete_verts':mode='delete'
  elif mode=='verts' and a[0].lstrip('-').isdigit():mapping.append(a)
  elif mode=='delete' and a[0].isdigit():
   i=0
   while i<len(a):
    v=int(a[i]);i+=1
    if i+1<len(a) and a[i]=='-':delete.update(range(v,int(a[i+1])+1));i+=2
    else:delete.add(v)
 assert len(mapping)==len(pos),(key,len(mapping),len(pos)); result=[];gw=[]
 for a in mapping:
  if len(a)==1:ids=[int(a[0])];coef=[1];delta=[0,0,0]
  else:ids=list(map(int,a[:3]));coef=list(map(float,a[3:6]));delta=list(map(float,a[6:9]))
  v=[sum(vs[i][k]*c for i,c in zip(ids,coef))+delta[k]*scales[k] for k in range(3)];result.append(v)
  w=collections.defaultdict(float)
  for i,c in zip(ids,coef):
   for j,val in weights[i].items():w[j]+=max(0,c)*val
  gw.append(w)
 print(key,len(pos),len(faces),len(delete),scales,flush=True)
 return result,tex,faces,gw,delete
G=[garment(k) for k in ['male_casualsuit01','shoes02','short04']]; hide=set.union(*(g[4] for g in G));P=[];U=[];J=[];W=[];I=[];counts=[]
def add(pos,tex,faces,ww,selector):
 index={};out=[]
 for g,face in faces:
  if not selector(g,face):continue
  ff=[]
  for i,t in face:
   key=(i,t)
   if key not in index:
    index[key]=len(P)//3; x,y,z=pos[i];P.extend((x/10,y/10+.818305,z/10));U.extend(tex[t] if t>=0 else [0,0]);w=sorted(ww[i].items(),key=lambda pair:-pair[1])[:4] or [(names.index('head'),1)];w.extend([(0,0)]*(4-len(w)));total=sum(v for _,v in w);J.extend(k for k,v in w);W.extend(v/total for k,v in w)
   ff.append(index[key])
  out.extend(v for j in range(1,len(ff)-1) for v in (ff[0],ff[j],ff[j+1]))
 I.extend(out);counts.append(len(out));print('part',len(index),len(out)//3,flush=True)
# Hide body under suit/shoes using licensed proxy masks. A safety mask removes torso, legs and feet if not fully enclosed.
def skin(g,f):
 if g!='body' or all(i in hide for i,t in f):return False
 x,y,z=(sum(t)/len(f) for t in zip(*(vs[i] for i,t in f)))
 return y>4.75 or abs(x)>3.30
add(vs,uv,fs,weights,skin)
add(vs,uv,fs,weights,lambda g,f:g in ('helper-l-eye','helper-r-eye'))
for pos,tex,faces,gw,delete in G:add(pos,tex,faces,gw,lambda g,f:True)
def enc(fmt,a):return base64.b64encode(struct.pack('<'+fmt*len(a),*a)).decode('ascii')
bones=[]
for k in names:
 v=rig[k]; x,y,z=v['head']['default_position'];bones.append({'name':k,'parent':names.index(v['parent']) if v['parent'] else -1,'pivot':[x,z+.818305,-y] if k!='Root' else [0,0,0]})
D={'source':'MPFB2 113dd36d0fc07068651ce4a9b12e9afd437e0f8e + official system CC0 garments','positions':enc('f',P),'uv':enc('f',U),'skinIndex':enc('H',J),'skinWeight':enc('f',W),'indices':enc('H',I),'counts':counts,'bones':bones,'vertexCount':len(P)//3,'triangles':len(I)//3,'palette':['#bc815b','#ede4d9','#ffffff','#ffffff','#ffffff'],'textures':[None,None,'suit.png','shoes.png','hair.png']}
(p/'human-data.js').write_text('window.ArcadeHumanData='+json.dumps(D,separators=(',',':'))+';\n',encoding='utf8')
# Actual official garment diffuse texture, bounded 512px for mobile.
from PIL import Image
for key,name in [('male_casualsuit01','suit.png'),('shoes02','shoes.png'),('short04','hair.png')]:
 im=Image.open(p/'clothing'/key/(key+'_diffuse.png')).convert('RGBA');im.thumbnail((768,768),Image.Resampling.LANCZOS);im.save(p/name,optimize=True)
# Embed the bounded textures so the file works with offline/file URLs.
for i,t in enumerate(D['textures']):
 if t: D['textures'][i]='data:image/png;base64,'+base64.b64encode((p/t).read_bytes()).decode('ascii')
(p/'human-data.js').write_text('window.ArcadeHumanData='+json.dumps(D,separators=(',',':'))+';\n',encoding='utf8')
print('TOTAL',D['vertexCount'],D['triangles'],len(bones),(p/'human-data.js').stat().st_size,flush=True)