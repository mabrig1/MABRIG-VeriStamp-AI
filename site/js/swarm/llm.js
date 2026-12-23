// Model connectors. Both return one function: ({system, user, schema}) => object.
// Keys are held in memory by the caller and are never written to storage or receipts.
export function parseJson(text) {
  const t = String(text ?? "").replace(/<think>[\s\S]*?<\/think>/g, "").replace(/```(?:json)?/g, "").replace(/[\u0000-\u001f]+/g, " ").trim();
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  if (a < 0 || b < a) throw Error("The model did not return JSON.");
  return JSON.parse(t.slice(a, b + 1));
}
function check(value, schema) {
  for (const k of schema.required || []) if (!(k in value)) throw Error(`The model left out "${k}".`);
  for (const [k, s] of Object.entries(schema.properties || {})) {
    if (!(k in value)) continue;
    const v = value[k], t = v === null ? "null" : typeof v, types = [].concat(s.type);
    if (!types.includes(t)) throw Error(`The model returned the wrong type for "${k}".`);
    if (s.enum && !s.enum.includes(v)) throw Error(`The model returned an unknown value for "${k}".`);
  }
  return value;
}
const fatal = (m) => Object.assign(Error(m), { fatal: true });
const httpError = (status) => (status === 401 || status === 403 ? fatal("The model service rejected the key.") : status === 404 ? fatal("The model or address was not found.") : status === 429 ? Error("The model service is rate-limiting requests.") : Error("The model service returned HTTP " + status + "."));

export function endpoint(url) {
  const u = new URL(url), local = ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
  if (u.protocol !== "https:" && !(u.protocol === "http:" && local)) throw fatal("Use an https address, or http on this computer only.");
  return u.href.replace(/\/+$/, "");
}

// Any server with an OpenAI-style chat endpoint: Ollama, llama.cpp, vLLM, LM Studio.
// format "json_object" is for servers such as llama-cpp-python that take the schema that way.
export function openaiCompatible({ baseUrl, model, apiKey = "", extra = {}, maxTokens = 400, format = "json_schema", fetchImpl = (...a) => fetch(...a) }) {
  const base = endpoint(baseUrl), headers = { "content-type": "application/json", ...(apiKey ? { authorization: "Bearer " + apiKey } : {}) };
  const call = async ({ system, user, schema, name = "result", signal }) => {
    const body = { model, temperature: 0, max_tokens: maxTokens, messages: [{ role: "system", content: system }, { role: "user", content: user }], response_format: format === "json_object" ? { type: "json_object", schema } : { type: "json_schema", json_schema: { name, strict: true, schema } }, ...extra };
    let r;
    try { r = await fetchImpl(base + "/chat/completions", { method: "POST", headers, body: JSON.stringify(body), signal }); }
    catch (e) { if (signal?.aborted) throw e; throw fatal("Could not reach the model server. Check the address and that it allows requests from this page."); }
    if (!r.ok) throw httpError(r.status);
    const choice = (await r.json()).choices?.[0];
    if (choice?.finish_reason === "length") throw Error("The model's answer was cut off.");
    return check(parseJson(choice?.message?.content), schema);
  };
  call.models = async () => { const r = await fetchImpl(base + "/models", { headers }); if (!r.ok) throw httpError(r.status); return (await r.json()).data.map((m) => ({ id: m.id, label: m.id })); };
  return call;
}

// Claude, through the official SDK. `client` is an Anthropic client instance.
export function claude({ client, model, maxTokens = 16000 }) {
  const call = async ({ system, user, schema, signal }) => {
    let r;
    try {
      r = await client.messages.create({ model, max_tokens: maxTokens, system, messages: [{ role: "user", content: user }], output_config: { format: { type: "json_schema", schema } } }, { signal });
    } catch (e) {
      if (signal?.aborted) throw e;
      if (e?.status) throw httpError(e.status);
      throw fatal("Could not reach the Claude API.");
    }
    if (r.stop_reason !== "end_turn") throw Error("The model stopped early (" + r.stop_reason + ").");
    return check(parseJson(r.content.filter((b) => b.type === "text").map((b) => b.text).join("")), schema);
  };
  call.models = async () => { const out = []; for await (const m of client.models.list()) out.push({ id: m.id, label: m.display_name || m.id }); return out; };
  return call;
}
