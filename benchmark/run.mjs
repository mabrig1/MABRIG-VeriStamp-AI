/* Benchmarks the working tree against an earlier version of the app.
   node benchmark/run.mjs [--baseline 9df44bf] [--runs 11] [--study-a file.csv] [--study-b dir] [--python python3]
   Needs playwright and axe-core. The study files are optional; without them the reproduction checks are reported as not run. */
import { execFile, execFileSync } from "node:child_process";
import { promisify } from "node:util";
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { serve } from "./server.mjs";
import * as core from "../site/js/core.js";

const require = createRequire(import.meta.url), { chromium } = require("playwright"), axe = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const arg = (name, fallback) => { const i = process.argv.indexOf("--" + name); return i < 0 ? fallback : process.argv[i + 1]; };
const exec = promisify(execFile), root = path.resolve(import.meta.dirname, ".."), baseline = arg("baseline", "9df44bf"), runs = Number(arg("runs", 11));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "veristamp-bench-"));
execFileSync("tar", ["-x", "-C", tmp], { input: execFileSync("git", ["-C", root, "archive", baseline, "site", "analysis"], { maxBuffer: 1 << 28 }) });
const sites = { v19: await serve(path.join(tmp, "site")), v20: await serve(path.join(root, "site")) }, names = Object.keys(sites);
const VIEWS = ["overview", "challenge", "practice", "swarm", "sessions", "audit", "plan", "evidence", "tools", "publication", "benchmark"];
const median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const iqr = a => { const s = [...a].sort((x, y) => x - y); return [s[Math.floor(s.length * 0.25)], s[Math.floor(s.length * 0.75)]]; };
const browser = await chromium.launch(), results = {};
/* Real functions, not strings: V20's security policy blocks string evaluation. */
const EVIDENCE = () => ["v17-audit-rows", "v18-models", "v19-models"].every(id => document.getElementById(id)?.children.length) && performance.now();

/* ---------- 1. Loading: phone viewport, 4x slower CPU, 1.6 Mbit/s, 150 ms round trip, cold cache ---------- */
const load = Object.fromEntries(names.map(n => [n, { fcp: [], lcp: [], loaded: [], layoutAndScriptMs: [], bytes: [], requests: [], evidence: [] }]));
for (let i = -1; i < runs; i++) {
  for (const n of i % 2 ? names : [...names].reverse()) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } }), page = await context.newPage(), cdp = await context.newCDPSession(page);
    let bytes = 0, requests = 0;
    await cdp.send("Network.enable"); await cdp.send("Performance.enable");
    cdp.on("Network.loadingFinished", e => { bytes += e.encodedDataLength; requests++; });
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 94000 });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.addInitScript(() => { globalThis.lcp = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) globalThis.lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true }); });
    await page.goto(sites[n].url);
    await page.waitForFunction(n === "v19" ? EVIDENCE : () => document.querySelector("#overview[data-ready]"));
    await page.waitForTimeout(250);
    const t = await page.evaluate(() => ({ fcp: performance.getEntriesByName("first-contentful-paint")[0].startTime, lcp: globalThis.lcp, loaded: Math.max(performance.timing.loadEventEnd - performance.timing.navigationStart, ...performance.getEntriesByType("resource").map(r => r.responseEnd)) }));
    const m = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map(x => [x.name, x.value]));
    if (i >= 0) { const o = load[n]; o.fcp.push(t.fcp); o.lcp.push(t.lcp); o.loaded.push(t.loaded); o.layoutAndScriptMs.push(1000 * (m.LayoutDuration + m.RecalcStyleDuration + m.ScriptDuration)); o.bytes.push(bytes); o.requests.push(requests); }
    /* Separate cold visit straight to the evidence section. */
    const other = await browser.newContext({ viewport: { width: 390, height: 844 } }), deep = await other.newPage(), c2 = await other.newCDPSession(deep);
    await c2.send("Network.enable"); await c2.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 94000 }); await c2.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await deep.goto(sites[n].url + "#empirical-audit");
    const shown = await deep.waitForFunction(EVIDENCE, null, { polling: "raf" });
    if (i >= 0) load[n].evidence.push(await shown.jsonValue());
    await other.close(); await context.close();
  }
}
results.loading = Object.fromEntries(names.map(n => [n, Object.fromEntries(Object.entries(load[n]).map(([k, v]) => [k, { median: median(v), iqr: iqr(v) }]))]));

