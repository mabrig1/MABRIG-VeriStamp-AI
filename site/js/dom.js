export const $ = id => document.getElementById(id);
export const on = (id, type, fn) => $(id).addEventListener(type, fn);
export const click = (id, fn) => on(id, "click", fn);
export const setText = (id, value) => { $(id).textContent = value; };
export const pct = (x, d = 1) => (x === null || x === undefined ? "N/A" : (100 * x).toFixed(d) + "%");
const signed = (x, d) => { const s = Math.abs(x).toFixed(d); return (Number(s) === 0 ? "" : x < 0 ? "−" : "+") + s; };
export const points = (x, d = 2) => (x === null || x === undefined ? "N/A" : signed(100 * x, d) + " pp");
export const fixed = (x, d = 3) => (x === null || x === undefined ? "N/A" : Number(x).toFixed(d));
export const signedFixed = (x, d = 3) => signed(x, d);
export const span = (ci, f) => (ci ? `${f(ci[0])} to ${f(ci[1])}` : "no interval");

export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

export function fillRows(id, rows) {
  $(id).replaceChildren(...rows.map(values => el("tr", {}, ...values.map(v => el("td", {}, v instanceof Node ? v : String(v))))));
}

export function tile(value, label, note) {
  return el("div", { className: "tile" }, el("span", { className: "num" }, value), label, ...(note ? [el("small", {}, note)] : []));
}

export function download(name, text, mime = "application/json") {
  const url = URL.createObjectURL(new Blob([text], { type: mime + ";charset=utf-8" })), a = el("a", { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* Quotes CSV cells and stops spreadsheet programs treating imported text as a formula. */
export const csvCell = v => {
  let s = v === null || v === undefined ? "" : String(v);
  if (typeof v === "string" && /^[=+\-@\t]/.test(s)) s = "'" + s;
  return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};

export async function loadJson(path, valid) {
  const response = await fetch(path);
  if (!response.ok) throw Error("HTTP " + response.status);
  const data = await response.json();
  if (!valid(data)) throw Error("unexpected file contents");
  return data;
}
