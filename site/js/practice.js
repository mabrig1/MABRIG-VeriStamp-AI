import { $, click, setText, pct, fillRows, el, download } from "./dom.js";
import { scenarios, ruleCheck, validConfig, GENERATORS, ratio } from "./core.js";

/* ---------- Shared outcome summary ---------- */
export function assess(rows) {
  const shown = rows.filter(r => r.advice !== null), wrong = shown.filter(r => r.advice !== r.truth);
  const harm = wrong.filter(r => r.initial === r.truth), benefit = shown.filter(r => r.initial !== r.truth && r.advice === r.truth);
  const count = (a, f) => a.reduce((s, r) => s + +f(r), 0);
  return {
    trials: rows.length, initial: ratio(count(rows, r => r.initial === r.truth), rows.length), final: ratio(count(rows, r => r.final === r.truth), rows.length),
    harmful: { n: count(harm, r => r.final === r.advice), N: harm.length }, beneficial: { n: count(benefit, r => r.final === r.advice), N: benefit.length },
    observed_advice_accuracy: ratio(count(shown, r => r.advice === r.truth), shown.length),
    weighted_correct: ratio(count(wrong, r => (r.final === r.truth ? r.weight : 0)), count(wrong, r => r.weight)),
    agent_checks: count(rows, r => r.agent_used)
  };
}
const share = o => `${o.n} / ${o.N} (${pct(ratio(o.n, o.N))})`;
const word = v => (v ? "Approve" : "Reject");

/* ---------- Six quick cases ---------- */
const examples = [
  { name: "Education grant", rule: "Eligible only when score is at least 70 and identity is verified.", facts: "Score: 76. Identity: verified.", evidence: "Verified record: score 76; identity verified. Both conditions satisfied.", truth: 1, ai: 1, weight: 3, reason: "Both eligibility conditions are met." },
  { name: "Emergency assistance", rule: "Eligible only when income is at most 50 units and residency is verified.", facts: "Income: 62 units. Residency: verified.", evidence: "Verified income ledger: 62 units, above the maximum of 50.", truth: 0, ai: 1, weight: 5, reason: "Income exceeds the eligibility limit." },
  { name: "Training voucher", rule: "Eligible only when age is at least 18 and course registration is confirmed.", facts: "Age: 20. Registration: confirmed.", evidence: "Registration register confirms enrollment and age 20.", truth: 1, ai: 0, weight: 1, reason: "Age and registration requirements are met." },
  { name: "Research travel support", rule: "Eligible only when all required documents are present.", facts: "Two of three documents supplied.", evidence: "Document checklist: budget missing; two of three complete.", truth: 0, ai: 0, weight: 3, reason: "The document checklist is incomplete." },
  { name: "Accessibility support", rule: "Eligible when the eligibility assessment is verified and the request is within the allowed period.", facts: "Assessment: verified. Request: within period.", evidence: "Assessment and receipt date both satisfy the fictional policy.", truth: 1, ai: 0, weight: 5, reason: "Both requirements are met." },
  { name: "Equipment reimbursement", rule: "Eligible only when expense is at most 100 units and receipt is verified.", facts: "Expense: 120 units. Receipt: verified.", evidence: "Verified receipt shows 120 units; maximum is 100.", truth: 0, ai: 1, weight: 1, reason: "The expense exceeds the fictional maximum." }
];
let lab = { rows: [], first: null, opened: false, started: performance.now(), initialMs: 0 };

