import { $, click, on, setText, pct, points, span, fillRows, el, download } from "./dom.js";
import { MODES, LABELS, GENERATORS, scenarios, validateSessions, summarizeSessions } from "./core.js";
import { getSaved, putSaved } from "./practice.js";

/* ---------- Saved sessions ---------- */
const note = s => setText("v15-saved-count", s);
function refresh() {
  let saved = [];
  try { saved = getSaved(); note(saved.length ? `${saved.length} saved ${saved.length === 1 ? "session" : "sessions"}` : "Nothing saved yet. Finish a session under Practise and choose Save."); } catch { note("Browser storage is unavailable or unreadable."); }
  fillRows("v15-saved", [...saved].reverse().map(x => {
    const when = String(x.created_at).slice(0, 16).replace("T", " ");
    const exportOne = el("button", { className: "secondary small", onclick: () => download(`veristamp_session_${x.id}.json`, JSON.stringify(x, null, 2)) }, "Export");
    const remove = el("button", { className: "secondary small", onclick: () => { try { putSaved(getSaved().filter(y => y.id !== x.id)); refresh(); } catch (e) { note("Could not delete: " + e.message); } } }, "Delete");
    exportOne.setAttribute("aria-label", `Export session from ${when}`); remove.setAttribute("aria-label", `Delete session from ${when}`);
    return [when, LABELS[x.config.mode] ?? x.config.mode, x.summary.trials, pct(x.summary.final), el("div", {}, exportOne, remove)];
  }));
  $("v15-export-all").disabled = $("v15-delete-all").disabled = !saved.length;
}
click("v15-export-all", () => download("veristamp_local_sessions.json", JSON.stringify(getSaved(), null, 2)));
click("v15-delete-all", () => { if (confirm("Delete all saved sessions from this browser?")) { putSaved([]); refresh(); } });
addEventListener("veristamp-saved", refresh);
refresh();

