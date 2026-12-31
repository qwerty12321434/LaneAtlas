import numpy as np
import pytest
from consensus import build


def sequence(lines, n=4):
    rows=[]
    values={}
    for i in range(n):
        lanes=[dict(id=str(j),score=.8,points=[[x-i,y,0] for x,y in line]) for j,line in enumerate(lines)]
        rows.append(dict(timestamp=str(i),source="toponet",axes="ego_xyz_m",lanes=lanes,
                         pose=dict(rotation=np.eye(3),translation=[i,0,0])))
        values[str(i)]=np.zeros((len(lines),len(lines)))
    return rows,values


def test_same_frame_duplicates_and_opposite_direction():
    a=[(0,0),(15,0)]
    rows,m=sequence([a,a,a[::-1],[(0,3),(15,3)]])
    g=build(rows,m)
    assert len(g["lanes"])==3 and not g["edges"]
    assert all(l["observations"]==4 for l in g["lanes"])
    assert not build(rows[:2],m)["lanes"]


def test_directed_votes_and_branches():
    rows,m=sequence([[(0,0),(10,0)],[(12,0),(20,4)],[(12,0),(20,-4)]])
    for t in ["0","1"]:
        m[t][0,1:]=.35
        m[t][1,0]=.9
    g=build(rows,m)
    assert len(g["lanes"])==3
    assert {(e["from"],e["to"]) for e in g["edges"]}=={("L001","L002"),("L001","L003")}
    assert all(e["frames"]==["0","1"] and not e["review"] for e in g["edges"])


def test_review_geometry_only_and_reject_bad_input():
    rows,m=sequence([[(0,0),(10,0)],[(11,0),(20,0)]])
    edge=build(rows,m)["edges"][0]
    assert edge["review"] and edge["method"]=="geometry" and not edge["frames"]
    with pytest.raises(ValueError):
        build(rows+rows,m)
    m["0"]=np.zeros((3,3))
    with pytest.raises(ValueError):
        build(rows,m)

