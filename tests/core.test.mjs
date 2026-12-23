import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as C from "../site/js/core.js";

const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);
const session = (config, version = "15.0") => ({
  schema: version === "15.0" ? "veristamp.synthetic.session.v1" : "veristamp.synthetic.session.v2", version, synthetic: true, id: `s-${config.seed}-${config.mode}`, config,
  rows: C.scenarios(config).map((t, j) => ({ trial: j + 1, limit: t.limit, amount: t.amount, documents_verified: t.verified, truth: t.truth, weight: t.weight, initial: 1 - t.truth, final: t.truth, advice_shown: config.mode !== "control", advice: config.mode === "control" ? null : t.recommendation, agent_used: false, initial_ms: 0, review_ms: 0 }))
});

test("V15 sessions still reproduce with the legacy generator", () => {
  const t = C.scenarios({ seed: 42, count: 6, reliability: 70 });
  assert.deepEqual(t.map(x => [x.limit, x.amount, x.recommendation]), JSON.parse(fs.readFileSync(new URL("./v15-seed42.json", import.meta.url))));
  assert.equal(C.validateSessions(session({ seed: 42, count: 6, reliability: 70, mode: "assisted" })).length, 1);
});

test("V20 sessions validate, and tampered, duplicated or mislabelled sessions are rejected", () => {
  const good = session({ seed: 7, count: 12, reliability: 90, mode: "assisted", generator: C.GENERATORS.current }, "20.0");
  assert.equal(C.validateSessions(good)[0].rows.length, 12);
  const tampered = structuredClone(good); tampered.rows[3].truth = 1 - tampered.rows[3].truth;
  assert.throws(() => C.validateSessions(tampered), /trial 4 does not reproduce/);
  assert.throws(() => C.validateSessions([good, good]), /duplicate/);
  assert.throws(() => C.validateSessions({ ...good, version: "15.0" }), /not a supported/);
  assert.throws(() => C.validateSessions({ ...good, config: { ...good.config, generator: undefined } }), /not a supported/);
});

test("neighbouring seeds give unrelated scenarios and allocations", () => {
  const limits = new Set(), blocks = {};
  for (let seed = 0; seed < 600; seed++) {
    if (seed < 100) limits.add(C.scenarios({ seed, count: 6, reliability: 70, generator: C.GENERATORS.current })[0].limit);
    const k = C.allocation(3, seed).map(r => r.mode).join(); blocks[k] = (blocks[k] ?? 0) + 1;
  }
  assert.equal(limits.size, 7);
  assert.equal(Object.keys(blocks).length, 6);
  const chi2 = Object.values(blocks).reduce((s, n) => s + (n - 100) ** 2 / 100, 0);
  assert.ok(chi2 < 20.5, `chi-square ${chi2} (5 df, 0.1% critical value 20.5)`);
});

test("sfc32 output is uniform and independent of the seed step", () => {
  const bins = Array(20).fill(0);
  for (let seed = 0; seed < 20000; seed++) bins[Math.floor(C.sfc32(seed)() * 20)]++;
  assert.ok(bins.reduce((s, n) => s + (n - 1000) ** 2 / 1000, 0) < 43.8);
});

test("allocation is balanced in every block and reproducible", () => {
  const a = C.allocation(30, 42);
  assert.deepEqual(a, C.allocation(30, 42));
  for (let b = 1; b <= 10; b++) assert.equal(new Set(a.filter(r => r.block === b).map(r => r.mode)).size, 3);
  assert.throws(() => C.allocation(31, 42));
});

test("normal quantile, sign test and AUROC match reference values", () => {
  near(C.normalQuantile(0.975), 1.959963984540054, 1e-7);
  near(C.normalQuantile(0.8), 0.8416212335729143, 1e-7);
  near(C.normalQuantile(0.001), -3.090232306167813, 1e-7);
  near(C.signTest([1, 1, 1, 1, 1, -1]).p, 0.21875);
  near(C.auroc([1, 2, 2, 3], [0, 0, 1, 1]), 0.875);
  assert.equal(C.auroc([1, 2], [1, 1]), null);
});

