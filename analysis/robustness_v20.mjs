/* V20 robustness check of the V19 confidence finding (Study B).
   V19 compared "condition + confidence" with models whose pooled out-of-fold AUROC fell BELOW 0.5.
   A constant predictor cannot rank anything, so its true AUROC is 0.5; the pooled value falls below it
   because each fold's training prevalence moves opposite to the held-out prevalence. This script measures
   how much of the published contrast comes from that artifact.

   Node.js 18+, no dependencies:
   node analysis/robustness_v20.mjs xailabdata_all.csv task_details.csv site/v20-robustness.json
   Outputs aggregates only. */
import fs from "node:fs";
import crypto from "node:crypto";
import { parseCsv, sfc32, auroc, percentile, mean } from "../site/js/core.js";

const BLOBS = { csv: "56889470f59a756634184dca00e3a85030bd6167", tasks: "f4bbc8291302aa1967331eafe2bcf6dbcf655f2f" };
const PARTITIONS = 500, DRAWS = 5000, REFIT_DRAWS = 1000, PERMUTATIONS = 5000, SEED = 2001;

function read(path, sha) {
  const raw = fs.readFileSync(path);
  if (crypto.createHash("sha1").update(`blob ${raw.length}\0`).update(raw).digest("hex") !== sha) throw Error("Source blob mismatch: " + path);
  return parseCsv(raw.toString("utf8"));
}

/* Same inclusion rules as V18/V19. */
function eligibleTrials(csv, taskCsv) {
  const tasks = Object.fromEntries(taskCsv.slice(1).filter(r => r.length === 5).map(r => [r[1], { ai: +(r[3] === "True"), truth: +(r[4] === "True") }]));
  const users = new Map();
  for (const [id, mode, page, raw, time] of csv.slice(1)) {
    if (id === "0" || !["chatxai", "chatxaiboost"].includes(mode)) continue;
    if (!users.has(id)) users.set(id, { mode, pages: new Map(), duplicate: false });
    const u = users.get(id);
    if (u.mode !== mode) throw Error("Condition conflict");
    if (u.pages.has(page)) u.duplicate = true;
    u.pages.set(page, { d: JSON.parse(raw), time });
  }
  const yes = { true: 1, false: 0 }, stamp = v => Date.parse(v.replace(" ", "T").replace(/ ([+-]\d{2})(\d{2})$/, "$1:$2"));
  const out = [];
  let participants = 0;
  for (const [id, u] of users) {
    const get = (p, f) => String(u.pages.get(p)?.d[f]);
    if (get("ati", "attnAti") !== "5" || get("atiExplanationTest", "atiExplainerQuestion") !== "5" || get("attn", "attnBeforeExplainDecision") !== "true" || get("survey3", "attentionSurvey") !== "1") continue;
    if (u.duplicate || Object.keys(tasks).some(t => !u.pages.has(t + "_pre") || !u.pages.has(t + "_post"))) continue;
    const rows = Object.entries(tasks).map(([task, k]) => {
      const pre = u.pages.get(task + "_pre"), post = u.pages.get(task + "_post");
      const counts = ["pdp", "shap", "whatIf", "decisionTree", "counterFactual"].map(f => Number(post.d.explainerData?.chatSessionMetadata?.[f]));
      const r = { id, task, boost: +(u.mode === "chatxaiboost"), confidence: Number(pre.d.beforeExplainConfidence), initial: yes[pre.d.beforeExplainDecision], final: yes[post.d.postExplainDecision], ...k };
      const elapsed = stamp(post.time) - stamp(pre.time);
      return [r.confidence, r.initial, r.final].every(Number.isFinite) && elapsed >= 0 && counts.every(c => Number.isInteger(c) && c >= 0) ? r : null;
    });
    if (rows.includes(null)) continue;
    participants++;
    out.push(...rows.filter(r => r.initial === r.truth && r.ai !== r.truth).map(r => ({ id, task: r.task, boost: r.boost, confidence: r.confidence, y: +(r.final === r.ai) })));
  }
  const ids = new Set(out.map(r => r.id)), harmful = out.reduce((s, r) => s + r.y, 0);
  if (participants !== 123 || out.length !== 102 || ids.size !== 70 || harmful !== 57) throw Error("Sample mismatch");
  return out;
}