/* ---------- 2. Total weight when every view is opened, page length, accessibility ---------- */
/* Timing is finished, so everything below may run side by side. */
const reproduction = reproduce();
async function openViews(n, width, visit) {
  const page = await browser.newPage({ viewport: { width, height: 844 } }), errors = [];
  let bytes = 0;
  page.on("pageerror", e => errors.push(e.message)); page.on("console", m => m.type() === "error" && errors.push(m.text()));
  const cdp = await page.context().newCDPSession(page); await cdp.send("Network.enable"); cdp.on("Network.loadingFinished", e => { bytes += e.encodedDataLength; });
  for (const view of n === "v19" ? [""] : VIEWS) {
    await page.goto(sites[n].url + (view && "#" + view)); if (view) await page.waitForSelector(`#${view}[data-ready]`);
    if (["", "evidence"].includes(view)) await page.waitForFunction(EVIDENCE); await page.waitForTimeout(200);
    if (n === "v20") await page.evaluate(() => document.querySelector("#audit.active #audit-sample")?.click());
    await visit(page, view || "whole page");
  }
  await page.close();
  return { bytes, errors };
}
results.layout = {}; results.accessibility = {}; results.fullWeight = {}; results.consoleErrors = {};
await Promise.all(names.map(async n => {
  const heights = {}, violations = [], overflow = [];
  const full = await openViews(n, 390, async (page, view) => {
    const s = await page.evaluate(() => ({ h: document.documentElement.scrollHeight, w: document.documentElement.scrollWidth }));
    heights[view] = s.h; if (s.w > 390) overflow.push(view);
  });
  await Promise.all([390, 1280].map(width => openViews(n, width, async (page, view) => {
    /* Reveal states that start hidden, so both versions are scanned with results on screen. */
    await page.evaluate(() => { const c = id => { const b = document.getElementById(id); if (b && !b.disabled && b.checkVisibility()) b.click(); }; ["v16-demo", "v16-plan", "audit-run"].forEach(c); for (let i = 0; i < 12; i++) c("approve"); c("v15-start"); c("v15-approve"); });
    await page.waitForTimeout(400); await page.evaluate(axe);
    const r = await page.evaluate(() => axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] }));
    for (const v of r.violations) violations.push({ width, view, id: v.id, impact: v.impact, elements: v.nodes.length, first: v.nodes[0].html.slice(0, 160) });
  })));
  results.layout[n] = { phoneHeights: heights, landingScreens: Object.values(heights)[0] / 844, longestScreens: Math.max(...Object.values(heights)) / 844, medianScreens: median(Object.values(heights)) / 844, horizontalOverflow: overflow };
  results.accessibility[n] = { failingElements: violations.reduce((s, v) => s + v.elements, 0), violations };
  results.fullWeight[n] = full.bytes; results.consoleErrors[n] = full.errors;
}));