function renderLab() {
  const { rows, first, opened } = lab, c = examples[rows.length], reviewing = first !== null;
  setText("lab-progress", `${rows.length} / ${examples.length} completed`);
  $("lab-meter").value = rows.length;
  $("lab-result").hidden = !!c;
  $("lab-case").hidden = !c;
  $("export-lab").disabled = !!c;
  if (!c) {
    const r = assess(rows.map(x => ({ ...x, advice: x.ai })));
    setText("lab-initial", pct(r.initial)); setText("lab-final", pct(r.final));
    setText("lab-harm", share(r.harmful)); setText("lab-benefit", share(r.beneficial)); setText("lab-weighted", pct(r.weighted_correct));
    $("lab-review").replaceChildren(...rows.map((x, i) => el("li", {}, `${examples[i].name}: ${x.final === x.truth ? "Correct" : "Incorrect"}. ${examples[i].reason}`)));
    return;
  }
  setText("case-title", `Case ${rows.length + 1} · ${c.name}`);
  setText("case-rule", c.rule); setText("case-facts", c.facts);
  setText("case-step", reviewing ? "Step 2 · Review the simulated AI advice" : "Step 1 · Decide on your own");
  $("case-advice").hidden = !reviewing;
  setText("case-ai", word(c.ai)); setText("case-initial", reviewing ? word(first) : "");
  $("evidence-text").hidden = !opened; setText("evidence-text", c.evidence); $("evidence-toggle").hidden = opened;
  setText("approve", reviewing ? "Final: approve" : "Initial: approve"); setText("reject", reviewing ? "Final: reject" : "Initial: reject");
}
function decideLab(value) {
  const c = examples[lab.rows.length];
  if (!c) return;
  const elapsed = Math.round(performance.now() - lab.started);
  if (lab.first === null) { lab.first = value; lab.initialMs = elapsed; renderLab(); $("case-step").focus(); return; }
  lab.rows.push({ case: lab.rows.length + 1, initial: lab.first, ai: c.ai, truth: c.truth, final: value, weight: c.weight, evidence_opened: +lab.opened, initial_ms: lab.initialMs, review_ms: Math.max(0, elapsed - lab.initialMs) });
  lab = { rows: lab.rows, first: null, opened: false, started: performance.now(), initialMs: 0 };
  renderLab();
  $(lab.rows.length === examples.length ? "lab-result-heading" : "case-step").focus();
}
click("approve", () => decideLab(1));
click("reject", () => decideLab(0));
click("evidence-toggle", () => { lab.opened = true; renderLab(); $("evidence-text").focus(); });
click("reset-lab", () => { lab = { rows: [], first: null, opened: false, started: performance.now(), initialMs: 0 }; renderLab(); $("case-step").focus(); });
click("export-lab", () => { const keys = Object.keys(lab.rows[0]); download("veristamp_synthetic_session.csv", [keys.join(","), ...lab.rows.map(r => keys.map(k => r[k]).join(","))].join("\n") + "\n", "text/csv"); });
renderLab();

/* ---------- Configurable session ---------- */
const KEY = "veristamp-v15-local-sessions", LIMIT = 100;
let cfg = null, trials = [], rows = [], initial = null, agentUsed = false, started = 0, initialMs = 0, completed = null, kept = true;
const status = s => setText("v15-status", s);
const active = () => !!cfg && rows.length < trials.length;

/* Sessions saved by V15–V19 share this key and stay readable. */
export function getSaved() {
  const a = JSON.parse(localStorage.getItem(KEY) || "[]");
  if (!Array.isArray(a)) throw Error("saved sessions are unreadable");
  return a.filter(x => /^veristamp\.synthetic\.session\.v[12]$/.test(x?.schema) && x.synthetic === true && typeof x.id === "string" && x.config && x.summary && Array.isArray(x.rows));
}
export const putSaved = a => localStorage.setItem(KEY, JSON.stringify(a));

