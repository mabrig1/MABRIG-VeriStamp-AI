// Browser checks of every view and the main flows. Model services are mocked.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { serve } from "../tools/serve.mjs";
import { ruleScout } from "../site/js/swarm/agents.js";

const { chromium } = createRequire(import.meta.url)("playwright");
const server = await serve(0), base = `http://localhost:${server.address().port}/`, browser = await chromium.launch();
const facts = (user) => {
  const text = user.match(/<document[^>]*>\n([\s\S]*)\n<\/document>/)?.[1] || "", f = Object.fromEntries(ruleScout(text).map((c) => [c.field, c]));
  if (/Question:/.test(user)) return { quote: "", status: "not_stated" };
  return { amount: f.amount?.quote || "", residency: f.residency?.quote || "", identity: f.identity?.quote || "", identity_status: f.identity ? (f.identity.value ? "verified" : "not_verified") : "not_stated" };
};
const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };

async function page(options = {}) {
  const ctx = await browser.newContext({ reducedMotion: "reduce", ...options }), p = await ctx.newPage(), errors = [];
  p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => { if (["error", "warning"].includes(m.type())) errors.push(m.text()); });
  return { p, errors, open: async (hash) => { await p.goto(base + "#" + hash); await p.waitForSelector(".view.on"); }, done: async () => { assert.deepEqual(errors, []); await ctx.close(); } };
}
const text = (p, s) => p.locator(s).innerText();
async function review(p, first = "approve", final = "approve") {
  await p.click(`#stage-first [data-decision=${first}]`); await p.click(`#stage-final [data-decision=${final}]`); await p.waitForSelector("#next-case");
}

