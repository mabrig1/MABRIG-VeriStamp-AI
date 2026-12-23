// Small helpers. Text always goes in as text, never as markup.
export const $ = (id) => document.getElementById(id);
export function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "style") for (const [p, x] of Object.entries(v)) e.style.setProperty(p, x);
    else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...kids.flat().filter((x) => x !== null && x !== undefined));
  return e;
}
export const pct = (v, d = 0) => (v === null || v === undefined ? "n/a" : (100 * v).toFixed(d) + "%");
export function download(name, data) {
  const url = URL.createObjectURL(new Blob([typeof data === "string" ? data : JSON.stringify(data, null, 2) + "\n"], { type: "application/json" }));
  h("a", { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function json(path) {
  const r = await fetch(path);
  if (!r.ok) throw Error(`Could not load ${path} (HTTP ${r.status}).`);
  return r.json();
}

// One shared tooltip for every chart. Marks carry their text in data-tip.
export function tooltips() {
  const tip = h("div", { id: "tip", hidden: true });
  document.body.append(tip);
  const show = (e) => {
    const t = e.target.closest?.("[data-tip]");
    tip.hidden = !t;
    if (!t) return;
    tip.textContent = t.dataset.tip;
    const r = t.getBoundingClientRect(), x = e.clientX || r.left + 40, y = e.clientY || r.bottom;
    tip.style.left = Math.max(8, Math.min(x + 14, innerWidth - tip.offsetWidth - 8)) + "px";
    tip.style.top = (y + 18 + tip.offsetHeight > innerHeight ? y - tip.offsetHeight - 12 : y + 18) + "px";
  };
  document.addEventListener("pointermove", show);
  document.addEventListener("focusin", show);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") tip.hidden = true; });
}
