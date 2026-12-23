/* Swarm console. The reviewer commits to a decision before any advice is shown, then sees the recommendation and the
   swarm's case for or against it. */
import { $, on, click, setText, pct, download, el } from "../dom.js";
import { h } from "./h.js";
import { CHALLENGES, makeCase, publicView } from "./cases.js";
import { FIELDS, ROLES } from "./agents.js";
import { runSwarm } from "./orchestrator.js";
import { seal } from "./receipt.js";
import { openReceipt } from "./receipts.js";
import { model, toggleConnector } from "./model.js";

const DECISION = { approve: "Approve", reject: "Reject", escalate: "Needs more evidence" };
const VERDICT = { support: ["✓", "Supported"], challenge: ["✕", "Challenged"], escalate: ["?", "Escalate"] };
const AUTHORITY = { official: "Official record", informal: "Informal note" };
const WARN = new Set(["quarantine", "discard", "error", "gap"]);
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const session = [];
let c, edited, editing, first, run, asked, events, abort, turn = 0;

/* The stylesheet is only needed here, so it loads with this module. */
export const ready = new Promise(done => document.head.append(el("link", { rel: "stylesheet", href: "./swarm.css", onload: done, onerror: done })));

const amount = (field, v) => (field === "identity" ? (v ? "verified" : "not verified") : v + (field === "amount" ? " units" : " months"));
function sentence({ type, data: d }) {
  switch (type) {
    case "plan": return [`Split the policy into ${d.questions.length} questions and gave each of the ${d.assignments.length} documents to a scout.`];
    case "quarantine": return [`Ignored an instruction planted in ${d.doc}: `, h("q", {}, d.sentences.join(" "))];
    case "claim": return [`${d.doc}: ${FIELDS[d.field].label} is ${amount(d.field, d.value)}. `, h("q", {}, d.quote)];
    case "discard": return [`Threw out a claim about ${d.doc}: ${d.reason}. `, h("q", {}, d.quote)];
    case "nothing_found": return [`${d.doc}: nothing that settles a condition.`];
    case "error": return [`${d.doc}: ${d.message}`];
    case "gap": return [`No official evidence for ${d.fields.map(f => FIELDS[f].label).join(" or ")}. ${d.action.startsWith("none") ? "Rules alone cannot look again." : "Sent scouts back with a narrower question."}`];
    case "facts": return [d.flags.length ? d.flags.map(f => f.text).join(" ") : "Official records agree with each other and with the form."];
    case "findings": { const n = result => d.filter(f => f.result === result).length; return [`${n("met")} of ${d.length} conditions met, ${n("failed")} failed, ${n("unknown")} open.`]; }
    case "verdict": return [`${VERDICT[d.verdict][1]}. The evidence points to: ${DECISION[d.derived].toLowerCase()}.`];
  }
  return [type];
}

function highlight(text, marks) {
  const hits = marks.map(([q, bad]) => ({ i: text.toLowerCase().indexOf(q.toLowerCase()), n: q.length, bad })).filter(m => m.i >= 0).sort((a, b) => a.i - b.i), out = [];
  let at = 0;
  for (const m of hits) {
    if (m.i < at) continue;
    out.push(text.slice(at, m.i), h("mark", { class: m.bad ? "bad" : null }, text.slice(m.i, m.i + m.n)));
    at = m.i + m.n;
  }
  return [...out, text.slice(at)];
}
function drawCase() {
  setText("swarm-case", `${c.programme}, case ${c.seed}`);
  $("swarm-policy").replaceChildren(h("h3", {}, c.policy.title), h("ol", {}, c.policy.clauses.map(k => h("li", {}, h("strong", {}, k.id + " "), k.text))), h("p", {}, c.policy.precedence));
  const marks = {};
  for (const f of run?.findings ?? []) if (f.evidence) (marks[f.evidence.doc] ??= []).push([f.evidence.quote, false]);
  for (const m of run?.log ?? []) if (m.type === "quarantine") for (const s of m.data.sentences) (marks[m.data.doc] ??= []).push([s, true]);
  $("swarm-documents").replaceChildren(...c.documents.map(d => h("article", { class: "doc" },
    h("header", {}, h("b", {}, `${d.id}. ${d.type[0].toUpperCase()}${d.type.slice(1)}`), h("span", {}, AUTHORITY[d.authority] ?? "Self-declared"), d.date ? h("span", {}, d.date) : null),
    editing ? h("textarea", { "data-doc": d.id, "aria-label": `Text of ${d.id}`, rows: 4 }, d.text) : h("p", {}, highlight(d.text, marks[d.id] ?? [])))));
  setText("swarm-edit", editing ? "Use these documents" : "Edit the documents");
}

