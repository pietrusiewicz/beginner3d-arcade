"""Crop two LGIA classified LAS tiles to the existing game frame (metres).
Dependencies: numpy, pyproj. No live service or data synthesis at runtime.
Source: https://www.lgia.gov.lv/lv/Digit%C4%81lais%20virsmas%20modelis (CC BY 4.0).
Usage: python build-elevation.py PATH/3131-44-21.las PATH/3131-44-31.las
"""
import hashlib,json,math,pathlib,struct,sys
import numpy as np
from pyproj import CRS,Transformer
ROOT=pathlib.Path(__file__).parent
LAT,LON=56.5123,21.0024
SX=111320*math.cos(math.radians(LAT)); SZ=111320
X0,Z0,STEP,NX,NZ=-230,-280,10,47,57
trans=Transformer.from_crs(3059,4326,always_xy=True)
pts=[]; waters=[]; sources=[]
for src in map(pathlib.Path,sys.argv[1:]):
    with src.open('rb') as f:
        h=f.read(375)
    assert h[:4]==b'LASF',src
    mi=h[25]; off=struct.unpack_from('<I',h,96)[0]; fmt=h[104]; length=struct.unpack_from('<H',h,105)[0]; count=struct.unpack_from('<I',h,107)[0]
    if mi>=4 and not count:count=struct.unpack_from('<Q',h,247)[0]
    assert fmt in range(6),('LAS format',fmt)
    scales=struct.unpack_from('<3d',h,131); offsets=struct.unpack_from('<3d',h,155)
    bounds=struct.unpack_from('<6d',h,179)
    print(src.name,'LAS',h[24],mi,'fmt',fmt,'points',count,'bounds',bounds,'scales',scales,flush=True)
    # Inspect georeferencing VLRs; source files produced in 2019, before LKS2020.
    with src.open('rb') as f:
        f.seek(struct.unpack_from('<H',h,94)[0]); vlrs=[]
        for i in range(struct.unpack_from('<I',h,100)[0]):
            v=f.read(54); user=v[2:18].split(b'\0')[0].decode('ascii','replace'); rid,size=struct.unpack_from('<HH',v,18); data=f.read(size)
            if user=='LASF_Projection':vlrs.append((rid,data.hex() if rid==34735 else data[:600].decode('ascii','replace')))
    print('projection VLR',vlrs,flush=True)
    dt=np.dtype({'names':['x','y','z','classification'],'formats':['<i4','<i4','<i4','u1'],'offsets':[0,4,8,15],'itemsize':length})
    a=np.memmap(src,dtype=dt,mode='r',offset=off,shape=(count,)); classes=a['classification']&31
    xx=a['x']*scales[0]+offsets[0]; yy=a['y']*scales[1]+offsets[1]
    # Projected conservative small bbox; transform only the local ground and water returns.
    mask=(xx>315230)&(xx<315880)&(yy>266730)&(yy<267520)&((classes==2)|(classes==9))
    xx,yy=xx[mask],yy[mask]; zz=a['z'][mask]*scales[2]+offsets[2]; c=classes[mask]
    lon,lat=trans.transform(xx,yy); local=np.column_stack(((lon-LON)*SX,(LAT-lat)*SZ,zz));pts.append(local[c==2]);waters.append(local[c==9]);
    print('selected ground/water',sum(c==2),sum(c==9),flush=True)
    sources.append({'tile':src.name,'sha256':hashlib.file_digest(src.open('rb'),'sha256').hexdigest(),'bytes':src.stat().st_size,'url':'https://s3.storage.pub.lvdc.gov.lv/lgia-opendata/las/3131/'+src.name})
points=np.vstack(pts); water=np.vstack(waters)
assert len(points)>1000 and points[:,2].max()<60 and points[:,2].min()>-10
# Median class-2 (ground) measurements within each 10m square around the sample node.
ix=np.floor((points[:,0]-X0)/STEP+.5).astype(int);iz=np.floor((points[:,1]-Z0)/STEP+.5).astype(int)
valid=(ix>=0)&(ix<NX)&(iz>=0)&(iz<NZ); cells=iz[valid]*NX+ix[valid]; vals=points[valid,2]
order=np.argsort(cells);cells=cells[order];vals=vals[order]; ids,starts,counts=np.unique(cells,return_index=True,return_counts=True)
measured=np.full(NX*NZ,np.nan)
for i,j,n in zip(ids,starts,counts):
    if n>=3:measured[i]=np.median(vals[j:j+n])
# Fill small ground gaps using nearby measured cells; unresolved cells are retained
# as null (no data) rather than fake heights. Water returns are recorded separately.
known=np.flatnonzero(np.isfinite(measured));out=measured.copy();maxdistance=0;void=0
for i in np.flatnonzero(~np.isfinite(measured)):
    d=np.hypot((known%NX-i%NX)*STEP,(known//NX-i//NX)*STEP);idx=np.argsort(d)[:4];ds=d[idx]
    if ds[0]>35: void+=1;continue
    weights=1/np.maximum(ds,STEP*.5)**2;out[i]=np.dot(measured[known[idx]],weights)/weights.sum();maxdistance=max(maxdistance,float(ds[0]))
# The ground grid must be complete over playable land. The canal itself may have
# gaps. If water returns are available, use their measured median for that water
# surface and only for missing underwater samples.
w=float(np.median(water[:,2])) if len(water)>=3 else None
print('water returns',len(water),'median',w,'ground min/max',np.nanmin(out),np.nanmax(out),'measured',len(known),'void',void,'max nearest',maxdistance,flush=True)
data={'source':'Latvian Geospatial Information Agency (LGIA), classified airborne LiDAR ground points (2013–2019); reduced/interpolated 10m local grid','license':'CC BY 4.0','sourcePage':'https://www.lgia.gov.lv/lv/Digit%C4%81lais%20virsmas%20modelis','datum':'LAS-2000.5 normal height','crs':'LKS-92 TM (EPSG:3059), projected to existing local equirectangular WGS84 scene','sources':sources,'x0':X0,'z0':Z0,'step':STEP,'nx':NX,'nz':NZ,'measuredCells':len(known),'interpolatedCells':int(NX*NZ-len(known)-void),'maxNearestFillMeters':maxdistance,'waterHeight':round(w,2) if w is not None else None,'values':[round(float(v),2) if np.isfinite(v) else None for v in out]}
(ROOT/'liepaja-elevation.js').write_text('/* LGIA CC BY 4.0, adapted from classified ground LiDAR. See README. */\nwindow.HOLIDAY_ELEVATION='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
