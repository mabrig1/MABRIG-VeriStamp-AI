import { $ } from "./dom.js";

/* Each view's code loads the first time the view opens. */
const modules = {
  challenge: () => import("./challenge/play.js"),
  practice: () => import("./practice.js"), sessions: () => import("./practice.js").then(() => import("./sessions.js")),
  swarm: () => import("./swarm/console.js"),
  audit: () => import("./audit.js"), plan: () => import("./plan.js"), evidence: () => import("./evidence.js"),
  tools: () => import("./tools.js"), publication: () => import("./publication.js"), benchmark: () => import("./benchmark.js")
};
/* Links from V19 and earlier that pointed at sections which have moved. */
const moved = { home: "overview" };

let moving = 0; /* counts deliberate scrolling, so a late correction never moves someone who is already reading */
for (const type of ["wheel", "touchmove", "keydown", "pointerdown"]) addEventListener(type, () => moving++, { passive: true });

async function show(first) {
  const hash = decodeURIComponent(location.hash.slice(1));
  if (hash === "main") return;
  const target = $(moved[hash] ?? hash) ?? $("overview"), view = target.closest(".view") ?? $("overview");
  const changed = !view.classList.contains("active");
  document.querySelectorAll(".view.active").forEach(v => v.classList.remove("active"));
  view.classList.add("active");
  document.title = `${view.dataset.title} | VeriStamp AI`;
  document.querySelectorAll(".brand, nav a").forEach(a => {
    if (a.hash.slice(1) !== view.id) return a.removeAttribute("aria-current");
    a.setAttribute("aria-current", "page");
    const nav = a.closest("nav");
    if (!nav) return;
    nav.scrollLeft = a.offsetLeft - nav.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2;
  });
  const place = () => {
    if (target !== view) target.scrollIntoView();
    else if (!first || changed) scrollTo(0, 0);
  };
  const before = moving;
  place();
  if (!first && changed) view.querySelector("h1").focus({ preventScroll: true });
  try {
    const module = await modules[view.id]?.();
    await module?.ready;
    if (changed && target !== view && moving === before) place();
    view.dataset.ready = "true";
  } catch (error) {
    const note = document.createElement("p");
    note.className = "notice";
    note.setAttribute("role", "alert");
    note.textContent = "This section could not load. Check your connection and reload the page.";
    view.querySelector("h1").after(note);
    console.error(error);
  }
}
addEventListener("hashchange", () => show(false));
show(true);
