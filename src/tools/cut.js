// Finding the person or thing in a photo, and painting it on something new.
import ortWasm from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import gpuWasm from "onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url";
import { canvas, clamp, cover, shrink, toBlob } from "./use.js";
import { weak } from "../weak.js";

// clear: BiRefNet lite, MIT. One exact version, and its fingerprint is checked, so nobody can swap it.
const PRINT = "2290313b335cfdb867eefac47b46aa2b225793fc3deb4da8dbc86e71e9cff2d7";
export const MODELS = { clear: ["https://huggingface.co/wonfy/BiRefNet_lite-ONNX-webgpu/resolve/c40eaa22fb1af9edcf75c7b79d25ed8a8e901140/onnx/model_fp16.onnx", 123210389, PRINT], best: ["https://huggingface.co/onnx-community/ormbg-ONNX/resolve/main/onnx/model_quantized.onnx", 44315205], fast: ["https://huggingface.co/Xenova/modnet/resolve/main/onnx/model_quantized.onnx", 6632188],
  // film: MediaPipe selfie segmentation, Apache 2.0. Tiny and quick, for every picture of a video.
  film: ["https://huggingface.co/onnx-community/mediapipe_selfie_segmentation/resolve/be49485c8e027524be38591817fc5cd31bd9d00e/onnx/model.onnx", 462352, "3241ac4ad8aa35bdaf33946776db29f7c283a413aa0b0dacb9483594b4531aad"] };
