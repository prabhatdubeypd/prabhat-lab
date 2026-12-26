// Pip's AI: where it comes from, and how the page talks to it. A browser with an AI of its own is used first; else a small free model is fetched once, after a yes.
import ortWasm from "onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url";
import { useSyncExternalStore } from "react";

const AT = "https://huggingface.co/onnx-community/Qwen3-0.6B-ONNX/resolve/79346d370dfae34801d26993fda9ae2372900fd0/", MODEL = [`${AT}onnx/model_q4f16.onnx`, 569789750], WORDS = `${AT}tokenizer.json`, CONFIG = `${AT}tokenizer_config.json`;
export const BRAIN_MB = 580;
/** how: "" not asked yet, "none" this browser cannot, "own" the browser's AI, "can" ours is possible, "here" ours is on this device. state: "" | "get" | "open" | "ready" | "busy" */
let now = { how: "", state: "", p: 0, error: "" }, worker = null, turn = null, asking = null; const subs = new Set(), set = (o) => { now = { ...now, ...o }; subs.forEach((f) => f()); };
export const useBrain = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => now);
export const brainNow = () => now;
const room = () => caches.open("lab-models").catch(() => null);

export const look = () => (asking ??= (async () => {
  try { if ("LanguageModel" in self && (await self.LanguageModel.availability()) === "available") return set({ how: "own", state: "ready" }); } catch { /* ours, then */ }
  try {
    const a = await navigator.gpu?.requestAdapter(); if (!a?.features.has("shader-f16") || a.limits.maxBufferSize < 3e8 || (navigator.deviceMemory || 8) < 4) return set({ how: "none" });
    const s = await room(); set({ how: (await s?.match(MODEL[0])) && (await s.match(WORDS)) && (await s.match(CONFIG)) ? "here" : "can" });
  } catch { set({ how: "none" }); }
})());

async function fetchAll(signal) {
  const s = await room(); if (!s) throw new Error("This browser keeps nothing on the device, so Pip would be downloaded again each time. Try a normal window.");
  const left = await navigator.storage?.estimate?.().then((e) => e.quota - e.usage, () => 1e12); if (left < 9e8) throw new Error("There is not enough free space on this device for this. Pip needs about 1 GB.");
  for (const u of [WORDS, CONFIG]) if (!(await s.match(u))) { const r = await fetch(u, { credentials: "omit", referrerPolicy: "no-referrer", signal }); if (!r.ok) throw new Error("fetch"); await s.put(u, r); }
  if (await s.match(MODEL[0])) return;
  const r = await fetch(MODEL[0], { credentials: "omit", referrerPolicy: "no-referrer", signal }); if (!r.ok) throw new Error("fetch"); let n = 0, told = 0;
  const count = new TransformStream({ transform(c, out) { n += c.length; if (n - told > 3e6) { told = n; set({ p: Math.min(0.99, n / MODEL[1]) }); } out.enqueue(c); } });
  await s.put(MODEL[0], new Response(r.body.pipeThrough(count), { headers: { "content-type": "application/octet-stream", "content-length": String(MODEL[1]) } }));
  if (n !== MODEL[1]) { await s.delete(MODEL[0]); throw new Error("fetch"); }
  navigator.storage?.persist?.().catch(() => {});
}
let stopGet = null;
/** Fetches it when it is not here, and opens it. */
export async function wake(heads = []) {
  if (now.state === "ready" || now.state === "get" || now.state === "open") return now.state === "ready";
  const c = new AbortController(); stopGet = () => c.abort();
  try {
    set({ state: "get", p: 0, error: "" }); await fetchAll(c.signal); set({ state: "open", how: "here" }); const s = await room(), read = async (u, k) => (await s.match(u))[k]();
    const [model, words, config] = await Promise.all([read(MODEL[0], "arrayBuffer"), read(WORDS, "json"), read(CONFIG, "json")]);
    worker = new Worker(new URL("./brain.worker.js", import.meta.url), { type: "module" }); await call({ open: { wasm: new URL(ortWasm, document.baseURI).href, model, words, config } }, null, [model]); if (heads.length) await call({ heads }); set({ state: "ready" }); return true;
  } catch (e) { const stopped = c.signal.aborted; sleep(); set({ state: "", error: stopped ? "" : /fetch|network/i.test(String(e?.message)) ? "The download stopped. Check the internet, then try again." : /memory|buffer|alloc|device|lost/i.test(String(e?.message)) ? "This device does not have enough free memory for this. Close other tabs and try again." : e.message }); return false; }
}
export const stopWake = () => stopGet?.();
export function sleep() { worker?.terminate(); worker = null; turn?.no(new Error("stopped")); turn = null; if (now.how !== "own" && now.state) set({ state: "" }); }
/** Takes the model off this device again. */
export async function forget() { sleep(); const s = await room(); for (const u of [MODEL[0], WORDS, CONFIG]) await s?.delete(u); set({ how: "can", state: "" }); }
const call = (msg, hear, move) => new Promise((ok, no) => { turn = { no }; worker.onmessage = ({ data }) => { if (data.text !== undefined) hear?.(data.text); else if (data.error) { turn = null; no(new Error(data.error)); } else { turn = null; ok(data.done ?? true); } }; worker.onerror = () => { turn = null; no(new Error("Pip stopped. This device may not have enough free memory.")); }; worker.postMessage(msg, move || []); });

let own = null;
/** talk: [{ role, content }]. hear(text so far). Resolves with the whole text. */
export async function speak(talk, hear, how = {}) {
  if (now.state === "busy") return ""; const was = now.how; set({ state: "busy", error: "" });
  try {
    if (was === "own") { const c = new AbortController(); own = c; const s = await self.LanguageModel.create({ initialPrompts: talk.slice(0, -1), signal: c.signal }); let all = ""; try { for await (const x of s.promptStreaming(talk.at(-1).content, { signal: c.signal })) { all = x.startsWith(all) && all ? x : all + x; hear(all); } } catch (e) { if (!c.signal.aborted) throw e; } finally { s.destroy?.(); } return all.trim(); }
    const r = await call({ talk, ...how }, hear); if (import.meta.env.DEV || self.__pipTime) console.log(`pip: first word ${Math.round(r.first)} ms, all ${Math.round(r.all)} ms, ${r.n} words, read ${r.read}`); return r.text;
  } finally { own = null; if (now.state === "busy") set({ state: "ready" }); }
}
export const hush = () => { own?.abort(); worker?.postMessage({ stop: true }); };