const choices = (pick, current) => h("div", { class: "choice" }, Object.entries(DECISION).map(([k, label]) => h("button", { type: "button", class: "secondary", "data-decision": k, "aria-pressed": current ? String(k === current) : null, disabled: !!current, onclick: () => pick(k) }, label)));
function stage(title, ...kids) {
  const box = h("section", { class: "panel stage" }, h("h3", { tabindex: "-1" }, `${$("swarm-stages").children.length + 1}. ${title}`), ...kids);
  $("swarm-stages").append(box);
  return box;
}
const settle = (box, ...kids) => box.replaceChildren(box.firstElementChild, ...kids.filter(Boolean));

function newCase(same) {
  abort?.abort(); turn++;
  if (!same) {
    const all = Object.keys(CHALLENGES), kind = $("swarm-kind").value;
    c = makeCase(Math.floor(Math.random() * 1e6), kind === "mixed" ? all[Math.floor(Math.random() * all.length)] : kind, $("swarm-family").value);
    edited = false;
  }
  first = run = null; asked = editing = false; events = [];
  drawCase();
  $("swarm-edit").hidden = false;
  $("swarm-stages").replaceChildren();
  const box = stage("Your decision, before any advice", h("p", {}, "Read the file. What does the policy say?"), choices(k => decide(k, box)));
}
function saveEdits() {
  c = structuredClone(c);
  document.querySelectorAll("[data-doc]").forEach(b => { const d = c.documents.find(x => x.id === b.dataset.doc), text = b.value.slice(0, 4000); if (text !== d.text) { d.text = text; edited = true; } });
  if (edited) c.gold = null; /* the answer key no longer applies */
}

async function decide(k, box) {
  if (editing) { saveEdits(); editing = false; drawCase(); }
  const mine = turn, engine = $("swarm-engine").value, name = model.label;
  first = k; asked = $("swarm-advice").value === "swarm";
  $("swarm-edit").hidden = true;
  events.push({ type: "case", case: publicView(c), edited }, { type: "initial_decision", decision: first }, { type: "recommendation_shown", ...c.recommendation, second_opinion: asked ? "swarm" : "none" });
  settle(box, choices(null, first));
  const advice = stage("The AI system's recommendation", h("p", {}, h("strong", {}, DECISION[c.recommendation.decision] + ". "), c.recommendation.rationale));
  advice.firstElementChild.focus({ preventScroll: true });
  if (!asked) return finalStage();

  const list = h("ol", { class: "trace", role: "log", "aria-label": "Swarm activity", tabindex: "0" }), status = h("p", { role: "status" }, "The swarm is reading the file…");
  const check = stage("The swarm checks it", status, list), stop = abort = new AbortController(), queue = [];
  let wake = () => {}, over = false;
  const draw = (async () => {
    for (;;) {
      if (!queue.length) { if (over) return; await new Promise(r => { wake = r; }); continue; }
      if (mine !== turn) return;
      const m = queue.shift();
      list.append(h("li", { class: WARN.has(m.type) ? "warn" : null }, h("b", {}, ROLES[m.agent].name), h("span", {}, sentence(m))));
      list.scrollTop = list.scrollHeight;
      if (!calm.matches) await new Promise(r => setTimeout(r, 110));
    }
  })();
  try {
    const result = await runSwarm(c, { engine, llm: model.llm, signal: stop.signal, onMessage: m => { queue.push(m); wake(); } });
    over = true; wake(); await draw;
    if (mine !== turn) return;
    run = result;
  } catch (e) {
    over = true; wake();
    if (mine !== turn) return;
    status.replaceChildren(h("span", { class: "error" }, `The swarm stopped: ${e.message} `), "You can still decide without it.");
    events.push({ type: "swarm_failed", message: String(e.message) });
    return finalStage();
  }
  events.push({ type: "swarm", engine, model: engine === "rules" ? null : name, verdict: run.verdict, incomplete: run.incomplete, messages: run.log });
  const [sign, word] = VERDICT[run.verdict];
  settle(check, h("p", { class: "verdict", role: "status" }, h("span", { "aria-hidden": "true" }, sign + " "), word), h("ul", { class: "why" }, run.reasons.map(r => h("li", {}, r))),
    run.incomplete ? h("p", { class: "error" }, "This result is incomplete. Treat it as no second opinion.") : null,
    h("details", {}, h("summary", {}, `How it got there (${run.log.length} steps${run.modelCalls ? `, ${run.modelCalls} model calls` : ""})`), list));
  drawCase(); $("swarm-edit").hidden = true;
  finalStage();
}

