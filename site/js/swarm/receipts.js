/* Checks a review receipt, and shows what tampering does to one. */
import { $, on, click } from "../dom.js";
import { h } from "./h.js";
import { verify } from "./receipt.js";

const say = (...kids) => $("receipt-result").replaceChildren(...kids);
const parse = () => { try { return JSON.parse($("receipt-text").value); } catch { return null; } };
export function openReceipt(receipt) { $("receipt-text").value = JSON.stringify(receipt, null, 2); $("receipt-head").value = ""; check(); }

async function check() {
  const receipt = parse();
  if (!receipt) return say(h("p", { class: "error" }, "This is not readable JSON. Paste the whole receipt file."));
  const v = await verify(receipt, $("receipt-head").value || undefined);
  if (v.valid) say(h("p", { class: "big" }, `✓ Unbroken: all ${v.entries} entries match.`), h("p", { class: "fine" }, "Final hash: ", h("code", {}, v.head)));
  else say(h("p", { class: "big" }, "✕ Does not verify."), h("p", {}, v.reason));
}
click("receipt-check", check);
on("receipt-file", "change", async e => {
  const file = e.target.files[0];
  if (!file) return;
  if (file.size > 4e6) return say(h("p", { class: "error" }, "This file is over 4 MB, too large to be a receipt."));
  $("receipt-text").value = await file.text(); check();
});
click("receipt-tamper", () => {
  const receipt = parse(), entry = receipt?.entries?.find?.(x => x.event?.type === "final_decision");
  if (!entry) return say(h("p", { class: "error" }, "Load a receipt first: finish a case above and choose “Check receipt”."));
  entry.event.decision = entry.event.decision === "approve" ? "reject" : "approve";
  $("receipt-text").value = JSON.stringify(receipt, null, 2); check();
});
