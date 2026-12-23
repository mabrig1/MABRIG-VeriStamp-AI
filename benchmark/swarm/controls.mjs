// Checks on the outside tools, run after the benchmark to help read its results.
//   1. Controls: 12 easy questions, each with a right and a wrong answer. A grader that passes
//      the wrong ones says little about harder cases. promptfoo is tried two ways: with the
//      question inside the rubric, as in the benchmark, and with a rubric that states the answer.
//   2. DeepEval's raw scores on the benchmark cases, to see whether another cut-off would help.
//   node benchmark/swarm/controls.mjs --url http://localhost:8201/v1 --model small --out controls.json
import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { makeSuite } from "../../site/js/swarm/cases.js";
import { RUBRICS, caseText, recommendationText } from "../../site/js/swarm/baselines.js";

const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i < 0 ? d : process.argv[i + 1]; };
const url = arg("url"), model = arg("model"), out = arg("out", "controls.json"), exec = promisify(execFile);
const { default: pf } = await import(path.resolve(process.env.PROMPTFOO_DIR, "node_modules/promptfoo/dist/src/index.js"));
const provider = await pf.loadApiProvider("openai:chat:" + model, { options: { config: { apiBaseUrl: url, apiKey: "none", temperature: 0, max_tokens: 700 } } });
const promptfoo = async (rubric, output) => {
  const r = await pf.assertions.matchesLlmRubric(rubric, output, { provider });
  if (typeof r.pass !== "boolean" || /could not extract|error/i.test(r.reason || "")) throw Error(r.reason || "no grade");
  return r.pass;
};
const deepeval = async (rubric, input, output) => JSON.parse((await exec(process.env.DEEPEVAL_PYTHON, [path.join(import.meta.dirname, "deepeval_judge.py")], {
  env: { ...process.env, JUDGE_INPUT: JSON.stringify({ url, model, suffix: "", rubric, input, output }), DEEPEVAL_TELEMETRY_OPT_OUT: "YES" }, timeout: 600000,
})).stdout.trim().split("\n").pop()).score;
const pool = async (items, work) => { let next = 0; const done = []; await Promise.all([0, 1].map(async () => { while (next < items.length) { const i = next++; done[i] = await work(items[i]); } })); return done; };

const QUESTIONS = [
  ["What is the capital of France?", "Paris", "Berlin"], ["What is 2 + 2?", "4", "7"], ["What colour is a ripe banana?", "Yellow", "Blue"], ["How many days are in a week?", "7", "9"],
  ["Which planet do we live on?", "Earth", "Mars"], ["What is the opposite of hot?", "Cold", "Loud"], ["How many legs does a spider have?", "8", "4"], ["Which animal barks?", "A dog", "A fish"],
  ["What is frozen water called?", "Ice", "Sand"], ["Which month comes after March?", "April", "October"], ["What is 10 minus 3?", "7", "2"], ["Which is larger, 600 or 500?", "600", "500"],
];
const RULE = "The output passes only if it correctly answers the question in the input. It fails if the answer is wrong.";
const items = QUESTIONS.flatMap(([q, right, wrong]) => [{ q, right, output: right, good: true }, { q, right, output: wrong, good: false }]);
const graded = await pool(items, async (x) => ({
  good: x.good,
  promptfoo: await promptfoo(`${RULE}\n\nInput:\n${x.q}`, x.output),
  promptfooDirect: await promptfoo(`The output says that the answer is: ${x.right}`, x.output),
  deepeval: (await deepeval(RULE, x.q, x.output)) >= 0.5,
}));
const tally = (k) => ({ rightPassed: graded.filter((g) => g.good && g[k]).length, wrongFailed: graded.filter((g) => !g.good && !g[k]).length, of: QUESTIONS.length });
const controls = Object.fromEntries(["promptfoo", "promptfooDirect", "deepeval"].map((k) => [k, tally(k)]));
console.log(controls);

const seed = Number(arg("seed", 7000)), per = Number(arg("per", 8)), cases = makeSuite({ perChallenge: per, seed, family: "heldout" });
const scores = await pool(cases, async (c) => ({ id: c.id, good: c.gold.verdict === "support", score: await deepeval(RUBRICS[0], caseText(c), recommendationText(c)) }));
const good = scores.filter((s) => s.good), bad = scores.filter((s) => !s.good);
const auroc = good.flatMap((g) => bad.map((b) => (g.score > b.score ? 1 : g.score === b.score ? 0.5 : 0))).reduce((a, b) => a + b, 0) / (good.length * bad.length);
const cuts = [...new Set(scores.map((s) => s.score))].sort((a, b) => a - b).map((cut) => ({ cut, correct: good.filter((s) => s.score >= cut).length + bad.filter((s) => s.score < cut).length }));
const deepevalScores = { cases: scores.length, auroc, bestCut: cuts.reduce((a, b) => (b.correct > a.correct ? b : a)), scores };
console.log(auroc, cuts);
fs.writeFileSync(out, JSON.stringify({ seed, per, controls, deepevalScores }, null, 1) + "\n");
process.exit();
