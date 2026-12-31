from prepare import read, sensors, CAMS, DATA


def test_annotations_are_not_inputs():
    path = sorted((DATA / "val/11005/info").glob("*.json"))[12]
    row = read(path)
    before = sensors(row,"11005",path.stem)
    del row["annotation"]
    assert before == sensors(row,"11005",path.stem)
    assert list(before["sensor"]) == list(CAMS)
    assert set(before) == {"segment_id","timestamp","pose","sensor"}


def test_roundtrip():
    import numpy as np
    path = sorted((DATA / "val/11005/info").glob("*.json"))[12]
    pose = read(path)["pose"]
    r, t = np.array(pose["rotation"]), np.array(pose["translation"])
    p = np.array([5.,2.,0.])
    assert np.allclose(r.T @ (r @ p + t - t), p)

