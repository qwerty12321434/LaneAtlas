"""Comparison only. The reference subset is identical to check_consensus."""
import numpy as np
from scipy.spatial import cKDTree
from check_consensus import reference, metrics
from fusion import sample
from prepare import ROOT, read, save


def evaluate(graph,ref):
    mapping={}
    result=metrics(graph,ref,details=mapping)
    result["incorrect"]=result["edges"]-result["correct"]
    result["wrong"]=[[e["from"],e["to"]] for e in graph["edges"]
                     if (mapping.get(e["from"]),mapping.get(e["to"])) not in ref[1]]
    # Fixed ROI of the original viewer's junction zoom, before any new fit.
    center=np.array([892.,1635.])
    def roi(points):
        p=np.vstack(points)[:,:2]
        return p[np.linalg.norm(p-center,axis=1)<=30]
    target=roi(list(ref[0].values()))
    pred=roi([sample(l["points"]) for l in graph["lanes"]])
    a=cKDTree(target).query(pred)[0]
    b=cKDTree(pred).query(target)[0]
    result["junctionChamfer"]=round(float((a.mean()+b.mean())/2),3)
    result["junctionCoverage"]=round(float(np.mean(b<=1)*100),2)
    result["gapMean"]=round(float(np.mean([e["gap"] for e in graph["edges"]])),3)
    result["unmatchedPoints"]=round(float(np.mean(a>1)*100),2)
    result["targets"]={i:list(ref[0]).index(j) for i,j in mapping.items()}
    return result,mapping


def main():
    base=ROOT/"runs/toponet/11005"
    ref=reference("11005")
    old=read(base/"consensus.json")
    new=read(base/"refined.json")
    before,x=evaluate(old,ref)
    after,y=evaluate(new,ref)
    def correct(g,lookup):
        return {(lookup.get(e["from"]),lookup.get(e["to"])) for e in g["edges"]}&ref[1]
    changes=dict(gained=len(set(y.values())-set(x.values())),lost=len(set(x.values())-set(y.values())),
                 gainedEdges=len(correct(new,y)-correct(old,x)),lostEdges=len(correct(old,x)-correct(new,y)))
    results=dict(scene="11005",gtEdges=len(ref[1]),gtLanes=len(ref[0]),baseline=before,consensus=after,changes=changes)
    results["gained"]=[i for i,j in y.items() if j not in x.values()]
    results["lost"]=[i for i,j in x.items() if j not in y.values()]
    results["preview"]=[np.round(p[:,:2],3).tolist() for p in ref[0].values()]
    print(changes,results["gained"],results["lost"])
    save(base/"comparison-v3.json",results)


if __name__=="__main__":
    main()
