// Collect a finished run and its controls into the file the web page reads.
//   node benchmark/swarm/publish.mjs results.json controls.json
import fs from "node:fs";
const [result, control] = process.argv.slice(2, 4).map((f) => JSON.parse(fs.readFileSync(f, "utf8")));
if (!result?.summary || !control?.controls) throw Error("Give a finished result file and its controls file.");
if (control.seed !== result.summary.suite.seed || control.per !== result.summary.suite.perChallenge) throw Error("The controls belong to a different run.");
const { scores, ...cutoff } = control.deepevalScores, runs = [{ ...result.summary, controls: control.controls, deepevalCutoff: cutoff }];
const round = (k, v) => (typeof v === "number" && !Number.isInteger(v) ? Number(v.toFixed(4)) : v);
fs.writeFileSync(new URL("../../site/v20-swarm-benchmark.json", import.meta.url), JSON.stringify({ version: "20.0", name: "VeriStamp-Bench", synthetic: true, tools: { promptfoo: "0.128.0", deepeval: "4.3.7" }, runs }, round, 1) + "\n");
