import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { canonical, seal, verify } from "../site/js/swarm/receipt.js";
import { compare, score, wilson } from "../site/js/swarm/metrics.js";
import { claude, endpoint, openaiCompatible, parseJson } from "../site/js/swarm/llm.js";

const events = [{ type: "case", id: "x" }, { type: "initial_decision", decision: "approve" }, { type: "final_decision", decision: "reject" }];
const copy = (x) => JSON.parse(JSON.stringify(x));
test("a receipt verifies, survives reordering of keys, and any change breaks it", async () => {
  const r = await seal({ app: "test" }, events);
  assert.equal((await verify(copy(r))).valid, true);
  assert.equal(canonical({ b: 1, a: [2, { d: 3, c: 4 }] }), canonical({ a: [2, { c: 4, d: 3 }], b: 1 }));
  const attacks = [(x) => (x.entries[2].event.decision = "approve"), (x) => x.entries.splice(1, 1), (x) => x.entries.reverse(), (x) => (x.meta.app = "other"), (x) => (x.head = "0".repeat(64)), (x) => x.entries.pop()];
  for (const a of attacks) { const x = copy(r); a(x); assert.equal((await verify(x)).valid, false, a.toString()); }
  const rebuilt = await seal({ app: "test" }, [events[0], events[1], { type: "final_decision", decision: "approve" }]);
  assert.equal((await verify(rebuilt)).valid, true, "a full rebuild looks consistent");
  assert.equal((await verify(rebuilt, r.head)).valid, false, "but not against a saved hash");
  assert.equal((await verify({})).valid, false);
});
test("scores count failed runs as errors", () => {
  const s = score([{ gold: "support", verdict: "support" }, { gold: "support", verdict: null }, { gold: "challenge", verdict: null }, { gold: "escalate", verdict: "challenge" }]);
  assert.equal(s.correct, 2); assert.equal(s.failures, 2); assert.equal(s.exact, 1);
  assert.equal(score([{ gold: "challenge", verdict: "flag" }]).exact, null);
});
test("interval and paired test match reference values", () => {
  const [a, b] = wilson(8, 10);
  assert.ok(Math.abs(a - 0.4902) < 1e-3 && Math.abs(b - 0.9433) < 1e-3);
  const rows = (v) => v.map((x) => ({ gold: "support", verdict: x ? "support" : "challenge" }));
  const c = compare(rows([1, 1, 1, 1, 1, 1, 1, 1, 0, 1]), rows([0, 0, 0, 0, 0, 0, 0, 0, 1, 1]));
  assert.equal(c.win, 8); assert.equal(c.loss, 1); assert.ok(Math.abs(c.p - 0.0390625) < 1e-9);
});
test("model replies are parsed defensively", async () => {
  assert.deepEqual(parseJson('<think>{no}</think>```json\n{"a":"x\ny"}\n```'), { a: "x y" });
  assert.throws(() => parseJson("sorry"));
  assert.throws(() => endpoint("http://example.com/v1")); assert.equal(endpoint("http://localhost:1/v1/"), "http://localhost:1/v1");
  const schema = { type: "object", properties: { a: { type: "string", enum: ["x"] } }, required: ["a"] };
  const via = (res) => openaiCompatible({ baseUrl: "http://localhost:1/v1", model: "m", fetchImpl: async () => res })({ system: "s", user: "u", schema });
  const reply = (content, finish_reason = "stop") => new Response(JSON.stringify({ choices: [{ finish_reason, message: { content } }] }));
  assert.deepEqual(await via(reply('{"a":"x"}')), { a: "x" });
  await assert.rejects(via(reply('{"a":"y"}')), /unknown value/); await assert.rejects(via(reply('{"a":', "length")), /cut off/);
  await assert.rejects(via(new Response("", { status: 401 })), (e) => e.fatal === true);
});
test("the Claude connector sends a schema and refuses partial answers", async () => {
  const schema = { type: "object", properties: { a: { type: "string" } }, required: ["a"] }; let sent;
  const client = (r) => ({ messages: { create: async (b) => { sent = b; return r; } } });
  const ok = { stop_reason: "end_turn", content: [{ type: "thinking", thinking: "" }, { type: "text", text: '{"a":"1"}' }] };
  assert.deepEqual(await claude({ client: client(ok), model: "m" })({ system: "s", user: "u", schema }), { a: "1" });
  assert.deepEqual(sent.output_config.format, { type: "json_schema", schema });
  await assert.rejects(claude({ client: client({ stop_reason: "refusal", content: [] }), model: "m" })({ system: "s", user: "u", schema }), /refusal/);
});
test("the V16 core still loads and published data files are readable", () => {
  const ctx = vm.createContext({ console }); ctx.globalThis = ctx; ctx.window = ctx;
  new vm.Script(fs.readFileSync(new URL("../site/v16-core.js", import.meta.url), "utf8")).runInContext(ctx);
  for (const f of fs.readdirSync(new URL("../site/", import.meta.url)).filter((x) => x.endsWith(".json"))) JSON.parse(fs.readFileSync(new URL("../site/" + f, import.meta.url), "utf8"));
});
test("published benchmark figures agree with their own counts", () => {
  const b = JSON.parse(fs.readFileSync(new URL("../site/v20-benchmark.json", import.meta.url), "utf8"));
  assert.equal(b.synthetic, true);
  for (const r of b.runs) for (const s of r.systems) {
    assert.equal(s.n, r.suite.cases); assert.equal(s.bad + s.good, s.n); assert.equal(s.correct, s.caught + s.good - s.falseAlarms);
    assert.ok(Math.abs(s.accuracy - s.correct / s.n) < 1e-3);
    assert.equal(Object.values(s.byChallenge).reduce((a, x) => a + x.correct, 0), s.correct);
  }
});
