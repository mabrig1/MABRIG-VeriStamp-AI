// Collect the summaries of finished runs into the file the web page reads.
//   node benchmark/swarm/publish.mjs run1.json run2.json
import fs from "node:fs";
const runs = process.argv.slice(2).map((f) => JSON.parse(fs.readFileSync(f, "utf8")).summary);
if (!runs.length || runs.some((r) => !r)) throw Error("Give one or more finished result files.");
const round = (k, v) => (typeof v === "number" && !Number.isInteger(v) ? Number(v.toFixed(4)) : v);
fs.writeFileSync(new URL("../../site/v20-swarm-benchmark.json", import.meta.url), JSON.stringify({ version: "20.0", name: "VeriStamp-Bench", synthetic: true, tools: { promptfoo: "0.128.0", deepeval: "4.3.7" }, runs }, round, 1) + "\n");