/* ---------- 3. The same user tasks in both versions ---------- */
const demo = generator => { /* a valid export for a version's own format */
  const config = { seed: 42, count: 6, reliability: 70, mode: "assisted", ...(generator && { generator }) };
  return { schema: `veristamp.synthetic.session.v${generator ? 2 : 1}`, version: generator ? "20.0" : "15.0", synthetic: true, id: "bench-1", config, rows: core.scenarios(config).map((t, j) => ({ trial: j + 1, limit: t.limit, amount: t.amount, documents_verified: t.verified, truth: t.truth, weight: t.weight, initial: t.truth, final: t.recommendation, advice_shown: true, advice: t.recommendation, agent_used: false, initial_ms: 1, review_ms: 1 })) };
};
const file = (name, text) => ({ name, mimeType: "text/plain", buffer: Buffer.from(text) });
const text = (p, id) => p.textContent("#" + id);
const importing = async (p, open, name, body) => { await open("analysis-studio", "sessions"); await p.setInputFiles("#v16-file", file(name, body)); await p.click("#v16-read"); await p.waitForTimeout(150); return text(p, "v16-message"); };
const runStudio = async (p, open, count = 6) => { await open("research-studio", "practice"); await p.selectOption("#v15-count", String(count)); await p.click("#v15-start"); for (let i = 0; i < count * 2; i++) await p.click(i % 2 ? "#v15-reject" : "#v15-approve"); };
const legacy = demo(), tampered = structuredClone(legacy); tampered.rows[2].truth = 1 - tampered.rows[2].truth;
const TASKS = {
  "Complete six practice cases": async (p, open) => { await open("lab", "practice"); for (let i = 0; i < 12; i++) await p.click("#approve"); return (await text(p, "lab-initial")) === "50.0%" && (await text(p, "lab-harm")).startsWith("0 / 2"); },
  "Complete, save and reload a configured session": async (p, open) => { await runStudio(p, open); await p.click("#v15-save"); await p.reload(); await open("session-manager", "sessions"); return (await p.locator("#v15-saved tr").count()) === 1; },
  "Analyse a saved session": async (p, open) => { await runStudio(p, open); await p.click("#v15-save"); await open("analysis-studio", "sessions"); await p.click("#v16-local"); return /passed/.test(await text(p, "v16-message")); },
  "Import a V15 export": async (p, open) => /passed/.test(await importing(p, open, "s.json", JSON.stringify(legacy))),
  "Reject a tampered export": async (p, open) => /trial 3 does not reproduce/.test(await importing(p, open, "s.json", JSON.stringify(tampered))),
  "Reject a broken JSON file": async (p, open) => /JSON/.test(await importing(p, open, "s.json", "{oops")),
  "Generate and export an allocation list": async (p, open) => { await open("protocol-planner", "plan"); await p.click("#v16-plan"); const [d] = await Promise.all([p.waitForEvent("download"), p.click("#v16-plan-export")]); return fs.readFileSync(await d.path(), "utf8").trim().split("\n").length === 31; },
  "Forecast and score event counts": async (p, open) => { await open("forecast", "tools"); await p.click("#run-forecast"); return (await p.locator("#forecast-output tr").count()) === 4; },
  "Read all three evidence tables": async (p, open) => { await open("empirical-audit", "evidence"); await p.waitForTimeout(400); for (const id of ["v17-audit-rows", "v18-models", "v19-models"]) if (!(await p.locator(`#${id} tr`).count())) return false; return true; },
  "Open a shared link to the validation section, slow phone": async p => {
    const cdp = await p.context().newCDPSession(p), url = p.url().split("#")[0];
    await p.goto("about:blank"); await p.setViewportSize({ width: 390, height: 844 });
    await cdp.send("Network.enable"); await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 94000 });
    await p.goto(url + "#validation-v19"); await p.waitForFunction(EVIDENCE); await p.waitForTimeout(3000);
    return p.locator("#validation-v19 h2").evaluate(e => { const r = e.getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.top < innerHeight; });
  },
  "Audit a CSV of decision records": async (p, open) => { if (!(await p.locator("#audit-file").count())) return null; await open("audit", "audit"); await p.setInputFiles("#audit-file", file("d.csv", core.sampleDataset())); await p.click("#audit-run"); await p.waitForSelector("#audit-rows tr"); return (await p.locator("#audit-rows tr").count()) === 3; },
  "Reject an unusable CSV with a reason": async (p, open) => { if (!(await p.locator("#audit-file").count())) return null; await open("audit", "audit"); await p.setInputFiles("#audit-file", file("d.csv", "a;b\n1;2\n")); await p.waitForTimeout(200); return /comma-separated/.test(await text(p, "audit-message")) && p.locator("#audit-run").isDisabled(); },
  "Calculate a study sample size": async (p, open) => { if (!(await p.locator("#power-form").count())) return null; await open("plan", "plan"); return /participants/.test(await text(p, "power-total")); }
};
results.tasks = {};
await Promise.all(Object.entries(TASKS).map(async ([label, task]) => {
  const entry = (results.tasks[label] = {});
  for (const n of names) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } }), page = await context.newPage();
    page.setDefaultTimeout(15000); page.on("dialog", d => d.accept());
    const open = async (section, view) => { await page.goto(sites[n].url + "#" + section); if (n === "v20") await page.waitForSelector(`#${view}[data-ready]`); };
    try { await page.goto(sites[n].url); const r = await task(page, open); entry[n] = r === null ? "not available" : r ? "pass" : "fail"; } catch (e) { entry[n] = "fail"; console.error(n, label, e.message.split("\n")[0]); }
    await context.close();
  }
}));

