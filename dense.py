from pathlib import Path
import numpy as np
import cv2 as cv
import time,json,base64,sys
import onnxruntime as ort
here=Path(__file__).resolve().parent
cv.setNumThreads(1)
opt=ort.SessionOptions()
opt.enable_mem_pattern=False
opt.intra_op_num_threads=2
width=int(sys.argv[sys.argv.index('--width')+1]) if '--width' in sys.argv else 392
for key,val in dict(batch_size=6,height=round(width*9/16/14)*14,width=width).items():
    opt.add_free_dimension_override_by_name(key,val)
sess=ort.InferenceSession(str(here/'depth-small.onnx'),sess_options=opt,providers=[('DmlExecutionProvider',{'device_id':1}),'CPUExecutionProvider'])
inp=sess.get_inputs()[0]
print(sess.get_providers(),inp.name,inp.shape,flush=True)
def predict(x):
    return sess.run(None,{inp.name:x})[0]
if __name__=='__main__' and 'bench' in sys.argv:
    for n,w,h in [(6,width,round(width*9/16/14)*14)]*8:
        x=np.zeros((n,3,h,w),np.float32)
        t=time.time()
        a=predict(x)
        print(a.shape,a.min(),a.max(),time.time()-t,flush=True)
    sys.exit()

from concurrent.futures import ThreadPoolExecutor
import argparse
parser=argparse.ArgumentParser()
parser.add_argument('ids',nargs='*')
parser.add_argument('--all',action='store_true')
parser.add_argument('--skip',action='store_true')
parser.add_argument('--width',type=int,default=392)
args=parser.parse_args()
W=args.width
H=round(W*9/16/14)*14
root=here.parent/'OpenLane-V2'/'subset_B'
mean=np.array([.485,.456,.406],np.float32)*255
scale=1/(np.array([.229,.224,.225],np.float32)*255)
def read(f):
    ims=[cv.imdecode(np.fromfile(root/s['image_path'],np.uint8),cv.IMREAD_REDUCED_COLOR_2) for s in f['sensor'].values()]
    imgs=[cv.resize(im,(640,360),interpolation=cv.INTER_AREA) for im in ims]
    inp=np.stack([cv.resize(im,(W,H),interpolation=cv.INTER_AREA) for im in ims])
    return np.ascontiguousarray(((inp[:,:,:,::-1]-mean)*scale).transpose(0,3,1,2)),np.vstack(imgs)
def encode(ext,img,opts):
    return base64.b64encode(cv.imencode(ext,img,opts)[1]).decode()
def save(p,im,depth):
    # Keep relative inverse depth per camera. Recover scale in viewer.
    lo=depth.min(axis=(1,2),keepdims=True)
    hi=depth.max(axis=(1,2),keepdims=True)
    disp=np.clip(np.rint(255*(depth-lo)/np.maximum(hi-lo,1e-6)),0,255).astype(np.uint8)
    data=[p.parent.name,int(p.stem),encode('.jpg',im,[cv.IMWRITE_JPEG_QUALITY,91]),encode('.png',np.vstack(disp),[cv.IMWRITE_PNG_COMPRESSION,1])]
    tmp=p.with_suffix('.tmp')
    tmp.write_text('denseFrame('+json.dumps(data)+')',encoding='ascii')
    tmp.replace(p)
def run(scene,io):
    start=time.perf_counter()
    raw=(here/'data'/(scene+'.js')).read_text()
    frames=json.loads(raw[raw.index('['):-1])
    out=here/'dense'/scene
    out.mkdir(exist_ok=True,parents=True)
    todo=[(i,out/f'{i}.js') for i in range(len(frames)) if not args.skip or not (out/f'{i}.js').exists()]
    if not todo:return
    job=io.submit(read,frames[todo[0][0]])
    saving=None
    for j,(i,path) in enumerate(todo):
        x,im=job.result()
        if j+1<len(todo):job=io.submit(read,frames[todo[j+1][0]])
        depth=predict(x)
        if saving:saving.result()
        saving=io.submit(save,path,im,depth)
    saving.result()
    print(scene,len(todo),round(time.perf_counter()-start,2),flush=True)
with ThreadPoolExecutor(3) as io:
    for scene in (sorted(p.stem for p in (here/'data').glob('[0-9]*.js')) if args.all else args.ids):
        if not scene.isdigit():raise ValueError(scene)
        if args.all and args.skip and scene in args.ids:continue
        run(scene,io)