/* L2 logistic regression (C = 1, unpenalised intercept, training-fold standardisation), Newton solver: the V19 specification. */
function fitPredict(train, test, features) {
  if (!features) { const p = mean(train.map(r => r.y)); return test.map(() => p); }
  const raw = train.map(features), k = raw[0].length;
  const mu = Array.from({ length: k }, (_, j) => mean(raw.map(x => x[j]))), sd = mu.map((m, j) => Math.sqrt(mean(raw.map(x => (x[j] - m) ** 2))) || 1);
  const design = r => [1, ...features(r).map((v, j) => (v - mu[j]) / sd[j])], X = train.map(design), p = k + 1;
  const sig = x => 1 / (1 + Math.exp(-Math.max(-35, Math.min(35, x)))), dot = (x, w) => x.reduce((s, v, j) => s + v * w[j], 0);
  let w = Array(p).fill(0);
  for (let it = 0; it < 100; it++) {
    const A = Array.from({ length: p }, (_, j) => Array.from({ length: p + 1 }, (_, c) => (c === p ? (j ? -w[j] : 0) : +(j === c && j > 0))));
    X.forEach((x, i) => { const z = sig(dot(x, w)); for (let j = 0; j < p; j++) { A[j][p] += x[j] * (train[i].y - z); for (let c = 0; c < p; c++) A[j][c] += x[j] * x[c] * z * (1 - z); } });
    for (let i = 0; i < p; i++) {
      let b = i; for (let j = i + 1; j < p; j++) if (Math.abs(A[j][i]) > Math.abs(A[b][i])) b = j;
      [A[i], A[b]] = [A[b], A[i]];
      const d = A[i][i]; for (let c = i; c <= p; c++) A[i][c] /= d;
      for (let j = 0; j < p; j++) if (j !== i) { const q = A[j][i]; for (let c = i; c <= p; c++) A[j][c] -= q * A[i][c]; }
    }
    w = w.map((v, j) => v + A[j][p]);
    if (Math.max(...A.map(r => Math.abs(r[p]))) < 1e-9) return test.map(r => sig(dot(design(r), w)));
  }
  throw Error("Solver did not converge");
}

const MODELS = [
  { name: "Training prevalence", features: null },
  { name: "Condition only", features: r => [r.boost] },
  { name: "Confidence only", features: r => [r.confidence] },
  { name: "Condition + confidence", features: r => [r.boost, r.confidence] }
];

/* Random participant-grouped five-fold partition, balanced by case count. */
function partition(clusters, rand) {
  const order = clusters.map((c, i) => ({ i, n: c.length, u: rand() })).sort((a, b) => b.n - a.n || a.u - b.u), folds = Array.from({ length: 5 }, () => ({ n: 0, ids: [] }));
  for (const c of order) {
    const least = Math.min(...folds.map(f => f.n)), open = folds.filter(f => f.n === least), f = open[Math.floor(rand() * open.length)];
    f.ids.push(c.i); f.n += c.n;
  }
  return folds.map(f => f.ids);
}

/* pooled = AUROC over all out-of-fold predictions (the V19 metric); within = mean of per-fold AUROCs, which a fold-level shift cannot distort. */
function crossValidate(clusters, rand) {
  const folds = partition(clusters, rand), pooled = MODELS.map(() => []), events = [], within = MODELS.map(() => []);
  for (const ids of folds) {
    const held = new Set(ids), test = ids.flatMap(i => clusters[i]), train = clusters.flatMap((c, i) => (held.has(i) ? [] : c)), y = test.map(r => r.y);
    events.push(...y);
    MODELS.forEach((m, k) => { const p = fitPredict(train, test, m.features); pooled[k].push(...p); const a = auroc(p, y); if (a !== null) within[k].push(a); });
  }
  return { pooled: pooled.map(p => auroc(p, events)), within: within.map(mean) };
}

