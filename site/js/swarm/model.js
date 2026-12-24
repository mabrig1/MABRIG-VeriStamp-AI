/* The page itself may not contact other services. A connected model lives in connector.html, a separate frame with
   its own security policy, which holds the API key. Requests and answers cross by postMessage; the key never does. */
import { $, setText } from "../dom.js";

export const model = { llm: null, label: "" };
let frame = null, next = 0;
const waiting = new Map();

function ask({ signal, system, user, schema, name }) {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    if (!frame) return reject(Object.assign(Error("The model was disconnected."), { fatal: true }));
    const id = ++next, target = frame.contentWindow;
    waiting.set(id, { resolve, reject });
    signal?.addEventListener("abort", () => { if (waiting.delete(id)) { target?.postMessage({ type: "cancel", id }, location.origin); reject(signal.reason); } }, { once: true });
    target.postMessage({ type: "ask", id, request: { system, user, schema, name } }, location.origin);
  });
}
function changed() {
  document.querySelectorAll("[data-needs-model]").forEach(o => { o.disabled = !model.llm; });
  setText("model-status", model.llm ? `Connected: ${model.label}. Case files you review with it are sent to that model.` : "No model connected. Nothing leaves this browser.");
  $("model-open").textContent = frame ? "Disconnect" : "Connect a model";
  dispatchEvent(new Event("model-changed"));
}
function disconnect() {
  frame?.remove(); frame = null; model.llm = null; model.label = "";
  for (const { reject } of waiting.values()) reject(Object.assign(Error("The model was disconnected."), { fatal: true }));
  waiting.clear(); changed();
}
addEventListener("message", e => {
  if (!frame || e.source !== frame.contentWindow || e.origin !== location.origin) return;
  if (e.data.type === "connected") { model.llm = ask; model.label = e.data.label; frame.hidden = true; changed(); $("model-open").focus(); }
  if (e.data.type === "answer") {
    const job = waiting.get(e.data.id); waiting.delete(e.data.id);
    if (e.data.error) job?.reject(Object.assign(Error(e.data.error), { fatal: e.data.fatal })); else job?.resolve(e.data.value);
  }
});
export function toggleConnector() {
  if (frame) return disconnect();
  frame = Object.assign(document.createElement("iframe"), { src: "./connector.html", title: "Connect a model", className: "connector" });
  $("model-frame").append(frame); $("model-open").textContent = "Disconnect";
}
