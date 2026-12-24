// Gets the speech reader once, keeps it, and gives it sound.
import { speaking } from "./sound.js";
import ortWasm from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
const at = (n) => `https://huggingface.co/onnx-community/whisper-${n}/resolve/main/`;
export const HEARS = { tiny: ["Fast, 41 MB", 40844231], base: ["Better, 77 MB", 76894629] };
/** The files of one reader, for keeping it on the device. */
export const hearParts = (n) => [["onnx/encoder_model_quantized.onnx", 10124990], ["onnx/decoder_model_merged_quantized.onnx", 30719241], ["vocab.json", 1036584], ["generation_config.json", 3772]].map(([f, s]) => [at(n) + f, s]);
export const TONGUES = [["0", "Find it for me"], ["50259", "English"], ["50276", "Hindi"], ["50302", "Bengali"], ["50320", "Marathi"], ["50299", "Telugu"], ["50287", "Tamil"], ["50333", "Gujarati"], ["50290", "Urdu"], ["50306", "Kannada"], ["50321", "Punjabi"], ["50262", "Spanish"]];
let helper = null, holds = "";
async function get(url, on) {
  const store = await caches.open("lab-models").catch(() => null), had = await store?.match(url); if (had) { const b = await had.arrayBuffer(); await on(b.byteLength); return b; }
  const r = await fetch(url, { referrerPolicy: "no-referrer", credentials: "omit" }).catch(() => null); if (!r?.ok) throw new Error("The speech helper could not be downloaded. Check the internet and try again. It is only needed once.");
  const rd = r.body.getReader(), parts = []; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); await on(value.length); }
  const all = new Blob(parts), whole = Number(r.headers.get("x-linked-size")); if (whole && all.size !== whole) throw new Error("The speech helper did not arrive complete. Try again."); await store?.put(url, new Response(all)).catch(() => {}); return all.arrayBuffer();
}
const drop = () => { helper?.terminate(); helper = null; holds = ""; };
/** The model hears where a sentence is only roughly. This leaves out the silence before and after it. */
const snug = (list, talk) => list.map((x) => { const on = talk.filter(([a, b]) => Math.min(b, x.b) - Math.max(a, x.a) > 0.15); return on.length ? { ...x, a: Math.max(x.a, on[0][0]), b: Math.min(x.b, on.at(-1)[1] + 0.25) } : x; });
/** pcm: one channel at 16000 → [{ a, b, text }] */
export async function listen(pcm, { which = "tiny", lang = 0 }, { step, signal }) {
  let model = null;
  if (holds !== which) {
    drop(); let n = 0; const on = async (k) => { n += k; await step(Math.min(0.99, n / HEARS[which][1]), "Getting the speech helper, only this once"); }, root = at(which), text = (b) => JSON.parse(new TextDecoder().decode(b));
    const encoder = await get(`${root}onnx/encoder_model_quantized.onnx`, on), decoder = await get(`${root}onnx/decoder_model_merged_quantized.onnx`, on), words = text(await get(`${root}vocab.json`, on)), how = text(await get(`${root}generation_config.json`, on));
    model = { encoder, decoder, words, silent: how.suppress_tokens || [], wasm: new URL(ortWasm, document.baseURI).href, name: which };
  }
  await step(0, "Listening…"); const talk = speaking(pcm, 16000, { gap: 0.5, edge: 0.1 }); helper ??= new Worker(new URL("./listen.worker.js", import.meta.url), { type: "module" });
  return new Promise((ok, no) => {
    const end = (f, v) => { signal.removeEventListener("abort", stop); f(v); }, stop = () => { drop(); no(new Error("stopped")); }, bad = () => { drop(); end(no, new Error("The speech helper could not run here. Close other tabs and try again, or use the fast one.")); }; signal.addEventListener("abort", stop, { once: true }); helper.onerror = bad;
    helper.onmessage = ({ data }) => { if (data.error) bad(); else if (data.done) { holds = which; end(ok, snug(data.done, talk)); } else step(data.p, data.last ? `“${data.last.slice(0, 60)}”` : "Listening…").catch(() => {}); };
    helper.postMessage({ model, pcm, lang: Number(lang) }, model ? [model.encoder, model.decoder] : []);
  });
}
/** Long sentences become short lines. The time inside a sentence is shared by length. */
export function shortLines(list, most = 38) {
  return list.flatMap(({ a, b, text }) => { const w = text.split(/\s+/), rows = [""]; for (const x of w) { const t = `${rows.at(-1)} ${x}`.trim(); if (rows.at(-1) && t.length > most) rows.push(x); else rows[rows.length - 1] = t; } const all = rows.reduce((n, r) => n + r.length, 0); let t = a; return rows.map((r) => { const from = t; t += ((b - a) * r.length) / all; return { a: from, b: Math.max(from + 0.3, t), text: r }; }); });
}
