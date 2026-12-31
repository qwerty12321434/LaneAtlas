"""Fuse ego predictions in scene coordinates. Inputs have no GT IDs."""
import argparse
from collections import Counter

import networkx as nx
import numpy as np
from scipy.optimize import linear_sum_assignment
from scipy.spatial import cKDTree
from shapely import LineString, STRtree

from prepare import ROOT, read, save


def sample(points, spacing=.75):
    xyz = np.asarray(points, dtype=float)
    if xyz.ndim != 2 or xyz.shape[1] != 3 or len(xyz) < 2 or not np.isfinite(xyz).all():
        raise ValueError("Expected a finite XYZ polyline")
    lengths = np.r_[0, np.cumsum(np.linalg.norm(np.diff(xyz[:,:2],axis=0),axis=1))]
    if lengths[-1] < .05:
        raise ValueError("Degenerate lane")
    s = np.linspace(0,lengths[-1],max(2,int(np.ceil(lengths[-1]/spacing))+1))
    return np.column_stack([np.interp(s,lengths,col) for col in xyz.T])


def overlap(a,b):
    # Match in both directions, keeping the unmatched tails for extension.
    ia = cKDTree(a[:,:2])
    ib = cKDTree(b[:,:2])
    d, nearest = ia.query(b[:,:2])
    rev = ib.query(a[:,:2])[0]
    valid = np.flatnonzero(d < 1.)
    if min(len(valid),sum(rev<1.)) < max(3,.55*min(len(a),len(b))):
        return None
    j,k = valid[0],valid[-1]
    u,v = nearest[j],nearest[k]
    if v <= u or (u>2 and j>2) or (v<len(a)-3 and k<len(b)-3):
        return None
    da,db = a[v,:2]-a[u,:2],b[k,:2]-b[j,:2]
    cosine = da @ db / max(1e-9,np.linalg.norm(da)*np.linalg.norm(db))
    if cosine < .94 or np.any(np.diff(nearest[valid])<0):
        return None
    cost = .5*(d[valid].mean()+rev[rev<1].mean()) + 2*(1-cosine)
    return float(cost), (j,k,u,v)


def merge(a,b,span,n):
    j,k,u,v = span
    middle = a[u:v+1].copy()
    for axis in range(3):
        other = np.interp(np.linspace(j,k,v-u+1),np.arange(len(b)),b[:,axis])
        middle[:,axis] += (other-middle[:,axis])/(n+1)
    left = a[:u] if u>=j else b[:j]
    right = a[v+1:] if len(a)-v>=len(b)-k else b[k+1:]
    return sample(np.vstack([left,middle,right]))


def fuse(rows, threshold=.3):
    graph = nx.DiGraph()
    votes = Counter()
    for row in rows:
        if row["source"]!="toponet" or row["axes"]!="ego_xyz_m":
            raise ValueError("Only ego centerline predictions are supported")
        pose = row["pose"]
        obs = {}
        for l in row["lanes"]:
            if l["score"] < threshold:
                continue
            xyz = np.asarray(l["points"]) @ np.asarray(pose["rotation"]).T + pose["translation"]
            if LineString(xyz).length >= 1:
                obs[l["id"]] = (sample(xyz),l["score"])
        keys = list(obs)
        old = list(graph)
        costs = np.full((len(keys),len(old)+len(keys)),.85)
        spans = {}
        if old:
            tree = STRtree([LineString(graph.nodes[g]["points"]) for g in old])
            for i,(xyz,_) in enumerate(obs.values()):
                for j in tree.query(LineString(xyz),predicate="dwithin",distance=1.):
                    match = overlap(graph.nodes[old[j]]["points"],xyz)
                    if match:
                        costs[i,j],spans[i,j] = match
        mapping = {}
        for i,j in zip(*linear_sum_assignment(costs)):
            local = keys[i]
            points,score = obs[local]
            if costs[i,j] < .85:
                gid = old[j]
                node = graph.nodes[gid]
                node["points"] = merge(node["points"],points,spans[i,j],len(node["frames"]))
            else:
                gid = "lane-"+str(len(graph))
                graph.add_node(gid,points=points,frames=[],scores=[])
            mapping[local] = gid
            graph.nodes[gid]["frames"].append(row["timestamp"])
            graph.nodes[gid]["scores"].append(score)
        for e in row["edges"]:
            a,b = mapping.get(e["from"]),mapping.get(e["to"])
            if a and b and a!=b and e["score"]>=.5:
                votes[a,b]+=1
    for (a,b),n in votes.items():
        gap = np.linalg.norm(graph.nodes[a]["points"][-1,:2]-graph.nodes[b]["points"][0,:2])
        if gap<=3:
            graph.add_edge(a,b,observations=n,gap=float(gap),review=n<2)
    return dict(version=1,axes="scene_xyz_m",lanes=[
        dict(id=k,points=node["points"].tolist(),frames=node["frames"],score=float(np.mean(node["scores"])),
             observations=len(node["frames"]),review=len(node["frames"])<2)
        for k,node in graph.nodes(data=True)],
        edges=[{"from":a,"to":b,**d} for a,b,d in graph.edges(data=True)])


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("run")
    parser.add_argument("scene",type=int)
    args=parser.parse_args()
    if not args.run.replace("-","").replace("_","").isalnum():
        parser.error("Invalid run")
    dest=ROOT/"runs"/args.run/str(args.scene)
    files=sorted((dest/"local").glob("*.json"))
    if not files:
        parser.error("No predictions")
    rows=[read(f) for f in files]
    if any(r["scene"]!=str(args.scene) or r["timestamp"]!=f.stem for r,f in zip(rows,files)):
        parser.error("Invalid input")
    save(dest/"global.json",dict(scene=str(args.scene),source=args.run,**fuse(rows)))

