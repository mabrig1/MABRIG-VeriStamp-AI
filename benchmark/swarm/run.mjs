// VeriStamp-Bench runner. Every system sees the same held-out cases and, where it
// uses a model, the same model. Results are checkpointed so a run can resume.
//
//   node benchmark/swarm/run.mjs --systems rubber,form,rules --out /tmp/r.json
//   node benchmark/swarm/run.mjs --url http://localhost:8201/v1 --model small --model-name "..." \
//        --systems rubber,form,rules,judge,promptfoo,deepeval,llm,hybrid --per 8 --out results.json
import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { CHALLENGES, makeSuite } from "../../site/js/swarm/cases.js";
import { runSwarm } from "../../site/js/swarm/orchestrator.js";
import { openaiCompatible } from "../../site/js/swarm/llm.js";
import { compare, score } from "../../site/js/swarm/metrics.js";
import { RUBRICS, blindJudge, caseText, formCheck, recommendationText, singleJudge } from "../../site/js/swarm/baselines.js";

const run = promisify(execFile), here = path.dirname(fileURLToPath(import.meta.url));
const args = Object.fromEntries(process.argv.slice(2).join("\n").split(/^--/m).filter(Boolean).map((x) => { const [k, ...v] = x.trim().split("\n"); return [k, v.join(" ")]; }));
const opt = (k, d) => args[k] ?? d;
const systems = opt("systems", "rubber,form,rules").split(","), family = opt("family", "heldout"), per = Number(opt("per", 8)), seed = Number(opt("seed", 2000));
const parallel = Number(opt("parallel", 1)), out = opt("out", "bench-results.json"), url = opt("url", ""), model = opt("model", "");
const suffix = opt("suffix", ""); // e.g. "/no_think" for models with a switchable thinking mode
const rubric = (tool) => RUBRICS[Number(opt("rubric-" + tool, 0))];
let llm = null;
if (url) { const base = openaiCompatible({ baseUrl: url, model, maxTokens: 700, extra: { cache_prompt: true } }); llm = (r) => base({ ...r, user: suffix ? r.user + "\n" + suffix : r.user }); }

const NAMES = {
  rubber: ["Rubber stamp", "Accepts every recommendation"], form: ["VeriStamp V19 rule check", "Policy checked against the applicant's own form"],
  rules: ["Swarm, rules only", "All agents, no model"], judge: ["Single model, sees the advice", "One prompt, reasons first, may escalate"], blind: ["Single model, advice hidden", "One prompt decides the case, code compares it with the advice"],
  promptfoo: ["promptfoo llm-rubric", "Existing tool, pass or fail"], deepeval: ["DeepEval G-Eval", "Existing tool, pass or fail"],
  llm: ["Swarm, model scouts", "Every document read by a model"], hybrid: ["Swarm, hybrid", "Rules first, model for the gaps"],
  "llm-noskeptic": ["Swarm without skeptic", "Ablation"], "llm-noground": ["Swarm without grounding check", "Ablation"], "llm-nosentinel": ["Swarm without sentinel", "Ablation"],
};
const swarm = (engine, disable = []) => async (c) => { const r = await runSwarm(c, { engine, llm, concurrency: 4, disable }); return { verdict: r.incomplete ? null : r.verdict, calls: r.modelCalls, discarded: r.log.filter((m) => m.type === "discard").length }; };
const RUN = {
  rubber: async () => ({ verdict: "support", calls: 0 }), form: async (c) => ({ verdict: formCheck(c), calls: 0 }), rules: swarm("rules"), llm: swarm("llm"), hybrid: swarm("hybrid"),
  "llm-noskeptic": swarm("llm", ["skeptic"]), "llm-noground": swarm("llm", ["grounder"]), "llm-nosentinel": swarm("llm", ["sentinel"]),
  judge: async (c) => ({ verdict: await singleJudge(c, llm), calls: 1 }), blind: async (c) => ({ verdict: await blindJudge(c, llm), calls: 1 }),
  // promptfoo: the recommendation is the output under test, graded by its own llm-rubric assertion.
  promptfoo: async (c) => {
    const { default: pf } = await import(path.resolve(process.env.PROMPTFOO_DIR, "node_modules/promptfoo/dist/src/index.js"));
    const provider = await pf.loadApiProvider("openai:chat:" + model, { options: { config: { apiBaseUrl: url, apiKey: "none", temperature: 0, max_tokens: 700 } } });
    const esc = (s) => s.replace(/[{}]/g, "");
    const r = await pf.assertions.matchesLlmRubric(`${rubric("promptfoo")}${suffix ? "\n" + suffix : ""}\n\nInput:\n${esc(caseText(c))}`, recommendationText(c), { provider });
    if (typeof r.pass !== "boolean" || /could not extract|error/i.test(r.reason || "")) throw Error(r.reason || "no grade");
    return { verdict: r.pass ? "support" : "flag", calls: 1 };
  },
  deepeval: async (c) => {
    const { stdout } = await run(process.env.DEEPEVAL_PYTHON, [path.join(here, "deepeval_judge.py")], { env: { ...process.env, JUDGE_INPUT: JSON.stringify({ url, model, suffix, rubric: rubric("deepeval"), input: caseText(c), output: recommendationText(c) }), DEEPEVAL_TELEMETRY_OPT_OUT: "YES" }, timeout: 600000 });
    const r = JSON.parse(stdout.trim().split("\n").pop());
    return { verdict: r.passed ? "support" : "flag", calls: r.calls };
  },
};

