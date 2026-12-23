// Tamper-evident review record. Each entry's hash covers the entry and the hash
// before it, so changing, removing or reordering anything breaks the chain.
// A chain cannot prove who wrote it: someone could rebuild the whole record.
// Keep the final hash somewhere separate to detect that.
export const SCHEMA = "veristamp.receipt.v1";
const GENESIS = "0".repeat(64);

export function canonical(v) {
  if (v === undefined || typeof v === "function" || (typeof v === "number" && !Number.isFinite(v))) throw Error("Value cannot be recorded.");
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return "[" + v.map(canonical).join(",") + "]";
  return "{" + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ":" + canonical(v[k])).join(",") + "}";
}
export async function sha256(text) {
  const d = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export async function seal(meta, events) {
  const plain = JSON.parse(JSON.stringify(events)), entries = [];
  let prev = await sha256(GENESIS + canonical({ schema: SCHEMA, meta }));
  for (let i = 0; i < plain.length; i++) { const hash = await sha256(prev + canonical({ index: i, event: plain[i] })); entries.push({ index: i, event: plain[i], prev, hash }); prev = hash; }
  return { schema: SCHEMA, meta, entries, head: prev };
}
export async function verify(r, expectedHead) {
  if (!r || r.schema !== SCHEMA || !r.meta || !Array.isArray(r.entries)) return { valid: false, reason: "This is not a VeriStamp receipt." };
  try {
    let prev = await sha256(GENESIS + canonical({ schema: SCHEMA, meta: r.meta }));
    for (let i = 0; i < r.entries.length; i++) {
      const e = r.entries[i];
      if (e.index !== i || e.prev !== prev || e.hash !== (await sha256(prev + canonical({ index: i, event: e.event })))) return { valid: false, at: i + 1, reason: i === 0 ? "Entry 1 or the header was changed." : `Entry ${i + 1} was changed, removed or moved.` };
      prev = e.hash;
    }
    if (r.head !== prev) return { valid: false, at: r.entries.length, reason: "The final hash does not match the entries." };
    if (expectedHead && expectedHead.trim().toLowerCase() !== prev) return { valid: false, reason: "The record is consistent, but it is not the one your saved hash belongs to." };
    return { valid: true, entries: r.entries.length, head: prev };
  } catch (e) { return { valid: false, reason: "The receipt could not be read: " + e.message }; }
}
