"""Calibrated temporal multi-view reconstruction, OpenLane-V2 subset B."""
import argparse, base64, json, time
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import cv2 as cv
import numpy as np

HERE=Path(__file__).resolve().parent
ROOT=HERE.parent/'OpenLane-V2'/'subset_B'
OUT=HERE/'points'
OUT.mkdir(exist_ok=True)
cv.setNumThreads(1)
W,H=640,360
Y,X=np.mgrid[4:H-4:4,4:W-4:4].astype(np.float32)
GRID=np.stack([X,Y],axis=2)

def view(f,name):
    s=f['sensor'][name]
    im=cv.imdecode(np.fromfile(ROOT/s['image_path'],np.uint8),cv.IMREAD_REDUCED_COLOR_2)
    rgb=cv.resize(im,(W,H),interpolation=cv.INTER_AREA)
    gray=cv.cvtColor(rgb,cv.COLOR_BGR2GRAY)
    e=s['extrinsic']
    R=np.array(f['pose']['rotation'])
    C=R@e['translation']+f['pose']['translation']
    K=np.diag([W/1600,H/900,1.])@s['intrinsic']['K']
    return gray,rgb,C,R@e['rotation']@np.linalg.inv(K)

def rays(uv,M):
    v=uv@M[:,:2].T+M[:,2]
    return v/np.linalg.norm(v,axis=1)[:,None]

def triangulate(a,b,flow,mask=None):
    g,rgb,A,M=a
    h,_,B,N=b
    uv=GRID+flow.calc(g,h,None)[4:-4:4,4:-4:4]
    rev=flow.calc(h,g,None)
    def at(im):return cv.remap(im,uv,None,cv.INTER_LINEAR)
    fb=np.sum((uv+at(rev)-GRID)**2,axis=2)
    texture=cv.dilate(g,np.ones((5,5),np.uint8))-cv.erode(g,np.ones((5,5),np.uint8))
    good=(fb<1.5)&(texture[4:-4:4,4:-4:4]>12)&(np.abs(g[4:-4:4,4:-4:4].astype(float)-at(h))<20)
    good &= (uv[:,:,0]>3)&(uv[:,:,0]<W-3)&(uv[:,:,1]>3)&(uv[:,:,1]<H-3)
    if mask is not None:good &= at(mask.astype(np.uint8))==1
    u,v=GRID[good],uv[good]
    # Midpoint of the shortest segment between two world rays.
    r,s=rays(u,M),rays(v,N)
    d=B-A
    dot=(r*s).sum(1)
    den=np.maximum(1-dot*dot,1e-10)
    t=((r*d).sum(1)-dot*(s*d).sum(1))/den
    l=t*dot-(s*d).sum(1)
    p=(A+t[:,None]*r+B+l[:,None]*s)*.5
    ok=(den>.0009)&(t>2)&(l>2)&(t<50)&(l<50)&(p[:,2]>-1.2)&(p[:,2]<22)
    def error(center,mat,target):
        q=(p-center)@np.linalg.inv(mat).T
        return np.linalg.norm(q[:,:2]/q[:,2:]-target,axis=1)
    err=np.maximum(error(A,M,u),error(B,N,v))
    ok &= err<1.1
    # Require nearby pixels to agree on range.
    dep=np.zeros(good.shape,np.float32)
    dep[good]=np.where(ok,t,0)
    ok &= np.abs(cv.medianBlur(dep,3)[good]-t)<(.15+t*.055)
    return p[ok],rgb[4:-4:4,4:-4:4][good][ok,::-1],err[ok]

def process_cam(name,frames,stride):
    flow=cv.DISOpticalFlow_create(cv.DISOPTICAL_FLOW_PRESET_MEDIUM)
    prev=None
    for i in range(0,len(frames),stride):
        f=frames[i]
        if prev is not None and np.linalg.norm(np.array(f['pose']['translation'])-pos)<.55:continue
        cur=view(f,name)
        if prev is not None:
            p,c,e=triangulate(prev,cur,flow)
            if len(p):yield i,p,c,e
        prev=cur
        pos=np.array(f['pose']['translation'])

