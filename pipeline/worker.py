"""WSL-only TopoNet Subset B adapter. No annotation files are read."""
import hashlib
import re
import sys
from time import perf_counter
from prepare import DATA, ROOT, CAMS, read, save

REPO = ROOT / ".workers/TopoNet"
WEIGHTS = ROOT / ".workers/subset_B.pth"
sys.path.insert(0, str(REPO))
sys.path.extend(str(ROOT / ".workers" / folder) for folder in ("addons","extra","mmdetection3d"))


def run(scene, name, frame_no=None):
    if not scene.isdigit() or not re.fullmatch(r"[A-Za-z0-9_-]+",name) or name in {"references","sensors"}:
        raise ValueError("Invalid input")
    # The devkit imports this native extension. Load it before torch to avoid
    # a libortools initialization crash observed with this legacy CUDA stack.
    from ortools.graph import pywrapgraph
    import numpy as np
    import torch
    import mmcv
    from mmcv.runner import load_checkpoint
    from mmdet.datasets.pipelines import Compose
    from mmdet.models import build_detector
    import projects.bevformer  # register the upstream BEV modules
    from projects.toponet.datasets import OpenLaneV2_subset_B_Dataset as Dataset

    if not torch.cuda.is_available():
        raise RuntimeError("CUDA unavailable")
    with WEIGHTS.open('rb') as stream:
        checksum = hashlib.sha256()
        for chunk in iter(lambda: stream.read(1024*1024), b""):
            checksum.update(chunk)
    if checksum.hexdigest() != "b5a03a60ef9ed3a3340477b9625b2fe0f3e753e6811885a92f76b9a806cffdd5":
        raise ValueError("Unexpected checkpoint")
    cfg = mmcv.Config.fromfile(str(REPO / "projects/configs/toponet_r50_8x1_24e_olv2_subset_B.py"))
    model = build_detector(cfg.model)
    load_checkpoint(model, str(WEIGHTS), map_location="cpu", strict=True)
    model.cuda().eval()
    transform = Compose(cfg.test_pipeline)
    rows = read(ROOT / "runs/sensors" / (scene+".json"))
    if frame_no is not None:
        rows = [rows[int(frame_no)-1]]
    ds = Dataset.__new__(Dataset)
    ds.data_infos = rows
    ds.data_root = str(DATA)
    ds.modality = cfg.input_modality
    ds.test_mode = True
    ds.split = "val"
    dest = ROOT / "runs" / name / scene
    for i,row in enumerate(rows):
        if "annotation" in row or tuple(row["sensor"]) != tuple(Dataset.CAMS) or tuple(Dataset.CAMS) != CAMS:
            raise ValueError("Invalid sensor manifest")
        torch.cuda.reset_peak_memory_stats()
        start = perf_counter()
        batch = transform(ds.get_data_info(i))
        image = batch['img'].data.unsqueeze(0).cuda()
        if image.shape[:3] != (1,6,3) or set(batch) != {'img','img_metas'}:
            raise ValueError("Unexpected input")
        input_shape = list(image.shape)
        with torch.no_grad():
            pred = model(return_loss=False, rescale=True, img=image, img_metas=[batch['img_metas'].data])[0]
        torch.cuda.synchronize()
        ms = 1000 * (perf_counter()-start)
        # Reuse upstream Subset B reordering and 2D -> (x,y,0) interpolation.
        ds_one = Dataset.__new__(Dataset)
        ds_one.data_infos, ds_one.split = [row], "val"
        result = next(iter(ds_one.format_results([pred])["results"].values()))["predictions"]
        timestamp = row["timestamp"]
        lanes = [dict(id=str(l["id"]), points=l["points"].tolist(), score=float(l["confidence"]))
                 for l in result["lane_centerline"]]
        links = result["topology_lclc"]
        edges = [dict(**{"from":lanes[a]["id"],"to":lanes[b]["id"]},score=float(links[a,b]))
                 for a,b in zip(*np.where(links >= .5))]
        save(dest / "local" / (timestamp+".json"),dict(version=1,source="toponet",scene=scene,
            timestamp=timestamp,axes="ego_xyz_m",pose=row["pose"],lanes=lanes,edges=edges,
            z_assumed=True,ms=ms,peak_bytes=torch.cuda.max_memory_allocated(),input_shape=input_shape))
        np.savez_compressed(str(dest / "local" / (timestamp+".npz")),lclc=links,
            lcte=result["topology_lcte"],traffic_points=np.asarray([x["points"] for x in result["traffic_element"]]),
            attributes=[x["attribute"] for x in result["traffic_element"]],
            scores=[x["confidence"] for x in result["traffic_element"]])
        print(timestamp, input_shape,round(ms,1),"ms",torch.cuda.max_memory_allocated(),"bytes",flush=True)


if __name__ == "__main__":
    run(*sys.argv[1:])

