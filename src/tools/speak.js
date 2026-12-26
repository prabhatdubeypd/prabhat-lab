// A voice that can be saved. It is fetched once, kept on the device, and then works without internet.
import ortWasm from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import { breaths, sentence } from "./speakwords.js";
const MODEL = "https://huggingface.co/KittenML/kitten-tts-nano-0.2/resolve/main/kitten_tts_nano_v0_2.onnx", SIZE = 23804156, RATE = 24000;
/** Who can talk: [number in the voice file, name] */
export const VOICES = [[0, "Bella"], [1, "Jasper"], [2, "Luna"], [3, "Bruno"], [4, "Rosie"], [5, "Hugo"], [6, "Kiki"], [7, "Leo"]].map(([v, n]) => [String(v), n]);
let helper = null, dict = null;
async function keep(url, on, whole) {
  const store = await caches.open("lab-models").catch(() => null), had = await store?.match(url); if (had) return had.arrayBuffer();
  const r = await fetch(url, { referrerPolicy: "no-referrer", credentials: "omit" }).catch(() => null); if (!r?.ok) throw new Error("The voice could not be downloaded. Check the internet and try again. It is only needed once.");
  const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; await on(n); } if (whole && n !== whole) throw new Error("The voice did not arrive complete. Try again."); const all = new Blob(parts); await store?.put(url, new Response(all)).catch(() => {}); return all.arrayBuffer();
}
const drop = () => { helper?.terminate(); helper = null; };
const ask = (msg, move, signal) => new Promise((ok, no) => { const end = (f, v) => { signal.removeEventListener("abort", stop); f(v); }, stop = () => { drop(); no(new Error("stopped")); }, bad = () => { drop(); end(no, new Error("The voice could not run here. Close other tabs and try again.")); }; signal.addEventListener("abort", stop, { once: true }); helper.onerror = bad; helper.onmessage = ({ data }) => (data.error ? bad() : end(ok, data)); helper.postMessage(msg, move); });
/** The quiet before and after a sentence goes, and its ends are soft, so sentences can be joined. */
function trim(s) { let a = 0, b = s.length, top = 0; for (const x of s) top = Math.max(top, Math.abs(x)); const low = Math.max(0.004, top * 0.02); while (a < b && Math.abs(s[a]) < low) a++; while (b > a && Math.abs(s[b - 1]) < low) b--; a = Math.max(0, a - 480); b = Math.min(s.length, b + 960); const o = s.slice(a, b), n = Math.min(360, o.length >> 1); for (let i = 0; i < n; i++) { o[i] *= i / n; o[o.length - 1 - i] *= i / n; } return o; }
/** parts: [{ who, text, gap }] → one sound. gap: seconds of quiet after it. marks: where each part starts */
export async function speakAll(parts, speed, { step, signal }) {
  if (!dict) { await step(null, "Getting the word list, about 1 MB, only this once"); const r = await fetch(new URL("helpers/say/words.txt", document.baseURI)); if (!r.ok) throw new Error("The word list could not be loaded. Check the internet."); dict = new Map((await r.text()).split("\n").map((l) => l.split(" "))); }
  if (!helper) { const model = await keep(MODEL, (n) => step(Math.min(0.99, n / SIZE), "Getting the voice, 24 MB, only this once"), SIZE), looks = await (await fetch(new URL("helpers/say/voices.bin", document.baseURI))).arrayBuffer(); await step(null, "Waking the voice…"); helper = new Worker(new URL("./speak.worker.js", import.meta.url), { type: "module" }); await ask({ model, looks, wasm: new URL(ortWasm, document.baseURI).href }, [model, looks], signal); }
  const jobs = parts.flatMap((p, i) => breaths(p.text).map((t, k, l) => ({ i, first: !k, who: p.who, t, gap: k === l.length - 1 ? p.gap ?? 0.5 : 0.22 }))), all = jobs.reduce((n, j) => n + j.t.length, 0), out = [], marks = []; if (!jobs.length) throw new Error("There is nothing to say yet."); let done = 0, at = 0;
  for (const j of jobs) { await step(done / all, `“${j.t.slice(0, 50)}”`); const { ids } = sentence(j.t, dict); if (ids.length > 3) { const { sound } = await ask({ ids, voice: Number(j.who), speed }, [], signal), s = trim(sound); if (j.first) marks.push([at / RATE, j.i]); out.push([at, s]); at += s.length + Math.round(j.gap * RATE); } done += j.t.length; }
  const buf = new AudioBuffer({ length: Math.max(1, at), numberOfChannels: 1, sampleRate: RATE }), ch = buf.getChannelData(0); for (const [n, s] of out) ch.set(s, n); return { buf, marks };
}