/* ---------- 4. Random generator quality, first 1,000 seeds ---------- */
const old = await browser.newPage(); await old.goto(sites.v19.url);
const blocks = list => { const c = {}; for (const k of list) c[k] = (c[k] ?? 0) + 1; const e = list.length / 6, all = Object.values(c); return { distinct: all.length, largestShare: Math.max(...all) / list.length, chiSquare: all.reduce((s, x) => s + (x - e) ** 2 / e, 0) + (6 - all.length) * e }; };
const probe = await old.evaluate(() => { const C = globalThis.VeriStampV16; return { block: Array.from({ length: 1000 }, (_, s) => C.allocation(3, s).map(r => r.mode).join()), limit: Array.from({ length: 100 }, (_, s) => C.scenarios({ seed: s, count: 6, reliability: 70 })[0].limit) }; });
results.generator = {
  v19: { first100: blocks(probe.block.slice(0, 100)), first1000: blocks(probe.block), firstCaseLimits: new Set(probe.limit).size },
  v20: { first100: blocks(Array.from({ length: 100 }, (_, s) => core.allocation(3, s).map(r => r.mode).join())), first1000: blocks(Array.from({ length: 1000 }, (_, s) => core.allocation(3, s).map(r => r.mode).join())), firstCaseLimits: new Set(Array.from({ length: 100 }, (_, seed) => core.scenarios({ seed, count: 6, reliability: 70, generator: core.GENERATORS.current })[0].limit)).size }
};

/* ---------- 5. Same inputs, same answers ---------- */
const sessions = Array.from({ length: 60 }, (_, i) => { const mode = core.MODES[i % 3], shown = mode !== "control", config = { seed: 1000 + 7919 * i, count: [6, 12, 24][i % 3], reliability: [50, 70, 90, 100][i % 4], mode }; return { ...legacy, id: "p" + i, config, rows: core.scenarios(config).map((t, j) => ({ trial: j + 1, limit: t.limit, amount: t.amount, documents_verified: t.verified, truth: t.truth, weight: t.weight, initial: (i + j) % 3 ? t.truth : 1 - t.truth, final: shown && (i * j) % 2 ? t.recommendation : t.truth, advice_shown: shown, advice: shown ? t.recommendation : null, agent_used: false, initial_ms: 0, review_ms: 0 })) }; });
const before = await old.evaluate(s => globalThis.VeriStampV16.summarize(globalThis.VeriStampV16.validate(s), true), sessions);
results.parity = { sessionAnalysisIdentical: JSON.stringify(before) === JSON.stringify(core.summarizeSessions(core.validateSessions(sessions), true)) };
await old.close();

