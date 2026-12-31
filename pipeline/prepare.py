"""Build an allowlisted sensor manifest and separate references."""
from pathlib import Path
import json
from math import isfinite

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT.parent / "OpenLane-V2" / "subset_B"
CAMS = ("CAM_FRONT", "CAM_FRONT_RIGHT", "CAM_FRONT_LEFT",
        "CAM_BACK", "CAM_BACK_LEFT", "CAM_BACK_RIGHT")


def read(path):
    return json.loads(path.read_text(encoding="utf8"))


def save(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(value, allow_nan=False, ensure_ascii=False), encoding="utf8")
    tmp.replace(path)


def matrix(rows):
    if len(rows) != 3 or any(len(r) != 3 or not all(map(isfinite, r)) for r in rows):
        raise ValueError("Invalid 3x3 matrix")
    return rows


def transform(raw):
    t = raw["translation"]
    r = matrix(raw["rotation"])
    if len(t) != 3 or not all(map(isfinite, t)):
        raise ValueError("Invalid translation")
    for i in range(3):
        for j in range(3):
            if abs(sum(x*y for x,y in zip(r[i],r[j])) - int(i==j)) > 1e-4:
                raise ValueError("Invalid rotation")
    return dict(translation=t, rotation=r)


def sensors(row, scene, time):
    if str(row["timestamp"]) != time or str(row["segment_id"]) != scene or set(row["sensor"]) != set(CAMS):
        raise ValueError(f"Inconsistent frame {scene}/{time}")
    cameras = {}
    for key in CAMS:
        c = row["sensor"][key]
        path = Path(c["image_path"])
        if path.parent != Path("val", scene, "image", key) or not (DATA / path).is_file():
            raise ValueError(f"Missing or invalid image {path}")
        k = matrix(c["intrinsic"]["K"])
        if min(k[0][0], k[1][1]) <= 0:
            raise ValueError("Invalid focal length")
        cameras[key] = dict(image_path=path.as_posix(), extrinsic=transform(c["extrinsic"]), intrinsic=dict(K=k))
    return dict(segment_id=scene, timestamp=time, pose=transform(row["pose"]), sensor=cameras)


def prepare(scene):
    if not scene.isdigit():
        raise ValueError("Invalid scene")
    paths = sorted((DATA / "val" / scene / "info").glob("*.json"))
    if not paths:
        raise ValueError("Unknown scene")
    frames = []
    for path in paths:
        row = read(path)
        frames.append(sensors(row, scene, path.stem))
        save(ROOT / "runs/references" / scene / path.name, row["annotation"])
    if any(int(a["timestamp"]) >= int(b["timestamp"]) for a,b in zip(frames,frames[1:])):
        raise ValueError("Invalid timestamp order")
    save(ROOT / "runs/sensors" / (scene + ".json"), frames)
    return frames


if __name__ == "__main__":
    import sys
    for scene in sys.argv[1:] or ["11005"]:
        print(scene, len(prepare(scene)), "frames")