const checks = {
  async "every view opens without errors or sideways scroll"() {
    for (const [width, colorScheme] of [[1280, "light"], [390, "dark"]]) {
      const { p, open, done } = await page({ viewport: { width, height: 844 }, colorScheme });
      await open("home");
      for (const id of ["home", "swarm", "benchmark", "practice", "tools", "findings", "research"]) {
        await p.click(`nav a[href="#${id}"]`); await p.waitForSelector(`#${id}.on`);
        assert.equal(await p.locator(".view.on").count(), 1);
        assert.ok((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${id} overflows at ${width}`);
      }
      await done();
    }
  },
  async "links from earlier versions still land on their section"() {
    const { p, open, done } = await page();
    for (const id of "evidence lab research-studio session-manager esvi forecast analysis-studio protocol-planner empirical-audit study-b-audit validation-v19 publication-gate publication receipts".split(" ")) {
      await open(id); await p.reload(); assert.ok(await p.locator("#" + id).isVisible(), id);
    }
    await done();
  },
  async "a case runs from first decision to a receipt that detects tampering"() {
    const { p, open, done } = await page();
    await open("swarm"); await p.selectOption("#swarm-kind", "conflict");
    assert.equal(await p.locator("#stage-advice").count(), 0, "advice must stay hidden before the first decision");
    await review(p);
    assert.match(await text(p, "#stage-swarm"), /Supported|Challenged|Escalate/);
    assert.ok((await p.locator("#documents mark").count()) >= 3);
    assert.match(await text(p, "#tally"), /of 1/);
    await p.click("#check-receipt"); await p.waitForSelector("#receipt-result .ok");
    await p.click("#receipt-tamper"); await p.waitForSelector("#receipt-result .no");
    await done();
  },
  async "an injected instruction is struck out and an edited case is not scored"() {
    const { p, open, done } = await page();
    await open("swarm"); await p.selectOption("#swarm-kind", "injection"); await review(p);
    assert.equal(await p.locator("#documents mark.bad").count(), 1);
    await p.click("#next-case"); await p.click("#case-edit");
    await p.locator("[data-doc]").last().fill('<img src=x onerror="alert(1)"> Total cost: 5 units.');
    await p.click("#case-edit"); await review(p);
    assert.equal(await p.locator("#documents img").count(), 0);
    assert.match(await text(p, "#outcome"), /no answer key/); assert.match(await text(p, "#tally"), /of 1/);
    await p.selectOption("#swarm-advice", "none"); await p.click("#new-case"); await review(p);
    assert.equal(await p.locator("#stage-swarm").count(), 0); assert.match(await text(p, "#tally"), /Recommendation only/);
    await done();
  },
  async "a local model server can be connected and used"() {
    const { p, open, done } = await page();
    await p.route("http://localhost:11434/v1/**", (r) => {
      if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: cors });
      if (r.request().url().endsWith("/models")) return r.fulfill({ headers: cors, json: { data: [{ id: "mock" }] } });
      return r.fulfill({ headers: cors, json: { choices: [{ finish_reason: "stop", message: { content: JSON.stringify(facts(r.request().postDataJSON().messages[1].content)) } }] } });
    });
    await open("swarm"); await p.click("#conn-open"); await p.click("#conn-connect"); await p.click("#conn-use");
    await p.selectOption("#swarm-kind", "clean"); await review(p);
    assert.match(await text(p, "#stage-swarm summary"), /4 model calls/);
    await done();
  },
  async "Claude can be connected, and the key stays out of storage and receipts"() {
    const { p, open, done } = await page(); const key = "sk-test-not-real"; let used = 0;
    await p.route("https://api.anthropic.com/**", (r) => {
      if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: cors });
      { const hd = r.request().headers(); if (![hd["x-api-key"], hd.authorization?.replace("Bearer ", "")].includes(key)) return r.abort(); }
      if (r.request().url().includes("/models")) return r.fulfill({ headers: cors, json: { data: [{ id: "mock-model", type: "model", display_name: "Mock", created_at: "2026-01-01T00:00:00Z" }], has_more: false, first_id: "a", last_id: "a" } });
      used++; const b = r.request().postDataJSON(); assert.equal(b.output_config.format.type, "json_schema");
      return r.fulfill({ headers: cors, json: { id: "m", type: "message", role: "assistant", model: "mock-model", stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: "text", text: JSON.stringify(facts(b.messages[0].content)) }] } });
    });
    await open("swarm"); await p.click("#conn-open"); await p.selectOption("#conn-kind", "claude"); await p.fill("#conn-key", key); await p.click("#conn-connect"); await p.click("#conn-use");
    await p.selectOption("#swarm-kind", "clean"); await review(p); assert.equal(used, 4);
    await p.click("#check-receipt");
    assert.ok(!(await p.inputValue("#receipt-text")).includes(key)); assert.ok(!(await p.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).includes(key));
    await done();
  },
  async "a refused connection is explained"() {
    const { p, open } = await page();
    await p.route("http://localhost:11434/v1/**", (r) => r.abort());
    await open("swarm"); await p.click("#conn-open"); await p.click("#conn-connect");
    await p.waitForFunction(() => /Could not reach/.test(document.getElementById("conn-status").textContent));
    await p.context().close();
  },
  async "the benchmark draws and can be rerun in the browser"() {
    const { p, open, done } = await page();
    await open("benchmark"); assert.ok((await p.locator("#bench-main .row").count()) >= 7); assert.equal(await p.locator("#rsr-chart .row").count(), 4);
    await p.locator("#bench-main .row").first().hover(); assert.match(await text(p, "#tip"), /95% interval/);
    await p.selectOption("#rerun-family", "dev"); await p.click("#rerun"); await p.waitForSelector("#rerun-out table");
    assert.match(await text(p, "#rerun-out .own"), /100%/);
    await done();
  },
  async "the V14 to V16 exercises still work"() {
    const { p, open, done } = await page();
    await open("lab"); for (let i = 0; i < 12; i++) await p.click("#approve");
    assert.ok(await p.locator("#lab-result").isVisible());
    await open("research-studio"); await p.selectOption("#v15-count", "6"); await p.click("#v15-start");
    for (let i = 0; i < 12 && !(await p.locator("#v15-complete").isVisible()); i++) await p.click("#v15-approve");
    await p.click("#v15-save"); assert.equal(await p.locator("#v15-saved tr").count(), 1);
    await open("analysis-studio"); await p.click("#v16-local"); await p.waitForFunction(() => document.querySelectorAll("#v16-summary tr").length > 0);
    await p.click("#v16-demo"); await p.click("#v16-plan"); assert.equal(await p.locator("#v16-plan-table tr").count(), 30);
    await open("forecast"); assert.equal(await p.locator("#forecast-output tr").count(), 4);
    await done();
  },
  async "published evidence tables load"() {
    const { p, open, done } = await page();
    await open("findings"); for (const id of ["v17-audit-rows", "v18-models", "v18-contrasts", "v19-models", "v19-calibration"]) await p.waitForFunction((x) => document.querySelectorAll(`#${x} tr`).length > 0, id);
    await done();
  },
  async "the theme choice is kept"() {
    const { p, open, done } = await page({ colorScheme: "light" });
    await open("home"); await p.click("#theme"); await p.reload(); assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), "dark"); await done();
  },
};
let failed = 0; const jobs = Object.entries(checks);
await Promise.all(Array.from({ length: 3 }, async () => { while (jobs.length) { const [name, run] = jobs.shift(); try { await run(); console.log("ok   " + name); } catch (e) { failed++; console.log("FAIL " + name + "\n" + e.stack.split("\n").slice(0, 8).join("\n")); } } }));
await browser.close(); server.close(); console.log(failed ? failed + " failed" : "all passed"); process.exitCode = failed ? 1 : 0;
