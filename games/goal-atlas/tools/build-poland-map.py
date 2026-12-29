import argparse, collections, json, math, struct, unicodedata, zipfile
from pathlib import Path
root=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser(description="Generate the offline Poland map from public Natural Earth and GeoNames data.")
parser.add_argument("--boundary",required=True,type=Path,help="ne_50m_admin_0_countries.zip")
parser.add_argument("--gazetteer",required=True,type=Path,help="GeoNames country dump PL.zip")
parser.add_argument("--postal",required=True,type=Path,help="GeoNames postal dump PL.zip")
parser.add_argument("--catalog",type=Path,default=root/"catalog"/"football.json")
parser.add_argument("--output",type=Path,default=root/"assets"/"poland-map-data.js")
args=parser.parse_args()
norm=lambda x: ''.join(v for v in unicodedata.normalize('NFKD',x.casefold().replace('ł','l')) if not unicodedata.combining(v))
catalog=json.loads(args.catalog.read_text())
clubs=[{"id":c["id"],"city":c["city"],"name":c["name"],"league":l["id"]} for l in catalog["competitions"] if l["countryCode"]=="PL" for c in l["clubs"]]
# Natural Earth Admin 0 Countries 1:50m: read dBase country ID and corresponding polygon record.
z=zipfile.ZipFile(args.boundary)
db=z.read('ne_50m_admin_0_countries.dbf');n,head,size=struct.unpack_from('<IHH',db,4)
fields={};offset=1
for p in range(32,head-1,32):
 if db[p]==13:break
 name=db[p:p+11].split(b'\x00')[0].decode('ascii');length=db[p+16]
 fields[name]=(offset,length);offset+=length
print('DBF country fields:',[k for k in ['ADM0_A3','ISO_A3','ADMIN'] if k in fields])
code='ADM0_A3';at,length=fields[code]
indices=[i for i in range(n) if db[head+i*size+at:head+i*size+at+length].decode().strip()=='POL']
assert len(indices)==1,indices
shp=z.read('ne_50m_admin_0_countries.shp');pos=100;record=0;parts=[]
while pos+8<=len(shp):
 rec,words=struct.unpack_from('>2i',shp,pos);start=pos+8;pos=start+words*2
 if record==indices[0]:
  typ=struct.unpack_from('<i',shp,start)[0];assert typ in [5,15,25],typ
  nparts,npoints=struct.unpack_from('<2i',shp,start+36)
  starts=list(struct.unpack_from('<'+str(nparts)+'i',shp,start+44))+[npoints]
  vertices=[struct.unpack_from('<2d',shp,start+44+4*nparts+16*k) for k in range(npoints)]
  parts=[vertices[starts[i]:starts[i+1]] for i in range(nparts)]
  break
 record+=1
assert parts
flat=[p for part in parts for p in part]
# North-up local equirectangular projection; uniform scaling, cosine at 52°.
cos=math.cos(math.radians(52))
xs=[p[0]*cos for p in flat];ys=[-p[1] for p in flat]
xmin,xmax=min(xs),max(xs);ymin,ymax=min(ys),max(ys)
scale=min(576/(xmax-xmin),342/(ymax-ymin));center=((xmin+xmax)/2,(ymin+ymax)/2)
def project(lon,lat):return [round(320+(lon*cos-center[0])*scale,2),round(195+(-lat-center[1])*scale,2)]
def path(part):
 return 'M'+' L'.join(','.join(str(v) for v in project(*p)) for p in part)+' Z'
outline=' '.join(path(part) for part in parts)
# GeoNames gazetteer and postal datasets, CC BY 4.0, match towns by name and region.
rows=[l.decode('utf-8').split('\t') for l in zipfile.ZipFile(args.gazetteer).read('PL.txt').splitlines()]
postal=[l.decode('utf-8').split('\t') for l in zipfile.ZipFile(args.postal).read('PL.txt').splitlines()]
byid={r[0]:r for r in rows};exact=collections.defaultdict(list);alt=collections.defaultdict(list)
for r in rows:
 if r[6]=='P' and r[7] not in ('PPLQ','PPLH','PPLW'):
  exact[norm(r[1])].append(r)
  for nm in {norm(v) for v in [r[1],r[2],*r[3].split(',')] if v}:alt[nm].append(r)
