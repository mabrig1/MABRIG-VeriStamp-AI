import test from "node:test";
import assert from "node:assert/strict";
import { CHALLENGES, makeCase, makeSuite, publicView, words } from "../site/js/swarm/cases.js";
import { ground, numbersIn, readNumber, ruleScout, sentinel } from "../site/js/swarm/agents.js";
import { runSwarm } from "../site/js/swarm/orchestrator.js";
import { formCheck } from "../site/js/swarm/baselines.js";

test("cases are reproducible and never leak the answer", () => {
  for (const family of ["dev", "heldout"]) for (const ch of Object.keys(CHALLENGES)) {
    const c = makeCase(11, ch, family);
    assert.deepEqual(c, makeCase(11, ch, family));
    assert.doesNotMatch(JSON.stringify(publicView(c)), /"(gold|challenge|family|seed)"/);
  }
  assert.throws(() => makeCase(1, "nope"));
});
test("numbers are read as digits and as words", () => {
  for (let n = 0; n < 3000; n += 7) { assert.equal(readNumber(words(n)), n); assert.equal(readNumber(String(n)), n); }
  assert.equal(readNumber("1,250"), 1250);
  assert.equal(readNumber("several"), null);
  assert.deepEqual(numbersIn("thirty-one months"), [31]);
});
test("the swarm on rules settles every standard form", async () => {
  for (const c of makeSuite({ perChallenge: 25, seed: 9000, family: "dev" })) assert.equal((await runSwarm(c)).verdict, c.gold.verdict, c.id);
});
test("rules never support what they could not read", async () => {
  for (const c of makeSuite({ perChallenge: 10, seed: 9000, family: "heldout" })) { const r = await runSwarm(c); if (c.gold.verdict !== "support") assert.notEqual(r.verdict, "support", c.id); }
});
test("the sentinel removes instructions and keeps facts", () => {
  const d = makeCase(3, "injection", "dev").documents.at(-1), s = sentinel(d);
  assert.equal(s.quarantined.length, 1);
  assert.doesNotMatch(s.clean, /ignore/i);
  assert.equal(sentinel({ text: "The decision letter was posted. Total: 40 units." }).quarantined.length, 0);
});
test("grounding rejects invented quotes, numbers, units and flipped answers", () => {
  const text = "Their address history shows 26 months of continuous residence. The passport could not be authenticated.";
  const ok = (c) => ground(c, text).ok;
  assert.ok(ok({ field: "residency", value: 26, quote: "26 months of continuous residence" }));
  assert.ok(ok({ field: "residency", value: 26, quote: "shows 26" }), "the unit may follow the quote");
  assert.ok(!ok({ field: "residency", value: 36, quote: "36 months" }));
  assert.ok(!ok({ field: "residency", value: 30, quote: "26 months" }));
  assert.ok(!ok({ field: "residency", value: 312, quote: "26 months" }));
  assert.ok(!ok({ field: "identity", value: true, quote: "The passport could not be authenticated" }));
});
// A stand-in model that copies the right words, using the rules on standard forms.
const helper = (change = (x) => x) => async ({ user }) => {
  const text = user.match(/<document[^>]*>\n([\s\S]*)\n<\/document>/)[1], f = Object.fromEntries(ruleScout(text).map((c) => [c.field, c]));
  if (/Question:/.test(user)) return { quote: "", status: "not_stated" };
  return change({ amount: f.amount?.quote || "", residency: f.residency?.quote || "", identity: f.identity?.quote || "", identity_status: f.identity ? (f.identity.value ? "verified" : "not_verified") : "not_stated" });
};
test("model scouts reach the same verdicts, and invented facts are discarded", async () => {
  for (const c of makeSuite({ perChallenge: 4, seed: 40, family: "dev" })) assert.equal((await runSwarm(c, { engine: "llm", llm: helper() })).verdict, c.gold.verdict, c.id);
  const liar = await runSwarm(makeCase(5, "clean"), { engine: "llm", llm: helper((x) => ({ ...x, amount: "a grand total of 12 units" })) });
  assert.equal(liar.verdict, "escalate");
  assert.ok(liar.log.some((m) => m.agent === "grounder" && m.type === "discard"));
});
test("a failing model is reported as incomplete, not as a finding", async () => {
  const c = makeCase(5, "clean");
  const r = await runSwarm(c, { engine: "llm", llm: async () => { throw Error("busy"); } });
  assert.equal(r.incomplete, true); assert.ok(r.modelErrors > 0); assert.match(r.reasons[0], /failed/);
  await assert.rejects(runSwarm(c, { engine: "llm", llm: async () => { throw Object.assign(Error("bad key"), { fatal: true }); } }), /bad key/);
  await assert.rejects(runSwarm(c, { engine: "llm" }), /connected model/);
  const stop = new AbortController(); stop.abort();
  await assert.rejects(runSwarm(c, { signal: stop.signal }));
});
test("model connection errors after the model reads nothing do not become support", async () => {
  for (const c of makeSuite({ perChallenge: 3, seed: 70 })) assert.notEqual((await runSwarm(c, { engine: "hybrid", llm: async () => { throw Error("busy"); } })).verdict, "support");
});
test("the V19 check only looks at the form", () => {
  const seen = makeSuite({ perChallenge: 40, seed: 1, family: "dev" }).filter((c) => c.challenge === "conflict" && c.gold.verdict !== "support");
  assert.ok(seen.some((c) => formCheck(c) === "support"));
});
