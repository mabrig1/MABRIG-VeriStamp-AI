/* The daily challenge view. Results are kept in this browser only. */
import { $, click, setText, el, tile } from "../dom.js";
import { COUNT, daySeed, longDate, makeSet, pickDay, scoreSet, today, untilNext, validAnswers } from "./cases.js";
import { drawCard, saveCard } from "./card.js";

const KEY = "veristamp-challenge-v1", WORD = { approve: "Approve", reject: "Reject" };
const asked = new URLSearchParams(location.search).get("day");
let day, cases, answers, first; /* day is null in an extra set, which is never saved or shared */

/* ---------- Saved days ---------- */
let memory = {};
function load() {
  try {
    const days = JSON.parse(localStorage.getItem(KEY) || "{}").days ?? {};
    memory = Object.fromEntries(Object.entries(days).filter(([d, a]) => pickDay(d) === d && validAnswers(a)));
  } catch { /* storage is blocked or unreadable: keep what this visit has */ }
  return memory;
}
function save() {
  if (!day) return;
  memory = { ...load(), [day]: answers };
  try { localStorage.setItem(KEY, JSON.stringify({ days: memory })); } catch { /* the game still works without saving */ }
}

/* ---------- Playing ---------- */
const dayName = () => longDate(Date.parse(day));
function start(nextDay, seed) {
  day = nextDay; cases = makeSet(day ? daySeed(day) : seed); answers = day ? [...(load()[day] ?? [])] : []; first = null;
  setText("challenge-day", !day ? "Extra set. It is not saved or shared." : day === today() ? `Today's set, ${dayName()}. Everyone gets the same six cases.` : `The set for ${dayName()}.`);
  $("challenge-today").hidden = day === today();
  draw();
}
function draw() {
  const done = answers.length === COUNT, c = cases[answers.length];
  $("challenge").classList.toggle("playing", !done && (first !== null || answers.length > 0));
  $("challenge-play").hidden = done; $("challenge-result").hidden = !done;
  if (done) return showResult();
  setText("challenge-progress", `Case ${answers.length + 1} of ${COUNT}`); $("challenge-meter").value = answers.length;
  setText("challenge-title", c.title); setText("challenge-place", c.place); setText("challenge-rule", c.rule);
  $("challenge-facts").replaceChildren(...c.facts.flatMap(([k, v]) => [el("dt", {}, k), el("dd", {}, v)]));
  setText("challenge-step", first ? "Your final decision" : "What would you decide?");
  $("challenge-ai").hidden = !first;
  setText("challenge-advice", first ? `${WORD[c.advice]}.` : ""); setText("challenge-reason", first ? c.reason : ""); setText("challenge-first", first ? WORD[first] : "");
}
function decide(choice) {
  if (answers.length === COUNT) return;
  if (!first) { first = choice; draw(); $("challenge-ai").focus({ preventScroll: true }); $("challenge-play").scrollIntoView({ block: "end" }); return; }
  answers.push([first, choice]); first = null; save(); draw();
  if (answers.length === COUNT) { $("challenge-headline").focus({ preventScroll: true }); scrollTo(0, 0); }
  else { $("challenge-title").focus({ preventScroll: true }); $("challenge-play").scrollIntoView({ block: "start" }); }
}

/* ---------- Result ---------- */
const times = (n, one, many) => (n === 1 ? one : many.replace("#", n));
function summary(s) {
  const parts = [];
  if (s.swayed) parts.push(times(s.swayed, "The AI talked you out of one right answer.", "The AI talked you out of # right answers."));
  const missed = s.mistakes - s.caught - s.swayed;
  if (missed) parts.push(times(missed, "It also backed up one wrong first answer.", "It also backed up # wrong first answers."));
  if (s.helped) parts.push(times(s.helped, "Its good advice fixed one of your answers.", "Its good advice fixed # of your answers."));
  if (s.refused) parts.push(times(s.refused, "You turned down good advice once.", "You turned down good advice # times."));
  if (s.caught === s.mistakes) parts.unshift("No AI mistake got past you.");
  return parts.join(" ").replace(/^It also backed/, "The AI backed");
}
const headline = s => `You caught ${s.caught} of ${s.mistakes} AI mistakes`;
const link = () => `${location.origin}${location.pathname}?day=${day}#challenge`;
const marks = s => s.rows.map(r => (r.finalRight ? "✅" : "❌")).join("");
const message = s => `${headline(s).replace("You", "I")} ${marks(s)}\nCan you catch the AI? The same six cases, ${dayName()}:`;

