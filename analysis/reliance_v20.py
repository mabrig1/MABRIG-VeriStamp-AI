"""V20: standard reliance measures for both studies, and whether people with AI
beat the better of people alone and AI alone. Aggregate output only; no participant rows.

RSR  relative self-reliance = 1 - harmful switch rate
RAIR relative AI reliance   = beneficial switch rate
(Schemmer et al. 2023, https://doi.org/10.1145/3581641.3584066)

python analysis/reliance_v20.py --study-a expTwo.csv --study-b xailabdata_all.csv \
    --tasks task_details.csv --output site/v20-reliance.json
Requires numpy. Source files are checked against pinned git blobs.
"""
import argparse, csv, hashlib, json, math
from collections import defaultdict
from datetime import datetime
from pathlib import Path
import numpy as np

BLOBS = {"a": "a27f9023d2dd522477c45c7f55e4439972917c9b", "b": "56889470f59a756634184dca00e3a85030bd6167", "tasks": "f4bbc8291302aa1967331eafe2bcf6dbcf655f2f"}
DRAWS, SEED = 5000, 2020


def read(path, key):
    raw = Path(path).read_bytes()
    if hashlib.sha1(b"blob " + str(len(raw)).encode() + b"\0" + raw).hexdigest() != BLOBS[key]:
        raise ValueError(f"{path} is not the pinned source file")
    return raw.decode("utf-8-sig").splitlines(keepends=True)


def study_a(path):
    return [dict(id=r["workerId"], truth=r["decision"], ai=r["prediction"], initial=r["selfPrediction"], final=r["finalPrediction"]) for r in csv.DictReader(read(path, "a"))]


def study_b(path, tasks_path):
    tasks = {r[1]: (int(r[3] == "True"), int(r[4] == "True")) for r in list(csv.reader(read(tasks_path, "tasks")))[1:] if len(r) == 5}
    users = {}
    for uid, mode, page, raw, _ in list(csv.reader(read(path, "b")))[1:]:
        if uid != "0" and mode in ("chatxai", "chatxaiboost"):
            u = users.setdefault(uid, (mode, {}))
            if u[0] != mode or page in u[1]:
                raise ValueError("Condition conflict or duplicate page")
            u[1][page] = json.loads(raw)
    out = []
    for uid, (mode, p) in users.items():
        get = lambda page, field: str(p.get(page, {}).get(field))
        if (get("ati", "attnAti"), get("atiExplanationTest", "atiExplainerQuestion"), get("attn", "attnBeforeExplainDecision"), get("survey3", "attentionSurvey")) != ("5", "5", "true", "1"):
            continue
        for t, (ai, truth) in tasks.items():
            pre, post = p[t + "_pre"], p[t + "_post"]
            yn = {"true": 1, "false": 0}
            out.append(dict(id=uid, task=t, mode=mode, truth=truth, ai=ai, initial=yn[pre["beforeExplainDecision"]], final=yn[post["postExplainDecision"]], confidence=float(pre["beforeExplainConfidence"])))
    return out


def reliance(rows, rng):
    by = defaultdict(lambda: np.zeros(8))
    for r in rows:
        a, h, f = (r[k] == r["truth"] for k in ("ai", "initial", "final"))
        by[r["id"]] += [1, a, h, f, h and not a, h and not a and f, a and not h, a and not h and f]
    m = np.array(list(by.values()))
    stats = lambda v: np.array([v[..., 5] / v[..., 4], v[..., 7] / v[..., 6], v[..., 3] / v[..., 0] - v[..., 2] / v[..., 0], v[..., 3] / v[..., 0] - np.maximum(v[..., 2], v[..., 1]) / v[..., 0]])
    total = m.sum(0)
    boot = stats(np.array([m[rng.integers(len(m), size=len(m))].sum(0) for _ in range(DRAWS)]))
    est, lo, hi = stats(total), np.percentile(boot, 2.5, axis=1), np.percentile(boot, 97.5, axis=1)
    pick = lambda i: {"value": float(est[i]), "ci": [float(lo[i]), float(hi[i])]}
    n, a, h, f, so, s, ao, ar = (int(x) for x in total)
    return dict(participants=len(m), decisions=n, ai_accuracy=a / n, initial_accuracy=h / n, final_accuracy=f / n,
                rsr={**pick(0), "n": s, "N": so}, rair={**pick(1), "n": ar, "N": ao}, gain=pick(2), complementary_gain=pick(3))


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    for k in ("study-a", "study-b", "tasks"): p.add_argument("--" + k, required=True)
    p.add_argument("--output", default="reliance_v20.json"); a = p.parse_args()
    A, B = study_a(a.study_a), study_b(a.study_b, a.tasks); rng = np.random.default_rng(SEED)
    result = dict(version="20.0", computed=datetime.now().date().isoformat(), method=f"Pooled trial rates; {DRAWS} participant-cluster percentile bootstrap draws, seed {SEED}.",
                  studies=[dict(name="Study A", source="Lu & Yin 2021, Experiment 2", doi="10.1145/3411764.3445562", **reliance(A, rng)),
                           dict(name="Study B", source="He et al. 2025, conversational XAI", doi="10.4121/73c9cf9c-abbe-4efb-8dee-f35a1051e168", **reliance(B, rng))])
    Path(a.output).write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(result, indent=1))
