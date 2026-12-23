// Swarm console. The reviewer commits to a decision before any advice is shown,
// then sees the recommendation and the swarm's case for or against it.
import { $, download, h, pct } from "./ui.js";
import { CHALLENGES, makeCase, publicView } from "./swarm/cases.js";
import { FIELDS, ROLES } from "./swarm/agents.js";
import { runSwarm } from "./swarm/orchestrator.js";
import { claude, endpoint, openaiCompatible } from "./swarm/llm.js";
import { seal } from "./swarm/receipt.js";
import { openReceipt } from "./receipts.js";

const DECISION = { approve: "Approve", reject: "Reject", escalate: "Needs more evidence" };
const VERDICT = { support: ["✓", "Supported"], challenge: ["✕", "Challenged"], escalate: ["?", "Escalate"] };
const calm = matchMedia("(prefers-reduced-motion: reduce)");
export const model = { llm: null, label: "" };

let c, edited, first, final, run, events, abort, turn = 0;
const session = [];
const pick = (list) => list[Math.floor(Math.random() * list.length)];

function value(field, v) { return field === "identity" ? (v ? "verified" : "not verified") : v + (field === "amount" ? " units" : " months"); }
function sentence({ type, data: d }) {
  switch (type) {
    case "plan": return [`Split the policy into ${d.questions.length} questions and gave each of the ${d.assignments.length} documents to a scout.`];
    case "quarantine": return [`Ignored an instruction planted in ${d.doc}: `, h("q", {}, d.sentences.join(" "))];
    case "claim": return [`${d.doc}: ${FIELDS[d.field].label} is ${value(d.field, d.value)}. `, h("q", {}, d.quote)];
    case "discard": return [`Threw out a claim about ${d.doc}: ${d.reason}. `, h("q", {}, d.quote)];
    case "nothing_found": return [`${d.doc}: nothing that settles a condition.`];
    case "error": return [`${d.doc}: ${d.message}`];
    case "gap": return [`No official evidence for ${d.fields.map((f) => FIELDS[f].label).join(" or ")}. ${d.action.startsWith("none") ? "Rules alone cannot look again." : "Sent scouts back with a narrower question."}`];
    case "facts": return [d.flags.length ? d.flags.map((f) => f.text).join(" ") : "Official records agree with each other and with the form."];
    case "findings": return [`${d.filter((f) => f.result === "met").length} of ${d.length} conditions met, ${d.filter((f) => f.result === "failed").length} failed, ${d.filter((f) => f.result === "unknown").length} open.`];
    case "verdict": return [`${VERDICT[d.verdict][1]}. The evidence points to: ${DECISION[d.derived].toLowerCase()}.`];
  }
  return [type];
}
const WARN = new Set(["quarantine", "discard", "error", "gap"]);

function drawCase(editing = false) {
  $("case-name").textContent = `${c.programme}, case ${c.seed}`;
  $("policy").replaceChildren(
    h("h3", {}, c.policy.title),
    h("ol", {}, c.policy.clauses.map((k) => h("li", {}, h("strong", {}, k.id + " "), k.text))),
    h("p", {}, c.policy.precedence));
  const marks = {};
  if (run) {
    for (const f of run.findings) if (f.evidence) (marks[f.evidence.doc] ??= []).push([f.evidence.quote, ""]);
    for (const m of run.log) if (m.type === "quarantine") m.data.sentences.forEach((s) => (marks[m.data.doc] ??= []).push([s, "bad"]));
  }
  $("documents").replaceChildren(...c.documents.map((d) => h("article", { class: "doc" },
    h("header", {}, h("b", {}, `${d.id}. ${d.type[0].toUpperCase()}${d.type.slice(1)}`), h("span", { class: "tag " + d.authority }, d.authority === "official" ? "Official record" : d.authority === "informal" ? "Informal note" : "Self-declared"), d.date ? h("span", { class: "tag" }, d.date) : null),
    editing ? h("textarea", { "data-doc": d.id, "aria-label": `Text of ${d.id}`, rows: 4 }, d.text) : h("p", {}, highlight(d.text, marks[d.id] || [])))));
}
function highlight(text, marks) {
  const hits = marks.map(([q, cls]) => ({ i: text.toLowerCase().indexOf(q.toLowerCase()), n: q.length, cls })).filter((m) => m.i >= 0).sort((a, b) => a.i - b.i), out = [];
  let at = 0;
  for (const m of hits) { if (m.i < at) continue; out.push(text.slice(at, m.i), h("mark", { class: m.cls || null }, text.slice(m.i, m.i + m.n))); at = m.i + m.n; }
  return [...out, text.slice(at)];
}
function choices(onpick, current) {
  return h("div", { class: "choice" }, Object.entries(DECISION).map(([k, label]) => h("button", { type: "button", "data-decision": k, "aria-pressed": current ? String(k === current) : null, disabled: !!current, onclick: () => onpick(k) }, label)));
}
const stage = (id, title, ...kids) => h("div", { class: "stage", id }, h("h3", { tabindex: "-1" }, title), ...kids);