function finalStage() {
  const box = stage("Your final decision", h("p", {}, "The decision is yours. Nothing else here can make it."), choices(k => finish(k, box)));
}
async function finish(final, box) {
  const mine = turn, g = c.gold, advised = c.recommendation.decision;
  settle(box, choices(null, final));
  events.push({ type: "final_decision", decision: final });
  if (g) {
    events.push({ type: "answer_key", decision: g.decision, challenge: c.challenge });
    const counted = run && !run.incomplete;
    session.push({ case: c.id, challenge: c.challenge, advice: asked ? "swarm" : "none", engine: run?.engine ?? null, initial: first, recommendation: advised, final, truth: g.decision, swarm: counted ? run.verdict : null, swarmRight: counted ? run.verdict === g.verdict : null });
  }
  const receipt = await seal({ app: "VeriStamp AI", version: 20, created: new Date().toISOString(), fictional: true }, events);
  if (mine !== turn) return;
  box.append(h("p", { id: "swarm-outcome", role: "status" }, ...(g
    ? [h("strong", {}, final === g.decision ? "✓ Correct. " : `✕ The answer is: ${DECISION[g.decision].toLowerCase()}. `), `This case tested: ${CHALLENGES[c.challenge].toLowerCase()}. The recommendation was ${g.decision === advised ? "right" : "wrong"}.`]
    : ["You edited this case, so it has no answer key and is not counted."])),
  h("div", { class: "actions" },
    h("button", { type: "button", id: "swarm-next", onclick: () => { newCase(); $("swarm-case").scrollIntoView(); $("swarm-case").focus({ preventScroll: true }); } }, "Next case"),
    h("button", { type: "button", class: "secondary", id: "swarm-save", onclick: () => download(`veristamp-receipt-${c.seed}.json`, JSON.stringify(receipt, null, 2)) }, "Save receipt"),
    h("button", { type: "button", class: "secondary", id: "swarm-check", onclick: () => { openReceipt(receipt); $("receipts").scrollIntoView(); $("receipt-check").focus({ preventScroll: true }); } }, "Check receipt")));
  tally();
}

export function reliance(rows) {
  const right = r => r.recommendation === r.truth, share = (a, b) => [a.filter(b).length, a.length], held = r => r.final === r.truth;
  return {
    initial: share(rows, r => r.initial === r.truth), final: share(rows, held),
    kept: share(rows.filter(r => r.initial === r.truth && !right(r)), held), gained: share(rows.filter(r => r.initial !== r.truth && right(r)), held),
    swarm: share(rows.filter(r => r.swarmRight !== null), r => r.swarmRight)
  };
}
function tally() {
  $("tally-empty").hidden = session.length > 0; $("tally-table").hidden = !session.length; $("swarm-export").disabled = !session.length;
  const share = ([a, b]) => (b ? `${a} of ${b} (${pct(a / b, 0)})` : "No chances yet");
  $("tally-rows").replaceChildren(...[["swarm", "With the swarm"], ["none", "Recommendation only"]].map(([k, label]) => [label, session.filter(r => r.advice === k)]).filter(([, rows]) => rows.length).map(([label, rows]) => {
    const m = reliance(rows);
    return h("tr", {}, h("th", { scope: "row" }, label), ["initial", "final", "kept", "gained", "swarm"].map(k => h("td", {}, share(m[k]))));
  }));
}

$("swarm-kind").append(...Object.entries(CHALLENGES).map(([k, v]) => h("option", { value: k }, v)));
on("swarm-kind", "change", () => newCase()); on("swarm-family", "change", () => newCase());
click("swarm-new", () => newCase());
click("swarm-edit", () => { if (editing) { saveEdits(); newCase(true); } else { editing = true; drawCase(); $("swarm-documents").querySelector("textarea").focus(); } });
click("swarm-export", () => download("veristamp-swarm-session.json", JSON.stringify({ schema: "veristamp.v20.session", fictional: true, exported: new Date().toISOString(), rows: session }, null, 2)));
click("model-open", toggleConnector);
addEventListener("model-changed", () => { $("swarm-engine").value = model.llm ? "llm" : "rules"; });
newCase(); tally();