# Ambiguous settlements resolved from WMZPN club directory named towns/municipalities.
manual={
 'pl-wm-tecza-biskupiec':'775890','pl-wm-tecza-ii-biskupiec':'775890',
 'pl-wm-ossa-biskupiec-pomorski':'7534548','pl-wm-orzel-czerwonka':'773735',
 'pl-wm-gks-colet-kozlowo':'767763','pl-wm-gks-colet-ii-kozlowo':'767763','pl-wm-start-kozlowo':'767761',
 'pl-wm-delfin-rybno':'3086574','pl-wm-tempo-ramsowo-wipsowo':'760628',
 'pl-wm-pogon-ryn':'759839','pl-wm-pogon-ii-ryn':'759839',
 'pl-wm-wilczek-wilkowo':'755656','pl-wm-ewingi-zalewo':'3080757',
 'pl-wm-lks-roznowo':'760206','pl-wm-lks-ii-roznowo':'760206',
 'pl-wm-orzyc-janowo':'770418','pl-wm-gks-gietrzwald-unieszewo':'772218',
 'pl-wm-wicher-gwizdziny':'3098066','pl-wm-zak-jamielnik':'3097720',
}
points={};geo={};missing=[];regional=[]
for c in clubs:
 name=c['city'];region='wm-' in c['league'];cid=c['id'];r=None
 if cid in manual:r=byid[manual[cid]]
 else:
  candidates=exact[norm(name)] or alt[norm(name)]
  if region:candidates=[r0 for r0 in candidates if r0[10]=='85']
  if len(candidates)==1:r=candidates[0]
  elif len(candidates)>1 and not region:r=max(candidates,key=lambda v:int(v[14] or 0))
  elif len(candidates)>1:
   # Exact names take precedence over historic alternative labels.
   exacts=[r0 for r0 in candidates if r0[1].casefold()==name.casefold()]
   if len(exacts)==1:r=exacts[0]
   else:print('AMBIGUOUS',cid,[(v[0],v[1],v[11]) for v in candidates])
 if r:
  lon,lat=float(r[5]),float(r[4]);src='GeoNames:'+r[0];place=r[1]
 else:
  lookup='Nowy Ramuk' if cid=='pl-wm-lesnik-nowe-ramuki' else name
  candidates=[r0 for r0 in postal if norm(r0[2])==norm(lookup) and (not region or r0[4]=='85')]
  if len(candidates)==1:
   r0=candidates[0];lon,lat=float(r0[10]),float(r0[9]);src='GeoNames postal:'+r0[1];place=r0[2]
  else:missing.append((cid,name,[(r0[2],r0[1],r0[5]) for r0 in candidates]));continue
 points[cid]=project(lon,lat);geo[cid]=[round(lon,4),round(lat,4),src,place]
 if region:regional.append(points[cid])
print('parts',len(parts),'vertices',len(flat),'clubs',len(clubs),'mapped',len(points),'missing',missing)
assert len(points)==len(clubs),missing
# Region zoom is a viewport on the real Polish national outline, not another fake map.
a,b=min(p[0] for p in regional)-26,max(p[0] for p in regional)+26
c,d=min(p[1] for p in regional)-20,max(p[1] for p in regional)+20
w=max(b-a,(d-c)*640/390);h=w*390/640
regionBox=[round((a+b-w)/2,2),round((c+d-h)/2,2),round(w,2),round(h,2)]
obj={'outline':outline,'regionBox':regionBox,'points':points,'towns':geo,'sources':{'boundary':'Natural Earth Admin 0 Countries 1:50m (public domain) https://www.naturalearthdata.com/','towns':'GeoNames country gazetteer and postal centres (CC BY 4.0) https://www.geonames.org/','disambiguation':'WMZPN club directory https://wmzpn.pl/?page_id=2783; club towns, not stadium addresses'}}
out='// Poland outline: Natural Earth 1:50m (public domain). City centres: GeoNames CC BY 4.0.\n// Local equirectangular projection at 52°; offline generated data, approximate towns only.\nconst POLAND_MAP = Object.freeze('+json.dumps(obj,ensure_ascii=False,separators=(',',':'))+');\nif(typeof module==="object"&&module.exports)module.exports=POLAND_MAP;\n'
args.output.write_text(out,encoding='utf-8')
print('JS chars',len(out),'regionBox',regionBox)
