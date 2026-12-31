"""Accumulate only likely ground colors from observed pixels in prior camera views."""
from pathlib import Path
import json,base64,sys,time
import numpy as np
import cv2 as cv
from concurrent.futures import ThreadPoolExecutor
cv.setNumThreads(1)
root=Path(__file__).resolve().parent
out=root/'roads'
out.mkdir(exist_ok=True)
def decode(s,mode):
    return cv.imdecode(np.frombuffer(base64.b64decode(s),np.uint8),mode)
def build(name):
    raw=(root/'data'/(name+'.js')).read_text()
    frames=json.loads(raw[raw.index('['):-1])
    origin=np.array(frames[0]['pose']['translation'])
    # Global XY cells, 8 cm spacing within 13 m of vehicle.
    spacing=.08
    yy,xx=np.mgrid[-154:155,-154:155]
    keep=(xx**2+yy**2<154**2)
    xy=np.column_stack((xx[keep],yy[keep])).astype(np.int32)
    route=np.rint((np.array([f['pose']['translation'] for f in frames])-origin)[:,:2]/spacing).astype(np.int32)
    offset=route.min(axis=0)-155
    used=np.zeros(tuple(route.max(axis=0)-offset+156),bool)
    records=[]
    for i,f in enumerate(frames):
        pose=f['pose']
        T=np.array(pose['translation'])
        R=np.array(pose['rotation'])
        cells=xy+np.rint((T-origin)[:2]/spacing).astype(np.int32)
        col,rowid=(cells-offset).T
        valid=~used[col,rowid]
        if not valid.any():continue
        raw=(root/'dense'/name/f'{i}.js').read_text()
        _,_,img,dep=json.loads(raw[raw.index('['):-1])
        img=decode(img,cv.IMREAD_COLOR).reshape(6,360,640,3)
        dep=decode(dep,cv.IMREAD_GRAYSCALE)
        dep=dep.reshape(6,dep.shape[0]//6,dep.shape[1])
        pts=np.zeros((len(cells),3),np.float32)
        pts[:,:2]=cells*spacing+origin[:2]-T[:2]
        for j,s in enumerate(f['sensor'].values()):
            e=s['extrinsic']
            K=np.array(s['intrinsic']['K'])
            A=R@e['rotation']
            C=R@e['translation']
            indices=np.flatnonzero(valid)
            if not indices.size:break
            q=(pts[indices]-C)@A
            front=q[:,2]>1
            uv=q[front,:2]/q[front,2:3]*np.diag(K)[:2]+K[:2,2]
            valid_uv=(uv[:,0]>8)&(uv[:,0]<1592)&(uv[:,1]>480)&(uv[:,1]<885)
            indices=indices[front][valid_uv]
            if not len(indices):continue
            u,v=(uv[valid_uv]*.4).astype(np.int32).T
            depth=q[front][valid_uv,2]
            di=cv.resize(dep[j],(640,360))
            sy,sx=np.mgrid[285:353:3,85:555:5]
            vz=A[2,2]+A[2,0]*((sx*2.5+1.25-K[0,2])/K[0,0])+A[2,1]*((sy*2.5+1.25-K[1,2])/K[1,1])
            anchors=(vz<-.06)&(di[sy,sx]>24)
            if not anchors.any():continue
            scale=np.quantile((-vz[anchors]/C[2]-.007)/di[sy,sx][anchors],.62)
            ratio=(di[v,u]*scale+.007)*depth
            mask=(ratio>.72)&(ratio<1.16)
            selected=indices[mask]
            valid[selected]=False
            used[col[selected],rowid[selected]]=True
            row=np.empty((len(selected),8),np.uint8)
            row[:,:4]=np.ascontiguousarray(cells[selected],dtype='<i2').view(np.uint8).reshape(-1,4)
            row[:,4:7]=img[j,v[mask],u[mask],::-1]
            row[:,7]=i
            records.append(row.tobytes())
    data=base64.b64encode(b''.join(records)).decode()
    (out/(name+'.js')).write_text(f'loadRoad("{name}","{data}")')
    print(name,int(used.sum()),flush=True)
names=sorted(p.stem for p in (root/'data').glob('[0-9]*.js'))
if __name__=='__main__':
    if '--watch' in sys.argv:
        remaining=set(names)
        with ThreadPoolExecutor(2) as pool:
            for _ in range(500):
                ready=[n for n in sorted(remaining) if len(list((root/'dense'/n).glob('*.js')))==len(list((root.parent/'OpenLane-V2'/'subset_B'/'val'/n/'info').glob('*.json')))]
                list(pool.map(build,ready))
                remaining.difference_update(ready)
                if not remaining:break
                time.sleep(2)
    else:
        for n in sys.argv[1:] or names:build(n)

