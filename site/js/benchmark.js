// Benchmark charts, the in-browser rerun and the reliance comparison.
import { $, h, pct } from "./ui.js";
import { CHALLENGES, makeSuite } from "./swarm/cases.js";
import { runSwarm } from "./swarm/orchestrator.js";
import { blindJudge, formCheck, singleJudge } from "./swarm/baselines.js";
import { score } from "./swarm/metrics.js";
import { model } from "./console.js";

const own = (id) => /^(rules|llm|hybrid)$/.test(id);
const span = ([a, b]) => ({ left: a * 100 + "%", width: (b - a) * 100 + "%" });
const ticks = () => h("div", { class: "axis", "aria-hidden": "true" }, h("span"), h("div", {}, ["0%", "25%", "50%", "75%", "100%"].map((t) => h("span", {}, t))), h("span"));

export function accuracyChart(systems) {
  const list = [...systems].sort((a, b) => b.accuracy - a.accuracy);
  return h("div", { class: "chart", role: "img", "aria-label": "Share of cases handled correctly: " + list.map((s) => `${s.name} ${pct(s.accuracy)}`).join(", ") },
    list.map((s) => h("div", { class: "row" + (own(s.id) ? " own" : ""), "data-tip": `${s.name}: ${s.correct} of ${s.n} right (95% interval ${pct(s.accuracyCI[0])} to ${pct(s.accuracyCI[1])}). ${s.detail}.` },
      h("div", { class: "name" }, s.name), h("div", { class: "track" }, h("i", { style: { width: s.accuracy * 100 + "%" } }), h("u", { style: span(s.accuracyCI) })), h("div", { class: "val" }, pct(s.accuracy)))), ticks());
}
function detailTable(systems) {
  const cols = ["Wrong advice stopped", "Right advice stopped by mistake", "Exact outcome", "Failed runs", "Model calls per case"];
  return h("table", { class: "stack" }, h("thead", {}, h("tr", {}, h("th", { scope: "col" }, "System"), cols.map((c) => h("th", { scope: "col" }, c)))),
    h("tbody", {}, systems.map((s) => h("tr", {}, h("th", { scope: "row" }, s.name), [`${s.caught} of ${s.bad}`, `${s.falseAlarms} of ${s.good}`, s.exact === null ? "pass or fail only" : `${s.exact} of ${s.n}`, String(s.failures), s.callsPerCase === undefined ? "n/a" : s.callsPerCase.toFixed(1)].map((v, i) => h("td", { "data-l": cols[i] }, v))))));
}
function heat(systems) {
  return h("table", { class: "heat" }, h("caption", {}, "Cases handled correctly, by what makes the case hard"),
    h("thead", {}, h("tr", {}, h("td"), systems.map((s) => h("th", { scope: "col" }, s.name)))),
    h("tbody", {}, Object.entries(CHALLENGES).map(([k, label]) => h("tr", {}, h("th", { scope: "row" }, label), systems.map((s) => { const x = s.byChallenge[k], v = x.correct / x.n; return h("td", {}, h("span", { class: v > 0.6 ? "hi" : null, style: { "--v": 0.06 + v * 0.94 } }, `${x.correct}/${x.n}`)); })))));
}
const signed = (v) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(100 * v).toFixed(0);

function show(b, i) {
  const r = b.runs[i], main = r.systems.filter((s) => !s.id.startsWith("llm-")), ab = r.systems.filter((s) => s.id === "llm" || s.id.startsWith("llm-"));
  $("bench-main").replaceChildren(accuracyChart(main), h("p", { class: "small" }, `${r.suite.cases} fictional cases, phrasing the swarm was not tuned on. Model: ${r.model.name}. Whiskers are 95% Wilson intervals.`),
    h("h3", {}, "What each system caught, and what it got wrong"), h("div", { class: "scroll" }, detailTable(main)));
  $("bench-heat").replaceChildren(heat(main));
  $("bench-pairs").replaceChildren(h("table", { class: "stack" }, h("thead", {}, h("tr", {}, ["Swarm, model scouts, against", "Difference in points", "95% interval", "Swarm right, other wrong", "Other right, swarm wrong", "Exact p"].map((t) => h("th", { scope: "col" }, t)))),
    h("tbody", {}, r.comparisons.map((x) => h("tr", {}, h("th", { scope: "row" }, r.systems.find((s) => s.id === x.b).name), [["Difference in points", signed(x.difference)], ["95% interval", `${signed(x.ci[0])} to ${signed(x.ci[1])}`], ["Swarm right, other wrong", x.win], ["Other right, swarm wrong", x.loss], ["Exact p", x.p < 0.001 ? "<0.001" : x.p.toFixed(3)]].map(([l, v]) => h("td", { "data-l": l }, String(v))))))));
  $("bench-ablation").hidden = ab.length < 2;
  if (ab.length > 1) $("bench-ablation-table").replaceChildren(detailTable(ab));
}

