import { $, on, setText, pct, points, fixed, signedFixed, span, fillRows, tile, loadJson } from "./dom.js";
import { intervalChart, shareAxis } from "./charts.js";

const failed = id => e => setText(id, `Results could not load (${e.message}). Reload the page to try again.`);
const auc = { domain: [0.3, 0.8], ticks: [0.3, 0.4, 0.5, 0.6, 0.7, 0.8], format: t => t.toFixed(1), reference: { value: 0.5, label: "Chance (0.5)" } };

/* Study A */
const studyA = loadJson("./v17-evidence.json", d => d.version === "17.0" && d.rows === 13980 && Array.isArray(d.groups)).then(d => {
  const stage = { all: "all decisions", pre: "before feedback", post: "after feedback" };
  const render = () => {
    const phase = $("v17-phase").value, groups = d.groups.filter(g => phase === "every" || g.group.split("|")[1] === phase);
    const name = g => { const [band, s] = g.group.split("|"); return band === "all" ? "Everyone" : `Nominal ${band}` + (phase === "every" ? `, ${stage[s]}` : ""); };
    intervalChart("v17-chart", { ...shareAxis(Math.max(...groups.map(g => g.harm_ci[1]))), rows: groups.map(g => ({ label: name(g), marks: [{ value: g.harm_n / g.harm_N, ci: g.harm_ci }], text: `${pct(g.harm_n / g.harm_N)} (${span(g.harm_ci, pct)})` })) });
    fillRows("v17-audit-rows", groups.map(g => [name(g), g.participants, g.trials.toLocaleString("en"), pct(g.ai_correct / g.trials), `${g.harm_n}/${g.harm_N} = ${pct(g.harm_n / g.harm_N, 2)} (${span(g.harm_ci, v => pct(v, 2))})`, `${g.benefit_n}/${g.benefit_N} = ${pct(g.benefit_n / g.benefit_N, 2)} (${span(g.benefit_ci, v => pct(v, 2))})`, `${points((g.final_correct - g.initial_correct) / g.trials)} (${span(g.gain_ci, points)})`]));
  };
  on("v17-phase", "change", render); render();
  setText("v17-audit-status", `${d.bootstrap.resamples.toLocaleString("en")} participant resamples per row.`);
}).catch(failed("v17-audit-status"));

/* Study B */
const studyB = loadJson("./v18-study-b.json", d => d.version === "18.0" && d.eligible === 102 && d.metrics?.length === 5 && Array.isArray(d.contrasts)).then(d => {
  const added = ["Clicks, beyond time", "Clicks, beyond time and context", "Confidence, beyond time and context"];
  intervalChart("v18-chart", { domain: [-0.2, 0.3], ticks: [-0.2, -0.1, 0, 0.1, 0.2, 0.3], format: t => signedFixed(t, 1), reference: { value: 0, label: "No change" }, rows: d.contrasts.map((c, i) => ({ label: added[i], marks: [{ value: c.difference, ci: c.ci }], text: `${signedFixed(c.difference)} (${span(c.ci, signedFixed)})` })) });
  fillRows("v18-models", [...d.metrics].sort((a, b) => b.auc - a.auc).map(m => [m.name, fixed(m.auc), fixed(m.brier)]));
  fillRows("v18-contrasts", d.contrasts.map(c => [c.model, c.reference, signedFixed(c.difference), span(c.ci, signedFixed)]));
  setText("v18-status", `${d.harmful} harmful switches in ${d.eligible} opportunities. Models were tested on participants they had not seen.`);
}).catch(failed("v18-status"));

/* V19 validation */
const validation = loadJson("./v19-validation.json", d => d.version === "19.0" && d.eligible === 102 && d.schemes?.participant && d.schemes.participant_and_task).then(d => {
  const render = () => {
    const g = d.schemes[$("v19-scheme").value], m = g.metrics[Number($("v19-cal-model").value)], c = g.contrast;
    fillRows("v19-models", g.metrics.map(x => [x.name, fixed(x.auc), fixed(x.brier), fixed(x.macro_task_auc), fixed(x.mean_prediction)]));
    fillRows("v19-tasks", g.metrics.map(x => [x.name, ...x.bytask.map(t => fixed(t.auc))]));
    const band = b => `${b.lower.toFixed(1)}–${b.upper.toFixed(1)}`;
    fillRows("v19-calibration", m.bins.map(b => [band(b), b.n, fixed(b.mean_prediction), fixed(b.observed)]));
    intervalChart("v19-chart", { domain: [0, 1], ticks: [0, 0.25, 0.5, 0.75, 1], format: t => `${100 * t}%`, legend: ["Predicted", "Observed"], rows: m.bins.map(b => ({ label: `Band ${band(b)}, ${b.n} ${b.n === 1 ? "case" : "cases"}`, marks: [{ value: b.mean_prediction, series: 1 }, { value: b.observed, series: 2 }], text: `${pct(b.mean_prediction, 0)} predicted, ${pct(b.observed, 0)} seen` })) });
    setText("v19-status", `Training cases per split: ${g.train_sizes.join("–")}. Observed harmful-switch frequency: ${pct(d.harmful / d.eligible)}.`);
    setText("v19-contrast", `As published: condition + confidence minus condition only, AUROC ${signedFixed(c.difference)} (97.5% interval ${span(c.ci_bonferroni_97_5, signedFixed)}). The robustness check below explains why this overstates the gain.`);
  };
  on("v19-scheme", "change", render); on("v19-cal-model", "change", render); render();
}).catch(failed("v19-status"));

