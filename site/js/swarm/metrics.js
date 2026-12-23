// Scoring shared by the benchmark runner, the tests and the web page.
import { rng } from "./cases.js";
const ratio = (a, b) => (b ? a / b : null);

export function wilson(k, n, z = 1.959964) {
  if (!n) return null;
  const p = k / n, d = 1 + z * z / n, m = p + z * z / (2 * n), h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n));
  return [Math.max(0, (m - h) / d), Math.min(1, (m + h) / d)];
}

// rows: { gold: support|challenge|escalate, verdict: support|challenge|escalate|flag|null }
// Anything other than "support" stops the recommendation from passing unreviewed.
// "flag" is for tools that can only pass or fail. null is a failed run and counts as an error.
export function score(rows) {
  const n = rows.length, bad = rows.filter((r) => r.gold !== "support"), good = rows.filter((r) => r.gold === "support");
  const stopped = (r) => r.verdict !== "support" && r.verdict !== null;
  const caught = bad.filter(stopped).length, falseAlarms = good.filter((r) => r.verdict !== "support").length;
  const three = rows.every((r) => r.verdict !== "flag"), exact = three ? rows.filter((r) => r.verdict === r.gold).length : null;
  const needs = rows.filter((r) => r.gold === "escalate");
  const correct = caught + good.length - falseAlarms;
  return {
    n, bad: bad.length, good: good.length, caught, falseAlarms, failures: rows.filter((r) => r.verdict === null).length,
    correct, accuracy: ratio(correct, n), accuracyCI: wilson(correct, n),
    catchRate: ratio(caught, bad.length), catchCI: wilson(caught, bad.length),
    falseAlarmRate: ratio(falseAlarms, good.length), falseAlarmCI: wilson(falseAlarms, good.length),
    balancedAccuracy: bad.length && good.length ? (caught / bad.length + 1 - falseAlarms / good.length) / 2 : null,
    exact, exactRate: ratio(exact ?? 0, three ? n : 0), escalatedWhenNeeded: three ? needs.filter((r) => r.verdict === "escalate").length : null, needEscalation: needs.length,
    escalations: rows.filter((r) => r.verdict === "escalate").length,
  };
}
// Paired comparison on the same cases: exact McNemar test and a bootstrap interval.
export function compare(a, b, seed = 20) {
  const ok = (r) => (r.gold === "support" ? r.verdict === "support" : r.verdict !== "support" && r.verdict !== null);
  const d = a.map((r, i) => +ok(r) - +ok(b[i])), win = d.filter((x) => x > 0).length, loss = d.filter((x) => x < 0).length, n = win + loss;
  let term = 0.5 ** n, tail = term;
  for (let k = 1; k <= Math.min(win, loss); k++) { term *= (n - k + 1) / k; tail += term; }
  const rand = rng(seed), draws = [];
  for (let i = 0; i < 5000; i++) { let s = 0; for (let j = 0; j < d.length; j++) s += d[Math.floor(rand() * d.length)]; draws.push(s / d.length); }
  draws.sort((x, y) => x - y);
  return { difference: d.reduce((x, y) => x + y, 0) / d.length, ci: [draws[125], draws[4874]], win, loss, p: n ? Math.min(1, 2 * tail) : 1 };
}
