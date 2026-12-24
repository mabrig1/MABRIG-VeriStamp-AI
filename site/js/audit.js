import { $, click, on, setText, pct, points, fixed, span, fillRows, el, tile, download, csvCell } from "./dom.js";
import { AUDIT_FIELDS, sampleDataset } from "./core.js";
import { intervalChart, shareAxis } from "./charts.js";

const worker = new Worker(new URL("./audit-worker.js", import.meta.url), { type: "module" });
let source = "", result = null;
const count = n => n.toLocaleString("en");
const plural = (n, word) => `${count(n)} ${word}${n === 1 ? "" : "s"}`;
const message = (text, bad) => { setText("audit-message", text); $("audit-message").classList.toggle("error", !!bad); };

function reset() { result = null; $("audit-results").hidden = true; $("audit-map").hidden = true; $("audit-run").disabled = true; }
function parse(text, name) { reset(); source = name; message("Reading…"); worker.postMessage({ type: "parse", text }); }

on("audit-file", "change", async () => {
  const file = $("audit-file").files[0];
  if (!file) return;
  if (file.size > 25 * 1024 * 1024) { reset(); return message("The file is larger than 25 MiB.", true); }
  parse(await file.text(), file.name);
});
click("audit-sample", () => { $("audit-file").value = ""; parse(sampleDataset(), "Synthetic sample, no real participants"); });
click("audit-template", () => download("veristamp_sample_decisions.csv", sampleDataset(), "text/csv"));
click("audit-run", () => {
  $("audit-run").disabled = true; setText("audit-run", "Running…");
  worker.postMessage({ type: "run", map: Object.fromEntries(AUDIT_FIELDS.map(f => [f.key, Number($("map-" + f.key).value)])) });
});

function showMapping({ header, rows, map }) {
  message(`${source}: ${plural(rows, "row")}, ${plural(header.length, "column")}.`);
  $("audit-map").replaceChildren(...AUDIT_FIELDS.map(f => {
    const id = "map-" + f.key, select = el("select", { id }, el("option", { value: "-1" }, f.required ? "Choose a column" : "Not used"), ...header.map((h, i) => el("option", { value: String(i) }, h.trim() || `Column ${i + 1}`)));
    select.value = String(map[f.key]);
    return el("div", {}, el("label", { htmlFor: id }, f.label + (f.required ? "" : " (optional)")), select);
  }));
  const missing = AUDIT_FIELDS.filter(f => f.required && map[f.key] < 0);
  setText("audit-map-hint", missing.length ? `Choose the ${missing.length === 1 ? "column" : "columns"} for ${missing.map(f => f.label.toLowerCase()).join(", ")}.` : "All required columns were matched. Check them before you run the audit.");
  $("audit-map").hidden = false; $("audit-run").disabled = false;
}

const rate = (n, N, m) => `${n}/${N} (${pct(m.value)}; ${span(m.ci, pct)})`;
const title = g => (g.name === "All" ? "All decisions" : g.name);
function verdict(g) {
  const gain = g.measures.gain, harm = g.measures.harm;
  const lost = harm.value === null ? "No reviewer had a correct first decision challenged by wrong advice, so harmful switching cannot be measured." : `When wrong advice met a correct first decision, reviewers gave up the correct answer ${pct(harm.value)} of the time.`;
  const net = !gain.ci ? ` Accuracy changed by ${points(gain.value, 1)} after advice. There are too few participants for an interval.` : gain.ci[0] > 0 ? ` Overall accuracy still rose by ${(100 * gain.value).toFixed(1)} pp after advice.` : gain.ci[1] < 0 ? ` Overall accuracy fell by ${(-100 * gain.value).toFixed(1)} pp after advice.` : ` Overall accuracy changed by ${points(gain.value, 1)}, and the interval includes zero, so no gain or loss is established.`;
  return lost + net;
}
function notes(r) {
  const out = [];
  if (r.skipped) out.push(`${plural(r.skipped, "row")} skipped because a required value was missing.`);
  const c = r.contrast;
  if (c?.crossed) out.push(`Some participants appear in both ${c.from} and ${c.to}, so no interval is given for the difference between them.`);
  else if (c?.ci) out.push(`Harmful switching in ${c.to} minus ${c.from}: ${points(c.difference, 1)} (95% interval ${span(c.ci, v => points(v, 1))}).${c.ci[0] <= 0 && c.ci[1] >= 0 ? " The interval includes zero." : ""}`);
  if (r.confidence) out.push(r.confidence.ci ? `Low confidence before advice as a warning sign for harmful switching: AUROC ${fixed(r.confidence.auroc)} (95% interval ${span(r.confidence.ci, fixed)}); 0.5 is chance. Assumes a higher number means more confident.` : "Too few eligible decisions to test confidence as a warning sign.");
  const icc = r.groups[0].icc;
  if (icc !== null) out.push(`Similarity of harmful switching within a person (ICC): ${fixed(icc, 2)}. You can use this in the sample size planner.`);
  return out;
}
const cells = g => [title(g), count(g.participants), count(g.trials), pct(g.ai), pct(g.initial), pct(g.final), `${points(g.measures.gain.value)} (${span(g.measures.gain.ci, points)})`, rate(g.harm_n, g.harm_N, g.measures.harm), rate(g.benefit_n, g.benefit_N, g.measures.benefit), pct(g.measures.agreement.value), points(g.measures.complementarity.value)];