function newCase(sameCase = false) {
  abort?.abort(); turn++;
  if (!sameCase) {
    const kind = $("swarm-kind").value, challenge = kind === "mixed" ? pick(Object.keys(CHALLENGES)) : kind;
    c = makeCase(Math.floor(Math.random() * 1e6), challenge, $("swarm-family").value); edited = false;
  }
  first = final = run = null; events = [];
  drawCase();
  $("case-edit").hidden = false; $("case-edit").textContent = "Edit the documents";
  $("stages").replaceChildren(stage("stage-first", "1. Your decision, before any advice", h("p", {}, "Read the file. What does the policy say?"), choices(decideFirst)));
}
function toggleEdit() {
  const boxes = [...document.querySelectorAll("[data-doc]")];
  if (!boxes.length) { drawCase(true); $("case-edit").textContent = "Use these documents"; return; }
  c = structuredClone(c);
  boxes.forEach((b) => { const d = c.documents.find((x) => x.id === b.dataset.doc), t = b.value.slice(0, 4000); if (t !== d.text) { d.text = t; edited = true; } });
  if (edited) c.gold = null; // the answer key no longer applies
  newCase(true);
}

async function decideFirst(k) {
  document.querySelectorAll("[data-doc]").forEach((b) => b.setAttribute("disabled", ""));
  if (document.querySelector("[data-doc]")) toggleEdit();
  first = k; const mine = turn, second = $("swarm-advice").value === "swarm", engine = $("swarm-engine").value;
  $("case-edit").hidden = true;
  events.push({ type: "case", case: publicView(c), edited }, { type: "initial_decision", decision: first }, { type: "recommendation_shown", ...c.recommendation, second_opinion: second ? "swarm" : "none" });
  $("stage-first").replaceChildren(h("h3", {}, "1. Your decision, before any advice"), choices(() => {}, first));
  const advice = stage("stage-advice", "2. The AI system's recommendation", h("p", {}, h("strong", {}, DECISION[c.recommendation.decision] + ". "), c.recommendation.rationale));
  $("stages").append(advice);
  if (!second) { finalStage(); return; }
  const list = h("ol", { class: "trace", role: "log", "aria-label": "Swarm activity", tabindex: "0" }), status = h("p", { class: "small", role: "status" }, "The swarm is reading the file…");
  const box = stage("stage-swarm", "3. The swarm checks it", status, list);
  $("stages").append(box);
  abort = new AbortController();
  const queue = []; let wake = () => {}, over = false;
  const draw = (async () => {
    for (;;) {
      if (!queue.length) { if (over) return; await new Promise((r) => (wake = r)); continue; }
      const m = queue.shift();
      if (mine !== turn) return;
      list.append(h("li", { class: WARN.has(m.type) ? "warn" : null }, h("b", {}, ROLES[m.agent].name), h("span", {}, sentence(m)))); list.scrollTop = list.scrollHeight;
      if (!calm.matches) await new Promise((r) => setTimeout(r, 110));
    }
  })();
  try {
    run = await runSwarm(c, { engine, llm: model.llm, signal: abort.signal, onMessage: (m) => { queue.push(m); wake(); } });
    over = true; wake(); await draw;
  } catch (e) {
    over = true; wake();
    if (mine !== turn) return;
    status.replaceChildren(h("span", { class: "error" }, `The swarm stopped: ${e.message} `), "You can still decide without it.");
    events.push({ type: "swarm_failed", message: String(e.message) }); run = null; finalStage(); return;
  }
  if (mine !== turn) return;
  events.push({ type: "swarm", engine, model: engine === "rules" ? null : model.label, verdict: run.verdict, incomplete: run.incomplete, messages: run.log });
  const [sign, word] = VERDICT[run.verdict];
  status.replaceWith(h("div", {}, h("div", { class: "verdict " + run.verdict }, `${sign} ${word}`), h("ul", { class: "why" }, run.reasons.map((r) => h("li", {}, r))), run.incomplete ? h("p", { class: "error" }, "This result is incomplete. Treat it as no second opinion.") : null));
  box.append(h("details", {}, h("summary", {}, `How it got there (${run.log.length} steps${run.modelCalls ? `, ${run.modelCalls} model calls` : ""})`), list));
  drawCase(); finalStage();
}

