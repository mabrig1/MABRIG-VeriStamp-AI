import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";

const site = new URL("../site/", import.meta.url), html = fs.readFileSync(new URL("index.html", site), "utf8"), read = f => fs.readFileSync(new URL(f, site), "utf8");
const scripts = fs.readdirSync(new URL("js/", site)).map(f => read("js/" + f));

test("the inline stylesheet matches the hash in the content security policy", () => {
  const hash = crypto.createHash("sha256").update(html.match(/<style>([\s\S]*?)<\/style>/)[1]).digest("base64");
  assert.ok(html.includes(`'sha256-${hash}'`), `after editing the <style> block, set style-src to 'self' 'sha256-${hash}'`);
});
test("no inline scripts, handlers or style attributes that the policy would block", () => {
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)/);
  assert.doesNotMatch(html.replace(/<style>[\s\S]*?<\/style>/, ""), /\s(?:style|on\w+)="/);
});
test("ids are unique, and labels, links and scripts point at ids that exist", () => {
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]), known = new Set(ids);
  assert.equal(known.size, ids.length);
  for (const [, id] of html.matchAll(/\s(?:for|aria-describedby)="([^"]+)"/g)) assert.ok(known.has(id), id);
  for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(known.has(id), id);
  for (const s of scripts) for (const [, id] of s.matchAll(/(?:\$|click|on|setText|fillRows|intervalChart|failed)\("([a-z][\w-]*)"[,)]/g)) assert.ok(known.has(id), id);
});
test("every section linked from V19 still exists", () => {
  for (const id of ["evidence", "lab", "research-studio", "session-manager", "esvi", "forecast", "analysis-studio", "protocol-planner", "empirical-audit", "study-b-audit", "validation-v19", "publication-gate", "publication"]) assert.ok(html.includes(`id="${id}"`), id);
});
test("headline figures match the published result files", () => {
  const a = JSON.parse(read("v17-evidence.json")).groups.find(g => g.group === "all|all"), b = JSON.parse(read("v18-study-b.json")), r = JSON.parse(read("v20-robustness.json"));
  assert.ok(html.includes(`>${((100 * a.harm_n) / a.harm_N).toFixed(1)}%<`));
  assert.ok(html.includes(`>${((100 * b.harmful) / b.eligible).toFixed(1)}%<`));
  assert.ok(html.includes(`${r.raw_confidence.auroc.toFixed(3)} (${r.raw_confidence.ci95.map(v => v.toFixed(3)).join(" to ")})`));
});
