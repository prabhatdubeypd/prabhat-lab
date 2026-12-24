// Handwriting: finding the lines on a page and reading each of them, on this device.
import ortWasm from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import { canvas, flat, picture, shrink } from "./use.js";
import { weak } from "../weak.js";

// One exact version of each part. The fingerprint is checked, so nobody can swap it.
const HF = "https://huggingface.co/", TR = `${HF}Xenova/trocr-small-handwritten/resolve/02bea33ca09a70e2e2d91140a7e6e1a729606a5b/onnx/`;
const PARTS = { lines: [`${HF}PaddlePaddle/PP-OCRv5_mobile_det_onnx/resolve/e6f4fa85f00e168c862bc462aebca69eef9b3d3d/inference.onnx`, 4826518, "a431985659dc921974177a95adcfbb90fd9e51989a5e04d70d0b75f597b6e61d"], eyes: [`${TR}encoder_model_fp16.onnx`, 43954313, "a6dfefa49aa9ec400f08a526e8c43b7ceb028bd6de14ac40f79250af8319cfda"], pen: [`${TR}decoder_model_merged_quantized.onnx`, 40527613, "51076aa396ab5939c4668db9de901ad51765094b4c05c4c8c1f8ae2012ba1e08"] };
export const HAND_MB = 89, HAND_PARTS = Object.values(PARTS);
const room = () => caches.open("lab-models").catch(() => null);
export const hasHand = async () => { try { const s = await room(); return (await Promise.all(Object.values(PARTS).map(([u]) => s.match(u)))).every(Boolean); } catch { return false; } };
/** Fetches what is missing, once. step(0..1) */
export async function getHand(step, signal) {
  const all = Object.values(PARTS).reduce((a, p) => a + p[1], 0), out = {}, store = await room(); let n = 0;
  for (const [k, [url, len, print]] of Object.entries(PARTS)) {
    const had = await store?.match(url); if (had) { out[k] = await had.arrayBuffer(); n += len; continue; }
    const r = await fetch(url, { referrerPolicy: "no-referrer", credentials: "omit", signal }).catch(() => null); if (signal?.aborted) throw new Error("stopped"); if (!r?.ok) throw new Error("The handwriting reader could not be downloaded. Check the internet connection. It is only needed once.");
    const rd = r.body.getReader(), parts = []; for (;;) { const { done, value } = await rd.read(); if (done) break; if (signal?.aborted) { rd.cancel(); throw new Error("stopped"); } parts.push(value); n += value.length; await step?.(Math.min(0.99, n / all), "Getting the handwriting reader, only this once"); }
    const b = new Blob(parts), bytes = await b.arrayBuffer(), sum = [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map((x) => x.toString(16).padStart(2, "0")).join(""); if (sum !== print) throw new Error("The handwriting reader did not arrive complete. Try again."); await store?.put(url, new Response(b)).catch(() => {}); out[k] = bytes;
  }
  const w = await fetch(new URL("helpers/hand/words.txt", document.baseURI)); if (!w.ok) throw new Error("The handwriting reader could not be opened. Load the page again."); out.words = (await w.text()).split("\n"); return out;
}
const ask = (w, msg, move) => new Promise((ok, no) => { w.onmessage = ({ data }) => (data.error ? no(new Error(data.error)) : ok(data.ok)); w.onerror = () => no(new Error("The handwriting reader stopped. This device may not have enough free memory.")); w.postMessage(msg, move || []); });
/** Opens the reader, gives it to job, and closes it again. */
export async function withHand(step, signal, job) {
  const p = await getHand(step, signal), cores = navigator.hardwareConcurrency || 4, ram = navigator.deviceMemory || 4, many = weak ? 1 : cores > 7 && ram > 7 ? 3 : cores > 3 && ram > 3 ? 2 : 1, team = [], stop = () => team.forEach((w) => w.terminate()); signal?.addEventListener("abort", stop);
  try { await step(null, "Opening the handwriting reader…"); const wasm = new URL(ortWasm, document.baseURI).href; await Promise.all(Array.from({ length: many }, (_, i) => { const w = new Worker(new URL("./handread.worker.js", import.meta.url), { type: "module" }); team.push(w); return ask(w, { wasm, words: p.words, eyes: p.eyes, pen: p.pen, ...(i ? {} : { lines: p.lines }) }); })); return await job(team); }
  finally { signal?.removeEventListener("abort", stop); stop(); }
}
/** Even light and grey ink: a photo in the shade reads like a scan. */
export function evenLight(c) {
  const g = c.getContext("2d", { willReadFrequently: true }), W = c.width, H = c.height, s = shrink(c, Math.max(24, Math.round(Math.max(W, H) / 40))), sw = s.width, sh = s.height, d = s.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, sw, sh).data, lum = new Float32Array(sw * sh); for (let i = 0; i < lum.length; i++) lum[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11; s.width = 0;
  // the paper around a place is the brightest of what is near
  const near = new Float32Array(sw * sh); for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) { let m = 0; for (let b = Math.max(0, y - 2); b <= Math.min(sh - 1, y + 2); b++) for (let a = Math.max(0, x - 2); a <= Math.min(sw - 1, x + 2); a++) m = Math.max(m, lum[b * sw + a]); near[y * sw + x] = Math.max(60, m); }
  const im = g.getImageData(0, 0, W, H), p = im.data; for (let y = 0; y < H; y++) { const v = Math.min(sh - 1.001, Math.max(0, ((y + 0.5) / H) * sh - 0.5)), y0 = Math.floor(v), fy = v - y0, y1 = Math.min(sh - 1, y0 + 1); for (let x = 0; x < W; x++) { const u = Math.min(sw - 1.001, Math.max(0, ((x + 0.5) / W) * sw - 0.5)), x0 = Math.floor(u), fx = u - x0, x1 = Math.min(sw - 1, x0 + 1), b = (near[y0 * sw + x0] * (1 - fx) + near[y0 * sw + x1] * fx) * (1 - fy) + (near[y1 * sw + x0] * (1 - fx) + near[y1 * sw + x1] * fx) * fy, i = (y * W + x) * 4, l = Math.min(255, ((p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) / b) * 250); p[i] = p[i + 1] = p[i + 2] = l; p[i + 3] = 255; } } g.putImageData(im, 0, 0); return c;
}
/** Pieces that stand on one line become that line, from left to right; lines go from top to bottom, one column after the other. */
export function inLines(l) {
  const long = l.filter((b) => b.w > b.h * 3), tilt = long.length ? [...long].sort((a, b) => a.a - b.a)[long.length >> 1].a : 0, c = Math.cos(tilt), s = Math.sin(tilt), all = l.map((b) => ({ ...b, u: b.x * c + b.y * s, v: b.y * c - b.x * s })).sort((a, b) => a.u - a.w / 2 - (b.u - b.w / 2)), rows = [];
  for (const b of all) { let best = null, near = 1e9; for (const r of rows) { const e = r.at(-1), gap = b.u - b.w / 2 - (e.u + e.w / 2), h = Math.min(e.h, b.h), rise = (b.u - e.u) * Math.tan((e.w > e.h * 4 ? e.a : tilt) - tilt), off = Math.abs(b.v - e.v - rise); if (gap > Math.max(e.h, b.h) * 2.2 || gap < -h * 0.9 || off > h * 0.45 || Math.max(e.h, b.h) > h * 2.4) continue; if (off + Math.max(0, gap) * 0.2 < near) { near = off + Math.max(0, gap) * 0.2; best = r; } } if (best) best.push(b); else rows.push([b]); }
  const made = rows.map((r) => { if (r.length === 1) return r[0]; const u0 = Math.min(...r.map((b) => b.u - b.w / 2)), u1 = Math.max(...r.map((b) => b.u + b.w / 2)), A = r[0], Z = r.at(-1), a = Z.u - A.u > A.h * 2 ? Math.atan2(Z.v - A.v, Z.u - A.u) : 0, v0 = Math.min(...r.map((b) => b.v - b.h / 2 - (b.u - (u0 + u1) / 2) * Math.tan(a))), v1 = Math.max(...r.map((b) => b.v + b.h / 2 - (b.u - (u0 + u1) / 2) * Math.tan(a))), u = (u0 + u1) / 2, v = (v0 + v1) / 2; return { u, v, x: u * c - v * s, y: u * s + v * c, w: u1 - u0, h: v1 - v0, a: a + tilt }; });
  // two columns: a clear gap that almost nothing crosses
  const L = Math.min(...made.map((b) => b.u - b.w / 2)), R = Math.max(...made.map((b) => b.u + b.w / 2)), W = R - L; let cut = null; for (let q = 0.3; q <= 0.7; q += 0.02) { const x = L + W * q, a = made.filter((b) => b.u + b.w / 2 < x + W * 0.01), z = made.filter((b) => b.u - b.w / 2 > x - W * 0.01); if (a.length > 3 && z.length > 3 && a.length + z.length >= made.length * 0.94) { cut = x; break; } }
  const down = (a, b) => a.v - b.v; return cut === null ? made.sort(down) : [...made.filter((b) => b.u < cut).sort(down), ...made.filter((b) => b.u >= cut).sort(down)];
}
/** Reads one page. → [{ text, words: [[word, how sure]], sure, x, y, w, h, a }] in pixels of c */
export async function readPage(team, c, { step, signal }) {
  const W = c.width, H = c.height, k = Math.min(1, 1280 / Math.max(W, H)), w = Math.max(32, Math.round((W * k) / 32) * 32), h = Math.max(32, Math.round((H * k) / 32) * 32), z = canvas(w, h), g = z.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, w, h); await step(0, "Finding the lines…");
  const px = g.getImageData(0, 0, w, h).data, found = await ask(team[0], { find: px, w, h }, [px.buffer]); z.width = 0; const kx = W / w, ky = H / h, l = inLines(found.map((b) => ({ ...b, x: b.x * kx, y: b.y * ky, w: b.w * kx, h: b.h * ky }))).filter((b) => b.h > 9 && b.w > 9); let next = 0, done = 0;
  const one = async (t) => { const o = canvas(384, 384), q = o.getContext("2d", { willReadFrequently: true }); q.imageSmoothingQuality = "high"; for (;;) { const b = l[next++]; if (!b) break; if (signal?.aborted) throw new Error("stopped"); const f = canvas(Math.max(8, b.w + b.h * 0.1), Math.max(8, b.h * 0.8)), y = f.getContext("2d"); y.fillStyle = "#fff"; y.fillRect(0, 0, f.width, f.height); y.translate(f.width / 2, f.height / 2); y.rotate(-b.a); y.drawImage(c, -b.x, -b.y); const fine = f.width > 1500 ? shrink(f, 1500) : f; q.fillStyle = "#fff"; q.fillRect(0, 0, 384, 384); q.drawImage(fine, 0, 0, 384, 384); f.width = 0; const d = q.getImageData(0, 0, 384, 384).data; const r = await ask(t, { read: d }, [d.buffer]); b.words = r.words; b.sure = r.sure; b.text = r.words.map((x) => x[0]).join(" "); done++; await step(done / l.length, `Reading line ${Math.min(l.length, done + 1)} of ${l.length}`); } };
  await Promise.all(team.map(one)); return l.filter((b) => b.text && !(b.sure < 0.3 && b.words.length < 3));
}
/** Lines → text with the empty lines between paragraphs that the page has. */
export function asText(l) { let out = "", last = null; const hs = l.map((b) => b.h).sort((a, b) => a - b), mid = hs[hs.length >> 1] || 0, gaps = l.slice(1).map((b, i) => b.v - l[i].v).filter((g) => g > 0).sort((a, b) => a - b), usual = gaps[Math.floor(gaps.length * 0.4)] || mid; for (const b of l) { if (last) out += b.v - last.v > Math.max(usual * 1.7, mid * 1.9) || b.v < last.v - mid ? "\n\n" : "\n"; out += b.text; last = b; } return out; }