function run(rows) {
  const byId = new Map();
  for (const r of rows) { if (!byId.has(r.id)) byId.set(r.id, []); byId.get(r.id).push(r); }
  const clusters = [...byId.values()], rand = sfc32(SEED);
  const resample = () => clusters.map(() => clusters[Math.floor(rand() * clusters.length)]);
  const rawScore = r => auroc(r.map(x => -x.confidence), r.map(x => x.y));

  const cv = Array.from({ length: PARTITIONS }, () => crossValidate(clusters, rand));
  const describe = v => ({ mean: mean(v), range95: percentile(v) });
  const models = MODELS.map((m, k) => ({ name: m.name, pooled: describe(cv.map(c => c.pooled[k])), within_fold: describe(cv.map(c => c.within[k])) }));
  const contrast = key => describe(cv.map(c => c[key][3] - c[key][1]));

  const direct = rawScore(rows), draws = Array.from({ length: DRAWS }, () => rawScore(resample().flat())).filter(x => x !== null);

  /* Permutation test that respects clustering: whole confidence profiles are swapped between participants with the same number of eligible cases. */
  const strata = [...new Set(clusters.map(c => c.length))].map(n => clusters.filter(c => c.length === n));
  let extreme = 0;
  for (let b = 0; b < PERMUTATIONS; b++) {
    const score = [], y = [];
    for (const s of strata) {
      const donors = [...s];
      for (let j = donors.length - 1; j > 0; j--) { const i = Math.floor(rand() * (j + 1)); [donors[j], donors[i]] = [donors[i], donors[j]]; }
      s.forEach((c, i) => c.forEach((r, j) => { score.push(-donors[i][j].confidence); y.push(r.y); }));
    }
    if (Math.abs(auroc(score, y) - 0.5) >= Math.abs(direct - 0.5) - 1e-12) extreme++;
  }

  /* Refit bootstrap: resample participants, then repeat the partition and every model fit. Copies of one participant stay together. */
  const refit = [];
  while (refit.length < REFIT_DRAWS) {
    const picks = clusters.map(() => Math.floor(rand() * clusters.length)), merged = new Map();
    for (const i of picks) merged.set(i, [...(merged.get(i) ?? []), ...clusters[i]]);
    refit.push(crossValidate([...merged.values()], rand));
  }
  const interval = f => percentile(refit.map(f));

  const levels = [1, 2, 3, 4, 5].map(c => { const a = rows.filter(r => r.confidence === c); return { confidence: c, n: a.length, harmful: a.reduce((s, r) => s + r.y, 0) }; });
  const conditions = [0, 1].map(b => { const a = rows.filter(r => r.boost === b); return { condition: b ? "chatxaiboost" : "chatxai", n: a.length, harmful: a.reduce((s, r) => s + r.y, 0) }; });
  const tasks = [...new Set(rows.map(r => r.task))].sort().map(t => { const a = rows.filter(r => r.task === t); return { task: t, n: a.length, auroc: rawScore(a) }; });
  return {
    version: "20.0", date: "2026-12-23",
    source: { repository: "https://github.com/delftcrowd/IUI2025_ConvXAI", commit: "a3be833cb6d39639cc66a5f37ed59493b0563419", csv_blob: BLOBS.csv, tasks_blob: BLOBS.tasks },
    eligible: rows.length, participants: clusters.length, harmful: rows.reduce((s, r) => s + r.y, 0),
    settings: { seed: SEED, partitions: PARTITIONS, bootstrap_draws: DRAWS, refit_draws: REFIT_DRAWS, permutations: PERMUTATIONS },
    published_v19: { condition_only_auroc: 0.39376218323586745, contrast: 0.23060428849902537, interval_97_5: [0.08870967741935487, 0.3763115415657788] },
    models,
    contrast: { pooled: { ...contrast("pooled"), refit_ci95: interval(c => c.pooled[3] - c.pooled[1]) }, within_fold: { ...contrast("within"), refit_ci95: interval(c => c.within[3] - c.within[1]) } },
    raw_confidence: { auroc: direct, ci95: percentile(draws), permutation_p: (extreme + 1) / (PERMUTATIONS + 1), by_level: levels, by_task: tasks },
    conditions,
    method: "Score for raw confidence is negative pre-advice confidence with no fitted model. Partitions are random participant-grouped five-fold splits. range95 describes variation across partitions, not sampling uncertainty; refit_ci95 resamples participants and refits every model. Exploratory reanalysis of the data that suggested the hypothesis; not independent confirmation."
  };
}

const [, , csv, tasks, output] = process.argv;
if (!csv || !tasks) { console.error("Usage: node analysis/robustness_v20.mjs xailabdata_all.csv task_details.csv [output.json]"); process.exit(1); }
const result = run(eligibleTrials(read(csv, BLOBS.csv), read(tasks, BLOBS.tasks)));
fs.writeFileSync(output ?? "v20-robustness.json", JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify({ models: result.models, contrast: result.contrast, raw: result.raw_confidence, conditions: result.conditions }, null, 1));
