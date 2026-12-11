"""Reproduce descriptive Study A decision outcomes from original CSV.
No third-party records bundled. Python 3.10+, standard library only.
"""
import argparse
import base64
import csv
import hashlib
import io
import json
import urllib.request
from collections import defaultdict

SHA = "a27f9023d2dd522477c45c7f55e4439972917c9b"
URL = "https://api.github.com/repos/ZhuoranLu/Trustworthy-ML/git/blobs/" + SHA

def load(path):
    if path:
        with open(path, "rb") as f:
            raw = f.read()
    else:
        req = urllib.request.Request(URL, headers={"Accept": "application/vnd.github+json", "User-Agent": "VeriStamp-research"})
        with urllib.request.urlopen(req, timeout=60) as res:
            raw = base64.b64decode(json.load(res)["content"])
    assert hashlib.sha1(b"blob " + str(len(raw)).encode() + b"\0" + raw).hexdigest() == SHA, "Source version mismatch"
    return csv.DictReader(io.StringIO(raw.decode("utf-8-sig")))

def summarize(rows):
    groups = defaultdict(lambda: [0]*8)
    workers = set()
    for r in rows:
        y = r["decision"]
        a, h, f = (r[k] == y for k in ("prediction", "selfPrediction", "finalPrediction"))
        assert [a,h,f] == [r[k].upper()=="TRUE" for k in ("mlCorrect","selfCorrect","finalCorrect")]
        workers.add(r["workerId"])
        phase = "post" if int(r["taskId"]) >= 22 else "pre"
        for key in [("all", "all"), (r["acc"], "all"), (r["acc"], phase)]:
            vals = [1, a, h, f, not a and h, not a and h and not f, a and not h, a and not h and f]
            groups[key] = [x + int(v) for x,v in zip(groups[key], vals)]
    def ratio(n,d):
        return n/d if d else None
    result=[]
    for (group,phase),(n,ac,hc,fc,ho,hs,bo,bs) in sorted(groups.items()):
        result.append(dict(group=group,phase=phase,trials=n,ai_correct=ac,initial_correct=hc,final_correct=fc,harm_opportunities=ho,harm_switches=hs,benefit_opportunities=bo,benefit_switches=bs,hsr=ratio(hs,ho),bsr=ratio(bs,bo)))
    return {"participants":len(workers),"groups":result}

if __name__ == "__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--csv", help="Local copy of exact pinned original source")
    args=p.parse_args()
    print(json.dumps(summarize(load(args.csv)),indent=2))
