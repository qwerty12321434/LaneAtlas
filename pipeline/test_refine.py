import numpy as np
from consensus import Observation
from fusion import sample
from refine import recover


def obs(t,y,score):
    return Observation(str(t),0,score,sample([[0,y,0],[15,y,0]]))


def test_restore_independent_frames_only():
    core=[obs(t,0,.9) for t in range(4)]
    weak=[obs(t+4,4,.38) for t in range(3)]
    groups,n=recover(core+weak+[obs(8,8,.37)]*3)
    assert n==1 and len(groups)==2
    assert len(groups[1][1])==3
    assert np.allclose(groups[1][0][:,1],4)


def test_reject_redundant_evidence():
    core=[obs(t,0,.85) for t in range(4)]
    weak=[obs(t+4,.2,.4) for t in range(3)]
    assert len(recover(core+weak)[0])==1


from refine import consolidate, redundant, select_links


def test_directed_duplicates_and_fork():
    a=sample([[0,0,0],[20,0,0]])
    b=sample([[0,.4,0],[20,.4,0]])
    assert redundant(a,b) and not redundant(a,b[::-1])
    fork=sample([[0,0,0],[14,0,0],[20,5,0]])
    assert not redundant(a,fork)
    ids,groups=consolidate([(a,[obs(1,0,.9)]),(b,[obs(1,.4,.6)])])
    assert ids==[0] and len(groups[0][1])==1


def test_temporal_vote_and_weak_exit():
    lanes=[dict(id=x,observations=6) for x in "abc"]
    edge={"from":"a","to":"b","observations":2,"shared":2,"gap":2.,"score":.35}
    assert select_links(lanes,[edge])[0]["review"]
    assert not select_links(lanes,[dict(edge,observations=1)])
    other=dict(edge,to="c",observations=4,shared=5,score=.6)
    assert select_links(lanes,[edge,other])==[other]

from junction import fit, screen


def test_fit_preserves_reviewed_gap_and_interior():
    lines=[dict(id=i,points=sample([[x,0,0],[x+10,0,0]]).tolist())
           for i,x in enumerate([0,11,22])]
    edges=[{"from":i,"to":i+1,"gap":1.,"review":bool(i)} for i in (0,1)]
    fit(lines,edges)
    assert edges[0]["gap"]==0 and edges[0]["rawGap"]==1
    assert edges[1]["gap"]==1
    assert np.allclose(lines[0]["points"][7],[5,0,0])
    assert all(np.all(np.diff(np.asarray(l["points"])[:,0])>0) for l in lines)


def test_screen_preserves_sparse_recovery():
    lanes=[dict(id=i,points=[[0,y,0],[4,y,0]],observations=3,score=.35)
           for i,y in enumerate([0,1,2,3,4,5,6,30])]
    edges=[{"from":i,"to":i+1,"review":False} for i in range(0,6,2)]
    kept,review=screen(lanes,edges)
    assert [l["id"] for l in review]==[6] and lanes[-1] in kept
