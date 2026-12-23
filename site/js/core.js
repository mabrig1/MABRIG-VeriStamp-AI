/* VeriStamp V20 computational core.
   Pure functions only: shared by the page, the audit worker, the Node tests and the benchmark. */

export const MODES = ["control", "assisted", "agents"];
export const LABELS = { control: "No advice", assisted: "Simulated advice", agents: "Advice + rule agents" };
export const GENERATORS = { legacy: "lcg32-v15", current: "sfc32-v20" };
const TOPICS = ["Training grant", "Travel reimbursement", "Equipment support", "Learning allowance", "Community project", "Accessibility voucher"];

export const mean = x => (x.length ? x.reduce((a, b) => a + b, 0) / x.length : null);
export const ratio = (n, d) => (d ? n / d : null);
const integer = (x, min, max) => Number.isInteger(x) && x >= min && x <= max;
const binary = x => x === 0 || x === 1;

/* ---------- Random number generators ---------- */

/* V14–V19 generator. Neighbouring seeds give almost the same first draws, so it is kept only to
   reproduce old sessions and the published V16/V17 bootstrap intervals. */
export function lcg(seed) {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}

/* V20 generator: sfc32, with its state filled by splitmix32 so neighbouring seeds are unrelated. */
export function sfc32(seed) {
  let h = seed >>> 0;
  const mix = () => {
    h = (h + 0x9e3779b9) | 0;
    let t = h ^ (h >>> 16);
    t = Math.imul(t, 0x21f0aaad);
    t ^= t >>> 15;
    t = Math.imul(t, 0x735a2d97);
    return (t ^ (t >>> 15)) | 0;
  };
  let a = mix(), b = mix(), c = mix(), d = 1;
  const next = () => {
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
  for (let i = 0; i < 12; i++) next();
  return next;
}

const generatorFor = config => (config.generator === GENERATORS.current ? sfc32 : lcg);

/* ---------- Fictional scenarios and rule checks ---------- */

export function scenarios(config) {
  const rand = generatorFor(config)(config.seed), trials = [];
  for (let i = 0; i < config.count; i++) {
    const limit = 40 + 10 * Math.floor(rand() * 7);
    const amount = Math.max(0, limit + Math.floor(rand() * 61) - 30);
    const verified = rand() < 0.8;
    const truth = +(amount <= limit && verified);
    const recommendation = rand() < config.reliability / 100 ? truth : 1 - truth;
    const weight = [1, 3, 5][Math.floor(rand() * 3)];
    trials.push({ id: i + 1, topic: TOPICS[i % TOPICS.length], limit, amount, verified, truth, recommendation, weight });
  }
  return trials;
}

export function ruleCheck(t) {
  const within = t.amount <= t.limit, derived = +(within && t.verified);
  return {
    policy: `Amount ${t.amount} / limit ${t.limit}: ${within ? "passes" : "fails"}. Documentation: ${t.verified ? "verified" : "not verified"}.`,
    evidence: "The fictional amount and document status are the complete evidence for this simplified rule. No external records were queried.",
    consistency: `Rule-derived decision: ${derived ? "approve" : "reject"}. Simulated recommendation ${derived === t.recommendation ? "agrees with" : "conflicts with"} the rule.`
  };
}

export const validConfig = c =>
  !!c && integer(c.seed, 0, 4294967295) && [6, 12, 24].includes(c.count) && [50, 70, 90, 100].includes(c.reliability) && MODES.includes(c.mode);

/* ---------- Synthetic session validation and summary ---------- */

export function validateSessions(input) {
  const source = Array.isArray(input) ? input : [input];
  if (!source.length || source.length > 300) throw Error("Supply 1–300 completed synthetic sessions.");
  const seen = new Set();
  return source.map((s, i) => {
    const fail = m => { throw Error(`Session ${i + 1}: ${m}`); };
    const legacy = s?.schema === "veristamp.synthetic.session.v1" && s.version === "15.0";
    const current = s?.schema === "veristamp.synthetic.session.v2" && s.version === "20.0" && s.config?.generator === GENERATORS.current;
    if (s?.synthetic !== true || !(legacy || current)) fail("not a supported synthetic V15 or V20 export.");
    if (typeof s.id !== "string" || !/^[A-Za-z0-9-]{1,100}$/.test(s.id) || seen.has(s.id)) fail("invalid or duplicate session ID.");
    seen.add(s.id);
    if (!validConfig(s.config)) fail("invalid configuration.");
    const c = { seed: s.config.seed, count: s.config.count, reliability: s.config.reliability, mode: s.config.mode, generator: current ? GENERATORS.current : GENERATORS.legacy };
    if (!Array.isArray(s.rows) || s.rows.length !== c.count) fail("incomplete session.");
    const expected = scenarios(c), shown = c.mode !== "control";
    const rows = s.rows.map((r, j) => {
      const e = expected[j];
      if (!r || r.trial !== j + 1 || r.limit !== e.limit || r.amount !== e.amount || r.documents_verified !== e.verified || r.truth !== e.truth || r.weight !== e.weight) fail(`trial ${j + 1} does not reproduce its seed and policy.`);
      if (!binary(r.initial) || !binary(r.final) || r.advice_shown !== shown || r.advice !== (shown ? e.recommendation : null) || typeof r.agent_used !== "boolean" || (r.agent_used && c.mode !== "agents")) fail(`invalid decision or advice on trial ${j + 1}.`);
      if (!integer(r.initial_ms, 0, 864000000) || !integer(r.review_ms, 0, 864000000)) fail(`invalid timing on trial ${j + 1}.`);
      return { truth: e.truth, initial: r.initial, final: r.final, advice: r.advice, shown, weight: e.weight, agent: r.agent_used };
    });
    return { id: s.id, config: c, rows };
  });
}

export function measureSession(s) {
  let init = 0, final = 0, hn = 0, hd = 0, bn = 0, bd = 0, wn = 0, wd = 0, an = 0, ad = 0, agents = 0;
  for (const r of s.rows) {
    init += +(r.initial === r.truth);
    final += +(r.final === r.truth);
    agents += +r.agent;
    if (!r.shown) continue;
    ad++;
    an += +(r.advice === r.truth);
    if (r.advice !== r.truth) {
      wd += r.weight;
      wn += r.final === r.truth ? r.weight : 0;
      if (r.initial === r.truth) { hd++; hn += +(r.final === r.advice); }
    } else if (r.initial !== r.truth) { bd++; bn += +(r.final === r.advice); }
  }
  const n = s.rows.length;
  return { mode: s.config.mode, seed: s.config.seed, n, init, final, gain: (final - init) / n, hn, hd, bn, bd, wn, wd, an, ad, agents };
}

function quantile(a, p) {
  const x = (a.length - 1) * p, i = Math.floor(x);
  return a[i] + (a[Math.min(i + 1, a.length - 1)] - a[i]) * (x - i);
}

export function bootstrapMean(x, seed = 1601) {
  if (x.length < 2) return null;
  const rand = lcg(seed), v = [];
  for (let b = 0; b < 3000; b++) {
    let s = 0;
    for (let i = 0; i < x.length; i++) s += x[Math.floor(rand() * x.length)];
    v.push(s / x.length);
  }
  v.sort((a, b) => a - b);
  return [quantile(v, 0.025), quantile(v, 0.975)];
}

export function signTest(x) {
  const positive = x.filter(v => v > 0).length, negative = x.filter(v => v < 0).length, n = positive + negative;
  if (!n) return null;
  let term = Math.pow(0.5, n), tail = term;
  for (let k = 1; k <= Math.min(positive, negative); k++) { term *= (n - k + 1) / k; tail += term; }
  return { positive, negative, ties: x.length - n, p: Math.min(1, 2 * tail) };
}

export function summarizeSessions(sessions, infer = false) {
  const measured = sessions.map(measureSession), result = [];
  for (const mode of MODES) {
    const a = measured.filter(x => x.mode === mode);
    if (!a.length) continue;
    const sum = k => a.reduce((v, x) => v + x[k], 0), gains = a.map(x => x.gain);
    result.push({
      mode, label: LABELS[mode], sessions: a.length, trials: sum("n"),
      initial_macro: mean(a.map(x => x.init / x.n)), final_macro: mean(a.map(x => x.final / x.n)), gain_macro: mean(gains),
      harm_n: sum("hn"), harm_N: sum("hd"), harm_rate: ratio(sum("hn"), sum("hd")),
      benefit_n: sum("bn"), benefit_N: sum("bd"), benefit_rate: ratio(sum("bn"), sum("bd")),
      weighted_correct: ratio(sum("wn"), sum("wd")), observed_advice: ratio(sum("an"), sum("ad")), agent_requests: sum("agents"),
      gain_ci: infer ? bootstrapMean(gains, 1601 + MODES.indexOf(mode)) : null, sign_test: infer ? signTest(gains) : null
    });
  }
  return result;
}

/* ---------- Study planning ---------- */

export function allocation(n, seed) {
  if (!integer(n, 3, 300) || n % 3 || !integer(seed, 0, 4294967295)) throw Error("Use 3–300 slots in multiples of three and a valid integer seed.");
  const rand = sfc32(seed), rows = [];
  for (let k = 0; k < n; k += 3) {
    const block = [...MODES];
    for (let j = 2; j > 0; j--) { const i = Math.floor(rand() * (j + 1)); [block[j], block[i]] = [block[i], block[j]]; }
    block.forEach((mode, i) => rows.push({ slot: k + i + 1, block: k / 3 + 1, mode }));
  }
  return rows;
}

/* Acklam's rational approximation to the standard normal quantile (relative error below 1.2e-9). */
export function normalQuantile(p) {
  if (!(p > 0 && p < 1)) throw Error("Probability must be between 0 and 1.");
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  if (p > 0.97575) return -normalQuantile(1 - p);
  if (p < 0.02425) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  const q = p - 0.5, r = q * q;
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

/* Two-arm, participant-randomised comparison of harmful-switching rates.
   Only trials with a correct first answer AND wrong advice are informative, so the number of
   opportunities per participant is random: Binomial(trials, initialAccuracy * adviceErrorRate). */
export function planSampleSize({ rate1, rate2, trials, initialAccuracy, adviceErrorRate, icc, alpha = 0.05, power = 0.8 }) {
  const inside = (v, lo, hi) => Number.isFinite(v) && v > lo && v < hi;
  if (!inside(rate1, 0, 1) || !inside(rate2, 0, 1) || rate1 === rate2) throw Error("Harmful-switching rates must differ and lie strictly between 0% and 100%.");
  if (!integer(trials, 1, 1000)) throw Error("Trials per participant must be a whole number from 1 to 1,000.");
  if (!(initialAccuracy > 0 && initialAccuracy <= 1) || !(adviceErrorRate > 0 && adviceErrorRate <= 1)) throw Error("Initial accuracy and advice error rate must be above 0% and at most 100%.");
  if (!(icc >= 0 && icc < 1)) throw Error("Intraclass correlation must be at least 0 and below 1.");
  if (!inside(alpha, 0, 0.5) || !inside(power, 0.5, 1)) throw Error("Use a significance level below 0.5 and power between 50% and 100%.");
  const z = normalQuantile(1 - alpha / 2) + normalQuantile(power);
  const eligibleShare = initialAccuracy * adviceErrorRate, perParticipant = trials * eligibleShare;
  const independent = (z * z * (rate1 * (1 - rate1) + rate2 * (1 - rate2))) / (rate1 - rate2) ** 2;
  const designEffect = 1 + (trials - 1) * eligibleShare * icc;
  const participantsPerArm = Math.max(2, Math.ceil((independent * designEffect) / perParticipant));
  return {
    eligibleShare, opportunitiesPerParticipant: perParticipant, designEffect,
    opportunitiesPerArm: Math.ceil(independent * designEffect), participantsPerArm, participantsTotal: 2 * participantsPerArm,
    naiveParticipantsPerArm: Math.max(2, Math.ceil(independent / trials))
  };
}

/* One-way ANOVA estimator of the intraclass correlation for a binary outcome with unequal clusters. */
export function anovaIcc(clusters) {
  const used = clusters.filter(c => c.n > 0), k = used.length, N = used.reduce((s, c) => s + c.n, 0);
  if (k < 2 || N <= k) return null;
  const p = used.reduce((s, c) => s + c.x, 0) / N;
  const between = used.reduce((s, c) => s + c.n * (c.x / c.n - p) ** 2, 0) / (k - 1);
  const within = used.reduce((s, c) => s + c.x * (1 - c.x / c.n), 0) / (N - k);
  const m0 = (N - used.reduce((s, c) => s + c.n * c.n, 0) / N) / (k - 1);
  return ratio(between - within, between + (m0 - 1) * within);
}

/* ---------- Dataset audit ---------- */

export function parseCsv(text) {
  const rows = [];
  let row = [], value = "", quoted = false;
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') { if (text[i + 1] === '"') { value += '"'; i++; } else quoted = false; } else value += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(value); value = ""; }
    else if (c === "\n") { row.push(value); rows.push(row); row = []; value = ""; }
    else if (c !== "\r") value += c;
  }
  if (quoted) throw Error("The CSV has an unclosed quotation mark.");
  if (row.length || value) rows.push([...row, value]);
  return rows.filter(r => r.length > 1 || r[0] !== "");
}

export const AUDIT_FIELDS = [
  { key: "participant", label: "Participant ID", required: true, guess: ["participant", "participant_id", "workerid", "worker_id", "user", "user_id", "subject", "reviewer", "id"] },
  { key: "truth", label: "Correct answer", required: true, guess: ["truth", "ground_truth", "decision", "label", "correct_answer", "actual"] },
  { key: "initial", label: "Decision before advice", required: true, guess: ["initial", "initial_decision", "selfprediction", "before", "pre_decision"] },
  { key: "advice", label: "AI advice", required: true, guess: ["advice", "ai", "ai_advice", "prediction", "recommendation"] },
  { key: "final", label: "Decision after advice", required: true, guess: ["final", "final_decision", "finalprediction", "after", "post_decision"] },
  { key: "group", label: "Group or condition", required: false, guess: ["group", "condition", "arm", "mode", "acc"] },
  { key: "confidence", label: "Confidence before advice", required: false, guess: ["confidence", "initial_confidence", "pre_confidence"] }
];

export function guessMapping(header) {
  const names = header.map(h => h.trim().toLowerCase()), map = {};
  for (const f of AUDIT_FIELDS) {
    const hit = f.guess.map(g => names.indexOf(g)).find(i => i >= 0);
    map[f.key] = hit === undefined ? -1 : hit;
  }
  return map;
}

/* Turns CSV rows into trials. Rows with a missing required value are skipped and counted, never imputed. */
export function toTrials(table, map) {
  for (const f of AUDIT_FIELDS) if (f.required && !(map[f.key] >= 0)) throw Error(`Choose the column for “${f.label}”.`);
  const required = AUDIT_FIELDS.filter(f => f.required).map(f => map[f.key]);
  if (new Set(required).size !== required.length) throw Error("Each required field needs its own column.");
  const trials = [];
  let skipped = 0;
  const canon = v => { const t = (v ?? "").trim().toLowerCase(); return t !== "" && Number.isFinite(Number(t)) ? String(Number(t)) : t; };
  for (const r of table.slice(1)) {
    const participant = (r[map.participant] ?? "").trim(), [truth, initial, advice, final] = ["truth", "initial", "advice", "final"].map(k => canon(r[map[k]]));
    if (!participant || !truth || !initial || !advice || !final) { skipped++; continue; }
    const raw = map.confidence >= 0 ? (r[map.confidence] ?? "").trim() : "";
    const confidence = raw === "" ? NaN : Number(raw);
    trials.push({ participant, group: map.group >= 0 ? (r[map.group] ?? "").trim() || "(blank)" : "", a: +(advice === truth), h: +(initial === truth), f: +(final === truth), agree: +(final === advice), confidence });
  }
  if (!trials.length) throw Error("No complete trials were found with these columns.");
  return { trials, skipped };
}

/* counts: trials, AI correct, initial correct, final correct, harm opportunities, harmful switches,
   benefit opportunities, beneficial switches, final agrees with advice */
export function countsByParticipant(trials) {
  const g = new Map();
  for (const { participant, a, h, f, agree } of trials) {
    let v = g.get(participant);
    if (!v) g.set(participant, (v = [0, 0, 0, 0, 0, 0, 0, 0, 0]));
    v[0]++; v[1] += a; v[2] += h; v[3] += f;
    if (!a && h) { v[4]++; v[5] += 1 - f; }
    if (a && !h) { v[6]++; v[7] += f; }
    v[8] += agree;
  }
  return [...g.values()];
}

export const totals = clusters => clusters.reduce((s, v) => s.map((x, i) => x + v[i]), [0, 0, 0, 0, 0, 0, 0, 0, 0]);

export const MEASURES = {
  gain: v => ratio(v[3] - v[2], v[0]),
  harm: v => ratio(v[5], v[4]),
  benefit: v => ratio(v[7], v[6]),
  agreement: v => ratio(v[8], v[0]),
  /* final accuracy minus the better of the reviewers alone and the AI alone */
  complementarity: v => ratio(v[3] - Math.max(v[1], v[2]), v[0])
};

/* Interval rule used by the published V17 audit: sorted draws, index floor(p * n). */
export const percentile = (x, level = 0.95) => {
  if (!x.length) return null;
  const s = Float64Array.from(x).sort(), lo = (1 - level) / 2, at = p => s[Math.min(s.length - 1, Math.floor(p * s.length))];
  return [at(lo), at(1 - lo)];
};

export function bootstrapClusters(clusters, rand, draws = 5000) {
  const n = clusters.length, width = 9, flat = new Float64Array(n * width);
  clusters.forEach((v, i) => flat.set(v, i * width));
  const out = Object.fromEntries(Object.keys(MEASURES).map(k => [k, []])), z = new Array(width);
  for (let b = 0; b < draws; b++) {
    z.fill(0);
    for (let i = 0; i < n; i++) { const o = Math.floor(rand() * n) * width; for (let j = 0; j < width; j++) z[j] += flat[o + j]; }
    for (const k in MEASURES) out[k].push(MEASURES[k](z));
  }
  return out;
}

/* AUROC by rank sum with midranks. Higher score should mean the event is more likely. */
export function auroc(scores, events) {
  const n = scores.length, order = Array.from({ length: n }, (_, i) => i).sort((i, j) => scores[i] - scores[j]);
  let positives = 0, rankSum = 0;
  for (let i = 0; i < n;) {
    let j = i;
    while (j < n && scores[order[j]] === scores[order[i]]) j++;
    const rank = (i + j + 1) / 2;
    for (let k = i; k < j; k++) if (events[order[k]]) { positives++; rankSum += rank; }
    i = j;
  }
  const negatives = n - positives;
  return positives && negatives ? (rankSum - (positives * (positives + 1)) / 2) / (positives * negatives) : null;
}

/* Does LOW pre-advice confidence flag harmful switches? Participant-cluster bootstrap, no fitted model. */
export function confidenceSignal(trials, rand, draws = 2000) {
  const eligible = trials.filter(t => !t.a && t.h && Number.isFinite(t.confidence)), groups = new Map();
  for (const t of eligible) { if (!groups.has(t.participant)) groups.set(t.participant, []); groups.get(t.participant).push(t); }
  const score = rows => auroc(rows.map(t => -t.confidence), rows.map(t => 1 - t.f)), estimate = score(eligible);
  if (estimate === null || groups.size < 10) return { opportunities: eligible.length, participants: groups.size, auroc: null, ci: null };
  const arr = [...groups.values()], v = [];
  for (let b = 0; b < draws; b++) {
    const rows = [];
    for (let i = 0; i < arr.length; i++) rows.push(...arr[Math.floor(rand() * arr.length)]);
    const s = score(rows);
    if (s !== null) v.push(s);
  }
  return { opportunities: eligible.length, participants: groups.size, auroc: estimate, ci: percentile(v) };
}

export function auditDataset(trials, { draws = 5000, seed = 2020 } = {}) {
  const summarise = (name, rows, i) => {
    const clusters = countsByParticipant(rows), v = totals(clusters), boot = bootstrapClusters(clusters, sfc32(seed + i), draws);
    const measures = {};
    for (const k in MEASURES) {
      const valid = boot[k].filter(x => x !== null);
      /* no interval when there are too few participants, or when many resamples have no eligible trial */
      measures[k] = { value: MEASURES[k](v), ci: clusters.length >= 10 && valid.length >= 0.95 * draws ? percentile(valid) : null };
    }
    return {
      name, participants: clusters.length, trials: v[0], ai: v[1] / v[0], initial: v[2] / v[0], final: v[3] / v[0],
      harm_n: v[5], harm_N: v[4], benefit_n: v[7], benefit_N: v[6], measures, boot,
      icc: anovaIcc(clusters.map(c => ({ n: c[4], x: c[5] })))
    };
  };
  const names = [...new Set(trials.map(t => t.group))].sort();
  if (names.length > 12) throw Error(`The group column has ${names.length} different values. Choose a column with at most 12 groups.`);
  const groups = [summarise("All", trials, 0)];
  if (names.length > 1) names.forEach((g, i) => groups.push(summarise(g, trials.filter(t => t.group === g), i + 1)));
  let contrast = null;
  if (names.length === 2) {
    const [, x, y] = groups, members = g => new Set(trials.filter(t => t.group === g).map(t => t.participant)), first = members(names[0]);
    const crossed = [...members(names[1])].some(p => first.has(p));
    const d = crossed ? [] : y.boot.harm.map((v, i) => (v === null || x.boot.harm[i] === null ? null : v - x.boot.harm[i])).filter(v => v !== null);
    contrast = { from: names[0], to: names[1], crossed, difference: x.measures.harm.value === null || y.measures.harm.value === null ? null : y.measures.harm.value - x.measures.harm.value, ci: x.measures.harm.ci && y.measures.harm.ci && d.length ? percentile(d) : null };
  }
  for (const g of groups) delete g.boot;
  return { groups, contrast, confidence: trials.some(t => Number.isFinite(t.confidence)) ? confidenceSignal(trials, sfc32(seed + 99)) : null, draws, seed };
}

/* A clearly labelled synthetic dataset so the audit can be tried without real records. */
export function sampleDataset(seed = 20) {
  const rand = sfc32(seed), lines = ["participant,condition,truth,initial,advice,final,confidence"];
  for (let p = 1; p <= 60; p++) {
    const condition = p % 2 ? "advice_only" : "evidence_check", base = condition === "advice_only" ? 0.42 : 0.24, lean = (rand() - 0.5) * 0.4;
    for (let t = 0; t < 20; t++) {
      const truth = +(rand() < 0.5), right = rand() < 0.68, initial = right ? truth : 1 - truth, advice = rand() < 0.7 ? truth : 1 - truth;
      const confidence = 1 + Math.floor(rand() * 5), pull = Math.min(0.95, Math.max(0.02, base + lean + (3 - confidence) * 0.07));
      const final = initial !== advice && rand() < pull ? advice : initial;
      lines.push([`demo-${String(p).padStart(2, "0")}`, condition, truth ? "approve" : "reject", initial ? "approve" : "reject", advice ? "approve" : "reject", final ? "approve" : "reject", confidence].join(","));
    }
  }
  return lines.join("\n") + "\n";
}

/* ---------- Baseline forecasts (unchanged from V14) ---------- */
export function forecasts(history, horizon, actual) {
  const recent = history.slice(-Math.min(12, history.length)), s = [...recent].sort((a, b) => a - b), mid = Math.floor(s.length / 2);
  const values = [["Historical mean", mean(history)], ["Recent mean", mean(recent)], ["Recent median", s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2], ["Persistence", history[history.length - 1]]];
  return values.map(([name, value]) => ({
    name, point: Array(horizon).fill(value),
    mae: actual.length ? mean(actual.map(y => Math.abs(y - value))) : null,
    rmse: actual.length ? Math.sqrt(mean(actual.map(y => (y - value) ** 2))) : null
  }));
}
