"""Run from LaneAtlas. Automatic predictions and GT references stay separate."""
import argparse
import csv
import hashlib
import json
import re
import subprocess
import time
from prepare import ROOT, prepare, read, save


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--scene", default="11005")
    p.add_argument("--run", required=True)
    p.add_argument("--engine", choices=("opencv", "toponet"), required=True)
    p.add_argument("--frame", type=int, help="One-based frame number")
    p.add_argument("--prepared", action="store_true", help="Read only sensor manifest and images")
    a = p.parse_args()
    if not re.fullmatch(r"[A-Za-z0-9_-]+", a.run) or a.run.lower() in {"sensors","references"} or not a.scene.isdigit():
        p.error("Invalid run or scene")
    rows = read(ROOT / "runs/sensors" / (a.scene + ".json")) if a.prepared else prepare(a.scene)
    if a.frame is not None:
        if not 1 <= a.frame <= len(rows):
            p.error("Frame out of range")
        rows = [rows[a.frame-1]]
    dest = ROOT / "runs" / a.run
    config = dict(version=1, source=a.engine, dataset="OpenLane-V2 Subset B val",
                  commit=subprocess.check_output(["git","-c","safe.directory="+ROOT.as_posix(),
                                                  "rev-parse","HEAD"],cwd=ROOT,text=True).strip())
    if (dest / "manifest.json").exists() and read(dest / "manifest.json")["source"] != a.engine:
        p.error("Use a different run name for another engine")
    if a.engine == "toponet":
        weights = ROOT / ".workers/subset_B.pth"
        with weights.open("rb") as file:
            config["checkpoint"] = hashlib.file_digest(file,"sha256").hexdigest()
        if config["checkpoint"] != "b5a03a60ef9ed3a3340477b9625b2fe0f3e753e6811885a92f76b9a806cffdd5":
            p.error("Unexpected Subset B checkpoint")
        cmd = ["wsl","-d","Ubuntu-24.04","-e","env","OPENBLAS_NUM_THREADS=1","OMP_NUM_THREADS=2",
               ".workers/.venv/bin/python","pipeline/worker.py",a.scene,a.run]
        if a.frame:
            cmd.append(str(a.frame))
        subprocess.run(cmd,cwd=ROOT,check=True)
    else:
        from opencv_baseline import detect
        config["kind"] = "front_camera_marking_candidates"
        summary = []
        for row in rows:
            start = time.perf_counter()
            lanes = detect(row)
            elapsed = round(1000*(time.perf_counter()-start),3)
            timestamp = row["timestamp"]
            local = dict(version=1, scene=a.scene, timestamp=timestamp, axes="ego_xyz_m",
                         source=a.engine, kind=config["kind"], pose=row["pose"], lanes=lanes, edges=[])
            save(dest / a.scene / "local" / (timestamp+".json"),local)
            summary.append([timestamp,len(lanes),elapsed])
        timing_file = "timings.csv" if a.frame is None else f"timings-{a.frame}.csv"
        with (dest / a.scene / timing_file).open("w", newline="") as f:
            csv.writer(f).writerows([["timestamp","candidates","ms"],*summary])
        print(len(summary),"frames;",sum(s[1] for s in summary),"candidate segments")
    save(dest / "manifest.json",config)


if __name__ == "__main__":
    main()
