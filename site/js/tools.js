import { $, click, on, setText, fillRows, download } from "./dom.js";
import { forecasts } from "./core.js";

/* Severity-weighted index */
const ids = ["minor", "moderate", "severe"], defaults = [90, 70, 40];
function weigh() {
  const v = ids.map(id => Number($(id).value));
  ids.forEach((id, i) => setText(id + "Out", v[i] + "%"));
  setText("weighted", ((v[0] + 3 * v[1] + 5 * v[2]) / 9).toFixed(1) + "%"); setText("unweighted", ((v[0] + v[1] + v[2]) / 3).toFixed(1) + "%");
}
ids.forEach(id => on(id, "input", weigh));
click("reset-esvi", () => { ids.forEach((id, i) => { $(id).value = defaults[i]; }); weigh(); });
weigh();

/* Forecasts */
function parse(text, optional = false) {
  const t = text.trim();
  if (!t && optional) return [];
  const fields = t.split(/[\s,]+/).filter(Boolean);
  if (fields.length > 600 || fields.some(v => !/^\d+$/.test(v) || Number(v) > 1000000)) throw Error("Enter up to 600 whole-number event counts, separated by commas or spaces.");
  return fields.map(Number);
}
let current = [];
function draw(x, h, y) {
  const svg = $("forecast-chart"), shown = x.slice(-36), median = current[2].point, max = Math.max(1, ...shown, ...median, ...y), n = shown.length;
  const px = i => 35 + (i * 625) / Math.max(1, n + h - 1), py = v => 180 - (v * 160) / max;
  const add = (tag, attrs, text) => { const e = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text) e.textContent = text; svg.append(e); };
  svg.replaceChildren();
  for (const v of [0, max / 2, max]) { add("line", { x1: 35, y1: py(v), x2: 665, y2: py(v), stroke: "#22394b" }); add("text", { x: 4, y: py(v) + 4, fill: "#a9bed0", "font-size": 12 }, String(+v.toFixed(1))); }
  const line = (values, offset, color) => { add("polyline", { points: values.map((v, i) => `${px(i + offset)},${py(v)}`).join(" "), fill: "none", stroke: color, "stroke-width": 2, "stroke-linejoin": "round" }); if (values.length === 1) add("circle", { cx: px(offset), cy: py(values[0]), r: 4, fill: color }); };
  line(shown, 0, "#1fa98f"); line(median, n, "#c98500"); if (y.length) line(y, n, "#8b7bea");
  add("line", { x1: px(n - 0.5), y1: 15, x2: px(n - 0.5), y2: 180, stroke: "#a9bed0", "stroke-dasharray": "6 4" });
  add("text", { x: 35, y: 203, fill: "#a9bed0", "font-size": 12 }, "History"); add("text", { x: Math.min(600, px(n)), y: 203, fill: "#a9bed0", "font-size": 12 }, "Forecast");
}
function run() {
  try {
    const x = parse($("history").value), h = Number($("horizon").value), y = parse($("actual").value, true);
    if (x.length < 4) throw Error("Enter at least four past counts.");
    if (!Number.isInteger(h) || h < 1 || h > 60) throw Error("Forecast between 1 and 60 intervals.");
    if (y.length && y.length !== h) throw Error(`Enter ${h} later counts to match the forecast, or leave the box empty.`);
    current = forecasts(x, h, y);
    setText("forecast-error", ""); fillRows("forecast-output", current.map(r => [r.name, r.point[0].toFixed(2), r.mae === null ? "—" : r.mae.toFixed(3), r.rmse === null ? "—" : r.rmse.toFixed(3)]));
    setText("forecast-note", y.length ? "Errors are measured against the later counts you entered." : "No later counts entered, so the forecasts are not scored.");
    draw(x, h, y);
  } catch (e) { current = []; setText("forecast-error", e.message); setText("forecast-note", ""); fillRows("forecast-output", []); $("forecast-chart").replaceChildren(); }
  $("export-forecast").disabled = !current.length;
}
click("run-forecast", run);
click("export-forecast", () => download("veristamp_baseline_forecast.csv", "model,horizon_step,forecast,mae,rmse\n" + current.flatMap(r => r.point.map((v, i) => [r.name, i + 1, v, r.mae ?? "", r.rmse ?? ""].join(","))).join("\n") + "\n", "text/csv"));
run();
