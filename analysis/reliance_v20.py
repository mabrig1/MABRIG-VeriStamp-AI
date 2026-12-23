"""V20: standard reliance metrics for both studies, and a robustness check of the
Study B confidence finding. Aggregate output only; no participant rows.

RSR  relative self-reliance = 1 - harmful switch rate
RAIR relative AI reliance   = beneficial switch rate
(Schemmer et al. 2023, https://doi.org/10.1145/3581641.3584066)

python analysis/reliance_v20.py --study-a expTwo.csv --study-b xailabdata_all.csv \
    --tasks task_details.csv --output site/v20-reliance.json
Requires numpy and scikit-learn. Source files are checked against pinned git blobs.
"""
import argparse, csv, hashlib, json, math
from collections import defaultdict
from datetime import datetime
from pathlib import Path
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

BLOBS = {"a": "a27f9023d2dd522477c45c7f55e4439972917c9b", "b": "56889470f59a756634184dca00e3a85030bd6167", "tasks": "f4bbc8291302aa1967331eafe2bcf6dbcf655f2f"}
DRAWS, SPLITS, SEED = 5000, 500, 2020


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


def confidence_check(rows, rng, published):
    e = [r for r in rows if r["initial"] == r["truth"] and r["ai"] != r["truth"]]
    y = np.array([int(r["final"] == r["ai"]) for r in e]); c = np.array([r["confidence"] for r in e])
    ids = np.array([r["id"] for r in e]); users = sorted(set(ids)); index = {u: np.flatnonzero(ids == u) for u in users}
    if (len(e), len(users), int(y.sum())) != (102, 70, 57):
        raise ValueError("Study B sample mismatch")
    raw = roc_auc_score(y, -c)
    boot = []
    for _ in range(DRAWS):
        ix = np.concatenate([index[users[k]] for k in rng.integers(len(users), size=len(users))])
        if 0 < y[ix].sum() < len(ix):
            boot.append(roc_auc_score(y[ix], -c[ix]))
    cv = []
    for _ in range(SPLITS):
        pred = np.zeros(len(e))
        for fold in np.array_split(rng.permutation(len(users)), 5):
            test = np.concatenate([index[users[k]] for k in fold]); train = np.setdiff1d(np.arange(len(e)), test)
            pred[test] = make_pipeline(StandardScaler(), LogisticRegression()).fit(c[train, None], y[train]).predict_proba(c[test, None])[:, 1]
        cv.append(roc_auc_score(y, pred))
    tasks = {}
    for t in sorted({r["task"] for r in e}):
        k = np.array([r["task"] == t for r in e]); tasks[t] = {"n": int(k.sum()), "auc": float(roc_auc_score(y[k], -c[k]))}
    levels = [{"confidence": int(v), "n": int((c == v).sum()), "switched": int(y[c == v].sum())} for v in sorted(set(c))]
    q = lambda a, p: float(np.percentile(a, p))
    return dict(cases=102, participants=70, switches=57, model_free_auc={"value": float(raw), "ci": [q(boot, 2.5), q(boot, 97.5)]},
                repeated_cv={"partitions": SPLITS, "median": q(cv, 50), "range_95": [q(cv, 2.5), q(cv, 97.5)], "published_v19": published}, by_task=tasks, by_confidence=levels)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    for k in ("study-a", "study-b", "tasks"): p.add_argument("--" + k, required=True)
    p.add_argument("--output", default="reliance_v20.json"); a = p.parse_args()
    v19 = json.loads((Path(__file__).parent.parent / "site/v19-validation.json").read_text())["schemes"]["participant"]["metrics"]
    published = next(m["auc"] for m in v19 if m["name"] == "Confidence only")
    A, B = study_a(a.study_a), study_b(a.study_b, a.tasks); rng = np.random.default_rng(SEED)
    result = dict(version="20.0", computed=datetime.now().date().isoformat(), method=f"Pooled trial rates; {DRAWS} participant-cluster percentile bootstrap draws, seed {SEED}.",
                  studies=[dict(name="Study A", source="Lu & Yin 2021, Experiment 2", doi="10.1145/3411764.3445562", computed_here=True, **reliance(A, rng)),
                           dict(name="Study B", source="He et al. 2025, conversational XAI", doi="10.4121/73c9cf9c-abbe-4efb-8dee-f35a1051e168", computed_here=True, **reliance(B, rng)),
                           # Published condition values from Table 3 of the paper; participant-level data not reanalysed.
                           dict(name="Schemmer: no explanation", source="Schemmer et al. 2023, Table 3", doi="10.1145/3581641.3584066", computed_here=False, rsr={"value": .7187}, rair={"value": .2959}, initial_accuracy=.5550, final_accuracy=.5394, ai_accuracy=.5),
                           dict(name="Schemmer: with explanation", source="Schemmer et al. 2023, Table 3", doi="10.1145/3581641.3584066", computed_here=False, rsr={"value": .6945}, rair={"value": .3887}, initial_accuracy=.5385, final_accuracy=.5630, ai_accuracy=.5)],
                  confidence=confidence_check(B, rng, published))
    Path(a.output).write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(result, indent=1))
