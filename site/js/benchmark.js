import { setText, fillRows, loadJson } from "./dom.js";
import "./swarm/bench.js";

export const ready = loadJson("./v20-benchmark.json", d => d.version === "20.0" && Array.isArray(d.rows)).then(d => {
  setText("bench-lead", d.lead);
  fillRows("bench-rows", d.rows.map(r => [r.label, r.v19, r.v20, r.change]));
  setText("bench-env", d.environment);
}).catch(e => setText("bench-lead", `The benchmark could not load (${e.message}). Reload the page to try again.`));
