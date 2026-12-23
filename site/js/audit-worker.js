/* Parses and audits a dataset off the main thread. The data stays inside this worker. */
import { parseCsv, guessMapping, toTrials, auditDataset } from "./core.js";
let table = null;
addEventListener("message", ({ data }) => {
  try {
    if (data.type === "parse") {
      table = null;
      const parsed = parseCsv(data.text);
      if (parsed.length < 2) throw Error("The file needs a header row and at least one decision.");
      if (parsed[0].length < 5) throw Error("Fewer than five columns were found. Check that the file is comma-separated.");
      table = parsed;
      postMessage({ type: "parsed", header: table[0], rows: table.length - 1, map: guessMapping(table[0]) });
    } else {
      const { trials, skipped } = toTrials(table, data.map);
      postMessage({ type: "result", skipped, ...auditDataset(trials) });
    }
  } catch (error) { postMessage({ type: "error", stage: data.type, message: error.message }); }
});
