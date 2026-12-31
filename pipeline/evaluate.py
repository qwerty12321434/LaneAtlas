"""Diagnostic geometry metrics. Separate from the official OpenLane-V2 devkit."""
import argparse
import csv
import numpy as np
from scipy.spatial import cKDTree
from prepare import ROOT, save, read
from fusion import sample


def score(predicted, reference):
    def points(lines):
        return np.vstack([sample(line["points"])[:,:2] for line in lines]) if lines else np.empty((0,2))

    a,b = points(predicted),points(reference)
    ab = cKDTree(b).query(a)[0]
    ba = cKDTree(a).query(b)[0]
    matched = len(a) and len(b)
    return dict(rmse=float(np.sqrt(np.mean(ab**2))) if matched else None,
                chamfer=float((ab.mean()+ba.mean())/2) if matched else None,
                coverage=float(np.mean(ba<=1)) if len(b) else None,
                excess=float(np.mean(ab>1)) if len(a) else None)


def evaluate(name,scene):
    dest = ROOT/"runs"/name/scene
    metrics=[]
    if not (dest/"local").exists():
        raise ValueError("Run inference first")
    for file in sorted((dest/"local").glob("*.json")):
        data=read(file)
        if data["source"]!="toponet" or data["scene"]!=scene or data["timestamp"]!=file.stem or data["axes"]!="ego_xyz_m":
            raise ValueError("Expected TopoNet ego predictions with matching frame ID")
        gt=read(ROOT/"runs/references"/scene/file.name)
        lanes=[l for l in data["lanes"] if l["score"]>=.3]
        metrics.append(dict(scene=scene,time=file.stem,**score(lanes,gt["lane_centerline"])))
    if not metrics:
        raise ValueError("No frames")
    target=ROOT/"runs"/name/"evaluation"/scene
    save(target/"report.json",dict(scene=scene,source="toponet",threshold=.3,frames=metrics))
    save(target/"failure_cases.json",[r for r in metrics if r["coverage"] is not None and r["coverage"]<.95])
    with (target/"metrics.csv").open("w",newline="") as f:
        writer=csv.DictWriter(f,fieldnames=list(metrics[0]))
        writer.writeheader()
        writer.writerows(metrics)


if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("name")
    p.add_argument("scene",type=int)
    args=p.parse_args()
    if not args.name.replace("_","").replace("-","").isalnum():
        p.error("Invalid run name")
    evaluate(args.name,str(args.scene))
