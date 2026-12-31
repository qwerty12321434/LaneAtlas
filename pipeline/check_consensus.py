"""Independent diagnostic on a single development scene, never used by fusion."""
from collections import defaultdict
import numpy as np
from scipy.optimize import linear_sum_assignment
from scipy.spatial import cKDTree

from prepare import ROOT, read, save
from fusion import sample


def reference(scene):
    tracks=defaultdict(list)
    links=set()
    for frame in read(ROOT/"runs/sensors"/(scene+".json")):
        pose=frame["pose"]
        gt=read(ROOT/"runs/references"/scene/(frame["timestamp"]+".json"))
        lines=gt["lane_centerline"]
        for l in lines:
            p=np.array(l["points"])@np.array(pose["rotation"]).T+pose["translation"]
            if np.linalg.norm(np.diff(p,axis=0),axis=1).sum()>=.75:
                tracks[l["id"]].append(sample(p))
        for i,j in zip(*np.nonzero(gt["topology_lclc"])):
            links.add((lines[i]["id"],lines[j]["id"]))
    return {k:max(v,key=len) for k,v in tracks.items()},{(a,b) for a,b in links if a in tracks and b in tracks}


def metrics(graph,reference,minimum=1,confirmed=False,*,details=None):
    gt,truth=reference
    pred={l["id"]:sample(l["points"]) for l in graph["lanes"] if l["observations"]>=minimum}
    links={(e["from"],e["to"]) for e in graph["edges"] if e["from"] in pred and e["to"] in pred and not(confirmed and e["review"])}
    def index(p):
        tangent=np.gradient(p[:,:2],axis=0)
        return cKDTree(p[:,:2]), tangent/np.maximum(1e-6,np.linalg.norm(tangent,axis=1,keepdims=True))
    pi=[index(p) for p in pred.values()]
    gi=[index(p) for p in gt.values()]
    quality=np.zeros((len(pred),len(gt)))
    for i,(p,pt) in enumerate(pi):
        for j,(g,gtan) in enumerate(gi):
            if np.any(p.mins>g.maxes+1) or np.any(g.mins>p.maxes+1):
                continue
            d,k=g.query(p.data)
            a=np.mean((d<=1)&((pt*gtan[k]).sum(axis=1)>.7))
            if a<.5:
                continue
            d,k=p.query(g.data)
            b=np.mean((d<=1)&((gtan*pt[k]).sum(axis=1)>.7))
            if b>=.5:
                quality[i,j]=1+2*a*b/(a+b)
    mapping={list(pred)[i]:list(gt)[j] for i,j in zip(*linear_sum_assignment(-quality)) if quality[i,j]>0}
    if details is not None:
        details.update(mapping)
    correct=sum((mapping.get(a),mapping.get(b)) in truth for a,b in links)
    def f1(hits,a,b):
        return round(100*2*hits/(a+b),2) if a+b else None
    points=np.vstack([p.data for p,_ in pi])
    target=np.vstack([p.data for p,_ in gi])
    coverage=np.mean(cKDTree(points).query(target)[0]<=1)
    return dict(lanes=len(pred),matched=len(mapping),laneF1=f1(len(mapping),len(pred),len(gt)),edges=len(links),
                correct=correct,edgeF1=f1(correct,len(links),len(truth)),coverage=round(100*float(coverage),2))


if __name__=="__main__":
    scene="11005"
    base=ROOT/"runs/toponet"/scene
    ref=reference(scene)
    old=read(base/"global.json")
    new=read(base/"consensus.json")
    result=dict(scene=scene,gtLanes=len(ref[0]),gtEdges=len(ref[1]),
                original=metrics(old,ref),baseline=metrics(old,ref,3),consensus=metrics(new,ref),
                confirmed=metrics(new,ref,3,True))
    save(base/"diagnostic.json",result)
    save(base/"reference-preview.json",[np.round(p[:,:2],3).tolist() for p in ref[0].values()])
    print(result)

