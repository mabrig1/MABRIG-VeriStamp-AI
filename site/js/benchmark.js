import { $, setText, points, fixed, span, fillRows, el, loadJson } from "./dom.js";
import { intervalChart } from "./charts.js";
import { share, accuracyRows, detailRows } from "./swarm/bench.js";

const failed = id => e => setText(id, `The results could not load (${e.message}). Reload the page to try again.`);

const versions = loadJson("./v20-benchmark.json", d => d.version === "20.0" && Array.isArray(d.rows)).then(d => {
  setText("bench-lead", d.lead);
  fillRows("bench-rows", d.rows.map(r => [r.label, r.v19, r.v20, r.change]));
  setText("bench-env", d.environment);
}).catch(failed("bench-lead"));

/* The section stays hidden in index.html until its results are published. */
const cases = $("outside-tools").hidden ? null : loadJson("./v20-swarm-benchmark.json", d => d.version === "20.0" && d.runs?.length === 1).then(d => {
  const { suite, model, systems, comparisons, controls } = d.runs[0], name = id => systems.find(s => s.id === id).name;
  setText("cases-lead", `promptfoo ${d.tools.promptfoo}, DeepEval ${d.tools.deepeval}, two single prompts and the swarm judged the same ${suite.cases} fictional free-prose cases. Every system that needs a model used ${model.name}.`);
  intervalChart("cases-chart", { ...share, rows: accuracyRows(systems) });
  fillRows("cases-rows", detailRows(systems));
  fillRows("cases-controls", [["promptfoo, set up as in this test", controls.promptfoo], ["promptfoo, told the right answer", controls.promptfooDirect], ["DeepEval, set up as in this test", controls.deepeval]].map(([label, c]) => [label, `${c.rightPassed} of ${c.of}`, `${c.wrongFailed} of ${c.of}`]));
  fillRows("cases-pairs", comparisons.map(c => [name(c.b), `${points(c.difference, 0)} (${span(c.ci, v => points(v, 0))})`, c.win, c.loss, c.p < 0.001 ? "under 0.001" : fixed(c.p)]));
  $("cases-kinds-head").replaceChildren(el("th", {}, "Difficulty"), ...systems.map(s => el("th", {}, s.name)));
  fillRows("cases-kinds", Object.entries(suite.challenges).map(([k, label]) => [label, ...systems.map(s => `${s.byChallenge[k].correct}/${s.byChallenge[k].n}`)]));
}).catch(failed("cases-lead"));

/* Lets the router scroll to a linked section once the content above it has its final height. */
export const ready = Promise.all([versions, cases]);
