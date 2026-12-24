import { $, click, setText, el, download } from "./dom.js";
const tasks = ["Independently review the Study A source coding discrepancy", "Check the revised confidence claim in the V20 draft against the robustness results", "Reconcile earlier HAIID and behavioural experiments", "Verify bibliographic metadata and data permissions", "Confirm ethics, funding, authorship and AI disclosure", "Review statistical assumptions and uncertainty", "Confirm manuscript claims against executable outputs", "Approve the final manuscript for submission"];
const boxes = tasks.map((t, i) => {
  const box = el("input", { type: "checkbox", id: "v17-review-" + i, onchange: status });
  $("v17-checklist").append(el("label", { className: "check" }, box, el("span", {}, t)));
  return box;
});
function status() { setText("v17-check-status", `${boxes.filter(b => b.checked).length} of ${tasks.length} marked by you.`); }
status();
click("v17-export-review", () => download("veristamp_publication_review.json", JSON.stringify({ version: "20.0", type: "author self-review; not independent validation", created_at: new Date().toISOString(), checks: tasks.map((item, i) => ({ item, author_marked: boxes[i].checked })) }, null, 2)));
