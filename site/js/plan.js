import { $, click, on, setText, fillRows, download, fixed } from "./dom.js";
import { planSampleSize, allocation, LABELS } from "./core.js";

function size() {
  const v = id => ($(id).value.trim() === "" ? NaN : Number($(id).value));
  try {
    const trials = v("p-trials"), r = planSampleSize({ rate1: v("p-rate1") / 100, rate2: v("p-rate2") / 100, trials, initialAccuracy: v("p-initial") / 100, adviceErrorRate: v("p-error") / 100, icc: v("p-icc"), power: v("p-power") / 100, alpha: v("p-alpha") / 100 });
    const n = r.participantsPerArm.toLocaleString("en"), total = r.participantsTotal.toLocaleString("en"), per = fixed(r.opportunitiesPerParticipant, 1);
    setText("power-error", ""); $("power-result").hidden = false;
    setText("power-total", `${total} participants`);
    setText("power-text", `${n} in each group. On average ${per} of the ${trials} cases per person will be informative.`);
    fillRows("power-rows", [["Informative cases needed per group", r.opportunitiesPerArm.toLocaleString("en")], ["Informative cases per participant", per], ["Increase for repeated cases per person", "×" + fixed(r.designEffect, 2)], ["Total if every case counted and all were independent", (2 * r.naiveParticipantsPerArm).toLocaleString("en")]]);
  } catch (e) { setText("power-error", e.message); $("power-result").hidden = true; }
}
on("power-form", "input", size);
on("power-form", "submit", e => e.preventDefault());
size();

let schedule = [], usedSeed = 0;
click("v16-plan", () => {
  try {
    if (!$("v16-plan-seed").value.trim()) throw Error("Enter an allocation seed.");
    const n = Number($("v16-slots").value), seed = Number($("v16-plan-seed").value);
    schedule = allocation(n, seed); usedSeed = seed;
    setText("v16-plan-status", `Generated ${n} slots, ${n / 3} per condition, with seed ${seed}.`);
  } catch (e) { schedule = []; setText("v16-plan-status", e.message); }
  fillRows("v16-plan-table", schedule.map(r => [r.slot, r.block, LABELS[r.mode]]));
  $("v16-plan-export").disabled = !schedule.length;
});
click("v16-plan-export", () => download("veristamp_allocation.csv", "planning_only,generator,seed,slot,block,condition\n" + schedule.map(r => ["true", "sfc32-v20", usedSeed, r.slot, r.block, r.mode].join(",")).join("\n") + "\n", "text/csv"));
