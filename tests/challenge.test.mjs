import test from "node:test";
import assert from "node:assert/strict";
import { COUNT, TEMPLATES, daySeed, makeSet, pickDay, scoreSet, today, untilNext, validAnswers } from "../site/js/challenge/cases.js";

/* Works out each answer from the words a player sees, without the generator's own numbers. */
const num = s => Number(s.match(/[\d.]+/)[0]), nums = s => s.match(/\d+(?:\.\d+)?/g).map(Number), sum = a => a.reduce((x, y) => x + y, 0);
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const moment = s => { const [, day, h, m] = s.match(/^(\w+).*?(\d\d):(\d\d)$/); return DAYS.indexOf(day) * 24 + Number(h) + Number(m) / 60; };
const utc = s => Date.parse(s + " UTC");
const oracle = {
  loan: (f, rule) => /one third/.test(rule) && 3 * num(f["Monthly repayment"]) <= num(f["Monthly income"]),
  rain: f => sum(["June", "July", "August"].map(k => num(f[k]))) < 60,
  grant: f => sum(["Exam 1", "Exam 2", "Exam 3"].map(k => num(f[k]))) / 3 >= 70,
  ticket: f => { const b = new Date(utc(f["Date of birth"])); return Date.UTC(b.getUTCFullYear() + 18, b.getUTCMonth(), b.getUTCDate()) > utc(f["Day of travel"]); },
  courier: f => moment(f.Delivered) - moment(f.Collected) > 48,
  cold: f => nums(f.Readings).every(v => v >= 2 && v <= 8),
  room: f => num(f["Room size"]) / num(f.People) >= 8,
  volunteer: f => (num(f["Sessions attended"]) * num(f["Length of each session"])) / 60 >= 10,
  register: f => num(f["Town register"]) >= 24,
  discount: (f, rule) => num(f["Listed price"]) * (1 - num(f.Discount) / 100) <= nums(rule).at(-1) + 1e-9,
  documents: f => !/empty/.test(f.Form),
  returned: f => { const d = (utc(f["Sent back"] + " 2026") - utc(f.Delivered + " 2026")) / 864e5; return (d < 0 ? d + 365 : d) <= 30; }
};
const days = Array.from({ length: 3000 }, (_, i) => today(Date.UTC(2026, 0, 1) + i * 864e5)), sets = days.map(d => makeSet(daySeed(d)));

test("every answer key agrees with the text the player sees", () => {
  assert.deepEqual(Object.keys(oracle).sort(), Object.keys(TEMPLATES).sort());
  const seen = {};
  for (const c of sets.flat()) {
    assert.equal(oracle[c.template](Object.fromEntries(c.facts), c.rule) ? "approve" : "reject", c.truth, JSON.stringify(c));
    assert.doesNotMatch(JSON.stringify(c), /undefined|NaN|null|\.\d{3}/);
    (seen[c.template] ??= new Set()).add(c.truth + c.advice);
  }
  for (const [name, kinds] of Object.entries(seen)) assert.equal(kinds.size, 4, name);
});
test("what the AI states as fact is true, even when its conclusion is wrong", () => {
  for (const c of sets.flat()) {
    const f = Object.fromEntries(c.facts);
    if (c.template === "grant") { const s = Object.values(f).map(Number); assert.ok(Math.max(...s) >= 75 && Math.min(...s) < 70); }
    if (c.template === "discount") assert.ok(num(f["Listed price"]) > nums(c.rule).at(-1));
    if (c.template === "cold") { const v = nums(f.Readings), mean = sum(v) / v.length; assert.ok(mean > 2 && mean < 8); }
    if (c.template === "returned") { const d = (utc(f["Sent back"] + " 2026") - utc(f.Ordered + " 2026")) / 864e5; assert.ok((d < 0 ? d + 365 : d) > 30); }
  }
});
test("the AI's reason does not reveal whether it is right", () => {
  const reasons = {};
  for (const c of sets.flat()) if (c.template !== "courier") (reasons[c.template + c.advice] ??= new Set()).add(c.reason);
  for (const [k, v] of Object.entries(reasons)) assert.equal(v.size, 1, k);
});
test("a set is the same for everyone, has six different cases and a varying number of AI mistakes", () => {
  assert.deepEqual(makeSet(20261224), makeSet(20261224));
  assert.notDeepEqual(makeSet(20261224), makeSet(20261225));
  const mistakes = new Set();
  for (const s of sets) {
    assert.equal(new Set(s.map(c => c.template)).size, COUNT);
    const wrong = s.filter(c => c.advice !== c.truth).length; assert.ok(wrong >= 2 && wrong <= 4); mistakes.add(wrong);
  }
  assert.equal(mistakes.size, 3);
});
test("shared links accept only real days up to today", () => {
  const now = Date.UTC(2026, 11, 24, 23, 59);
  assert.equal(pickDay("2026-12-23", now), "2026-12-23");
  for (const bad of ["2026-12-25", "2026-02-30", "1999-01-01", "today", "", null, undefined]) assert.equal(pickDay(bad, now), "2026-12-24");
  assert.equal(untilNext(now), "1 min"); assert.equal(untilNext(Date.UTC(2026, 11, 24)), "24 h 0 min");
});
test("scores count caught mistakes, lost right answers, useful advice and refused advice", () => {
  const c = (truth, advice) => ({ truth, advice }), a = "approve", r = "reject";
  const s = scoreSet([c(a, r), c(a, r), c(a, r), c(a, a), c(a, a), c(r, r)], [[a, a], [a, r], [r, r], [r, a], [a, r], [r, r]]);
  assert.deepEqual([s.mistakes, s.caught, s.swayed, s.helped, s.refused, s.before, s.after], [3, 1, 1, 1, 1, 4, 3]);
  assert.ok(validAnswers([[a, r]])); assert.ok(!validAnswers([[a]])); assert.ok(!validAnswers("x")); assert.ok(!validAnswers(Array(7).fill([a, a])));
});