let helper, holds = "", busy = 0;
/* ---- the strong model needs a graphics chip the browser can use. If it ever fails or closes the page, the small one does the work from then on. ---- */
// While it works, this page holds a lock. If the note says "busy" and nobody holds the lock, the browser closed the page in the middle.
const FLAG = "lab_clear", flag = (v) => { try { if (v === undefined) return localStorage.getItem(FLAG) || ""; if (v) localStorage.setItem(FLAG, v); else localStorage.removeItem(FLAG); } catch { /* storage is off */ } return ""; };
let can; addEventListener("pagehide", () => { if (flag() === "busy") flag(""); });
const bad = () => { flag(`bad${Date.now()}`); can = Promise.resolve(false); }, usable = async () => { const f = flag(); if (f.startsWith("bad")) { if (Date.now() - Number(f.slice(3)) < 30 * 864e5) return false; flag(""); } if (f === "busy" && !(await navigator.locks?.query())?.held.some((l) => l.name === FLAG)) { bad(); return false; } return true; };
// One bad moment only counts for this visit. Two in a row, and it rests for a month.
const missed = (e) => { console.warn("Pip Lab: the strong cut-out did not run.", e?.message); dropGpu(); if (flag() === "miss") bad(); else { flag("miss"); can = Promise.resolve(false); } };
const guard = (job) => { const go = async () => { const was = flag(); flag("busy"); try { const r = await job(); flag("ok"); return r; } catch (e) { flag(was === "miss" ? was : ""); throw e; } }; return navigator.locks ? navigator.locks.request(FLAG, { mode: "shared" }, go) : go(); };
export const canClear = () => (can ??= (async () => { if (weak || !navigator.gpu || !(await usable())) return false; const a = await navigator.gpu.requestAdapter(); return !!a?.features.has("shader-f16") && !(a.info?.isFallbackAdapter ?? a.isFallbackAdapter); })().catch(() => false));
export const engine = async (which) => (which === "best" && (await canClear()) ? "clear" : which);
/** Megabytes still to fetch before this can work. 0 when it is on the device. */
export const toGet = async (which) => { const w = await engine(which); return (await hasModel(w)) ? 0 : Math.round(MODELS[w][1] / 1e6) + (w === "clear" ? 7 : 3); };
let gpu, gpuReady = false, boot = null; const SIDE = 1024;
const dropGpu = () => { gpu?.terminate(); gpu = null; gpuReady = false; boot = null; };
const askGpu = (msg, signal) => new Promise((ok, no) => { const stop = () => { dropGpu(); no(new Error("stopped")); }; signal?.addEventListener("abort", stop, { once: true }); gpu.onmessage = ({ data }) => { signal?.removeEventListener("abort", stop); if (data.error) no(new Error(data.error)); else ok(data); }; gpu.onerror = (e) => no(new Error(e.message || "worker")); gpu.postMessage(msg, msg.model ? [msg.model] : []); });
/** Starts it once, whoever asks first: the page when it opens, or the first photo. */
const start = (step) => (boot ??= (async () => { const model = await getModel("clear", step); await step(null, "Getting ready. The first photo takes longer…"); await guard(async () => { gpu = new Worker(new URL("./clear.worker.js", import.meta.url), { type: "module" }); await askGpu({ model, wasm: new URL(gpuWasm, document.baseURI).href }); }); gpuReady = true; })().catch((e) => { dropGpu(); throw e; }));
const orStop = (job, signal) => new Promise((ok, no) => { signal.addEventListener("abort", () => no(new Error("stopped")), { once: true }); job.then(ok, no); });
/** Early, when it is already on the device, so the first photo is quick. The empty picture gets the graphics chip ready. */
export const prepare = async () => { try { if (!boot && (await canClear()) && (await hasModel("clear"))) await start(async () => {}); } catch (e) { missed(e); } };
async function clear(img, step, signal) {
  const helped = async (e) => { if (e.message === "stopped") throw e; if (/^The cut-out helper/.test(e.message)) throw e; missed(e); return null; };
  try {
    if (!gpuReady) { if (boot) await step(null, "Getting ready…"); await orStop(start(step), signal); } await step(null, "Removing the background…");
    return await guard(async () => {
      const look = async (x, y, w, h) => { const c = canvas(SIDE, SIDE), g = c.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#fff"; g.fillRect(0, 0, SIDE, SIDE); g.imageSmoothingQuality = "high"; g.drawImage(img, x, y, w, h, 0, 0, SIDE, SIDE); const { mask } = await askGpu({ px: g.getImageData(0, 0, SIDE, SIDE).data }, signal), d = g.createImageData(SIDE, SIDE); let sum = 0; for (let i = 0; i < mask.length; i++) { d.data[i * 4 + 3] = mask[i]; sum += mask[i]; } g.putImageData(d, 0, 0); return [c, sum / mask.length / 255]; };
      let [mask, share] = await look(0, 0, img.width, img.height); const b = share > 0.002 && bounds(mask, img.width, img.height);
      // something small in a big photo is looked at again from near
      if (b) { const w = b[2] - b[0], h = b[3] - b[1], px = w * 0.12, py = h * 0.12, x0 = Math.max(0, b[0] - px), y0 = Math.max(0, b[1] - py), w2 = Math.min(img.width, b[2] + px) - x0, h2 = Math.min(img.height, b[3] + py) - y0; if (w2 * h2 < img.width * img.height * 0.4) { await step(null, "Looking closer…"); const [near, part] = await look(x0, y0, w2, h2); if (part > 0.05) { const k = Math.min(1, 2048 / Math.max(img.width, img.height)), all = canvas(img.width * k, img.height * k), g = all.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(near, x0 * k, y0 * k, w2 * k, h2 * k); mask = all; share = (part * w2 * h2) / (img.width * img.height); } } }
      return { mask, share };
    });
  } catch (e) { return helped(e); }
}

/* ---- edges ---- */
let edges, jobs = 0; const waits = new Map();
const edge = (msg, move) => new Promise((ok, no) => { edges ??= Object.assign(new Worker(new URL("./edges.worker.js", import.meta.url), { type: "module" }), { onmessage: ({ data }) => { const w = waits.get(data.id); waits.delete(data.id); if (data.error) w?.[1](new Error(data.error)); else w?.[0](data); }, onerror: () => { for (const w of waits.values()) w[1](new Error("The edges could not be made. The picture may be too big for this device.")); waits.clear(); edges = null; } }); const id = ++jobs; waits.set(id, [ok, no]); edges.postMessage({ ...msg, id }, move); });
const pixels = (c) => { const x = canvas(c.width, c.height), g = x.getContext("2d", { willReadFrequently: true }); g.drawImage(c, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
const made = ({ alpha, px }, W, H) => { const mask = canvas(W, H), fine = canvas(W, H), a = new ImageData(W, H); for (let i = 0; i < alpha.length; i++) a.data[i * 4 + 3] = alpha[i]; mask.getContext("2d", { willReadFrequently: true }).putImageData(a, 0, 0); fine.getContext("2d").putImageData(new ImageData(px, W, H), 0, 0); return { mask, fine }; };
/** The rough cut-out becomes a sharp one at the size of the photo, without the old background's colour in the hair. */
export async function refine(img, rough, keep) { const W = img.width, H = img.height, s = shrink(img, 1280), w = s.width, h = s.height, m = canvas(w, h), g = m.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; g.drawImage(rough, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data, mask = new Uint8Array(w * h); for (let i = 0; i < mask.length; i++) mask[i] = d[i * 4 + 3]; const px = pixels(img), small = pixels(s); let own; if (keep) { const o = pixels(shrink(rough, Math.max(W, H))); own = new Uint8Array(W * H); for (let i = 0; i < own.length; i++) own[i] = o[i * 4 + 3]; }
  return made(await edge({ job: "sharpen", px, W, H, small, mask, w, h, own }, [px.buffer, small.buffer, mask.buffer]), W, H); }
/** After a brush: the shape stays as painted, and the colours along its edge are cleaned again. */
export const recolour = async (img, mask) => (await refine(img, mask, true)).fine;
/** Logos, drawings, stamps and signatures: everything in the colour of the ground goes. */
export async function graphic(img, { tol = 24, holes = true } = {}) { const px = pixels(img); return made(await edge({ job: "logo", px, W: img.width, H: img.height, tol, holes }, [px.buffer]), img.width, img.height); }
export async function isGraphic(img) { const s = shrink(img, 420), px = pixels(s); return (await edge({ job: "kind", px, W: s.width, H: s.height }, [px.buffer])).logo; }

/** The whole job for one picture. how: "best", "fast" or "logo". */
export async function cutOut(img, how, step, signal, opts) {
  if (how === "logo") { await step(null, "Removing the background…"); return { ...(await graphic(img, opts)), share: 1 }; }
  const r = await person(img, how, step, signal); if (r.share < 0.004) return { ...r, rough: r.mask }; await step(null, "Making the edges sharp…"); return { ...(await refine(img, r.mask)), rough: r.mask, share: r.share };
}

export const hasModel = async (which) => { try { return (which === "clear" ? gpuReady : holds === which) || !!(await (await caches.open("lab-models")).match(MODELS[which][0])); } catch { return false; } };
async function getModel(which, step) {
  const [MODEL, SIZE] = MODELS[which];
  const store = await caches.open("lab-models").catch(() => null), had = await store?.match(MODEL); if (had) return had.arrayBuffer();
  const r = await fetch(MODEL, { referrerPolicy: "no-referrer", credentials: "omit" }).catch(() => null); if (!r?.ok) throw new Error("The cut-out helper could not be downloaded. Check the internet connection. It is only needed once. “One colour” and the brush work without it.");
  const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; await step(Math.min(0.99, n / SIZE), "Getting the helper, only this once"); }
  const all = new Blob(parts), whole = Number(r.headers.get("x-linked-size") || r.headers.get("content-length")) || 0; if (whole ? all.size !== whole : all.size < SIZE * 0.98) throw new Error("The cut-out helper did not arrive complete. Try again."); if (MODELS[which][2]) { await step(null, "Checking the helper…"); const sum = [...new Uint8Array(await crypto.subtle.digest("SHA-256", await all.arrayBuffer()))].map((b) => b.toString(16).padStart(2, "0")).join(""); if (sum !== MODELS[which][2]) throw new Error("The cut-out helper did not arrive complete. Try again."); } await store?.put(MODEL, new Response(all)).catch(() => {}); return all.arrayBuffer();
}
export async function person(img, which, step, signal) {
  if (which === "best" && (await canClear())) { const got = await clear(img, step, signal); if (got) return got; }
  const model = helper && holds === which ? null : await getModel(which, step); await step(null, which === "best" ? "Cutting it out. This can take a minute…" : "Looking for the person…"); helper ??= new Worker(new URL("./cut.worker.js", import.meta.url), { type: "module" });
  const best = which === "best"; let k = 512 / Math.min(img.width, img.height); k = Math.min(k, 1024 / Math.max(img.width, img.height)); const w = best ? 1024 : which === "film" ? 256 : Math.max(32, Math.round((img.width * k) / 32) * 32), h = best ? 1024 : which === "film" ? 256 : Math.max(32, Math.round((img.height * k) / 32) * 32), c = canvas(w, h), g = c.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, w, h);
  const id = ++busy, px = g.getImageData(0, 0, w, h).data, kill = () => { helper?.terminate(); helper = null; holds = ""; };
  const mask = await new Promise((ok, no) => { const stop = () => { kill(); no(new Error("stopped")); }; signal.addEventListener("abort", stop, { once: true }); helper.onmessage = ({ data }) => { signal.removeEventListener("abort", stop); if (data.error || id !== busy) { kill(); no(new Error("The cut-out helper could not start. Check the internet and try again, or do it by hand with the brush.")); } else { holds = which; ok(data.mask); } }; helper.onerror = () => { kill(); no(new Error("The cut-out helper could not start. Check the internet and try again, or do it by hand with the brush.")); }; helper.postMessage({ model, which, wasm: new URL(ortWasm, document.baseURI).href, px, w, h }); });
  const d = g.createImageData(w, h); let sum = 0; for (let i = 0; i < mask.length; i++) { d.data[i * 4 + 3] = mask[i]; sum += mask[i]; } g.putImageData(d, 0, 0); return { mask: c, share: sum / mask.length / 255 };
}
/** Hair and soft edges still hold the old background's colour. Those pixels take the colour of the subject beside them. */
export function cleanEdges(img, mask) {
  const W = img.width, H = img.height, solid = canvas(W, H), s = solid.getContext("2d", { willReadFrequently: true }); s.drawImage(mask, 0, 0, W, H); const M = s.getImageData(0, 0, W, H), A = new Uint8Array(W * H); for (let i = 0; i < A.length; i++) { A[i] = M.data[i * 4 + 3]; M.data[i * 4 + 3] = A[i] > 235 ? 255 : 0; } s.putImageData(M, 0, 0); s.globalCompositeOperation = "source-in"; s.drawImage(img, 0, 0);
  const near = canvas(W, H), g = near.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; for (const k of [48, 20, 8]) { const c = canvas(W / k, H / k), q = c.getContext("2d"); q.imageSmoothingQuality = "high"; q.drawImage(solid, 0, 0, c.width, c.height); g.drawImage(c, 0, 0, W, H); }
  const out = canvas(W, H), o = out.getContext("2d", { willReadFrequently: true }); o.drawImage(img, 0, 0); const D = o.getImageData(0, 0, W, H), N = g.getImageData(0, 0, W, H).data;
  for (let i = 0, j = 0; i < A.length; i++, j += 4) if (A[i] > 2 && A[i] < 236 && N[j + 3] > 12) { const t = 1 - A[i] / 255; for (let c = 0; c < 3; c++) D.data[j + c] += (N[j + c] - D.data[j + c]) * Math.min(1, t * 1.6); }
  o.putImageData(D, 0, 0); return out;
}

/** Where the subject is, in the photo's own points. */
export function bounds(mask, W, H) {
  const c = shrink(mask, 500), d = c.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data; let a = c.width, b = -1, e = c.height, f = -1;
  for (let y = 0, i = 3; y < c.height; y++) for (let x = 0; x < c.width; x++, i += 4) if (d[i] > 24) { if (x < a) a = x; if (x > b) b = x; if (y < e) e = y; if (y > f) f = y; }
  const kx = W / c.width, ky = H / c.height; return b < a ? null : [Math.max(0, a - 1) * kx, Math.max(0, e - 1) * ky, Math.min(c.width, b + 2) * kx, Math.min(c.height, f + 2) * ky];
}
/** Keeps the piece under one point, and nothing that does not touch it. */
export function onlyOne(mask, x, y) {
  const c = shrink(mask, 700), g = c.getContext("2d", { willReadFrequently: true }), D = g.getImageData(0, 0, c.width, c.height), w = c.width, h = c.height, s = Math.min(h - 1, Math.floor((y / mask.height) * h)) * w + Math.min(w - 1, Math.floor((x / mask.width) * w)), on = new Uint8Array(w * h), q = [s];
  if (D.data[s * 4 + 3] < 60) return false; on[s] = 1;
  while (q.length) { const i = q.pop(), X = i % w; for (const [t, ok] of [[i - 1, X], [i + 1, X < w - 1], [i - w, i >= w], [i + w, i < w * (h - 1)]]) if (ok && !on[t] && D.data[t * 4 + 3] > 60) { on[t] = 1; q.push(t); } }
  let gone = 0; for (let i = 0; i < on.length; i++) { const lost = D.data[i * 4 + 3] > 60 && !on[i]; if (lost) gone++; D.data[i * 4 + 3] = lost ? 255 : 0; }
  g.putImageData(D, 0, 0); const o = mask.getContext("2d"); o.save(); o.globalCompositeOperation = "destination-out"; o.filter = `blur(${mask.width / w}px)`; const e = (mask.width / w) * 1.5; for (const [X, Y] of [[0, 0], [e, 0], [-e, 0], [0, e], [0, -e]]) o.drawImage(c, X, Y, mask.width, mask.height); o.restore(); return gone > 30;
}
/** The fine brush: looks at the colours on both sides and brings back only what is hair. */
export function hair(img, mask, x, y, r) {
  const X = Math.max(0, Math.floor(x - r)), Y = Math.max(0, Math.floor(y - r)), w = Math.min(img.width, Math.ceil(x + r)) - X, h = Math.min(img.height, Math.ceil(y + r)) - Y; if (w < 3 || h < 3) return;
  const g = mask.getContext("2d", { willReadFrequently: true }), M = g.getImageData(X, Y, w, h), P = img.getContext("2d", { willReadFrequently: true }).getImageData(X, Y, w, h).data, F = [0, 0, 0, 0], B = [0, 0, 0, 0];
  for (let i = 0; i < P.length; i += 4) { const t = M.data[i + 3] > 215 ? F : M.data[i + 3] < 25 ? B : null; if (t) { t[0] += P[i]; t[1] += P[i + 1]; t[2] += P[i + 2]; t[3]++; } }
  if (F[3] < 6 || B[3] < 6) return; const f = F.slice(0, 3).map((v) => v / F[3]), b = B.slice(0, 3).map((v) => v / B[3]), v = f.map((k, c) => k - b[c]), len = v[0] ** 2 + v[1] ** 2 + v[2] ** 2; if (len < 500) return;
  for (let i = 0, p = 0; p < w * h; p++, i += 4) { const far = Math.hypot((p % w) + X - x, Math.floor(p / w) + Y - y) / r; if (far > 1) continue; const a = clamp((((P[i] - b[0]) * v[0] + (P[i + 1] - b[1]) * v[1] + (P[i + 2] - b[2]) * v[2]) / len - 0.12) / 0.7, 0, 1) * 255, k = Math.min(1, (1 - far) * 2.5) * 0.6; if (M.data[i + 3] < 250) M.data[i + 3] += (a - M.data[i + 3]) * k; }
  g.putImageData(M, X, Y);
}

/* ---- backgrounds, drawn here so nothing is downloaded ---- */
const blend = (g, w, h, l, a = 90) => { const r = (a * Math.PI) / 180, x = Math.cos(r) * w * 0.5, y = Math.sin(r) * h * 0.5, f = g.createLinearGradient(w / 2 - x, h / 2 - y, w / 2 + x, h / 2 + y); l.forEach((c, i) => f.addColorStop(i / (l.length - 1), c)); g.fillStyle = f; g.fillRect(0, 0, w, h); };
const glow = (g, w, h, x, y, r, c) => { const f = g.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * Math.max(w, h)); f.addColorStop(0, c); f.addColorStop(1, c.slice(0, 7) + "00"); g.fillStyle = f; g.fillRect(0, 0, w, h); };
const room = (wall, floor) => (g, w, h) => { blend(g, w, h, wall); const f = g.createLinearGradient(0, h * 0.7, 0, h); floor.forEach((c, i) => f.addColorStop(i / (floor.length - 1), c)); g.fillStyle = f; g.fillRect(0, h * 0.74, w, h * 0.26); };
export const SCENES = {
  studio: ["Studio", (g, w, h) => { blend(g, w, h, ["#d9dcdf", "#c3c7cb"]); glow(g, w, h, 0.5, 0.4, 0.6, "#ffffffff"); }],
  dark: ["Dark studio", (g, w, h) => { blend(g, w, h, ["#22252a", "#0f1114"]); glow(g, w, h, 0.5, 0.42, 0.55, "#59606bff"); }],
  office: ["Blue portrait", (g, w, h) => { blend(g, w, h, ["#27527d", "#17334f"]); glow(g, w, h, 0.5, 0.4, 0.55, "#5f97c8ff"); }],
  cream: ["Cream room", room(["#f3eadb", "#e9dcc6"], ["#cdb48f", "#e0cba9"])],
  shelf: ["Product shelf", room(["#e9efe4", "#d5e0cd"], ["#f8faf5", "#ffffff"])],
  sky: ["Sky", (g, w, h) => { blend(g, w, h, ["#4a9be0", "#a9d8f7", "#eaf6fd"]); for (const [x, y, r] of [[0.2, 0.24, 0.1], [0.28, 0.21, 0.13], [0.36, 0.25, 0.1], [0.74, 0.36, 0.09], [0.82, 0.34, 0.12], [0.9, 0.38, 0.08]]) glow(g, w, h, x, y, r, "#ffffffe6"); }],
  dusk: ["Sunset", (g, w, h) => { blend(g, w, h, ["#37306b", "#b3486c", "#f08a4b", "#fbd07c"]); glow(g, w, h, 0.5, 0.86, 0.36, "#fff0b8ff"); }],
  green: ["Garden blur", (g, w, h) => { blend(g, w, h, ["#8fb75c", "#3f6b34"]); [[0.12, 0.2], [0.34, 0.1], [0.62, 0.22], [0.88, 0.12], [0.78, 0.5], [0.2, 0.56], [0.48, 0.42]].forEach(([x, y], i) => glow(g, w, h, x, y, 0.1 + (i % 3) * 0.04, i % 2 ? "#e6f2a8aa" : "#c7e08c99")); }],
  party: ["Festival lights", (g, w, h) => { blend(g, w, h, ["#4a1238", "#1d0a26"]); for (let i = 0; i < 34; i++) { const at = (n) => Math.abs(Math.sin(n * 127.1 + 3.7) * 43758.5) % 1; glow(g, w, h, at(i), at(i + 50) * 0.85, 0.02 + at(i + 90) * 0.06, i % 3 ? "#ffcf6bb0" : "#ff8a5cb0"); }; }],
  pop: ["Bright pop", (g, w, h) => { g.fillStyle = "#ffd23c"; g.fillRect(0, 0, w, h); g.fillStyle = "#ffbd1f"; const n = 24, R = Math.hypot(w, h); for (let i = 0; i < n; i += 2) { g.beginPath(); g.moveTo(w / 2, h * 0.55); g.arc(w / 2, h * 0.55, R, (i / n) * 2 * Math.PI, ((i + 1) / n) * 2 * Math.PI); g.fill(); } }],
};
export const PLAIN = { shape: "as", room: 8, back: "none", color: "#ffffff", scene: "studio", shade: false, light: false, edge: 0, edgeColor: "#ffffff", ink: "" };

/** Puts it together. p: { img, fine, mask }, o: the choices, most: longest side. */
export function paint(p, o, behind, most = 2200) {
  const { img, mask } = p, W = img.width, H = img.height, b = o.shape === "as" ? null : bounds(mask, W, H); let x0 = 0, y0 = 0, w = W, h = H, fade = null;
  if (b) { const bw = b[2] - b[0], bh = b[3] - b[1], pad = 1 + (o.room / 100) * 2.2; w = bw * pad; h = bh * pad; if (o.shape !== "tight") { const r = Number(o.shape); if (w / h < r) w = h * r; else h = w / r; } x0 = (b[0] + b[2]) / 2 - w / 2; y0 = (b[1] + b[3]) / 2 - h / 2;
    // a person cut off by the edge of the photo stands on the edge of the new one too, and never floats
    const low = b[3] > H * 0.985, sides = b[0] < W * 0.015 && b[2] > W * 0.985, top = bh * (pad - 1) * 0.4; if (sides && low) { const r = o.shape === "tight" ? bw / (bh + top) : Number(o.shape); h = Math.max(bw / r, bh * 0.93 + top); w = h * r; x0 = (b[0] + b[2]) / 2 - w / 2; y0 = Math.min(b[1] - top, b[3] - h); fade = w > bw * 1.01 ? b : null; } else if (low) y0 = b[3] - h; }
  const k = Math.min(b && o.size ? o.size / Math.max(w, h) : 1, most / Math.max(w, h)), out = canvas(w * k, h * k), g = out.getContext("2d"), cw = out.width, ch = out.height; g.imageSmoothingQuality = "high";
  if (o.back === "color") { g.fillStyle = o.color; g.fillRect(0, 0, cw, ch); } if (o.back === "scene") SCENES[o.scene][1](g, cw, ch); if (o.back === "photo" && behind) cover(g, behind, 0, 0, cw, ch);
  if (o.back === "blur") { g.filter = `blur(${Math.max(cw, ch) / 60}px)`; const e = Math.max(cw, ch) / 40; if (b) cover(g, img, -e, -e, cw + e * 2, ch + e * 2); else g.drawImage(img, -e, -e, cw + e * 2, ch + e * 2); g.filter = "none"; }
  const cut = canvas(cw, ch), t = cut.getContext("2d", { willReadFrequently: o.light }), put = (i) => t.drawImage(i, -x0 * k, -y0 * k, W * k, H * k); t.imageSmoothingQuality = "high"; put(p.fine || img); t.globalCompositeOperation = "destination-in"; put(mask); if (fade) { const f = t.createLinearGradient((fade[0] - x0) * k, 0, (fade[2] - x0) * k, 0); f.addColorStop(0, "#0000"); f.addColorStop(0.1, "#000"); f.addColorStop(0.9, "#000"); f.addColorStop(1, "#0000"); t.fillStyle = f; t.fillRect(0, 0, cw, ch); } if (o.ink) { t.globalCompositeOperation = "source-in"; t.fillStyle = o.ink; t.fillRect(0, 0, cw, ch); } t.globalCompositeOperation = "source-over";
  if (o.light && o.back !== "none" && o.back !== "blur") match(cut, out);
  let top = cut; const edge = (o.edge / 100) * Math.max(cw, ch) * 0.05;
  if (edge > 0.5) { const s = canvas(cw, ch), q = s.getContext("2d"); q.drawImage(cut, 0, 0); q.globalCompositeOperation = "source-in"; q.fillStyle = o.edgeColor; q.fillRect(0, 0, cw, ch); top = canvas(cw, ch); const z = top.getContext("2d"), n = Math.max(20, Math.min(56, Math.round(edge * 2))); for (let i = 0; i < n; i++) z.drawImage(s, Math.cos((i / n) * 2 * Math.PI) * edge, Math.sin((i / n) * 2 * Math.PI) * edge); z.drawImage(cut, 0, 0); }
  g.save(); if (o.shade) { g.shadowColor = "#0006"; g.shadowBlur = Math.max(cw, ch) / 40; g.shadowOffsetY = Math.max(cw, ch) / 70; } g.drawImage(top, 0, 0); g.restore(); return out;
}
/** Moves the subject's light and warmth part of the way to the new background. */
function match(cut, back) {
  const mean = (c, solid) => { const s = canvas(40, 40), g = s.getContext("2d"); g.drawImage(c, 0, 0, 40, 40); const d = g.getImageData(0, 0, 40, 40).data, m = [0, 0, 0]; let n = 0; for (let i = 0; i < d.length; i += 4) if (!solid || d[i + 3] > 200) { m[0] += d[i]; m[1] += d[i + 1]; m[2] += d[i + 2]; n++; } return m.map((v) => Math.max(12, v / Math.max(1, n))); };
  const a = mean(cut, true), b = mean(back), la = (a[0] + a[1] + a[2]) / 3, lb = (b[0] + b[1] + b[2]) / 3, lift = clamp(1 + (lb / la - 1) * 0.28, 0.76, 1.18), tone = a.map((v, i) => clamp(1 + (b[i] / lb - 1) * 0.22, 0.88, 1.12) * lift), g = cut.getContext("2d"), D = g.getImageData(0, 0, cut.width, cut.height), T = tone.map((k) => Uint8ClampedArray.from({ length: 256 }, (_, v) => v * k)); // a table is faster than a sum for each point
  for (let i = 0; i < D.data.length; i += 4) if (D.data[i + 3]) { D.data[i] = T[0][D.data[i]]; D.data[i + 1] = T[1][D.data[i + 1]]; D.data[i + 2] = T[2][D.data[i + 2]]; } g.putImageData(D, 0, 0);
}
/** 512 by 512 and under 100 KB, the size WhatsApp asks for. */
export async function sticker(p, o) {
  const s = paint(p, { ...o, shape: "1", room: 6, back: "none", light: false, shade: false, edge: o.edge || 32, size: 512 }, null, 512), c = canvas(512, 512); c.getContext("2d").drawImage(s, 0, 0, 512, 512); let b;
  for (const q of [0.92, 0.8, 0.65, 0.5, 0.35, 0.2]) { b = await toBlob(c, "image/webp", q); if (b.type !== "image/webp") throw new Error("This browser cannot make sticker files. Save the PNG instead."); if (b.size <= 100 * 1024) break; } return b;
}