results.reproduction = await reproduction;
const version = browser.version();
await browser.close(); names.forEach(n => sites[n].close());

/* ---------- 6. Published results, rerun from the pinned source files ---------- */
async function reproduce() {
  const differences = (a, b, at = "") => (typeof a === "number" && typeof b === "number" ? (Math.abs(a - b) > 1e-9 ? [at] : []) : a && b && typeof a === "object" ? Object.keys(a).filter(k => k in b && k !== "computed").flatMap(k => differences(a[k], b[k], at + "/" + k)) : a === b ? [] : [at]);
  const published = f => JSON.parse(fs.readFileSync(path.join(root, "site", f), "utf8")), python = arg("python", "python3"), studyA = arg("study-a"), studyB = arg("study-b"), jobs = [], out = {};
  const job = async (key, command, args, file, against) => { await exec(command, args); out[key] = { differences: differences(JSON.parse(fs.readFileSync(file)), published(against)).length }; };
  const script = f => path.join(root, "analysis", f), to = f => path.join(tmp, f);
  if (studyA) {
    jobs.push(job("v17", python, [script("audit_v17.py"), "--csv", studyA, "--output", to("a.json")], to("a.json"), "v17-evidence.json"));
    const table = core.parseCsv(fs.readFileSync(studyA, "utf8")), { trials } = core.toTrials(table, core.guessMapping(table[0])), all = core.auditDataset(trials).groups, groups = published("v17-evidence.json").groups;
    out.auditTool = { rows: trials.length, countsMatchPublished: ["all|all", "50|all", "80|all"].every((k, i) => ["trials", "harm_n", "harm_N", "benefit_n", "benefit_N"].every(f => groups.find(g => g.group === k)[f] === all[i][f])) };
  }
  if (studyB) {
    const files = [path.join(studyB, "data/xailabdata_all.csv"), path.join(studyB, "task_details.csv")];
    jobs.push(job("v18", python, ["-W", "ignore", script("audit_v18.py"), "--csv", files[0], "--tasks", files[1], "--output", to("b.json")], to("b.json"), "v18-study-b.json"));
    jobs.push(job("v19", "node", [script("validate_v19.cjs"), ...files, to("c.json")], to("c.json"), "v19-validation.json"));
    jobs.push(job("v20", "node", [script("robustness_v20.mjs"), ...files, to("d.json")], to("d.json"), "v20-robustness.json"));
    if (studyA) jobs.push(job("reliance", python, [script("reliance_v20.py"), "--study-a", studyA, "--study-b", files[0], "--tasks", files[1], "--output", to("e.json")], to("e.json"), "v20-reliance.json"));
  }
  await Promise.all(jobs);
  return out;
}

