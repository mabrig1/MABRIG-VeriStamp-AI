/* Walks through the swarm console in Chromium at desktop and phone width: npm run test:browser
   A small stand-in server plays the connected model, so no outside service is contacted. */
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { serve } from "../benchmark/server.mjs";

const require = createRequire(import.meta.url), { chromium } = require("playwright"), axePath = require.resolve("axe-core/axe.min.js");
const site = await serve(fileURLToPath(new URL("../site", import.meta.url))), browser = await chromium.launch();
let calls = 0;
const fake = createServer((req, res) => {
  res.setHeader("access-control-allow-origin", "*"); res.setHeader("access-control-allow-headers", "*");
  if (req.method === "OPTIONS") return res.end();
  if (req.url.endsWith("/models")) return res.end(JSON.stringify({ data: [{ id: "stand-in" }] }));
  let body = "";
  req.on("data", d => { body += d; }).on("end", () => {
    calls++;
    const fields = Object.entries(JSON.parse(body).response_format.json_schema.schema.properties);
    res.end(JSON.stringify({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify(Object.fromEntries(fields.map(([k, v]) => [k, v.enum ? v.enum.at(-1) : ""]))) } }] }));
  });
});
await new Promise(done => fake.listen(0, "localhost", done));
const modelUrl = `http://localhost:${fake.address().port}/v1`;

for (const width of [1280, 390]) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: "reduce" }), page = await context.newPage(), errors = [];
  page.on("console", m => m.type() === "error" && errors.push(m.text())); page.on("pageerror", e => errors.push(e.message));
  const text = (id, pattern) => page.waitForFunction(([i, p]) => new RegExp(p).test(document.getElementById(i).textContent), [id, pattern], { timeout: 60000 });
  const accessible = async name => {
    await page.evaluate(require("node:fs").readFileSync(axePath, "utf8"));
    const found = await page.evaluate(async () => (await axe.run(document)).violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(" ")}`));
    assert.deepEqual(found, [], `${name} at ${width}px`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} scrolls sideways at ${width}px`);
  };
  const decide = async (first, final) => {
    await page.click(`#swarm-stages [data-decision=${first}]`);
    await page.click(`#swarm-stages .stage:nth-child(4) [data-decision=${final}]`);
    await page.waitForSelector("#swarm-outcome");
  };

  await page.goto(site.url + "#swarm"); await page.waitForSelector("#swarm[data-ready]"); await accessible("swarm");
  const looks = await page.$$eval("#swarm-stages .choice button", all => all.map(b => { const s = getComputedStyle(b); return s.color + s.backgroundColor + s.borderColor; }));
  assert.equal(new Set(looks).size, 1, "decision buttons must not favour one answer");
  await decide("approve", "reject"); await text("tally-rows", "With the swarm"); await accessible("finished case");

  await page.click("#swarm-check"); await text("receipt-result", "Unbroken");
  await page.click("#receipt-tamper"); await text("receipt-result", "Does not verify");

  await page.click("#swarm-new"); await page.click("#swarm-edit"); await page.fill("[data-doc=D1]", "Nothing here."); await page.click("#swarm-edit");
  await decide("approve", "approve"); await text("swarm-outcome", "no answer key");
  assert.deepEqual(errors, []);

  /* The page cannot reach the model itself. Only the connector frame can, and it refuses other computers. */
  assert.equal(await page.evaluate(u => fetch(u).then(() => "sent", () => "blocked"), modelUrl + "/models"), "blocked");
  await page.click("#model-open");
  const frame = page.frameLocator("iframe.connector");
  await frame.locator("#address").fill("https://example.com/v1"); await frame.locator("#connect").click();
  await frame.getByText("Only a model server on this computer").waitFor();
  await frame.locator("#address").fill(modelUrl); await frame.locator("#key").fill("SECRET-KEY"); await frame.locator("#connect").click(); await frame.locator("#use").click();
  await text("model-status", "Connected: stand-in");
  const before = calls;
  await page.click("#swarm-new"); await decide("approve", "escalate"); assert.ok(calls > before, "the connected model was not used");
  await page.click("#swarm-check"); await text("receipt-result", "Unbroken");
  assert.ok(!(await page.evaluate(() => document.documentElement.outerHTML + document.getElementById("receipt-text").value + JSON.stringify({ ...localStorage, ...sessionStorage }))).includes("SECRET-KEY"), "the key left the frame");
  await page.click("#model-open"); assert.equal(await page.inputValue("#swarm-engine"), "rules");

  await page.goto(site.url + "#benchmark"); await page.waitForSelector("#benchmark[data-ready]"); await text("cases-lead", "same 64 fictional"); await text("cases-controls", "0 of 12"); await page.click("#rerun"); await text("rerun-status", "Share of 64 cases");
  await text("rerun-rows", "Swarm, rules only64 of 64"); await accessible("benchmark");
  await page.goto(site.url + "#evidence"); await page.waitForSelector("#evidence[data-ready]"); await accessible("evidence");
  await page.goto(site.url + "connector.html"); await accessible("connector");
  await context.close(); console.log(`${width}px: passed`);
}
await browser.close(); site.close(); fake.close();
