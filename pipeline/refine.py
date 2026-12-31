"""Second pass on TopoNet predictions. No references are loaded here."""
import numpy as np
from scipy.spatial import cKDTree

from consensus import cluster, links, load_inputs, observations
from fusion import merge, overlap
from junction import fit, screen
from prepare import ROOT, save


def recover(obs):
    groups = cluster([o for o in obs if o.score >= .3])
    primary = len(groups)
    used = {(o.frame,o.query) for _, group in groups for o in group}
    pool = [o for o in obs if (o.frame,o.query) not in used]
    # Lower confidence needs independent evidence from at least three frames.
    extras = cluster(pool, mean_score=.30)
    for p,group in sorted(extras,key=lambda item:-len(item[1])):
        if not groups or max(o.score for o in group)<.36:
            continue
        index = cKDTree(np.vstack([q[:,:2] for q,_ in groups]))
        uncovered = index.query(p[:,:2])[0]>1
        if uncovered.sum()<4:
            continue
        # A candidate can extend a clipped observation but must not bridge
        # separate branches. Prefer the closest aligned track.
        choices=[]
        for i,(q,_) in enumerate(groups):
            if np.any(p[:,:2].min(0)>q[:,:2].max(0)+1) or np.any(q[:,:2].min(0)>p[:,:2].max(0)+1):
                continue
            match=overlap(q,p)
            if match and match[0]<.72:
                choices.append((match[0],i,match[1]))
        if choices:
            _,i,span=min(choices)
            q,old=groups[i]
            j,k,u,v=span
            if j-u>=4 or len(p)-k-(len(q)-v)>=4:
                unique={o.frame:o for o in group}
                unique.update({o.frame:o for o in old})
                groups[i]=(merge(q,p,span,len(old)),list(unique.values()))
        elif uncovered.mean()>=.45:
            groups.append((p,group))
    return groups,primary


def redundant(a,b):
    # Compare the shorter support to the longer. A pair with a divergent
    # tail on both sides may be a fork and must stay separate.
    if len(a)>len(b):
        a,b=b,a
    d,k=cKDTree(b[:,:2]).query(a[:,:2])
    valid=np.flatnonzero(d<1.35)
    if len(valid)<.75*len(a) or k[-1]-k[0]<.65*(len(a)-1):
        return False
    if min(valid[0],k[valid[0]])>3 or min(len(a)-1-valid[-1],len(b)-1-k[valid[-1]])>3:
        return False
    return np.median(d)<.95 and np.min(np.diff(k))>=-1


def consolidate(groups):
    def rank(i):
        p,obs=groups[i]
        return len(p)**.65 * np.mean([o.score for o in obs]) * np.log2(2+len(obs))
    kept={}
    for i in sorted(range(len(groups)),key=rank,reverse=True):
        p,obs=groups[i]
        for j,(q,strong) in kept.items():
            if redundant(p,q):
                by_frame={o.frame:o for o in obs}
                by_frame.update({o.frame:o for o in strong})
                kept[j]=(q,list(by_frame.values()))
                break
        else:
            kept[i]=(p,obs)
    return sorted(kept),[kept[i] for i in sorted(kept)]


def reliable(edge):
    n=edge["observations"]
    return (n>=2 and n/edge["shared"]>=.5 and
            (n>=5 or (n>=3 and edge["score"]>=.4)
             or (edge["score"]>=.50 and edge["gap"]<=1.5)))


def select_links(lanes,candidates):
    # Retain a possible continuation for an otherwise disconnected exit only
    # when both tracks are stable and all shared frames support it.
    result=[e for e in candidates if reliable(e)]
    connected={e["from"] for e in result}
    counts={l["id"]:l["observations"] for l in lanes}
    for e in candidates:
        if (e["from"] not in connected and e["observations"]==e["shared"]>=2
                and min(counts[e["from"]],counts[e["to"]])>=5
                and e["score"]>=.3 and e["gap"]<=3):
            result.append(dict(e,review=True))
    return result


def build(rows,matrices):
    groups,primary=recover(observations(rows,matrices,threshold=.20))
    ids,groups=consolidate(groups)
    lanes=[dict(id=f"L{i+1:03}",points=np.round(p,3).tolist(),recovered=i>=primary,
                observations=len(group),frames=sorted(o.frame for o in group),
                score=round(float(np.mean([o.score for o in group])),4))
           for i,(p,group) in zip(ids,groups)]
    edges=select_links(lanes,links(lanes,groups,matrices))
    lanes,uncertain=screen(lanes,edges)
    ids={l["id"] for l in lanes}
    edges=[e for e in edges if e["from"] in ids and e["to"] in ids]
    fit(lanes,edges)
    return dict(version=3,axes="scene_xyz_m",lanes=lanes,edges=edges,uncertain=uncertain)


def run(scene="11005"):
    rows,matrices=load_inputs(scene)
    graph=build(rows,matrices)
    graph.update(scene=scene,source="toponet",frames=len(rows))
    save(ROOT/"runs/toponet"/scene/"refined.json",graph)


if __name__=="__main__":
    run()

