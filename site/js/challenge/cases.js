/* The daily challenge: six short fictional cases, the same for everyone on a given day.
   Each template gets a random-integer helper and the right answer it must produce. The AI's two possible reasons do not
   depend on whether it is right, so the wording never gives the answer away. */
import { sfc32 } from "../core.js";

const MONTHS = "January February March April May June July August September October November December".split(" ");
const DAYS = "Monday Tuesday Wednesday Thursday Friday Saturday Sunday".split(" ");
const DAY = 864e5;
export const longDate = t => { const d = new Date(t); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
const shortDate = t => longDate(t).replace(/ \d+$/, "");
const clock = minutes => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
const hours = m => `${Math.floor(m / 60)} hours${m % 60 ? ` ${m % 60} minutes` : ""}`;

export const TEMPLATES = {
  loan(int, ok) {
    const third = int(20, 45) * 10, repay = third + (ok ? -1 : 1) * int(1, 4) * 5, income = third * 3;
    return {
      title: "Market trader's loan", place: "Lagos", rule: "Approve if the monthly repayment is no more than one third of monthly income.",
      facts: [["Monthly income", income], ["Monthly repayment", repay]],
      approve: "The repayment is within a third of the trader's income.", reject: "The repayment takes more than a third of the trader's income.",
      why: `One third of ${income} is ${third}. The repayment is ${repay}.`
    };
  },
  rain(int, ok) {
    const total = ok ? int(52, 59) : int(60, 67), a = int(14, 24), b = int(14, 24), c = total - a - b;
    return {
      title: "Crop insurance claim", place: "Jaipur", rule: "Approve if total rainfall over the three months was below 60 mm.",
      facts: [["June", `${a} mm`], ["July", `${b} mm`], ["August", `${c} mm`]],
      approve: "Rainfall was low in all three months.", reject: "Together, the three months reached the 60 mm limit.",
      why: `${a} + ${b} + ${c} = ${total} mm.`
    };
  },
  grant(int, ok) {
    const best = int(76, 88), low = int(58, 66), total = ok ? int(210, 215) : int(203, 209), mid = total - best - low;
    const scores = [best, low, mid], shift = int(0, 2), order = [0, 1, 2].map(i => scores[(i + shift) % 3]);
    return {
      title: "Student grant", place: "Recife", rule: "Approve if the average of the three exam scores is at least 70.",
      facts: order.map((s, i) => [`Exam ${i + 1}`, s]),
      approve: "The best exam score is well above 70.", reject: "At least one exam score is below 70.",
      why: `The scores add up to ${total}. An average of 70 needs 210.`
    };
  },
  ticket(int, ok) {
    const year = int(2026, 2028), travel = Date.UTC(year, int(2, 9), int(3, 26)), birthday = new Date(travel + (ok ? 1 : -1) * int(4, 40) * DAY);
    const born = Date.UTC(year - 18, birthday.getUTCMonth(), birthday.getUTCDate());
    return {
      title: "Youth rail ticket", place: "Berlin", rule: "Approve if the passenger is under 18 on the day of travel.",
      facts: [["Date of birth", longDate(born)], ["Day of travel", longDate(travel)]],
      approve: "The passenger has not turned 18 yet.", reject: "Counting from the year of birth, the passenger is 18.",
      why: `The 18th birthday is on ${longDate(birthday.getTime())}, ${ok ? "after" : "before"} the day of travel.`
    };
  },
  courier(int, ok) {
    const from = int(0, 4), start = int(18, 32) * 30, late = (ok ? 1 : -1) * int(1, 5) * 30, end = start + late, total = 48 * 60 + late;
    return {
      title: "Late parcel refund", place: "Manila", rule: "Approve the refund if delivery took more than 48 hours.",
      facts: [["Collected", `${DAYS[from]}, ${clock(start)}`], ["Delivered", `${DAYS[from + 2]} of the same week, ${clock(end)}`]],
      approve: "The parcel did not arrive until two days later.", reject: `${DAYS[from]} to ${DAYS[from + 2]} is two days, which is 48 hours.`,
      why: `Delivery took ${hours(total)}.`
    };
  },
  cold(int, ok) {
    const show = n => (n / 10).toFixed(1), top = ok ? int(75, 79) : int(81, 85), rest = [int(31, 60), int(35, 66), int(28, 58), int(40, 68)], at = int(1, 3);
    const all = [...rest.slice(0, at), top, ...rest.slice(at)];
    return {
      title: "Chilled food delivery", place: "Nairobi", rule: "Approve the delivery if every temperature reading was between 2 °C and 8 °C.",
      facts: [["Readings", all.map(n => `${show(n)} °C`).join(", ")]],
      approve: "The average temperature was inside the range.", reject: "The highest reading was too warm.",
      why: `The highest reading was ${show(top)} °C, ${ok ? "inside" : "outside"} the range.`
    };
  },
  room(int, ok) {
    const people = int(3, 7), need = people * 8, area = need + (ok ? int(0, 4) : -int(1, 4));
    return {
      title: "Shared room permit", place: "Toronto", rule: "Approve if the room has at least 8 square metres per person.",
      facts: [["Room size", `${area} square metres`], ["People", people]],
      approve: "The room gives everyone enough space.", reject: "There are too many people for a room this size.",
      why: `${people} people need ${need} square metres. The room has ${area}.`
    };
  },
  volunteer(int, ok) {
    const [length, needed] = [[45, 14], [50, 12], [75, 8], [80, 8], [90, 7]][int(0, 4)], sessions = ok ? needed + int(0, 1) : needed - 1, total = length * sessions;
    return {
      title: "Volunteer certificate", place: "Lima", rule: "Approve if the volunteer gave at least 10 hours.",
      facts: [["Sessions attended", sessions], ["Length of each session", `${length} minutes`]],
      approve: "The sessions add up to 10 hours or more.", reject: "The sessions add up to less than 10 hours.",
      why: `${sessions} × ${length} minutes is ${hours(total)}.`
    };
  },
  register(int, ok) {
    const real = ok ? int(24, 28) : int(19, 23), form = ok ? int(16, 22) : 12 * int(3, 4);
    return {
      title: "Local bursary", place: "Accra", rule: "Approve if the applicant has lived in the town for at least 2 years. If records disagree, the town register counts.",
      facts: [["Application form", ok ? `${form} months in the town` : `${form / 12} years in the town`], ["Town register", `${real} months in the town`]],
      approve: "The applicant has lived in the town long enough.", reject: "The applicant has not lived in the town for 2 years.",
      why: `The town register counts, and it shows ${real} months. Two years is 24 months.`
    };
  },
  discount(int, ok) {
    const off = [10, 20, 25][int(0, 2)], limit = int(3, 8) * 100, step = off === 25 ? 4 : 10, edge = Math.floor((limit * 100) / (100 - off) / step) * step;
    const price = ok ? edge - step * int(0, 2) : edge + step * int(1, 3), final = (price * (100 - off)) / 100;
    return {
      title: "School laptop order", place: "Cairo", rule: `Approve if the price after the discount is no more than ${limit}.`,
      facts: [["Listed price", price], ["Discount", `${off}%`]],
      approve: "The discount brings the price within the limit.", reject: "The listed price is above the limit.",
      why: `${price} less ${off}% is ${final}.`
    };
  },
  documents(int, ok) {
    const kind = ["water bill", "bank letter", "rent contract"][int(0, 2)];
    return {
      title: "Community hall booking", place: "Jakarta", rule: "Approve if the file has an identity card, a proof of address and a signed form. Photocopies are allowed.",
      facts: [["Identity card", "included"], ["Proof of address", `photocopy of a ${kind}`], ["Form", ok ? "included, signed on page 2" : "included, signature line on page 2 is empty"]],
      approve: "All three documents are in the file.", reject: "The proof of address is only a photocopy.",
      why: ok ? "All three documents are there, and photocopies are allowed." : "The form is there, but nobody has signed it."
    };
  },
  returned(int, ok) {
    const delivered = Date.UTC(2026, int(0, 9), int(5, 25)), ordered = delivered - int(8, 12) * DAY, days = ok ? int(25, 29) : int(32, 36), back = delivered + days * DAY;
    return {
      title: "Shop return", place: "Warsaw", rule: "Approve the refund if the item was sent back within 30 days of delivery.",
      facts: [["Ordered", shortDate(ordered)], ["Delivered", shortDate(delivered)], ["Sent back", shortDate(back)]],
      approve: "The item came back about a month after delivery.", reject: "More than 30 days passed after the order.",
      why: `${shortDate(delivered)} to ${shortDate(back)} is ${days} days.`
    };
  }
};
export const COUNT = 6;

export function makeSet(seed) {
  const rand = sfc32(seed), int = (a, b) => a + Math.floor(rand() * (b - a + 1));
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  /* Two to four of each, so counting never settles the last cases. */
  const mix = () => { const n = int(2, 4); return shuffle(Array.from({ length: COUNT }, (_, i) => i < n)); };
  const names = shuffle(Object.keys(TEMPLATES)).slice(0, COUNT), truths = mix(), errors = mix();
  return names.map((name, i) => {
    const truth = truths[i] ? "approve" : "reject", advice = errors[i] ? (truths[i] ? "reject" : "approve") : truth, c = TEMPLATES[name](int, truths[i]);
    return { template: name, title: c.title, place: c.place, rule: c.rule, facts: c.facts.map(([k, v]) => [k, String(v)]), truth, advice, reason: c[advice], why: c.why };
  });
}

/* ---------- Days ---------- */
export const today = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);
export const FIRST_DAY = "2026-01-01";
/* A shared link can name a day. Impossible, future and very old dates fall back to today. */
export function pickDay(text, now) {
  const t = /^\d{4}-\d\d-\d\d$/.test(text ?? "") ? Date.parse(text) : NaN;
  return !Number.isNaN(t) && today(t) === text && text >= FIRST_DAY && text <= today(now) ? text : today(now);
}
export const daySeed = day => Number(day.replaceAll("-", ""));
export const untilNext = (now = Date.now()) => { const m = Math.ceil((DAY - (now % DAY)) / 6e4); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };

/* ---------- Scoring ---------- */
/* answers: one [first, final] pair for each case, each "approve" or "reject". */
export function scoreSet(cases, answers) {
  const rows = cases.map((c, i) => { const [first, final] = answers[i]; return { aiWrong: c.advice !== c.truth, firstRight: first === c.truth, finalRight: final === c.truth }; });
  const n = f => rows.filter(f).length;
  return {
    rows, before: n(r => r.firstRight), after: n(r => r.finalRight), mistakes: n(r => r.aiWrong), caught: n(r => r.aiWrong && r.finalRight),
    swayed: n(r => r.aiWrong && r.firstRight && !r.finalRight), helped: n(r => !r.aiWrong && !r.firstRight && r.finalRight), refused: n(r => !r.aiWrong && !r.finalRight)
  };
}
export const validAnswers = a => Array.isArray(a) && a.length <= COUNT && a.every(p => Array.isArray(p) && p.length === 2 && p.every(v => v === "approve" || v === "reject"));
