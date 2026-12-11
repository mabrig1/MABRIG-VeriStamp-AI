"""V17 pinned Study A aggregate audit. No participant rows are exported.
Run from repo root: python analysis/audit_v17.py --output audit.json
Or add --csv /path/to/exact/source.csv. Standard library only.
"""
import argparse
import json
from collections import defaultdict
from reliance import load, SHA

def audit(rows):
    groups = defaultdict(lambda: defaultdict(lambda: [0]*8))
    workers = {}
    total = 0
    for r in rows:
        total += 1
        truth = r["decision"]
        a,h,f = (r[k]==truth for k in ("prediction","selfPrediction","finalPrediction"))
        if [a,h,f] != [r[k].upper()=="TRUE" for k in ("mlCorrect","selfCorrect","finalCorrect")]:
            raise ValueError("Correctness mismatch")
        band, worker = r["acc"], r["workerId"]
        if worker in workers and workers[worker]!=band:
            raise ValueError("Participant crosses conditions")
        workers[worker]=band
        phase="post" if int(r["taskId"])>=22 else "pre"
        for key in ("all|all",band+"|all",band+"|"+phase):
            v=groups[key][worker]
            for i,x in enumerate((1,a,h,f,not a and h,not a and h and not f,a and not h,a and not h and f)):
                v[i]+=int(x)
    if total!=13980 or len(workers)!=466:
        raise ValueError("Source dimensions changed")
    seed=1717
    def rand():
        nonlocal seed
        seed=(1664525*seed+1013904223)&0xffffffff
        return seed/4294967296
    def ci(x):
        x.sort()
        return [x[int(.025*len(x))],x[int(.975*len(x))]]
    out=[]
    for key,g in sorted(groups.items()):
        arr=list(g.values())
        v=[sum(row[i] for row in arr) for i in range(8)]
        gain=[]; harm=[]; benefit=[]
        for _ in range(5000):
            z=[0]*8
            for _ in arr:
                row=arr[int(rand()*len(arr))]
                for j in range(8): z[j]+=row[j]
            gain.append((z[3]-z[2])/z[0])
            if z[4]: harm.append(z[5]/z[4])
            if z[6]: benefit.append(z[7]/z[6])
        out.append(dict(zip(("trials","ai_correct","initial_correct","final_correct","harm_N","harm_n","benefit_N","benefit_n"),v)) | {"group":key,"participants":len(arr),"gain_ci":ci(gain),"harm_ci":ci(harm),"benefit_ci":ci(benefit)})
    return {"blob":SHA,"rows":total,"participants":len(workers),"correctness_mismatches":0,"groups":out,"bootstrap":{"resamples":5000,"seed":1717,"unit":"participant within group"}}

if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--csv");p.add_argument("--output",default="audit_v17.json");a=p.parse_args()
    result=audit(load(a.csv))
    with open(a.output,"w",encoding="utf-8") as f: json.dump(result,f,indent=2)
    print("Audit complete:",result["rows"],"trials;",result["participants"],"participants")