/** The same way in and out as the reader for printed words (ocr.js), so every tool that reads scans can read handwriting too. */
export async function withHandWords(signal, onPart, job) {
  return withHand(async (p, t) => onPart(p, p === null ? t : `${t}: ${Math.round(p * 100)}%`), signal, (team) => job({
    hand: true, setParameters: async () => {},
    recognize: async (from) => {
      let c; if (from instanceof Blob) { const im = await picture(from); c = flat(im.img, im.w, im.h); im.img.close?.(); } else { c = canvas(from.width, from.height); c.getContext("2d").drawImage(from, 0, 0); }
      const l = await readPage(team, evenLight(c), { signal, step: async (p) => onPart(p) }); c.width = 0;
      const lines = l.map((b) => { const u = b.w * 0.97, all = b.text.length || 1, cos = Math.cos(b.a), sin = Math.sin(b.a), at = (x, y) => [b.x + x * cos - y * sin, b.y + x * sin + y * cos]; let n = 0; const words = b.words.map(([text, sure]) => { const x0 = -u / 2 + (u * n) / all, x1 = -u / 2 + (u * Math.min(all, n + text.length)) / all, [cx, cy] = at((x0 + x1) / 2, 0), half = (x1 - x0) / 2; n += text.length + 1; return { text, confidence: sure * 100, bbox: { x0: cx - half, x1: cx + half, y0: cy - b.h * 0.3, y1: cy + b.h * 0.26 } }; }), [ax, ay] = at(-u / 2, b.h * 0.2), [bx, by] = at(u / 2, b.h * 0.2); return { text: b.text, bbox: { x0: Math.min(...words.map((w) => w.bbox.x0)), x1: Math.max(...words.map((w) => w.bbox.x1)), y0: b.y - b.h * 0.3, y1: b.y + b.h * 0.26 }, baseline: { x0: ax, y0: ay, x1: bx, y1: by }, words }; });
      return { data: { text: asText(l), confidence: l.length ? (l.reduce((a, b) => a + b.sure, 0) / l.length) * 100 : 0, blocks: lines.length ? [{ text: asText(l), paragraphs: [{ lines }] }] : [] } };
    },
  }));
}
