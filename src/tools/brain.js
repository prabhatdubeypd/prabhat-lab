// Small free helpers for the hard jobs. Each is one exact version, its fingerprint is checked, and it is fetched only when somebody uses it.
import ortWasm from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import { canvas, clamp, shrink } from "./use.js";

const HF = "https://huggingface.co/";
export const HELP = {
  // MI-GAN by Picsart, MIT: draws what could be behind a thing that is taken away
  wipe: [HF + "andraniksargsyan/migan/resolve/406830d0fa60666da0071c342ad2fbc8f30c5c64/migan_pipeline_v2.onnx", 28079181, "6f1f3530a1a2324b19752018ce756088b07973cda8d7d890034ace5c8a48c40b"],
  // D-FINE small, Apache 2.0: where the people are
  folk: [HF + "onnx-community/dfine_s_obj2coco-ONNX/resolve/f69c4ca98cba7ca58aa15b3d4600867808fecf1b/onnx/model_quantized.onnx", 11185088, "e59db2a51c50561c2df841fbd8961943bfc8745ed92545fd4b5dc652aedc08dc"],
  // SlimSAM, Apache 2.0: finds the whole thing under one tap
  see: [HF + "Xenova/slimsam-77-uniform/resolve/5850ab45f587c112167512ffef949107115e26a0/onnx/vision_encoder_quantized.onnx", 8882165, "cce23c7b2e5d4f330932738fb67ba518e04b0d99ccdd1cccd22a7da4e01f2971"],
  point: [HF + "Xenova/slimsam-77-uniform/resolve/5850ab45f587c112167512ffef949107115e26a0/onnx/prompt_encoder_mask_decoder_quantized.onnx", 4903810, "cb90b279f549d2cab7fd6e20c38522438c65d84bdcca3d2a764cff7d857fdce2"],
  // DDColor tiny, Apache 2.0: colors for black and white photos
  tint: [HF + "edgetools/ddcolor/resolve/4755ae9f1f7a35a9e7693b96c2a88f3432cb6ab0/ddcolor-tiny-fp16.onnx", 135444402, "2653da00dc15e54a45e5200b61dbf82ee9ceaf56b02bb9b9657569ac775e82e6"],
  // Depth Anything V2 small, Apache 2.0: how far away everything is
  depth: [HF + "onnx-community/depth-anything-v2-small/resolve/4472b7362082ad9968fee890ca0f1e5aca36b93d/onnx/model_quantized.onnx", 27258801, "fcf51f1b230362b28690bb9d1809bf0431f29cad20534e3f589bd7285547f20d"],
  // Spleeter by Deezer, MIT: the voice and the music of a song
  voice: [HF + "csukuangfj/sherpa-onnx-spleeter-2stems-fp16/resolve/93ba771920ade509f8cbd6825b1a90856c797e08/vocals.fp16.onnx", 19681017, "24cef84aedcd1fe87c0b743ef3370ad34dc1fabf6c9014d6128a75a538c7b668"],
  music: [HF + "csukuangfj/sherpa-onnx-spleeter-2stems-fp16/resolve/93ba771920ade509f8cbd6825b1a90856c797e08/accompaniment.fp16.onnx", 19681024, "d14cea55793cc531a5875f5f4da08207d1c5ab9292e8e0099a104eecb014fcc0"],
};
const holder = () => caches.open("lab-models").catch(() => null), SORRY = "The helper could not be downloaded. Check the internet and try again. It is only needed once.";
/** Megabytes still to fetch. 0 when it is here already. */
export async function still(...names) { const s = await holder(); let n = 0; for (const k of names) if (!(await s?.match(HELP[k][0]))) n += HELP[k][1]; return Math.round(n / 1e6); }
async function fetched(name, step, signal) {
  const [url, size, print] = HELP[name], s = await holder(), had = await s?.match(url); if (had) return had.arrayBuffer();
  const r = await fetch(url, { referrerPolicy: "no-referrer", credentials: "omit", signal }).catch((e) => { throw new Error(signal?.aborted ? "stopped" : SORRY, { cause: e }); }); if (!r.ok) throw new Error(SORRY);
  const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; await step(Math.min(0.99, n / size), "Getting the helper, only this once"); }
  await step(null, "Checking the helper…"); const all = await new Blob(parts).arrayBuffer(), sum = [...new Uint8Array(await crypto.subtle.digest("SHA-256", all))].map((b) => b.toString(16).padStart(2, "0")).join(""); if (sum !== print) throw new Error("The helper did not arrive complete. Try again."); await s?.put(url, new Response(all.slice(0))).catch(() => {}); return all;
}
const crew = new Map(); let ids = 0;
/** Lets go of the memory a helper holds. */
export function rest(...names) { for (const n of names.length ? names : [...crew.keys()]) { crew.get(n)?.w.terminate(); crew.delete(n); } }
/** Runs a helper. feeds: { input: [type, numbers, shape] }, "*" is the only input. → { name: { data, dims } } */
export async function think(name, feeds, step, signal) {
  let c = crew.get(name), model; if (!c) { model = await fetched(name, step, signal); if (signal?.aborted) throw new Error("stopped"); await step(null, "Getting ready…"); c = { w: new Worker(new URL("./brain.worker.js", import.meta.url), { type: "module" }) }; crew.set(name, c); }
  const id = ++ids; return new Promise((ok, no) => { const fail = (e) => { signal?.removeEventListener("abort", stop); rest(name); no(e); }, stop = () => fail(new Error("stopped")), bad = () => fail(new Error("The helper could not run on this device. Close other tabs and try again.")); signal?.addEventListener("abort", stop, { once: true }); c.w.onerror = bad; const hear = ({ data }) => { if (data.id !== id) return; c.w.removeEventListener("message", hear); if (data.error) { console.warn("Pip Lab:", name, data.error); return bad(); } signal?.removeEventListener("abort", stop); ok(Object.assign(data.out, { first: data.out[data.first] })); }; c.w.addEventListener("message", hear); c.w.postMessage({ id, name, model, wasm: new URL(ortWasm, document.baseURI).href, feeds }, model ? [model] : []); });
}
const MEAN = [0.485, 0.456, 0.406], SD = [0.229, 0.224, 0.225], pixels = (img, w, h, W = w, H = h) => { const c = canvas(W, H), g = c.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, w, h); return g.getImageData(0, 0, W, H).data; };
const planes = (d, n, norm) => { const x = new Float32Array(n * 3); for (let c = 0; c < 3; c++) for (let i = 0; i < n; i++) x[c * n + i] = norm ? (d[i * 4 + 3] ? (d[i * 4 + c] / 255 - MEAN[c]) / SD[c] : 0) : d[i * 4 + c] / 255; return x; };