function relianceChart(key, studies) {
  return h("div", { class: "chart" }, studies.map((s) => { const x = s[key]; return h("div", { class: "row" + (s.computed_here ? " own" : ""), "data-tip": `${s.name}: ${pct(x.value, 1)}${x.ci ? ` (95% interval ${pct(x.ci[0], 1)} to ${pct(x.ci[1], 1)}, ${x.n} of ${x.N})` : ", as published"}. ${s.source}.` }, h("div", { class: "name" }, s.name), h("div", { class: "track dot" }, x.ci ? h("u", { style: span(x.ci) }) : null, h("em", { style: { left: x.value * 100 + "%" } })), h("div", { class: "val" }, pct(x.value))); }), ticks());
}

let stop = null;
async function rerun() {
  if (stop) { stop.abort(); return; }
  const btn = $("rerun"), out = $("rerun-out"), llm = model.llm, seed = Number($("rerun-seed").value), family = $("rerun-family").value;
  if (!Number.isInteger(seed) || seed < 0 || seed > 4e9) { out.replaceChildren(h("p", { class: "error" }, "Use a whole number from 0 to 4,000,000,000 as the seed.")); return; }
  stop = new AbortController(); const { signal } = stop; btn.textContent = "Stop";
  const cases = makeSuite({ perChallenge: 8, seed, family }), bar = h("progress", { max: cases.length, value: 0, "aria-label": "Cases finished" });
  const make = (id, name, detail, run) => ({ id, name, detail, run, rows: [], calls: 0 });
  const swarm = (engine) => async (c, s) => { const r = await runSwarm(c, { engine, llm, signal }); s.calls += r.modelCalls; return r.incomplete ? null : r.verdict; };
  const systems = [make("rubber", "Rubber stamp", "Accepts every recommendation", async () => "support"), make("form", "VeriStamp V19 rule check", "Policy checked against the form only", async (c) => formCheck(c)), make("rules", "Swarm, rules only", "All agents, no model", swarm("rules"))];
  if (llm) systems.push(make("judge", "Single model, sees the advice", "One prompt", async (c, s) => { s.calls++; return singleJudge(c, (q) => llm({ ...q, signal })); }), make("blind", "Single model, advice hidden", "One prompt", async (c, s) => { s.calls++; return blindJudge(c, (q) => llm({ ...q, signal })); }), make("llm", "Swarm, model scouts", "Every document read by a model", swarm("llm")));
  out.replaceChildren(bar);
  try {
    for (const c of cases) {
      for (const s of systems) { let v; try { v = await s.run(c, s); } catch (e) { if (e.fatal || signal.aborted) throw e; v = null; } s.rows.push({ gold: c.gold.verdict, verdict: v }); }
      signal.throwIfAborted(); bar.value++; if (llm || bar.value % 8 === 0) await new Promise((r) => setTimeout(r));
    }
    const done = systems.map((s) => ({ ...s, ...score(s.rows), callsPerCase: s.calls / cases.length }));
    out.replaceChildren(accuracyChart(done), h("div", { class: "scroll" }, detailTable(done)), h("p", { class: "small" }, `64 cases, seed ${seed}, run in this browser${llm ? " with " + model.label : " without a model"}.`));
  } catch (e) { out.replaceChildren(h("p", { class: signal.aborted ? null : "error" }, signal.aborted ? "Stopped." : e.message)); }
  stop = null; btn.textContent = "Run 64 cases";
}

export function initBenchmark(b, r) {
  const sel = $("bench-run");
  sel.append(...b.runs.map((x, i) => h("option", { value: i }, `${x.model.name} (${x.suite.cases} cases)`)));
  sel.addEventListener("change", () => show(b, +sel.value)); $("bench-run-row").hidden = b.runs.length < 2; show(b, 0);
  $("rsr-chart").replaceChildren(relianceChart("rsr", r.studies)); $("rair-chart").replaceChildren(relianceChart("rair", r.studies));
  $("rerun").addEventListener("click", rerun);
  addEventListener("model-connected", () => { $("rerun-note").textContent = "Includes the connected model, so it makes several hundred model calls."; });
}
