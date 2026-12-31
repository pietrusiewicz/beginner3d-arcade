import io,urllib.request,zipfile,hashlib
from pathlib import Path
u='https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip'
class Remote(io.RawIOBase):
 def __init__(self):self.pos=0;self.size=int(urllib.request.urlopen(urllib.request.Request(u,method='HEAD'),timeout=30).headers['Content-Length'])
 def seekable(self):return True
 def readable(self):return True
 def tell(self):return self.pos
 def seek(self,offset,whence=0):self.pos=offset if whence==0 else self.pos+offset if whence==1 else self.size+offset;return self.pos
 def read(self,n=-1):
  if n<0:n=self.size-self.pos
  n=min(n,self.size-self.pos)
  if n<=0:return b''
  req=urllib.request.Request(u,headers={'Range':f'bytes={self.pos}-{self.pos+n-1}'})
  with urllib.request.urlopen(req,timeout=40) as r:
   assert r.status==206,(r.status,r.headers);b=r.read()
  self.pos+=len(b);return b
p=Path(__file__).parent
with zipfile.ZipFile(Remote()) as z:
 for f in z.namelist():
  if any(k in f.lower() for k in ['male_casualsuit01','shoes02','short04']) and f.lower().endswith(('.obj','.mhclo','.mhmat','.png')): print(f, z.getinfo(f).file_size,flush=True)
 for f in z.namelist():
  key=next((k for k in ['male_casualsuit01','shoes02','short04'] if ('/'+k+'/') in f.lower()),None)
  if key and f.lower().endswith(('.obj','.mhclo','.mhmat','_diffuse.png')):
   b=z.read(f);dest=p/'clothing'/key/Path(f).name;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(b);print(dest.name,len(b),hashlib.sha256(b).hexdigest(),flush=True)