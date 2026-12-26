// The magic eraser: finds people and things, and draws what could be behind them. All of it on this device.
import { rest, think } from "./brain.js";
import { filled } from "./photofix.js";
import { canvas, clamp } from "./use.js";

const alpha = (c, x, y, w, h, W = w, H = h) => { const o = canvas(W, H), g = o.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; g.drawImage(c, x, y, w, h, 0, 0, W, H); return g.getImageData(0, 0, W, H).data; };

/** One part of the photo, drawn new. box: the painted part in pixels of the photo. */
async function redrawn(img, mk, [x0, y0, x1, y1], step, signal) {
  const iw = img.width, ih = img.height, pad = Math.max(72, Math.max(x1 - x0, y1 - y0) * 0.6), X = Math.floor(clamp(x0 - pad, 0, iw - 1)), Y = Math.floor(clamp(y0 - pad, 0, ih - 1)), w = Math.ceil(clamp(x1 + pad, 1, iw)) - X, h = Math.ceil(clamp(y1 + pad, 1, ih)) - Y; if (w < 12 || h < 12) return img;
  const k = Math.min(1, 1100 / Math.max(w, h)), sw = Math.max(16, Math.round(w * k)), sh = Math.max(16, Math.round(h * k)), n = sw * sh, p = alpha(img, X, Y, w, h, sw, sh), m = alpha(mk, X, Y, w, h, sw, sh), a = new Uint8Array(n * 3), b = new Uint8Array(n);
  let hole = 0; for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) a[c * n + i] = p[i * 4 + c]; if (m[i * 4 + 3] > 20) hole++; else b[i] = 255; } if (!hole) return img; if (hole > n * 0.92) throw new Error("That is nearly the whole photo. Choose smaller parts, one after another.");
  const r = await think("wipe", { image: ["uint8", a, [1, 3, sh, sw]], mask: ["uint8", b, [1, 1, sh, sw]] }, step, signal), d = r.first.data, small = canvas(sw, sh), g = small.getContext("2d"), z = g.createImageData(sw, sh); for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) z.data[i * 4 + c] = d[c * n + i]; z.data[i * 4 + 3] = 255; } g.putImageData(z, 0, 0);
  const patch = canvas(w, h), q = patch.getContext("2d"); q.imageSmoothingQuality = "high"; q.filter = `blur(${Math.max(1, 1.4 / k)}px)`; q.drawImage(mk, X, Y, w, h, 0, 0, w, h); q.filter = "none"; q.drawImage(mk, X, Y, w, h, 0, 0, w, h); q.globalCompositeOperation = "source-in"; q.drawImage(small, 0, 0, w, h);
  const out = canvas(iw, ih), o = out.getContext("2d"); o.drawImage(img, 0, 0); o.drawImage(patch, X, Y); return out;
}
/** Things that are close together are done in one go, others one after another, so each gets the full care. */
function groups(boxes) {
  const l = boxes.map((b) => [...b]); for (let on = true; on; ) { on = false; for (let i = 0; i < l.length && !on; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j], p = 0.6 * Math.max(a[2] - a[0], a[3] - a[1], b[2] - b[0], b[3] - b[1]) + 72; if (a[0] - p < b[2] && b[0] - p < a[2] && a[1] - p < b[3] && b[1] - p < a[3]) { l[i] = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]; l.splice(j, 1); on = true; break; } } } return l;
}
/** mk: a canvas as big as the photo, its alpha is what has to go. Without the helper the older way is used, which copies from around it. → { img, plain } */
export async function wiped(img, mk, boxes, step, signal) {
  const l = groups(boxes); let out = img, plain = false;
  for (const [i, b] of l.entries()) {
    const say = l.length > 1 ? `Filling place ${i + 1} of ${l.length}…` : "Filling its place…", tell = (p, t) => step(p, t.startsWith("Getting") || t.startsWith("Checking") ? t : say); await step(null, say);
    if (!plain) try { out = await redrawn(out, mk, b, tell, signal); continue; } catch (e) { if (signal.aborted || /whole photo/.test(e.message)) throw e; plain = true; await step(null, say); }
    out = (await filled(out, mk, b, signal)) || out;
  }
  return { img: out, plain };
}
/** A thing found in the photo, a little bigger, so no edge of it stays. → { m, box } */
export function grown(mask, iw, ih, r = Math.max(3, Math.max(iw, ih) / 170)) {
  const c = canvas(iw, ih), g = c.getContext("2d"); g.imageSmoothingQuality = "high"; for (let a = 0; a < 12; a++) g.drawImage(mask, Math.cos((a * Math.PI) / 6) * r, Math.sin((a * Math.PI) / 6) * r, iw, ih); g.drawImage(mask, 0, 0, iw, ih); return { m: c, box: around(c) };
}
export function around(c) {
  const k = Math.min(1, 500 / Math.max(c.width, c.height)), w = Math.max(1, Math.round(c.width * k)), h = Math.max(1, Math.round(c.height * k)), d = alpha(c, 0, 0, c.width, c.height, w, h); let a = w, b = -1, e = h, f = -1; for (let y = 0, i = 3; y < h; y++) for (let x = 0; x < w; x++, i += 4) if (d[i] > 16) { if (x < a) a = x; if (x > b) b = x; if (y < e) e = y; if (y > f) f = y; }
  return b < 0 ? null : [Math.max(0, a - 1) / k, Math.max(0, e - 1) / k, Math.min(w, b + 2) / k, Math.min(h, f + 2) / k];
}