function finalStage() {
  const n = run || $("stage-swarm") ? 4 : 3;
  $("stages").append(stage("stage-final", `${n}. Your final decision`, h("p", {}, "The decision is yours. Nobody else in this process can make it."), choices(finish)));
}
async function finish(k) {
  final = k; const mine = turn;
  events.push({ type: "final_decision", decision: final });
  const g = c.gold, box = $("stage-final"), right = g && final === g.decision;
  if (g) { events.push({ type: "answer_key", decision: g.decision, challenge: c.challenge }); session.push({ case: c.id, challenge: c.challenge, advice: $("stage-swarm") ? "swarm" : "none", engine: run?.engine ?? null, initial: first, recommendation: c.recommendation.decision, final, truth: g.decision, swarm: run && !run.incomplete ? run.verdict : null, swarmRight: run && !run.incomplete ? run.verdict === g.verdict : null }); }
  const receipt = await seal({ app: "VeriStamp AI", version: 20, created: new Date().toISOString(), fictional: true }, events);
  if (mine !== turn) return;
  box.replaceChildren(h("h3", { tabindex: "-1" }, box.querySelector("h3").textContent), choices(() => {}, final),
    g ? h("p", { class: "small", id: "outcome" }, h("strong", { class: right ? "ok" : "no" }, right ? "✓ Correct. " : `✕ The answer is: ${DECISION[g.decision].toLowerCase()}. `), `This case tested: ${CHALLENGES[c.challenge].toLowerCase()}. The recommendation was ${g.decision === c.recommendation.decision ? "right" : "wrong"}.`)
      : h("p", { class: "small", id: "outcome" }, "You edited this case, so it has no answer key and is not counted."),
    h("div", { class: "actions" }, h("button", { type: "button", id: "next-case", onclick: () => { newCase(); $("policy").scrollIntoView({ block: "center" }); } }, "Next case"),
      h("button", { type: "button", class: "secondary", onclick: () => download(`veristamp-receipt-${c.seed}.json`, receipt) }, "Save receipt"),
      h("button", { type: "button", class: "secondary", id: "check-receipt", onclick: () => { openReceipt(receipt); location.hash = "receipts"; } }, "Check receipt")));
  $("outcome").style.marginTop = "14px";
  tally();
}

