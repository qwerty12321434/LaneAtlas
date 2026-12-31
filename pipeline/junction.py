"""Bounded adjustment of connected endpoints, in scene XY metres."""
import networkx as nx
import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import cKDTree


def screen(lanes,edges):
    """Require stronger support for isolated paths amid many connected lanes."""
    linked={e[end] for e in edges for end in ("from","to") if not e["review"]}
    points={l["id"]:np.asarray(l["points"])[:,:2] for l in lanes}
    trees=[cKDTree(points[k]) for k in linked]
    kept,uncertain=[],[]
    for l in lanes:
        p=points[l["id"]]
        mid=p[len(p)//2]
        crowded=sum(tree.query(mid)[0]<=12 for tree in trees)>=6
        if (crowded and l["id"] not in linked and
                (l["observations"]<5 or l["score"]<.4)):
            uncertain.append(l)
        else:
            kept.append(l)
    return kept,uncertain


def fit(lanes, edges):
    # Each end of a lane is a separate variable. The interior is not an edge
    # in this graph, so adjustments cannot propagate along a whole road.
    endpoints=nx.Graph()
    points={l["id"]:np.array(l["points"],dtype=float) for l in lanes}
    for e in edges:
        if not e["review"] and e["gap"]<=3:
            endpoints.add_edge((e["from"],-1),(e["to"],0))
    shifts={}
    for group in nx.connected_components(endpoints):
        keys=sorted(group)
        coords=np.array([points[k][end,:2] for k,end in keys])
        target=np.mean(coords,axis=0)
        # Do not pull a wide fan of parallel lanes into a single node.
        if np.max(np.linalg.norm(coords-target,axis=1))>1.55:
            continue
        for key,x in zip(keys,coords):
            shifts[key]=target-x
    for l in lanes:
        key=l["id"]
        xy=points[key][:,:2]
        dist=np.r_[0,np.cumsum(np.linalg.norm(np.diff(xy,axis=0),axis=1))]
        proposed=xy.copy()
        for end,d in [(0,dist),(-1,dist[-1]-dist)]:
            delta=shifts.get((key,end))
            if delta is None:
                continue
            extent=min(dist[-1]/2,6.)
            if extent<=1.6*np.linalg.norm(delta):
                continue
            t=np.clip(d/extent,0,1)
            proposed+=((1-t)**2*(1+2*t))[:,None]*delta
        smooth=gaussian_filter1d(proposed,.85,axis=0)
        unchanged=np.all(proposed==xy,axis=1)
        smooth[unchanged]=xy[unchanged]
        smooth[0]=proposed[0]
        smooth[-1]=proposed[-1]
        if np.all((np.diff(smooth,axis=0)*np.diff(xy,axis=0)).sum(axis=1)>0):
            xy[:]=smooth
        l["points"]=np.round(points[key],3).tolist()
    for e in edges:
        e["rawGap"]=e["gap"]
        e["gap"]=round(float(np.linalg.norm(points[e["from"]][-1,:2]-points[e["to"]][0,:2])),3)