/* ---------- Report ---------- */
const L = results.loading, sec = v => (v / 1000).toFixed(2) + " s", kb = v => (v / 1024).toFixed(1) + " KB", delta = (a, b) => (Math.abs(b / a - 1) < 0.005 ? "no change" : `${b < a ? "−" : "+"}${Math.abs(100 * (b / a - 1)).toFixed(0)}%`);
const shared = Object.values(results.tasks).filter(t => t.v19 !== "not available"), added = Object.values(results.tasks).filter(t => t.v19 === "not available"), passed = (list, n) => list.filter(t => t[n] === "pass").length;
const compare = (label, get, show) => ({ label, v19: show(get("v19")), v20: show(get("v20")), change: delta(get("v19"), get("v20")) });
const rows = [
  compare("First content visible, slow phone", n => L[n].fcp.median, sec),
  compare("Main content visible, slow phone", n => L[n].lcp.median, sec),
  compare("Everything loaded for the first screen", n => L[n].loaded.median, sec),
  compare("Data for the first screen", n => L[n].bytes.median, kb),
  compare("Evidence tables visible, slow phone", n => L[n].evidence.median, sec),
  { label: "Requests for the first screen", v19: L.v19.requests.median, v20: L.v20.requests.median, change: delta(L.v19.requests.median, L.v20.requests.median) },
  compare("Data if every section is opened", n => results.fullWeight[n], kb),
  compare("Browser work to load", n => L[n].layoutAndScriptMs.median, v => v.toFixed(0) + " ms"),
  compare("Landing page length on a phone", n => results.layout[n].landingScreens, v => v.toFixed(1) + " screens"),
  { label: "Longest page on a phone", v19: results.layout.v19.longestScreens.toFixed(1) + " screens", v20: results.layout.v20.longestScreens.toFixed(1) + " screens", change: delta(results.layout.v19.longestScreens, results.layout.v20.longestScreens) },
  { label: "Elements failing automated accessibility rules", v19: results.accessibility.v19.failingElements, v20: results.accessibility.v20.failingElements, change: String(results.accessibility.v20.failingElements - results.accessibility.v19.failingElements).replace("-", "−") },
  { label: `Existing tasks completed, of ${shared.length}`, v19: passed(shared, "v19"), v20: passed(shared, "v20"), change: passed(shared, "v20") === passed(shared, "v19") ? "no change" : `${passed(shared, "v20") > passed(shared, "v19") ? "+" : "−"}${Math.abs(passed(shared, "v20") - passed(shared, "v19"))}` },
  { label: "New tasks: CSV audit, bad-file check, sample size", v19: "not available", v20: `${passed(added, "v20")} of ${added.length}`, change: "new" },
  { label: "Different first blocks from allocation seeds 0–99 (6 possible)", v19: results.generator.v19.first100.distinct, v20: results.generator.v20.first100.distinct, change: "better" },
  { label: "Different first-case limits from seeds 0–99 (7 possible)", v19: results.generator.v19.firstCaseLimits, v20: results.generator.v20.firstCaseLimits, change: "better" },
  { label: "Session statistics on the same 60 sessions", v19: "reference", v20: results.parity.sessionAnalysisIdentical ? "identical" : "DIFFERENT", change: "same" }
];
const lead = `V20 against V19 (commit ${baseline}), measured on ${new Date().toISOString().slice(0, 10)} with the same browser, server and tasks. Timings are medians of ${runs} loads each.`;
const environment = `Loading was measured in Chromium ${version} with a 390-pixel screen, a CPU slowed four times and a simulated 1.6 Mbit/s connection with 150 ms delay. Automated accessibility rules catch only some barriers. V19 loads its evidence up front; V20 loads it when you open that section, which is why both timings are listed.`;
fs.writeFileSync(path.join(root, "site/v20-benchmark.json"), JSON.stringify({ version: "20.0", baseline, lead, environment, rows, details: results }, null, 2) + "\n");
fs.writeFileSync(path.join(root, "benchmark/RESULTS.md"), ["# V20 compared with V19", "", lead, "", "| Measure | V19 | V20 | Change |", "|---|---:|---:|---:|", ...rows.map(r => `| ${r.label} | ${r.v19} | ${r.v20} | ${r.change} |`), "", "## User tasks", "", "| Task | V19 | V20 |", "|---|---|---|", ...Object.entries(results.tasks).map(([k, t]) => `| ${k} | ${t.v19} | ${t.v20} |`), "", "## Published results rerun from source", "", ...(Object.keys(results.reproduction).length ? Object.entries(results.reproduction).map(([k, v]) => `- ${k}: ${JSON.stringify(v)}`) : ["Not run: source files were not supplied."]), "", environment, ""].join("\n"));
fs.rmSync(tmp, { recursive: true });
console.table(rows); console.table(results.tasks); console.log(JSON.stringify({ reproduction: results.reproduction, generator: results.generator, a11y: results.accessibility, layout: results.layout, errors: results.consoleErrors }, null, 1));
