"""V18 Study B replication. No participant-level output.
Requires numpy, pandas, scikit-learn. Run:
python analysis/audit_v18.py --csv /path/to/xailabdata_all.csv --tasks /path/to/task_details.csv
Use the original repository pinned commit a3be833cb6d39639cc66a5f37ed59493b0563419.
"""
import argparse, csv, hashlib, json, math
from collections import defaultdict
from pathlib import Path
from datetime import datetime
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.metrics import roc_auc_score, brier_score_loss

def read(path, sha):
    raw=Path(path).read_bytes()
    if hashlib.sha1(b"blob "+str(len(raw)).encode()+b"\0"+raw).hexdigest()!=sha:
        raise ValueError("Source blob mismatch: "+str(path))
    return list(csv.reader(raw.decode("utf-8").splitlines(keepends=True)))

def main(csv_path,tasks_path):
    source=read(csv_path,"56889470f59a756634184dca00e3a85030bd6167")
    tasks={r[1]:(int(r[3]=="True"),int(r[4]=="True")) for r in read(tasks_path,"f4bbc8291302aa1967331eafe2bcf6dbcf655f2f")[1:] if len(r)==5}
    users={}
    for uid,mode,page,raw,time in source[1:]:
        if uid=="0" or mode not in ("chatxai","chatxaiboost"): continue
        u=users.setdefault(uid,{"mode":mode,"pages":{},"duplicate":False})
        if u["mode"]!=mode: raise ValueError("Condition conflict")
        if page in u["pages"]: u["duplicate"]=True
        u["pages"][page]=(json.loads(raw),time)
    rows=[]; valid=0
    for uid,u in users.items():
        p=u["pages"]
        def get(page,field): return p.get(page,({},None))[0].get(field)
        if str(get("ati","attnAti"))!="5" or str(get("atiExplanationTest","atiExplainerQuestion"))!="5" or get("attn","attnBeforeExplainDecision")!="true" or str(get("survey3","attentionSurvey"))!="1": continue
        if u["duplicate"] or any(t+"_"+phase not in p for t in tasks for phase in ("pre","post")): continue
        tmp=[]
        try:
            for task,(ai,truth) in tasks.items():
                pre,pt=p[task+"_pre"]; post,qt=p[task+"_post"]
                initial={"true":1,"false":0}[pre["beforeExplainDecision"]]
                final={"true":1,"false":0}[post["postExplainDecision"]]
                def ts(x): return datetime.fromisoformat(x.strip().replace(" +","+").replace(" -","-"))
                elapsed=(ts(qt)-ts(pt)).total_seconds()
                meta=post["explainerData"]["chatSessionMetadata"]
                counts=[float(meta[k]) for k in ("pdp","shap","whatIf","decisionTree","counterFactual")]
                confidence=float(pre["beforeExplainConfidence"])
                if elapsed<0 or not math.isfinite(confidence) or any(not math.isfinite(x) or x<0 or not x.is_integer() for x in counts): raise ValueError("Invalid field")
                tmp.append(dict(id=uid,task=task,mode=u["mode"],ai=ai,truth=truth,initial=initial,final=final,elapsed=elapsed,actions=sum(counts),variety=sum(x>0 for x in counts),confidence=confidence))
        except (KeyError,ValueError,TypeError): continue
        if len(tmp)==10: valid+=1; rows.extend(tmp)
    e=[r for r in rows if r["initial"]==r["truth"] and r["ai"]!=r["truth"]]
    y=np.array([int(r["final"]==r["ai"]) for r in e]); groups=defaultdict(list)
    for i,r in enumerate(e): groups[r["id"]].append(i)
    if (valid,len(rows),len(e),len(groups),int(y.sum()))!=(123,1230,102,70,57): raise ValueError("Sample mismatch")
    folds=[[] for _ in range(5)]; loads=[0]*5
    for uid,idx in sorted(groups.items(),key=lambda kv:(len(kv[1]),kv[0]),reverse=True):
        k=loads.index(min(loads));folds[k].extend(idx);loads[k]+=len(idx)
    def time(r):return [math.log1p(r["elapsed"])]
    def activity(r):return [math.log1p(r["actions"]),r["variety"]]
    def context(r):return [int(r["task"]=="task6"),int(r["task"]=="task7"),int(r["mode"]=="chatxaiboost")]
    models=[("Time",time),("Time + explanation activity",lambda r:time(r)+activity(r)),("Context + time",lambda r:time(r)+context(r)),("Context + time + explanation activity",lambda r:time(r)+activity(r)+context(r)),("Context + time + initial confidence",lambda r:time(r)+[r["confidence"]]+context(r))]
    predictions=[]; metrics=[]
    for name,fn in models:
        X=np.array([fn(r) for r in e]); pred=np.zeros(len(e))
        for test in folds:
            train=np.setdiff1d(np.arange(len(e)),test)
            model=make_pipeline(StandardScaler(),LogisticRegression(C=1,solver="lbfgs",max_iter=2000,tol=1e-12))
            model.fit(X[train],y[train]);pred[test]=model.predict_proba(X[test])[:,1]
        predictions.append(pred)
        metrics.append({"name":name,"auc":roc_auc_score(y,pred),"brier":brier_score_loss(y,pred)})
    seed=1801
    def rand():
        nonlocal seed
        seed=(1664525*seed+1013904223)&0xffffffff
        return seed/4294967296
    pairs=[(1,0),(3,2),(4,2)]; diffs=[[] for _ in pairs]; arr=list(groups.values())
    for _ in range(3000):
        idx=[j for _ in arr for j in arr[int(rand()*len(arr))]]
        yy=y[idx]
        if len(set(yy))<2:continue
        for k,(a,b) in enumerate(pairs):diffs[k].append(roc_auc_score(yy,predictions[a][idx])-roc_auc_score(yy,predictions[b][idx]))
    contrasts=[]
    for (a,b),d in zip(pairs,diffs):
        d.sort();contrasts.append(dict(model=metrics[a]["name"],reference=metrics[b]["name"],difference=metrics[a]["auc"]-metrics[b]["auc"],ci=[d[int(.025*len(d))],d[int(.975*len(d))]]))
    return dict(participants=valid,trials=len(rows),eligible=len(e),eligible_participants=len(groups),harmful=int(y.sum()),fold_sizes=loads,metrics=metrics,contrasts=contrasts)

if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--csv",required=True);p.add_argument("--tasks",required=True);p.add_argument("--output",default="audit_v18.json");a=p.parse_args()
    result=main(a.csv,a.tasks)
    Path(a.output).write_text(json.dumps(result,indent=2),encoding="utf-8")
    print(json.dumps(result,indent=2))