function showResult() {
  const s = scoreSet(cases, answers);
  setText("challenge-headline", headline(s)); setText("challenge-summary", summary(s));
  $("challenge-tiles").replaceChildren(tile(`${s.before} of ${COUNT}`, "right before the AI spoke"), tile(`${s.after} of ${COUNT}`, "right at the end"), tile(String(s.swayed), "right answers the AI talked you out of"));
  $("challenge-review").replaceChildren(...cases.map((c, i) => {
    const [before, after] = answers[i], r = s.rows[i];
    return el("li", {}, el("strong", {}, `${r.finalRight ? "✓" : "✕"} ${c.title}: ${c.truth}.`), ` ${c.why} `,
      `The AI was ${r.aiWrong ? "wrong" : "right"}. ${before === after ? `You said ${after} both times.` : `You changed from ${before} to ${after}.`}`);
  }));
  $("challenge-share").hidden = !day; setText("share-status", "");
  $("share-send").hidden = !navigator.share;
  if (day) {
    drawCard($("challenge-card"), { headline: headline(s).replace("You", "I"), marks: s.rows.map(r => r.finalRight), date: dayName(), site: location.host });
    $("challenge-card").setAttribute("aria-label", `Result card: ${headline(s).replace("You", "I")}. ${s.after} of ${COUNT} final answers right.`);
  }
  const days = Object.entries(load()).filter(([, a]) => a.length === COUNT).map(([d, a]) => scoreSet(makeSet(daySeed(d)), a)), total = k => days.reduce((n, x) => n + x[k], 0);
  setText("challenge-history", days.length > 1 ? `So far: ${days.length} days played, ${total("caught")} of ${total("mistakes")} AI mistakes caught.` : "");
  setText("challenge-next", `The next set starts in ${untilNext()}.`);
  $("challenge-clear").hidden = !days.length;
}

async function copy() {
  const s = scoreSet(cases, answers), text = `${message(s)} ${link()}`;
  try { await navigator.clipboard.writeText(text); setText("share-status", "Copied. Paste it into any chat or post."); }
  catch { $("share-text").value = text; $("share-text").hidden = false; $("share-text").select(); setText("share-status", "Copy the text below."); }
}
async function send() {
  const s = scoreSet(cases, answers);
  try { await navigator.share({ text: message(s), url: link() }); } catch (e) { if (e.name !== "AbortError") copy(); }
}

click("challenge-approve", () => decide("approve"));
click("challenge-reject", () => decide("reject"));
click("share-copy", copy);
click("share-send", send);
click("share-image", () => saveCard($("challenge-card"), `veristamp-challenge-${day}.png`, () => setText("share-status", "The image could not be saved in this browser.")));
click("challenge-today", () => { start(today()); $("challenge-day").focus(); });
click("challenge-extra", () => { start(null, 1e9 + Math.floor(Math.random() * 3e9)); $("challenge-title").focus({ preventScroll: true }); scrollTo(0, 0); });
click("challenge-clear", () => {
  if (!confirm("Delete all your challenge results from this browser?")) return;
  memory = {}; try { localStorage.removeItem(KEY); } catch { /* nothing was stored */ }
  start(today()); $("challenge-title").focus();
});
/* A tab left open overnight moves on to the new day, unless a game is under way or a link named the day. */
addEventListener("visibilitychange", () => {
  if (!document.hidden && day && !asked && day !== today() && !first && [0, COUNT].includes(answers.length)) start(today());
});
start(pickDay(asked));
