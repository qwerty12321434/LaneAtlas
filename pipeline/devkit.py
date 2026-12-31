"""Run the upstream OpenLane-V2 1.1 scorer on saved, unthresholded results."""
import sys
import re
from prepare import ROOT, read, save
sys.path.extend(str(ROOT / ".workers" / folder) for folder in ("addons","extra"))
import numpy as np
from openlanev2.evaluation import evaluate


def check(name,scene):
    if not re.fullmatch(r"[A-Za-z0-9_-]+",name) or not scene.isdigit():
        raise ValueError("Invalid path")
    run = ROOT / "runs" / name
    truth, predictions = {}, {}
    for file in sorted((run / scene / "local").glob("*.json")):
        row = read(file)
        time = file.stem
        key = ("val",scene,time)
        if row["scene"] != scene or row["timestamp"] != time or row["source"] != "toponet":
            raise ValueError("Local prediction metadata mismatch")
        gt = read(ROOT / "runs/references" / scene / file.name)
        for kind in ("lane_centerline", "traffic_element"):
            for obj in gt[kind]:
                points = np.array(obj["points"],dtype=np.float32)
                obj["points"] = points[::20] if len(points)==201 else points
        for kind in ("topology_lclc","topology_lcte"):
            gt[kind]=np.array(gt[kind],dtype=np.int8)
        truth[key] = dict(annotation=gt)
        lines = [dict(id=int(l["id"]),points=np.asarray(l["points"],np.float32),confidence=l["score"])
                 for l in row["lanes"]]
        with np.load(file.with_suffix(".npz"),allow_pickle=False) as raw:
            elements = [dict(id=20000+j,category=1 if attr<4 else 2,attribute=int(attr),
                             points=points,confidence=float(score))
                        for j,(attr,points,score) in enumerate(zip(raw["attributes"],raw["traffic_points"],raw["scores"]))]
            predictions[key] = dict(predictions=dict(lane_centerline=lines,traffic_element=elements,
                topology_lclc=raw["lclc"],topology_lcte=raw["lcte"]))
    if not truth:
        raise ValueError("No TopoNet predictions")
    meta={"method":"TopoNet", "authors":[], "e-mail":"", "institution / company":"", "country / region":"VN"}
    scores=evaluate(truth,dict(results=predictions,**meta),verbose=False)
    metrics={k:float(v) if np.isfinite(v) else None for k,v in scores["OpenLane-V2 Score"].items()}
    save(run/"evaluation"/scene/"devkit.json",dict(scene=scene,frames=len(truth),metrics=metrics,version="1.1.0"))
    print(len(truth),metrics)


if __name__=="__main__":
    check(*sys.argv[1:])

