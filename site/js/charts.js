import { $, el } from "./dom.js";

/* rows: [{ label, text, marks: [{ value, ci, series }] }]. Every value is also printed beside its row. */
export function intervalChart(id, { rows, domain, ticks, format, reference, legend }) {
  const at = v => `${(100 * (Math.min(domain[1], Math.max(domain[0], v)) - domain[0])) / (domain[1] - domain[0])}%`;
  const piece = (className, left, width) => { const i = el("i", { className }); i.style.left = left; if (width) i.style.width = width; return i; };
  const chart = el("div", { className: "chart" });
  const keys = [...(legend ?? []).map((name, i) => el("span", {}, el("i", { className: `key s${i + 1}` }), name)), ...(reference ? [el("span", {}, el("i", { className: "key dash" }), reference.label)] : [])];
  if (keys.length) chart.append(el("div", { className: "legend" }, ...keys));
  for (const r of rows) {
    const track = el("div", { className: "track" });
    if (reference) track.append(piece("ref", at(reference.value)));
    for (const m of r.marks) {
      const s = `s${m.series ?? 1}`;
      if (m.ci) track.append(piece(`whisker ${s}`, at(m.ci[0]), `calc(${at(m.ci[1])} - ${at(m.ci[0])})`));
      if (m.value !== null) track.append(piece(`dot ${s}`, at(m.value)));
    }
    chart.append(el("div", { className: "chart-row" }, el("span", {}, r.label), track, el("span", {}, r.text)));
  }
  const axis = el("div", { className: "axis" }, ...ticks.map(t => { const s = el("span", {}, format(t)); s.style.left = at(t); return s; }));
  axis.setAttribute("aria-hidden", "true");
  chart.append(el("div", { className: "chart-row" }, el("span"), axis, el("span")));
  $(id).replaceChildren(chart);
}

/* A clean axis from 0 to just above the largest value shown. */
export function shareAxis(max) {
  const step = [0.05, 0.1, 0.2, 0.25].find(s => max / s <= 4) ?? 0.25, top = Math.min(1, Math.max(step, Math.ceil(max / step - 1e-9) * step));
  return { domain: [0, top], ticks: Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step), format: t => `${Math.round(100 * t)}%` };
}
