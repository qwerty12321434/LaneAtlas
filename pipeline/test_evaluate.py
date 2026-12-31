from evaluate import score


def test_known_offset():
    left=[{"points":[[0,0,0],[7,0,0]]}]
    right=[{"points":[[0,2,0],[7,2,0]]}]
    assert score(left,right)==dict(rmse=2,chamfer=2,coverage=0,excess=1)
    assert score([],left)["coverage"]==0
    assert score(left,left)["coverage"]==1
    assert score([],[])["rmse"] is None