test("sample size matches the textbook two-proportion result without clustering", () => {
  const p = C.planSampleSize({ rate1: 0.5, rate2: 0.4, trials: 1, initialAccuracy: 1, adviceErrorRate: 1, icc: 0 });
  assert.equal(p.participantsPerArm, 385);
  assert.throws(() => C.planSampleSize({ rate1: 0.2, rate2: 0.2, trials: 10, initialAccuracy: 0.6, adviceErrorRate: 0.3, icc: 0.1 }), /differ/);
});

test("planned power is achieved in simulation", () => {
  const input = { rate1: 0.3, rate2: 0.15, trials: 30, initialAccuracy: 0.62, adviceErrorRate: 0.3, icc: 0.2 };
  const n = C.planSampleSize(input).participantsPerArm, rand = C.sfc32(5), reps = 1500;
  const normal = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
  const gamma = k => { if (k < 1) return gamma(k + 1) * Math.pow(1 - rand(), 1 / k); const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d); for (;;) { const x = normal(), v = (1 + c * x) ** 3; if (v > 0 && Math.log(1 - rand()) < 0.5 * x * x + d - d * v + d * Math.log(v)) return d * v; } };
  const arm = rate => {
    const cl = [], s = (1 - input.icc) / input.icc;
    for (let i = 0; i < n; i++) { const a = gamma(rate * s), p = a / (a + gamma((1 - rate) * s)); let m = 0, x = 0; for (let t = 0; t < input.trials; t++) if (rand() < input.initialAccuracy * input.adviceErrorRate) { m++; x += rand() < p; } cl.push([m, x]); }
    const N = cl.reduce((v, c) => v + c[0], 0), r = cl.reduce((v, c) => v + c[1], 0) / N;
    return { r, v: (n / (n - 1)) * cl.reduce((q, [m, x]) => q + (x - m * r) ** 2, 0) / (N * N) };
  };
  let hits = 0;
  for (let i = 0; i < reps; i++) { const a = arm(input.rate1), b = arm(input.rate2); hits += Math.abs(a.r - b.r) / Math.sqrt(a.v + b.v) > 1.96; }
  const power = hits / reps;
  assert.ok(power > 0.76 && power < 0.86, `simulated power ${power} with ${n} per arm`);
});

test("CSV parsing handles quotes, CRLF, a BOM and unclosed quotes", () => {
  assert.deepEqual(C.parseCsv('\ufeffa,b\r\n"x, ""y""",2\r\n\r\n'), [["a", "b"], ['x, "y"', "2"]]);
  assert.throws(() => C.parseCsv('a,"b'), /unclosed/);
});

test("dataset audit counts match a hand-worked example and skipped rows are reported", () => {
  const t = C.parseCsv("participant,truth,initial,advice,final\np1,1,1,0,0\np1,1,1,0,1\np1,1,0,1,1\np2,1,0,1,0\np2,0,0,0.0,0\np2,0,,0,0\n");
  const { trials, skipped } = C.toTrials(t, C.guessMapping(t[0]));
  assert.equal(skipped, 1);
  const g = C.auditDataset(trials, { draws: 50 }).groups[0];
  assert.deepEqual([g.trials, g.harm_n, g.harm_N, g.benefit_n, g.benefit_N], [5, 1, 2, 1, 2]);
  assert.equal(g.measures.harm.ci, null, "no interval from two participants");
});

test("audit refuses unusable columns", () => {
  const t = C.parseCsv("a,b\n1,2\n");
  assert.throws(() => C.toTrials(t, C.guessMapping(t[0])), /Choose the column/);
});

test("bundled sample recovers its built-in difference between conditions", () => {
  const t = C.parseCsv(C.sampleDataset()), { trials } = C.toTrials(t, C.guessMapping(t[0])), r = C.auditDataset(trials);
  assert.deepEqual([r.contrast.from, r.contrast.to], ["advice_only", "evidence_check"]);
  assert.ok(r.contrast.ci[1] < 0);
  assert.ok(r.confidence.auroc > 0.5);
});

test("crossed designs do not receive an independent-groups interval", () => {
  const trials = Array.from({ length: 400 }, (_, i) => ({ participant: "p" + (i % 20), group: i % 40 < 20 ? "x" : "y", a: 0, h: 1, f: +(i % 3 > 0), agree: +(i % 3 === 0), confidence: NaN }));
  const c = C.auditDataset(trials, { draws: 100 }).contrast;
  assert.equal(c.crossed, true);
  assert.equal(c.ci, null);
});
