/* The case test, run in this browser. */
import { $, click, setText, pct, span, fillRows } from "../dom.js";
import { intervalChart } from "../charts.js";
import { makeSuite } from "./cases.js";
import { runSwarm } from "./orchestrator.js";
import { blindJudge, formCheck, singleJudge } from "./baselines.js";
import { score } from "./metrics.js";
import { model } from "./model.js";

export const share = { domain: [0, 1], ticks: [0, 0.25, 0.5, 0.75, 1], format: t => `${100 * t}%` };
export const accuracyRows = systems => [...systems].sort((a, b) => b.accuracy - a.accuracy).map(s => ({ label: s.name, marks: [{ value: s.accuracy, ci: s.accuracyCI }], text: `${pct(s.accuracy, 0)} (${span(s.accuracyCI, v => pct(v, 0))})` }));
export const detailRows = systems => systems.map(s => [s.name, `${s.correct} of ${s.n}`, `${s.caught} of ${s.bad}`, `${s.falseAlarms} of ${s.good}`, s.failures]);

let stop = null;
async function rerun() {
  if (stop) return stop.abort();
  const llm = model.llm, seed = $("rerun-seed").valueAsNumber, bar = $("rerun-progress");
  if (!Number.isInteger(seed) || seed < 0 || seed > 4e9) return setText("rerun-status", "Use a whole number from 0 to 4,000,000,000 as the seed.");
  const label = model.label, { signal } = stop = new AbortController(), cases = makeSuite({ perChallenge: 8, seed, family: $("rerun-family").value });
  const swarm = engine => async c => { const r = await runSwarm(c, { engine, llm, signal }); return r.incomplete ? null : r.verdict; }, once = judge => c => judge(c, q => llm({ ...q, signal }));
  const systems = [["Rubber stamp", async () => "support"], ["V19 rule check", async c => formCheck(c)], ["Swarm, rules only", swarm("rules")],
    ...(llm ? [["One model, sees the advice", once(singleJudge)], ["One model, advice hidden", once(blindJudge)], ["Swarm with model", swarm("llm")]] : [])].map(([name, run]) => ({ name, run, rows: [] }));
  setText("rerun", "Stop"); setText("rerun-status", "Running…"); bar.value = 0; bar.hidden = false;
  try {
    for (const c of cases) {
      for (const s of systems) {
        let verdict = null;
        try { verdict = await s.run(c); } catch (e) { if (e.fatal || signal.aborted) throw e; }
        s.rows.push({ gold: c.gold.verdict, verdict });
      }
      bar.value++;
      await new Promise(r => setTimeout(r));
      signal.throwIfAborted();
    }
    const done = systems.map(s => ({ name: s.name, ...score(s.rows) }));
    intervalChart("rerun-chart", { ...share, rows: accuracyRows(done) });
    fillRows("rerun-rows", detailRows(done)); $("rerun-table").hidden = false;
    setText("rerun-status", `Share of 64 cases handled correctly, with 95% intervals. Seed ${seed}, run in this browser ${llm ? `with ${label}` : "without a model"}.`);
  } catch (e) { setText("rerun-status", signal.aborted ? "Stopped." : e.message); }
  stop = null; bar.hidden = true; setText("rerun", "Run 64 cases");
}
click("rerun", rerun);
const note = () => setText("rerun-note", model.llm ? "Includes the connected model, so it makes several hundred model calls." : "Connect a model in the swarm console to include it.");
addEventListener("model-changed", note); note();