def cross_camera(left,right,frames):
    # Rotate adjacent images to the same virtual camera, retaining the true baseline.
    flow=cv.DISOpticalFlow_create(cv.DISOPTICAL_FLOW_PRESET_MEDIUM)
    for i in range(0,len(frames),8):
        a=view(frames[i],left)
        h,_,B,N=view(frames[i],right)
        M=a[3]
        warp=np.linalg.inv(M)@N
        aligned=cv.warpPerspective(h,warp,(W,H))
        valid=cv.warpPerspective(np.full_like(h,255),warp,(W,H))
        mask=cv.erode(valid,np.ones((9,9),np.uint8))==255
        p,c,e=triangulate(a,(aligned,None,B,M),flow,mask)
        if len(p):yield i,p,c,e

def build(scene,pool,stride,voxel):
    start=time.perf_counter()
    raw=(HERE/'data'/(scene+'.js')).read_text()
    frames=json.loads(raw[raw.index('['):-1])
    origin=np.array(frames[0]['pose']['translation'])
    cams=list(frames[0]['sensor'])
    parts=list(pool.map(lambda name:list(process_cam(name,frames,stride)),cams))
    method='temporal'
    if not any(parts):
        method='adjacent'
        cams=['CAM_FRONT','CAM_FRONT_LEFT','CAM_BACK_LEFT','CAM_BACK','CAM_BACK_RIGHT','CAM_FRONT_RIGHT']
        parts=list(pool.map(lambda i:list(cross_camera(cams[i],cams[(i+1)%6],frames)),range(6)))
    counts={k:sum(len(p) for _,p,_,_ in rows) for k,rows in zip(cams,parts)}
    records=sorted([row for rows in parts for row in rows],key=lambda r:r[0])
    buf=bytearray()
    med=None
    if records:
        ids=np.concatenate([np.full(len(p),i,np.uint8) for i,p,c,e in records])
        pts=np.vstack([p for i,p,c,e in records])-origin
        rgb=np.vstack([c for i,p,c,e in records])
        errors=np.concatenate([e for i,p,c,e in records])
        vox=np.floor(pts/voxel).astype(np.int64)
        keys=(vox[:,0]*100000+vox[:,1])*100000+vox[:,2]
        take=np.sort(np.unique(keys,return_index=True)[1])
        med=round(float(np.median(errors[take])),3)
        xyz=np.rint(pts[take]*100)
        if np.max(np.abs(xyz))>32767:raise ValueError('coordinate overflow')
        packed=np.empty((len(take),10),np.uint8)
        packed[:,:6]=xyz.astype('<i2').view(np.uint8).reshape(-1,6)
        packed[:,6:9]=rgb[take]
        packed[:,9]=ids[take]
        buf=packed.tobytes()
    meta=dict(method=method,scene=scene,origin=origin.tolist(),count=len(buf)//10,medianPx=med,sourceCounts=counts,voxel=voxel,stride=stride)
    js='loadPoints('+json.dumps(meta)+',"'+base64.b64encode(buf).decode()+'")'
    (OUT/(scene+'.js')).write_text(js,encoding='ascii')
    print(scene,meta['count'],med,counts,round(time.perf_counter()-start,2),'s',flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('scenes',nargs='*',default=['11005'])
    parser.add_argument('--all',action='store_true')
    parser.add_argument('--skip',action='store_true')
    parser.add_argument('--stride',type=int,default=1)
    parser.add_argument('--voxel',type=float,default=.14)
    args=parser.parse_args()
    names=sorted(p.stem for p in (HERE/'data').glob('[0-9]*.js')) if args.all else args.scenes
    with ThreadPoolExecutor(6) as pool:
        for name in names:
            if not name.isdigit():parser.error('Expected numeric scene')
            if args.skip and (OUT/(name+'.js')).exists():continue
            build(name,pool,args.stride,args.voxel)