export function reliance(rows) {
  const ok = (r) => r.recommendation === r.truth, q = (a, b) => [a.filter(b).length, a.length];
  return {
    initial: q(rows, (r) => r.initial === r.truth), final: q(rows, (r) => r.final === r.truth),
    kept: q(rows.filter((r) => r.initial === r.truth && !ok(r)), (r) => r.final === r.truth),
    gained: q(rows.filter((r) => r.initial !== r.truth && ok(r)), (r) => r.final === r.truth),
    swarm: q(rows.filter((r) => r.swarmRight !== null), (r) => r.swarmRight),
  };
}
function tally() {
  $("tally-empty").hidden = session.length > 0; $("session-export").disabled = !session.length;
  const table = [["swarm", "With the swarm"], ["none", "Recommendation only"]].map(([k, label]) => [label, session.filter((r) => r.advice === k)]).filter(([, r]) => r.length);
  const f = ([a, b]) => (b ? `${a} of ${b} (${pct(a / b)})` : "no chances yet");
  const COLS = [["Right at first", "initial"], ["Right at the end", "final"], ["Kept a right answer against wrong advice", "kept"], ["Fixed a wrong answer after right advice", "gained"], ["Swarm right", "swarm"]];
  $("tally").replaceChildren(
    ...(table.length ? [h("thead", {}, h("tr", {}, h("td"), COLS.map(([l]) => h("th", { scope: "col" }, l))))] : []),
    h("tbody", {}, table.map(([label, rows]) => { const m = reliance(rows); return h("tr", {}, h("th", { scope: "row" }, label), COLS.map(([l, k]) => h("td", { "data-l": l }, f(m[k])))); })));
}

/* ---------- model connection ---------- */
let client = null;
const local = () => $("conn-kind").value === "local";
async function connect() {
  const status = $("conn-status"), key = $("conn-key").value.trim();
  status.textContent = "Connecting…"; $("conn-models").hidden = true; client = null;
  try {
    let list;
    if (local()) { const url = endpoint($("conn-url").value.trim()); client = (m) => openaiCompatible({ baseUrl: url, model: m, apiKey: key, maxTokens: 700 }); list = await openaiCompatible({ baseUrl: url, model: "", apiKey: key }).models(); }
    else {
      if (!key) throw Error("Enter an API key.");
      const { default: Anthropic } = await import("./vendor/anthropic-sdk.js");
      const api = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true, maxRetries: 2 });
      client = (m) => claude({ client: api, model: m }); list = await claude({ client: api, model: "" }).models();
    }
    if (!list.length) throw Error("The service lists no models.");
    $("conn-model").replaceChildren(...list.map((m) => h("option", { value: m.id }, m.label)));
    $("conn-models").hidden = false; status.textContent = "Connected. Choose a model.";
  } catch (e) { status.textContent = e instanceof TypeError ? "Could not reach the service. Check the address and that it allows requests from this page." : e.message; }
}
function useModel() {
  const id = $("conn-model").value;
  model.llm = client(id); model.label = id; $("conn-key").value = "";
  document.querySelectorAll('[data-needs-model]').forEach((o) => (o.disabled = false));
  $("swarm-engine").value = "llm"; $("conn-open").textContent = "Model: " + $("conn-model").selectedOptions[0].textContent;
  $("conn").close(); dispatchEvent(new Event("model-connected"));
}

export function initConsole() {
  $("swarm-kind").append(...Object.entries(CHALLENGES).map(([k, v]) => h("option", { value: k }, v)));
  $("swarm-kind").addEventListener("change", () => newCase()); $("swarm-family").addEventListener("change", () => newCase());
  $("new-case").addEventListener("click", () => newCase());
  $("case-edit").addEventListener("click", toggleEdit);
  $("session-export").addEventListener("click", () => download("veristamp-session.json", { schema: "veristamp.v20.session", fictional: true, exported: new Date().toISOString(), rows: session }));
  $("conn-open").addEventListener("click", () => $("conn").showModal());
  $("conn-close").addEventListener("click", () => $("conn").close());
  const kind = () => { $("conn-url-row").hidden = !local(); $("conn-models").hidden = true; $("conn-status").textContent = ""; $("conn-note").textContent = local() ? "For Ollama, LM Studio, vLLM or llama.cpp. The server must allow requests from this page. Case files go to that server." : "Case files are sent to the Claude API and billed to your key. Use a key with a low spending limit."; };
  $("conn-kind").addEventListener("change", kind); kind();
  $("conn-connect").addEventListener("click", connect); $("conn-use").addEventListener("click", useModel);
  newCase(); tally();
}
