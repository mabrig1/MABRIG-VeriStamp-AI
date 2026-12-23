// Check a review receipt, and show what tampering does to one.
import { $, h } from "./ui.js";
import { verify } from "./swarm/receipt.js";

let loaded = null;
export function openReceipt(receipt) { loaded = receipt; $("receipt-text").value = JSON.stringify(receipt, null, 2); check(); }

async function check() {
  const box = $("receipt-result");
  let r;
  try { r = JSON.parse($("receipt-text").value); } catch { box.replaceChildren(h("p", { class: "error" }, "This is not readable JSON. Paste the whole receipt file.")); return; }
  const v = await verify(r, $("receipt-head").value || undefined);
  box.replaceChildren(v.valid
    ? h("div", {}, h("p", { class: "ok" }, h("strong", {}, `✓ Unbroken: all ${v.entries} entries match.`)), h("p", { class: "small" }, "Final hash: ", h("code", {}, v.head)))
    : h("div", {}, h("p", { class: "no" }, h("strong", {}, "✕ Does not verify. "), v.reason)));
}

export function initReceipts() {
  $("receipt-check").addEventListener("click", check);
  $("receipt-file").addEventListener("change", async (e) => { const f = e.target.files[0]; if (f && f.size < 4e6) { $("receipt-text").value = await f.text(); check(); } });
  $("receipt-tamper").addEventListener("click", () => {
    let r; try { r = JSON.parse($("receipt-text").value); } catch { r = loaded; }
    const e = r?.entries?.find((x) => x.event?.type === "final_decision") || r?.entries?.at(-1);
    if (!e) { $("receipt-result").replaceChildren(h("p", { class: "error" }, "Load a receipt first: finish a case in the swarm console and choose “Check receipt”.")); return; }
    e.event.decision = e.event.decision === "approve" ? "reject" : "approve";
    $("receipt-text").value = JSON.stringify(r, null, 2); check();
  });
}