function chart(id, r, key) {
  const top = Math.max(0.05, ...r.groups.map(g => g.measures[key].ci?.[1] ?? g.measures[key].value ?? 0));
  intervalChart(id, { ...shareAxis(top), rows: r.groups.map(g => { const m = g.measures[key]; return { label: title(g), marks: [{ value: m.value, ci: m.ci }], text: m.value === null ? "no opportunities" : `${pct(m.value)} (${span(m.ci, pct)})` }; }) });
}
function showResult(r) {
  result = r;
  const all = r.groups[0], m = all.measures;
  $("audit-results").hidden = false;
  setText("audit-verdict", verdict(all));
  $("audit-tiles").replaceChildren(
    tile(pct(m.harm.value), "harmful switching", `${count(all.harm_n)} of ${count(all.harm_N)} ${all.harm_N === 1 ? "opportunity" : "opportunities"}`),
    tile(pct(m.benefit.value), "beneficial switching", `${count(all.benefit_n)} of ${count(all.benefit_N)} ${all.benefit_N === 1 ? "opportunity" : "opportunities"}`),
    tile(points(m.gain.value, 1), "accuracy change after advice", `${pct(all.initial)} before, ${pct(all.final)} after`));
  chart("audit-harm-chart", r, "harm"); chart("audit-benefit-chart", r, "benefit");
  fillRows("audit-rows", r.groups.map(cells));
  $("audit-notes").replaceChildren(...notes(r).map(t => el("p", {}, t)));
  $("audit-heading").focus({ preventScroll: true }); $("audit-results").scrollIntoView();
}

const head = ["Group", "Participants", "Decisions", "AI accuracy", "Before advice", "After advice", "Gain (95% interval)", "Harmful switches", "Beneficial switches", "Followed advice", "Team vs better of human or AI"];
click("audit-report", () => {
  const line = c => `| ${c.map(v => String(v).replaceAll("|", "\\|")).join(" | ")} |`;
  download("veristamp_audit_report.md", ["# Human oversight audit", "", "Dataset: " + source, "Created (UTC): " + new Date().toISOString(), "Tool: VeriStamp AI V20", "", "## Finding", verdict(result.groups[0]), "", "## Results", line(head), line(head.map(() => "---")), ...result.groups.map(g => line(cells(g))), "", ...notes(result).map(n => "- " + n), "", "## Method",
    `Harmful switch: correct first decision, wrong advice, wrong final decision. Beneficial switch: wrong first decision, correct advice, correct final decision. Intervals are 95% percentile intervals from ${count(result.draws)} resamples of whole participants (seed ${result.seed}). None is given for fewer than 10 participants.`, "", "## Limitations", "Exploratory and unadjusted for multiple comparisons. Differences between groups are causal only under random assignment. The tool does not check whether the recorded correct answers are right. It is not validated for assessing individual reviewers.", ""].join("\n"), "text/markdown");
});
click("audit-csv", () => {
  const names = ["gain", "harm", "benefit", "agreement", "complementarity"];
  download("veristamp_audit_results.csv", [["group", "participants", "decisions", "ai_accuracy", "initial_accuracy", "final_accuracy", "harm_n", "harm_N", "benefit_n", "benefit_N", ...names.flatMap(n => [n, n + "_ci_lower", n + "_ci_upper"])],
    ...result.groups.map(g => [g.name, g.participants, g.trials, g.ai, g.initial, g.final, g.harm_n, g.harm_N, g.benefit_n, g.benefit_N, ...names.flatMap(n => [g.measures[n].value, g.measures[n].ci?.[0], g.measures[n].ci?.[1]])])].map(r => r.map(csvCell).join(",")).join("\n") + "\n", "text/csv");
});

const ready = () => { $("audit-run").disabled = false; setText("audit-run", "Run audit"); };
worker.addEventListener("message", ({ data }) => {
  if (data.type === "parsed") showMapping(data);
  else if (data.type === "result") { ready(); message(`${source}: audit complete.`); showResult(data); }
  else { if (data.stage === "run") ready(); $("audit-results").hidden = true; message(data.message, true); }
});
worker.addEventListener("error", () => message("The audit could not start in this browser. Reload the page and try again.", true));