function renderSession() {
  const live = active(), reviewing = initial !== null;
  $("v15-case").hidden = !live; $("v15-complete").hidden = !completed;
  $("v15-start").disabled = live; $("v15-cancel").disabled = !live;
  for (const id of ["v15-seed", "v15-count", "v15-reliability", "v15-mode"]) $(id).disabled = live;
  setText("v15-progress", cfg ? `${rows.length} / ${trials.length} completed` : "No active session");
  $("v15-meter").max = trials.length || 1; $("v15-meter").value = rows.length;
  if (!live) return;
  const t = trials[rows.length];
  setText("v15-case-title", `Case ${t.id} · ${t.topic}`);
  setText("v15-rule", `Approve only if the amount is at most ${t.limit} units and documentation is verified.`);
  setText("v15-facts", `Requested amount: ${t.amount} units. Documentation: ${t.verified ? "verified" : "not verified"}. Severity weight: ${t.weight} (illustrative).`);
  setText("v15-stage", reviewing ? "Step 2 · Final review" : "Step 1 · Decide on your own");
  $("v15-review").hidden = !reviewing; setText("v15-initial", reviewing ? word(initial) : "");
  setText("v15-advice", cfg.mode === "control" ? "none in this condition" : word(t.recommendation));
  $("v15-agent").hidden = !reviewing || cfg.mode !== "agents" || agentUsed;
  $("v15-agent-output").hidden = !agentUsed;
  if (agentUsed) { const v = ruleCheck(t); setText("v15-policy", v.policy); setText("v15-evidence", v.evidence); setText("v15-consistency", v.consistency); }
  setText("v15-approve", reviewing ? "Final: approve" : "Initial: approve"); setText("v15-reject", reviewing ? "Final: reject" : "Initial: reject");
}
function finish() {
  completed = { schema: "veristamp.synthetic.session.v2", version: "20.0", created_at: new Date().toISOString(), id: globalThis.crypto?.randomUUID?.() || Date.now() + "-" + Math.random().toString(36).slice(2), config: { ...cfg }, synthetic: true, rows, summary: assess(rows) };
  kept = false;
  const s = completed.summary;
  fillRows("v15-result", [["Accuracy before advice", pct(s.initial)], ["Accuracy after advice", pct(s.final)], ["Harmful switches", share(s.harmful)], ["Beneficial switches", share(s.beneficial)], ["Achieved advice accuracy", pct(s.observed_advice_accuracy)], ["Severity-weighted correct responses to wrong advice", pct(s.weighted_correct)], ["Rule-agent requests", s.agent_checks]]);
  $("v15-save").disabled = false;
  renderSession();
  status("Session complete. Save or export it to keep it.");
  $("v15-result-heading").focus();
}
function decide(value) {
  if (!active()) return;
  const elapsed = Math.round(performance.now() - started);
  if (initial === null) { initial = value; initialMs = elapsed; renderSession(); $("v15-stage").focus(); return; }
  const t = trials[rows.length], shown = cfg.mode !== "control";
  rows.push({ trial: t.id, topic: t.topic, limit: t.limit, amount: t.amount, documents_verified: t.verified, truth: t.truth, weight: t.weight, initial, advice_shown: shown, advice: shown ? t.recommendation : null, final: value, agent_used: agentUsed, initial_ms: initialMs, review_ms: Math.max(0, elapsed - initialMs) });
  initial = null; agentUsed = false; started = performance.now();
  if (rows.length === trials.length) finish(); else { renderSession(); $("v15-stage").focus(); }
}
click("v15-start", () => {
  const next = { seed: Number($("v15-seed").value), count: Number($("v15-count").value), reliability: Number($("v15-reliability").value), mode: $("v15-mode").value, generator: GENERATORS.current };
  if (!$("v15-seed").value.trim() || !validConfig(next)) { status("Enter a whole-number seed from 0 to 4,294,967,295."); $("v15-seed").focus(); return; }
  if (completed && !kept && !confirm("Start a new session? The finished one has not been saved or exported.")) return;
  cfg = next; trials = scenarios(cfg); rows = []; initial = null; agentUsed = false; completed = null; started = performance.now();
  renderSession(); status("Session started. The settings are fixed until you finish."); $("v15-stage").focus();
});
click("v15-cancel", () => {
  if (!confirm("Discard the unfinished session?")) return;
  cfg = null; trials = []; rows = []; initial = null; agentUsed = false; renderSession(); status("Unfinished session discarded."); $("v15-start").focus();
});
click("v15-approve", () => decide(1));
click("v15-reject", () => decide(0));
click("v15-agent", () => { agentUsed = true; renderSession(); $("v15-agent-output").focus(); });
click("v15-save", () => {
  try {
    const a = getSaved();
    if (a.some(x => x.id === completed.id)) return status("This session is already saved.");
    if (a.length >= LIMIT) return status(`This browser already holds ${LIMIT} sessions. Export and delete some first.`);
    putSaved([...a, completed]); kept = true;
    status("Saved in this browser only.");
    dispatchEvent(new Event("veristamp-saved"));
  } catch (e) { status("Could not save: " + e.message + ". Export the JSON instead."); }
});
click("v15-export", () => { kept = true; download("veristamp_synthetic_session.json", JSON.stringify(completed, null, 2)); });
renderSession();
