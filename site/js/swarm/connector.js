/* Runs inside connector.html. Holds the key in memory and makes the only requests that leave the browser. */
import { $, on, click, setText, el } from "../dom.js";
import { claude, openaiCompatible } from "./llm.js";

let client = null, call = null;
const running = new Map(), local = () => $("kind").value === "local";
const send = message => parent.postMessage(message, location.origin);

function localAddress() {
  let url;
  try { url = new URL($("address").value.trim()); } catch { throw Error("Enter an address such as http://localhost:11434/v1."); }
  if (!["localhost", "127.0.0.1"].includes(url.hostname) || url.protocol !== "http:") throw Error("Only a model server on this computer can be used: http://localhost or http://127.0.0.1.");
  return url.href.replace(/\/+$/, "");
}
async function connect() {
  const key = $("key").value.trim();
  setText("status", "Connecting…"); $("models").hidden = true; client = null;
  try {
    let list;
    if (local()) {
      const baseUrl = localAddress();
      client = model => openaiCompatible({ baseUrl, model, apiKey: key, maxTokens: 700 });
      list = await openaiCompatible({ baseUrl, model: "", apiKey: key }).models();
    } else {
      if (!key) throw Error("Enter an API key.");
      const { default: Anthropic } = await import("../vendor/anthropic-sdk.js"), api = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true });
      client = model => claude({ client: api, model });
      list = await claude({ client: api, model: "" }).models();
    }
    if (!list.length) throw Error("The service lists no models.");
    $("model").replaceChildren(...list.map(m => el("option", { value: m.id }, m.label)));
    $("models").hidden = false; setText("status", "Connected. Choose a model."); $("model").focus();
  } catch (e) {
    setText("status", e.status === 401 ? "The service rejected the key." : e instanceof TypeError || e.name === "APIConnectionError" ? "Could not reach the service. Check that it is running and allows requests from this page." : e.message);
  }
}
click("connect", connect);
click("use", () => { call = client($("model").value); $("key").value = ""; send({ type: "connected", label: $("model").selectedOptions[0].textContent }); });
const kind = () => {
  $("address-row").hidden = !local(); $("models").hidden = true; setText("status", "");
  setText("key-label", local() ? "API key, if your server needs one" : "API key");
  setText("note", local() ? "For Ollama, LM Studio, vLLM or llama.cpp. The server must allow requests from this page." : "Case files are sent to the Claude API and billed to your key. Use a key with a low spending limit.");
};
on("kind", "change", kind); kind();

addEventListener("message", async e => {
  if (e.source !== parent || e.origin !== location.origin) return;
  const { type, id, request } = e.data;
  if (type === "cancel") return running.get(id)?.abort();
  if (type !== "ask" || !call) return;
  const stop = new AbortController(); running.set(id, stop);
  try { send({ type: "answer", id, value: await call({ ...request, signal: stop.signal }) }); }
  catch (error) { send({ type: "answer", id, error: String(error?.message || error), fatal: !!error?.fatal }); }
  running.delete(id);
});