const over = (a, b) => { const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); if (w <= 0 || h <= 0) return 0; const A = (a[2] - a[0]) * (a[3] - a[1]), B = (b[2] - b[0]) * (b[3] - b[1]), s = w * h; return Math.max(s / (A + B - s), Math.min(A, B) > Math.max(A, B) * 0.45 ? (s / Math.min(A, B)) * 0.65 : 0); };
/** Everybody in the photo, the biggest first. → [[x0, y0, x1, y1]] from 0 to 1 */
export async function folk(img, step, signal) {
  const S = 640, W = img.width, H = img.height, all = [], views = [[0, 0, 1, 1]]; if (Math.max(W, H) > 700) for (const x of [0, 0.42]) for (const y of [0, 0.42]) views.push([x, y, 0.58, 0.58]);
  for (const [i, [vx, vy, vw, vh]] of views.entries()) {
    await step(i ? i / views.length : null, "Looking for people…"); const p = alpha(img, vx * W, vy * H, vw * W, vh * H, S, S), n = S * S, x = new Float32Array(n * 3); for (let c = 0; c < 3; c++) for (let j = 0; j < n; j++) x[c * n + j] = p[j * 4 + c] / 255;
    const r = await think("folk", { "*": ["float32", x, [1, 3, S, S]] }, step, signal), t = r.logits, b = r.pred_boxes.data, kinds = t.dims[2];
    for (let q = 0; q < t.dims[1]; q++) { const s = 1 / (1 + Math.exp(-t.data[q * kinds])); if (s < (i ? 0.5 : 0.42)) continue; const [cx, cy, w, h] = b.slice(q * 4, q * 4 + 4), o = [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2]; if (i && ((vx > 0 && o[0] < 0.02) || (vy > 0 && o[1] < 0.02) || (vx + vw < 0.99 && o[2] > 0.98) || (vy + vh < 0.99 && o[3] > 0.98))) continue; all.push({ s: s + (i ? 0 : 0.3), b: [vx + clamp(o[0], 0, 1) * vw, vy + clamp(o[1], 0, 1) * vh, vx + clamp(o[2], 0, 1) * vw, vy + clamp(o[3], 0, 1) * vh] }); }
  }
  rest("folk"); const keep = []; for (const o of all.sort((a, b) => b.s - a.s)) if (!keep.some((k) => over(k, o.b) > 0.55)) keep.push(o.b); return keep.sort((a, b) => (b[2] - b[0]) * (b[3] - b[1]) - (a[2] - a[0]) * (a[3] - a[1])).slice(0, 40);
}
