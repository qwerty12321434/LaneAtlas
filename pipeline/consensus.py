"""Offline multi-frame lane consensus. Only TopoNet predictions and ego poses."""
from collections import defaultdict
from dataclasses import dataclass

import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import cKDTree
from shapely import LineString, STRtree

from fusion import sample
from prepare import ROOT, read, save


@dataclass
class Observation:
    frame: str
    query: int
    score: float
    p: np.ndarray

    def __post_init__(self):
        self.tree = cKDTree(self.p[:, :2])
        self.line = LineString(self.p)


def similar(a, b, radius=1.25):
    """Allow one-sided truncation but reject opposite directions and split tails."""
    d, nearest = a.tree.query(b.p[:, :2])
    m = np.flatnonzero(d <= radius)
    if len(m) < max(4, .74 * min(len(a.p), len(b.p))):
        return False
    i,j = m[0],m[-1]
    u,v = nearest[i], nearest[j]
    if v-u < .65*(j-i) or j-i < .65*(v-u):
        return False
    if min(i,u)>3 or min(len(a.p)-1-v,len(b.p)-1-j)>3:
        return False
    # A short common stem cannot represent two diverging turns.
    if len(m) < .9*(j-i+1) or np.mean(d[m]) > .86*radius:
        return False
    for k,h in [(i,min(j,i+5)),(max(i,j-5),j)]:
        x,y = nearest[k],nearest[h]
        da,db = a.p[y,:2]-a.p[x,:2],b.p[h,:2]-b.p[k,:2]
        if da@db < .77*max(.001,np.linalg.norm(da)*np.linalg.norm(db)):
            return False
    return True


def center(group):
    # Use a long, confident observation for the support. Median offsets suppress
    # isolated noisy frames, and projection on the normal avoids shrinking ends.
    ref = max(group,key=lambda o: o.line.length**.6*o.score)
    p = ref.p.copy()
    normal = np.gradient(p[:,:2],axis=0)[:,::-1].copy()
    normal[:,0] *= -1
    normal /= np.maximum(np.linalg.norm(normal,axis=1,keepdims=True),1e-6)
    offsets=[]
    for other in group:
        d,i=other.tree.query(p[:,:2])
        offset=((other.p[i,:2]-p[:,:2])*normal).sum(axis=1)
        offset[d>1.8]=np.nan
        offsets.append(offset)
    p[:,:2]+=normal*gaussian_filter1d(np.nanmedian(offsets,axis=0),1.4)[:,None]
    return p


def cluster(observations, minimum=3, *, mean_score=.45):
    if not observations:
        return []
    tree=STRtree([x.line for x in observations])
    used=set()
    groups=[]
    for i in sorted(range(len(observations)),key=lambda i:-observations[i].score):
        if i in used:
            continue
        seed=observations[i]
        candidates=tree.query(seed.line,predicate="dwithin",distance=1.25)
        best={seed.frame:i}
        matched={i}
        for j in sorted(candidates):
            if j in used or j==i:
                continue
            other=observations[j]
            # Short, ambiguous fragments cannot serve as bridges between turns.
            if seed.line.length < .55*other.line.length:
                continue
            if similar(seed,other):
                matched.add(j)
                if other.frame not in best or other.score>observations[best[other.frame]].score:
                    best[other.frame]=j
        if len(best)<minimum:
            continue
        group=[observations[j] for j in best.values()]
        if np.mean([o.score for o in group])<mean_score:
            continue
        used.update(matched)
        groups.append((center(group), group))
    return groups


def links(lanes, groups, matrices):
    votes=defaultdict(list)
    sources=defaultdict(list)
    for i,(_,group) in enumerate(groups):
        for obs in group:
            sources[obs.frame].append((i,obs.query))
    for time,items in sources.items():
        for i,a in items:
            for j,b in items:
                if i!=j:
                    votes[i,j].append((time,float(matrices[time][a,b])))
    edges=[]
    for (i,j),evidence in sorted(votes.items()):
        a,b=groups[i][0],groups[j][0]
        delta=b[0,:2]-a[-1,:2]
        gap=float(np.linalg.norm(delta))
        if gap>4:
            continue
        ta,tb=a[-1,:2]-a[-min(6,len(a)),:2],b[min(5,len(b)-1),:2]-b[0,:2]
        ta/=max(.001,np.linalg.norm(ta))
        tb/=max(.001,np.linalg.norm(tb))
        align=float(ta@tb)
        lateral=max(abs(delta[0]*v[1]-delta[1]*v[0]) for v in [ta,tb])
        support=[t for t,s in evidence if s>=.2]
        peak=max(s for t,s in evidence)
        learned=len(support)>=2 or peak>=.5
        geometric=gap<=1.6 and align>.86 and lateral<.95 and len(evidence)>=3
        if align<.25 or lateral>1.9 or not (learned or geometric):
            continue
        edges.append({"from":lanes[i]["id"],"to":lanes[j]["id"],
                      "gap":round(gap,3),"score":round(peak,4),
                      "observations":len(support),"shared":len(evidence),"frames":support,
                      "method":"temporal" if learned else "geometry",
                      "review":len(support)<2})
    return edges


def observations(rows, matrices, threshold=.3):
    obs=[]
    seen=set()
    for row in rows:
        stamp=row["timestamp"]
        if row["source"]!="toponet" or row["axes"]!="ego_xyz_m" or stamp in seen:
            raise ValueError("Expected unique TopoNet ego frames")
        seen.add(stamp)
        n=len(row["lanes"])
        if matrices[stamp].shape!=(n,n) or not np.isfinite(matrices[stamp]).all():
            raise ValueError("Invalid topology matrix")
        pose=row["pose"]
        for i,l in enumerate(row["lanes"]):
            if l["score"]<threshold:
                continue
            xyz=np.asarray(l["points"])@np.asarray(pose["rotation"]).T+pose["translation"]
            if LineString(xyz).length>=3:
                obs.append(Observation(stamp,i,l["score"],sample(xyz)))
    return obs


def build(rows, matrices, minimum=3):
    groups=cluster(observations(rows,matrices),minimum)
    lanes=[dict(id=f"L{i+1:03}",points=np.round(p,3).tolist(),
                observations=len(group),frames=sorted(o.frame for o in group),
                score=round(float(np.mean([o.score for o in group])),4))
           for i,(p,group) in enumerate(groups)]
    return dict(version=2,axes="scene_xyz_m",lanes=lanes,edges=links(lanes,groups,matrices))


def load_inputs(scene):
    base=ROOT/"runs/toponet"/scene
    rows=[]
    matrices={}
    for path in sorted((base/"local").glob("*.json")):
        row=read(path)
        if row["scene"]!=scene or row["timestamp"]!=path.stem:
            raise ValueError("Scene or timestamp mismatch")
        rows.append(row)
        with np.load(path.with_suffix(".npz"),allow_pickle=False) as data:
            matrices[path.stem]=data["lclc"]
    if not rows:
        raise ValueError("No local predictions")
    return rows,matrices


def run(scene="11005"):
    base=ROOT/"runs/toponet"/scene
    rows,matrices=load_inputs(scene)
    graph=build(rows,matrices)
    graph.update(scene=scene,source="toponet",frames=len(rows))
    save(base/"consensus.json", graph)
    print(len(graph["lanes"]),len(graph["edges"]),"review",sum(e["review"] for e in graph["edges"]))


if __name__=="__main__":
    run()