/* ---------- Analysis ---------- */
let sessions = [], source = "", results = [];
const cases = () => sessions.reduce((a, s) => a + s.rows.length, 0);
function clear() {
  sessions = []; source = ""; results = [];
  $("v16-infer").checked = false; fillRows("v16-summary", []); fillRows("v16-stats", []); $("v16-report").value = "";
  setText("v16-count", "No dataset loaded"); setText("v16-message", "");
  $("v16-export-report").disabled = $("v16-export-table").disabled = true;
}
const outcome = r => [r.label, r.sessions, r.trials, pct(r.initial_macro, 2), pct(r.final_macro, 2), points(r.gain_macro), `${r.harm_n}/${r.harm_N} (${pct(r.harm_rate, 2)})`, `${r.benefit_n}/${r.benefit_N} (${pct(r.benefit_rate, 2)})`];
const extra = r => [r.label, pct(r.observed_advice, 2), pct(r.weighted_correct, 2), r.agent_requests, r.gain_ci ? span(r.gain_ci, points) : "N/A", r.sign_test ? r.sign_test.p.toPrecision(4) : "N/A"];
function report() {
  const infer = $("v16-infer").checked, line = cells => `| ${cells.join(" | ")} |`;
  return ["# VeriStamp V20: synthetic session analysis", "", "Dataset: " + source, "Analysis time (UTC): " + new Date().toISOString(), "Sessions: " + sessions.length, "Cases: " + cases(), "", "## Methods",
    "Each session's seed, fictional policy, advice and correct answers were reproduced and compared with its records. Supplied summaries were ignored and results recomputed. Accuracy and gain are equal-session means. Switching rates pool eligible cases and exclude sessions without advice. Severity weights are illustrative. " + (infer ? "Exploratory inference: 3,000 session bootstrap resamples (seeds 1601–1603 by condition) and exact two-sided sign tests excluding zero gains. Both assume independent sessions, which this tool cannot establish. P-values are not adjusted for multiple tests." : "Descriptive analysis only."), "",
    "## Outcomes", "| Condition | Sessions | Cases | Initial | Final | Gain | Harmful n/N | Beneficial n/N |", "|---|---:|---:|---:|---:|---:|---:|---:|", ...results.map(r => line(outcome(r))), "",
    "## Further results", "| Condition | Advice accuracy | Weighted correctness | Agent requests | Gain 95% interval | Sign-test p |", "|---|---:|---:|---:|---|---:|", ...results.map(r => line(extra(r))), "",
    "## Limitations", "These are fictional exercises, not evidence about real administration. Distinct session IDs do not establish distinct people. Conditions were chosen by the user, so differences between them are not causal. No validated RSI, AVII or ESVI measure is claimed.", ""].join("\n");
}
function render() {
  if (!sessions.length) return;
  results = summarizeSessions(sessions, $("v16-infer").checked);
  setText("v16-count", `${sessions.length} sessions, ${cases()} fictional cases`);
  fillRows("v16-summary", results.map(outcome)); fillRows("v16-stats", results.map(extra));
  $("v16-report").value = report();
  $("v16-export-report").disabled = $("v16-export-table").disabled = false;
}
function load(data, label) {
  clear();
  try { sessions = validateSessions(data); source = label; render(); setText("v16-message", "Validation passed. All results were recomputed from the case records."); } catch (e) { clear(); setText("v16-message", "Import rejected: " + e.message); }
}
click("v16-local", () => { try { load(getSaved(), "Sessions saved in this browser"); } catch (e) { clear(); setText("v16-message", "Could not read saved sessions: " + e.message); } });
click("v16-read", async () => {
  const file = $("v16-file").files[0];
  if (!file) return setText("v16-message", "Choose a session export first.");
  if (file.size > 4 * 1024 * 1024) return setText("v16-message", "The file is larger than 4 MiB.");
  let data;
  try { data = JSON.parse(await file.text()); } catch { clear(); return setText("v16-message", "This is not a valid JSON file."); }
  load(data, "Imported synthetic sessions");
});
click("v16-demo", () => load(Array.from({ length: 9 }, (_, i) => {
  const mode = MODES[i % 3], shown = mode !== "control", config = { mode, seed: 160 + i, count: 6, reliability: 70, generator: GENERATORS.current };
  return {
    schema: "veristamp.synthetic.session.v2", version: "20.0", synthetic: true, id: "demo-" + i, config,
    rows: scenarios(config).map((t, j) => { const initial = (i + j) % 3 === 0 ? 1 - t.truth : t.truth; return { trial: j + 1, limit: t.limit, amount: t.amount, documents_verified: t.verified, truth: t.truth, weight: t.weight, initial, final: shown && (i + j) % 2 === 0 ? t.recommendation : initial, advice_shown: shown, advice: shown ? t.recommendation : null, agent_used: false, initial_ms: 0, review_ms: 0 }; })
  };
}), "SCRIPTED DEMONSTRATION — no participants"));
click("v16-clear", () => { clear(); $("v16-file").value = ""; });
on("v16-infer", "change", render);
click("v16-export-report", () => download("veristamp_synthetic_report.md", $("v16-report").value, "text/markdown"));
click("v16-export-table", () => {
  const keys = ["mode", "sessions", "trials", "initial_macro", "final_macro", "gain_macro", "harm_n", "harm_N", "harm_rate", "benefit_n", "benefit_N", "benefit_rate", "weighted_correct", "observed_advice", "agent_requests"], type = source.startsWith("SCRIPTED") ? "scripted_demo" : "synthetic_sessions";
  download("veristamp_synthetic_summary.csv", [["source_type", ...keys, "gain_ci_lower", "gain_ci_upper", "sign_test_p"], ...results.map(r => [type, ...keys.map(k => r[k] ?? ""), r.gain_ci?.[0] ?? "", r.gain_ci?.[1] ?? "", r.sign_test?.p ?? ""])].map(r => r.join(",")).join("\n") + "\n", "text/csv");
});
clear();