/* ---- the thing under a tap ---- */
const seen = new WeakMap();
/** at: [x, y] from 0 to 1. For a person: { box, yes: [x, y], no: [[x, y]] }, no = points on the people who stay. Or { yes } alone for a whole person from one point; with tap: true for any whole thing. yes can hold more points than one, one after another. like: an outline that is nearly right, the answer closest to it wins. → a canvas whose alpha is the thing */
export async function thingAt(img, at, step, signal) {
  const S = 1024, k = S / Math.max(img.width, img.height), w = Math.round(img.width * k), h = Math.round(img.height * k); let e = seen.get(img);
  if (!e) { const p = planes(pixels(img, w, h, S, S), S * S, true); await step(null, "Looking at the photo…"); e = await think("see", { pixel_values: ["float32", p, [1, 3, S, S]] }, step, signal); seen.set(img, e); }
  const who = at.box, whole = !!at.yes, yes = at.yes || at, no = at.no || [], pts = [...(who || []), ...yes, ...no.flat()], tell = [...(who ? [2n, 3n] : []), ...Array(yes.length / 2).fill(1n), ...no.map(() => 0n)]; await step(null, "Finding the thing…"); const f = (n) => ["float32", e[n].data, e[n].dims], r = await think("point", { input_points: ["float32", Float32Array.from(pts, (v, i) => v * (i % 2 ? h : w)), [1, 1, tell.length, 2]], input_labels: ["int64", BigInt64Array.from(tell), [1, 1, tell.length]], image_embeddings: f("image_embeddings"), image_positional_embeddings: f("image_positional_embeddings") }, step, signal);
  // three guesses, from a part to the whole. A guess that is nearly the whole photo is the background.
  const n = 256, m = r.pred_masks.data, sc = r.iou_scores.data, mw = Math.round((w / S) * n), mh = Math.round((h / S) * n), like = at.like && pixels(at.like, mw, mh); let best = 0, top = -1; for (let q = 0; q < 3; q++) { let a = 0, both = 0, one = 0; for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) { const i = m[q * n * n + y * n + x] > 0, j = like && like[(y * mw + x) * 4 + 3] > 127; if (i) a++; if (i && j) both++; if (i || j) one++; } const v = like ? both / Math.max(1, one) : sc[q] - (a / (mw * mh) > 0.6 ? 0.5 : 0) + (at.tap ? (q || a / (mw * mh) > 0.35 ? 0 : 0.1) : whole ? (q ? 0 : 0.2) : q === 1 ? 0.03 : 0); if (a > 8 && v > top) { top = v; best = q; } }
  const c = canvas(mw, mh), g = c.getContext("2d"), d = g.createImageData(mw, mh); for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) d.data[(y * mw + x) * 4 + 3] = clamp(m[best * n * n + y * n + x] * 60 + 128, 0, 255); g.putImageData(d, 0, 0); return c;
}
/* ---- colors for an old photo ---- */
export async function coloured(img, much, step, signal) {
  const S = 512, src = pixels(img, S, S), g8 = new Uint8ClampedArray(src.length), lin = (v) => { v /= 255; return v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92; }, un = (v) => 255 * (v > 0.0031308 ? 1.055 * v ** (1 / 2.4) - 0.055 : 12.92 * v), L = Float32Array.from({ length: 256 }, (_, i) => lin(i)); for (let i = 0; i < src.length; i += 4) { g8[i] = g8[i + 1] = g8[i + 2] = un(0.2126 * L[src[i]] + 0.7152 * L[src[i + 1]] + 0.0722 * L[src[i + 2]]); g8[i + 3] = 255; }
  const r = await think("tint", { "*": ["float32", planes(g8, S * S), [1, 3, S, S]] }, async (v, t) => step(v, t), signal); await step(null, "Putting the colors on…"); const ab = r.first.data, k = 0.5 + much / 100;
  // the two color numbers travel in a small picture, so the browser makes them bigger smoothly
  const s = canvas(S, S), g = s.getContext("2d"), p = g.createImageData(S, S); for (let i = 0; i < S * S; i++) { let a = ab[i] * k, b = ab[S * S + i] * k; const c = Math.hypot(a, b), f = Math.min(1, 55 / Math.max(1, c)) * clamp(c / 9, 0.25, 1); a *= f; b *= f; p.data[i * 4] = a + 128; p.data[i * 4 + 1] = b + 128; p.data[i * 4 + 3] = 255; } g.putImageData(p, 0, 0);
  const o = shrink(img, 3000), W = o.width, H = o.height, q = pixels(s, W, H), G = o.getContext("2d", { willReadFrequently: true }), z = G.getImageData(0, 0, W, H), d = z.data, inv = (t) => (t > 0.2069 ? t ** 3 : (t - 16 / 116) / 7.787); for (let i = 0; i < d.length; i += 4) { const Y = 0.2126 * L[d[i]] + 0.7152 * L[d[i + 1]] + 0.0722 * L[d[i + 2]], y = Y > 0.008856 ? Math.cbrt(Y) : 7.787 * Y + 16 / 116, x = inv(y + (q[i] - 128) / 500) * 0.95047, v = inv(y - (q[i + 1] - 128) / 200) * 1.08883; d[i] = un(x * 3.2406 - Y * 1.5372 - v * 0.4986); d[i + 1] = un(-x * 0.9689 + Y * 1.8758 + v * 0.0415); d[i + 2] = un(x * 0.0557 - Y * 0.204 + v * 1.057); } G.putImageData(z, 0, 0); return o;
}
/* ---- how near everything is ---- */
/** → a grey canvas, white is near */
export async function depthOf(img, step, signal) { const k = 518 / Math.max(img.width, img.height), w = Math.max(14, Math.round((img.width * k) / 14) * 14), h = Math.max(14, Math.round((img.height * k) / 14) * 14), r = await think("depth", { "*": ["float32", planes(pixels(img, w, h), w * h, true), [1, 3, h, w]] }, step, signal), [H, W] = r.first.dims.slice(-2), a = r.first.data; let lo = Infinity, hi = -Infinity; for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; } const c = canvas(W, H), g = c.getContext("2d"), d = g.createImageData(W, H); for (let i = 0; i < a.length; i++) { d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = ((a[i] - lo) / (hi - lo || 1)) * 255; d.data[i * 4 + 3] = 255; } g.putImageData(d, 0, 0); return c; }
