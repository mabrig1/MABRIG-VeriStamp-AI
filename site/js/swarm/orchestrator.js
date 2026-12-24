// Runs the swarm on one case. All communication goes through an append-only
// blackboard so that the full deliberation can be replayed, hashed and audited.
import { FIELDS, analyse, arbitrate, audit, ground, llmFollowup, llmScout, ruleScout, sentinel } from "./agents.js";
import { publicView } from "./cases.js";

async function pool(jobs, size) {
  const out = Array(jobs.length); let next = 0;
  await Promise.all(Array.from({ length: Math.min(size, jobs.length) }, async () => { while (next < jobs.length) { const i = next++; out[i] = await jobs[i](); } }));
  return out;
}

// engine: "rules" (no model), "llm" (every scout is a model call) or
// "hybrid" (rules first; a model is asked only about what the rules could not read).
export async function runSwarm(input, { engine = "rules", llm = null, onMessage = () => {}, concurrency = 3, signal, disable = [] } = {}) {
  if (!["rules", "llm", "hybrid"].includes(engine)) throw Error("Unknown swarm engine.");
  if (engine !== "rules" && typeof llm !== "function") throw Error("This engine needs a connected model.");
  const c = publicView(input), log = [], off = new Set(disable);
  let calls = 0, errors = 0;
  const post = (agent, type, data) => { signal?.throwIfAborted(); const m = { seq: log.length + 1, agent, type, data }; log.push(m); onMessage(m); return m; };
  const ask = (req) => { calls++; return llm(req); };

  post("coordinator", "plan", { questions: c.policy.clauses.map((k) => ({ clause: k.id, field: k.field })), assignments: c.documents.map((d) => ({ doc: d.id, type: d.type })), engine });

  const text = {};
  for (const d of c.documents) {
    const s = off.has("sentinel") ? { clean: d.text, quarantined: [] } : sentinel(d);
    text[d.id] = s.clean;
    if (s.quarantined.length) post("sentinel", "quarantine", { doc: d.id, sentences: s.quarantined });
  }

  const claims = [];
  const accept = (d, found, source) => {
    for (const claim of found) {
      const g = off.has("grounder") ? { ok: true } : ground(claim, text[d.id]);
      if (g.ok) { const clean = { doc: d.id, field: claim.field, value: claim.value, quote: claim.quote, source }; claims.push(clean); post("scout", "claim", clean); }
      else post("grounder", "discard", { doc: d.id, field: claim.field, value: claim.value, quote: claim.quote, reason: g.reason });
    }
    if (!found.length) post("scout", "nothing_found", { doc: d.id, source });
  };
  const failed = (d, e) => { if (signal?.aborted || e?.name === "AbortError") throw e; if (e?.fatal) throw e; errors++; post("scout", "error", { doc: d.id, message: String(e?.message || e).slice(0, 200) }); };

  await pool(c.documents.map((d) => async () => {
    if (engine === "llm") { try { accept(d, await llmScout(d, text[d.id], ask, signal), "model"); } catch (e) { failed(d, e); } }
    else accept(d, ruleScout(text[d.id]), "rules");
  }), concurrency);

  // The skeptic reopens the search for any policy question without official evidence.
  const gaps = () => { const { facts } = audit(claims, c.documents); return Object.keys(FIELDS).filter((f) => facts[f].status === "missing"); };
  const open = gaps();
  if (open.length && !off.has("skeptic")) {
    post("skeptic", "gap", { fields: open, action: engine === "rules" ? "none available without a model" : "second look at official documents" });
    if (engine !== "rules") {
      await pool(open.flatMap((field) => c.documents.filter((d) => d.authority === "official").map((d) => async () => {
        try { accept(d, await llmFollowup(d, text[d.id], field, ask, signal), "model, second look"); } catch (e) { failed(d, e); }
      })), concurrency);
    }
  }

  const { facts, flags } = audit(claims, c.documents);
  post("auditor", "facts", { facts, flags });
  const findings = analyse(c.policy, facts);
  post("analyst", "findings", findings);
  const result = arbitrate(findings, c.recommendation);
  // A gap left by a failed model call is a technical failure, not a finding about the case.
  result.incomplete = errors > 0 && result.verdict === "escalate";
  if (result.incomplete) result.reasons.unshift(`${errors} model request${errors > 1 ? "s" : ""} failed, so some documents may not have been read.`);
  post("arbiter", "verdict", result);
  return { caseId: c.id, engine, ...result, findings, facts, flags, log, modelCalls: calls, modelErrors: errors };
}