/* V20 robustness */
const robustness = loadJson("./v20-robustness.json", d => d.version === "20.0" && d.eligible === 102 && d.models?.length === 4 && d.crossed && d.v18).then(d => {
  const raw = d.raw_confidence, c = d.contrast;
  $("v20-tiles").replaceChildren(
    tile(fixed(raw.auroc), "AUROC for low confidence alone, with no model fitted", `95% interval ${span(raw.ci95, fixed)}; permutation p = ${fixed(raw.permutation_p)}`),
    tile(fixed(d.models[0].pooled.mean), "V19's pooled score for a model that knows nothing", "It should be 0.5"),
    tile(signedFixed(c.within_fold.mean), "gain over condition only, scored within folds", `95% interval ${span(c.within_fold.refit_ci95, signedFixed)}`));
  intervalChart("v20-models-chart", { ...auc, legend: ["Pooled across folds (V19 method)", "Within each fold"], rows: d.models.map(m => ({ label: m.name, marks: [{ value: m.pooled.mean, series: 1 }, { value: m.within_fold.mean, series: 2 }], text: `${fixed(m.pooled.mean)} pooled, ${fixed(m.within_fold.mean)} within` })) });
  const p = d.published_v19;
  intervalChart("v20-contrast-chart", { domain: [-0.1, 0.5], ticks: [-0.1, 0, 0.1, 0.2, 0.3, 0.4, 0.5], format: t => signedFixed(t, 1), reference: { value: 0, label: "No gain" }, rows: [
    { label: "V19 as published (97.5%)", marks: [{ value: p.contrast, ci: p.interval_97_5 }], text: `${signedFixed(p.contrast)} (${span(p.interval_97_5, signedFixed)})` },
    { label: "Pooled, models refitted", marks: [{ value: c.pooled.mean, ci: c.pooled.refit_ci95 }], text: `${signedFixed(c.pooled.mean)} (${span(c.pooled.refit_ci95, signedFixed)})` },
    { label: "Within folds, refitted", marks: [{ value: c.within_fold.mean, ci: c.within_fold.refit_ci95 }], text: `${signedFixed(c.within_fold.mean)} (${span(c.within_fold.refit_ci95, signedFixed)})` }] });
  const also = g => `${signedFixed(g.mean)} (${span(g.refit_ci95, signedFixed)})`;
  setText("v20-reading", "The link between low confidence and harmful switching holds up on its own. A gain over the condition-only model is not established: once the models are refitted and scored within folds, the interval includes zero. " + `The same is true when tasks are held out too, ${also(d.crossed.contrast.within_cell)}, and for the V18 confidence gain, ${also(d.v18.contrasts[2].within_fold)}.`);
  fillRows("v20-levels", raw.by_level.map(l => [`${l.confidence} of 5`, l.n, l.harmful, pct(l.harmful / l.n, 0)]));
  setText("v20-status", `${d.eligible} opportunities from ${d.participants} participants, the same sample as V19.`);
}).catch(failed("v20-status"));

/* Reliance */
const reliance = loadJson("./v20-reliance.json", d => d.version === "20.0" && d.studies?.length === 2).then(d => {
  intervalChart("reliance-chart", { domain: [0, 1], ticks: [0, 0.25, 0.5, 0.75, 1], format: t => `${100 * t}%`, rows: d.studies.flatMap(s => [["Kept a right answer", s.rsr], ["Took right advice", s.rair]].map(([name, x]) => ({ label: `${s.name}: ${name.toLowerCase()}`, marks: [{ value: x.value, ci: x.ci }], text: `${pct(x.value)} (${span(x.ci, pct)})` }))) });
  fillRows("reliance-rows", d.studies.map(s => [s.name, pct(s.initial_accuracy), pct(s.ai_accuracy), pct(s.final_accuracy), `${points(s.complementary_gain.value, 1)} (${span(s.complementary_gain.ci, v => points(v, 1))})`]));
  const b = d.studies[1];
  setText("reliance-reading", `In Study B, advice helped people (${points(b.gain.value, 1)}, ${span(b.gain.ci, v => points(v, 1))}), but they still finished below the AI working alone. In Study A, people with advice did about as well as people without it.`);
  setText("reliance-status", "Shares with 95% intervals that resample participants. Study B includes only the two chat conditions.");
}).catch(failed("reliance-status"));

/* Lets the router scroll to a linked section once the content above it has its final height. */
export const ready = Promise.all([studyA, studyB, validation, robustness, reliance]);
