from fusion import fuse
import pytest


def frame(n,lines):
    return dict(timestamp=str(n),pose=dict(rotation=[[1,0,0],[0,1,0],[0,0,1]],translation=[n,0,0]),
                source="toponet",axes="ego_xyz_m",lanes=[
                dict(id=f"{n}-{i}",points=[[a,y,0],[b,z,0]],score=.9)
                for i,(a,y,b,z) in enumerate(lines)], edges=[])


def test_motion_and_reversed_lane():
    a = frame(0,[(0,0,10,0),(0,3,10,3)])
    b = frame(3,[(0,3,10,3),(0,0,10,0),(10,0,0,0)])
    g = fuse([a,b])
    assert len(g["lanes"])==3
    assert [x["observations"] for x in g["lanes"]]==[2,2,1]
    assert g["lanes"][0]["points"][-1][0]==13


def test_branch_and_edges():
    a = frame(0,[(0,0,10,0),(10,0,17,4),(10,0,17,0)])
    a["edges"]=[{"from":"0-0","to":"0-1","score":.96}]
    g = fuse([a,frame(1,[(9,0,16,4),(9,0,16,0)])])
    assert len(g["lanes"])==3 and len(g["edges"])==1
    assert g["edges"][0]["from"]=="lane-0"


def test_reject_markings():
    with pytest.raises(ValueError):
        fuse([dict(frame(0,[]),source="opencv")])

