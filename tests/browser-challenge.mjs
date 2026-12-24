/* Plays the daily challenge in Chromium at desktop and phone width. Part of npm run test:browser.
   With SHOTS=folder it also saves screenshots. */
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { serve } from "../benchmark/server.mjs";
import { daySeed, makeSet, scoreSet, today } from "../site/js/challenge/cases.js";

const require = createRequire(import.meta.url), { chromium } = require("playwright"), axe = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const site = await serve(fileURLToPath(new URL("../site", import.meta.url))), browser = await chromium.launch();
const other = v => (v === "approve" ? "reject" : "approve");

await Promise.all([[1280, 844], [390, 844]].map(async ([width, height]) => {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce", permissions: ["clipboard-read", "clipboard-write"], acceptDownloads: true });
  const page = await context.newPage(), problems = [], outside = [];
  page.on("console", m => m.type() === "error" && problems.push(m.text())); page.on("pageerror", e => problems.push(e.message));
  page.on("request", r => { if (!/^(data|blob):/.test(r.url()) && (!r.url().startsWith(site.url) || r.method() !== "GET")) outside.push(r.url()); });
  page.on("dialog", d => d.accept());
  const check = async name => {
    await page.evaluate(axe);
    assert.deepEqual(await page.evaluate(async () => (await axe.run(document)).violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(" ")}`)), [], `${name} at ${width}px`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} scrolls sideways at ${width}px`);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${width}-${name}.png`, fullPage: name === "result" });
  };
  const open = async (path, id = "challenge") => { await page.goto("about:blank"); await page.goto(site.url + path); await page.waitForSelector(`#${id}[data-ready]`); };
  const text = id => page.textContent("#" + id), press = v => page.click("#challenge-" + v);

  await open("", "overview"); await check("home");
  await page.click("text=Play today's challenge"); await page.waitForSelector("#challenge[data-ready]");
  const day = today(), cases = makeSet(daySeed(day)); await check("first");
  const look = v => page.$eval("#challenge-" + v, b => { const s = getComputedStyle(b); return s.color + s.backgroundColor + s.borderColor + s.fontWeight + b.offsetWidth; });
  assert.equal(await look("approve"), await look("reject"), "the two answers must look the same");

  /* First answer always right; then follow the AI on odd cases only. */
  const answers = cases.map((c, i) => [c.truth, i % 2 ? c.advice : c.truth]);
  for (const [i, c] of cases.entries()) {
    assert.equal(await text("challenge-title"), c.title); assert.ok(await page.isHidden("#challenge-ai"), "advice must wait for the first answer");
    await press(answers[i][0]);
    assert.ok((await text("challenge-ai")).includes(c.reason));
    for (const id of ["challenge-advice", "challenge-approve"]) assert.ok(await page.$eval("#" + id, n => { const b = n.getBoundingClientRect(); return b.top >= 0 && b.top < innerHeight; }), `${id} is off screen in case ${i + 1} at ${width}px`);
    if (!i) await check("advice");
    await press(answers[i][1]);
    if (i === 2) { await open("#challenge"); assert.equal(await text("challenge-progress"), "Case 4 of 6", "a reload keeps finished cases"); }
  }
  const s = scoreSet(cases, answers), line = `You caught ${s.caught} of ${s.mistakes} AI mistakes`;
  assert.equal(await text("challenge-headline"), line); await check("result");
  assert.ok(await page.$eval("#challenge-card", c => c.width === 1200 && new Set(c.getContext("2d").getImageData(0, 280, 1200, 130).data).size > 20), "the card is drawn");
  await open("#challenge"); assert.equal(await text("challenge-headline"), line, "a reload keeps the result");

  await page.click("#share-copy"); await page.waitForFunction(() => /Copied/.test(document.getElementById("share-status").textContent));
  const shared = await page.evaluate(() => navigator.clipboard.readText());
  assert.ok(shared.includes(`I caught ${s.caught} of ${s.mistakes}`) && shared.endsWith(`?day=${day}#challenge`), shared);
  for (const c of cases) assert.ok(!shared.includes(c.title) && !shared.includes(c.truth), "sharing must not reveal answers");
  const [file] = await Promise.all([page.waitForEvent("download"), page.click("#share-image")]);
  if (process.env.SHOTS) await file.saveAs(`${process.env.SHOTS}/${width}-card.png`); else assert.ok(fs.statSync(await file.path()).size > 5000);

  await page.click("#challenge-extra"); assert.match(await text("challenge-day"), /Extra set/);
  for (let i = 0; i < 6; i++) { await press("approve"); await press("approve"); }
  assert.ok(await page.isHidden("#challenge-share"), "an extra set is not shared");
  assert.deepEqual(await page.evaluate(() => Object.keys(JSON.parse(localStorage["veristamp-challenge-v1"]).days)), [day], "an extra set is not saved");

  await open("?day=2026-12-01#challenge"); assert.match(await text("challenge-day"), /1 December 2026/); assert.equal(await text("challenge-title"), makeSet(20261201)[0].title);
  await press(makeSet(20261201)[0].truth); await press(other(makeSet(20261201)[0].truth));
  await open("?day=2999-01-01#challenge"); assert.match(await text("challenge-day"), /Today's set/); assert.equal(await text("challenge-headline"), line);
  await page.click("#challenge-clear"); assert.equal(await text("challenge-progress"), "Case 1 of 6"); assert.equal(await page.evaluate(() => localStorage.getItem("veristamp-challenge-v1")), null);

  await page.evaluate(() => { localStorage["veristamp-challenge-v1"] = '{"days":{"2026-12-01":"broken"}}'; }); await open("#challenge"); assert.equal(await text("challenge-progress"), "Case 1 of 6");
  assert.deepEqual(problems, []); assert.deepEqual(outside, [], "nothing may be sent anywhere");
  await context.close(); console.log(`challenge ${width}px: passed`);
}));
await browser.close(); site.close();