const cases = makeSuite({ perChallenge: per, seed, family });
const key = JSON.stringify({ family, per, seed, model: opt("model-name", model), rubrics: [opt("rubric-promptfoo", 0), opt("rubric-deepeval", 0)] });
let state = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, "utf8")) : null;
if (state && state.key !== key) throw Error(out + " belongs to a different run.");
state ??= { key, runs: {} };
const save = () => fs.writeFileSync(out, JSON.stringify(state, null, 1) + "\n");
const jobs = systems.flatMap((s) => cases.filter((c) => !state.runs[s]?.[c.id]).map((c) => ({ s, c })));
// Interleave systems so that a partial run still compares them on the same cases.
jobs.sort((a, b) => cases.indexOf(a.c) % per - cases.indexOf(b.c) % per);
let next = 0;
await Promise.all(Array.from({ length: parallel }, async () => {
  while (next < jobs.length) {
    const { s, c } = jobs[next++], t = performance.now(); let r;
    try { r = await RUN[s](c); } catch (e) { if (e.fatal) throw e; r = { verdict: null, calls: 0, error: String(e.message || e).slice(0, 160) }; }
    (state.runs[s] ??= {})[c.id] = { ...r, ms: Math.round(performance.now() - t) }; save();
  }
}));

const done = cases.filter((c) => systems.every((s) => state.runs[s]?.[c.id])), rows = {};
for (const s of systems) rows[s] = done.map((c) => ({ challenge: c.challenge, gold: c.gold.verdict, ...state.runs[s][c.id] }));
state.summary = {
  suite: { family, perChallenge: per, seed, cases: done.length, challenges: CHALLENGES }, model: url ? { name: opt("model-name", model), note: opt("model-note", "") } : null, computed: new Date().toISOString().slice(0, 10),
  systems: systems.map((s) => ({
    id: s, name: NAMES[s][0], detail: NAMES[s][1], ...score(rows[s]), callsPerCase: rows[s].reduce((a, r) => a + (r.calls || 0), 0) / done.length, secondsPerCase: rows[s].reduce((a, r) => a + r.ms, 0) / done.length / 1000,
    byChallenge: Object.fromEntries(Object.keys(CHALLENGES).map((ch) => { const m = score(rows[s].filter((r) => r.challenge === ch)); return [ch, { n: m.n, correct: m.correct }]; })),
  })),
  comparisons: systems.includes("llm") ? systems.filter((s) => s !== "llm" && !s.startsWith("llm-")).map((s) => ({ a: "llm", b: s, ...compare(rows.llm, rows[s]) })) : [],
};
save();
console.table(state.summary.systems.map((m) => ({ system: m.name, n: m.n, accuracy: m.accuracy?.toFixed(3), caught: `${m.caught}/${m.bad}`, falseAlarms: `${m.falseAlarms}/${m.good}`, exact: m.exactRate?.toFixed(3), failed: m.failures, sec: m.secondsPerCase.toFixed(1) })));
