// Page shell: views, theme and overview figures.
import { $, h, json, pct, tooltips } from "./ui.js";
import { initConsole } from "./console.js";
import { initBenchmark } from "./benchmark.js";
import { initReceipts } from "./receipts.js";

const views = [...document.querySelectorAll(".view")];
function route(first) {
  const id = decodeURIComponent(location.hash.slice(1)) || "home", target = $(id), view = target?.closest(".view") || $("home");
  views.forEach((v) => v.classList.toggle("on", v === view));
  document.querySelectorAll("nav a").forEach((a) => (view.id === a.hash.slice(1) || view.querySelector(a.hash) ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  document.querySelector("nav a[aria-current]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  if (target && target !== view && target !== view.querySelector("section")) target.scrollIntoView({ behavior: "instant" });
  else scrollTo({ top: 0, behavior: "instant" });
  if (!first) view.querySelector("h1,h2")?.focus({ preventScroll: true });
}
document.querySelectorAll(".view h1,.view h2").forEach((x) => x.setAttribute("tabindex", "-1"));
document.documentElement.classList.add("js");
addEventListener("hashchange", () => route(false));
route(true);

const root = document.documentElement;
$("theme").addEventListener("click", () => {
  const dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  root.dataset.theme = dark ? "light" : "dark";
  try { localStorage.setItem("veristamp-theme", root.dataset.theme); } catch { /* storage may be blocked */ }
});

tooltips();
initConsole();
initReceipts();
const failed = (id) => (e) => { $(id).replaceChildren(h("p", { class: "error" }, e.message)); };
const bench = json("./v20-benchmark.json"), reliance = json("./v20-reliance.json");
Promise.all([bench, reliance]).then(([b, r]) => {
  initBenchmark(b, r);
  const by = Object.fromEntries(b.runs[0].systems.map((s) => [s.id, s])), B = r.studies[1];
  const fig = (label, num, text) => h("div", {}, h("dt", {}, label), h("dd", {}, h("span", { class: "num" }, num), h("span", {}, text)));
  $("figures").replaceChildren(
    fig("Swarm, right call on fictional cases", pct(by.llm.accuracy), ` ${by.llm.correct} of ${by.llm.n}, on phrasing it was not tuned for. The best single prompt to the same model got ${Math.max(by.judge.correct, by.blind.correct)}.`),
    fig("Existing graders, same model", [...new Set([by.promptfoo.accuracy, by.deepeval.accuracy].sort().map((x) => pct(x)))].join("–"), " promptfoo and DeepEval on the same cases. Accepting everything scores " + pct(by.rubber.accuracy) + "."),
    fig("People given AI advice", pct(1 - B.rsr.value), ` In Study B, reviewers dropped a correct answer for wrong advice in ${B.rsr.N - B.rsr.n} of ${B.rsr.N} chances.`),
  );
}).catch((e) => { failed("figures")(e); failed("bench-main")(e); });
