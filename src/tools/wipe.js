// The magic eraser: finds people and things, and draws what could be behind them. All of it on this device.
import { think } from "./brain.js";
import { filled } from "./photofix.js";
import { canvas, clamp } from "./use.js";

const alpha = (c, x, y, w, h, W = w, H = h) => { const o = canvas(W, H), g = o.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; g.drawImage(c, x, y, w, h, 0, 0, W, H); return g.getImageData(0, 0, W, H).data; };

/** Fine grain for a soft patch: for every small place, the photo's own place that looks most like it lends its grain. low: the photo as small as the helper saw it, with the hole filled. */
function grained(low, on, lw, lh, photo, w, h) {
  const d = low.data, k = w / lw, B = 12, half = B / 2, src = [], soft = canvas(w, h), s = soft.getContext("2d", { willReadFrequently: true }), t = canvas(lw, lh); t.getContext("2d").putImageData(low, 0, 0); s.imageSmoothingQuality = "high"; s.drawImage(t, 0, 0, w, h); if (k < 1.15) return soft;
  const free = (x, y) => { for (let j = -1; j <= B; j += 1) for (let i = -1; i <= B; i += 1) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= lw || Y >= lh || on[Y * lw + X]) return false; } return true; }; for (let y = 1; y < lh - B - 1; y += 3) for (let x = 1; x < lw - B - 1; x += 3) if (free(x, y)) src.push(x, y); if (src.length < 40) return soft;
  const P = alpha(photo, 0, 0, w, h), L = s.getImageData(0, 0, w, h), F = L.data, add = new Float32Array(w * h * 3), all = new Float32Array(w * h); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, side = Math.ceil(B * k), win = Float32Array.from({ length: side }, (_, i) => Math.sin((Math.PI * (i + 0.5)) / side));
  const far = (x, y, X, Y, most) => { let e = 0; for (let j = 0; j < B; j += 2) { for (let i = 0; i < B; i += 2) { const p = ((y + j) * lw + x + i) * 4, q = ((Y + j) * lw + X + i) * 4, r = d[p] - d[q], g = d[p + 1] - d[q + 1], b = d[p + 2] - d[q + 2]; e += r * r + g * g + b * b; } if (e > most) return e; } return e; };
  let row = [];
  for (let y = 0; y <= lh - B; y += half) { const up = row; let last = -1; row = []; for (let x = 0; x <= lw - B; x += half) {
    let any = false; for (let j = 0; j < B && !any; j += 2) for (let i = 0; i < B; i += 2) if (on[(y + j) * lw + x + i]) { any = true; break; } if (!any) { last = -1; continue; }
    let best = 1e12, at = 0; const look = (n) => { const e = far(x, y, src[n], src[n + 1], best); if (e < best) { best = e; at = n; } }; if (last >= 0) look(last); if (up[x] >= 0) look(up[x]); for (let n = 0; n < 220; n++) look(((rnd() * src.length) / 2 | 0) * 2); last = row[x] = at;
    const off = Math.sqrt(best / 108), say = clamp(1.4 - off / 26, 0, 1), X0 = Math.round(x * k), Y0 = Math.round(y * k), SX = Math.round(src[at] * k), SY = Math.round(src[at + 1] * k);
    for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) { const X = X0 + i, Y = Y0 + j, U = SX + i, V = SY + j; if (X >= w || Y >= h || U >= w || V >= h) continue; const p = Y * w + X, q = (V * w + U) * 4, g = win[i] * win[j]; all[p] += g * g; for (let c = 0; c < 3; c++) add[p * 3 + c] += (P[q + c] - F[q + c]) * g * say; }
  } }
  for (let i = 0; i < all.length; i++) if (all[i] > 0) { const z = Math.max(0.2, Math.sqrt(all[i])); for (let c = 0; c < 3; c++) F[i * 4 + c] += add[i * 3 + c] / z; } s.putImageData(L, 0, 0); return soft;
}
/** One part of the photo, drawn new. box: the painted part in pixels of the photo. hide: what the helper may not look at, painted or not. */
async function redrawn(img, mk, [x0, y0, x1, y1], step, signal, hide = mk, turn = 0) {
  // it sees a square with much around the hole, at the size it was made for
  const iw = img.width, ih = img.height, far = [1.35, 1.9, 1.6, 2.6][turn % 4], side = Math.max(256, Math.max(x1 - x0, y1 - y0) * far, ((x1 - x0) + (y1 - y0)) * far * 0.47) + (turn > 3 ? turn * 24 : 0), w = Math.ceil(Math.min(iw, side)), h = Math.ceil(Math.min(ih, side)), X = Math.round(clamp((x0 + x1) / 2 - w / 2, 0, iw - w)), Y = Math.round(clamp((y0 + y1) / 2 - h / 2, 0, ih - h)); if (w < 12 || h < 12) return img;
  // new room all around a photo is a thin ring: there it does better at a bigger size, without borrowed grain
  const ring = x1 - x0 >= iw && y1 - y0 >= ih, k = Math.min(1, (ring ? 1100 : 512) / Math.max(w, h)), sw = Math.max(16, Math.round(w * k)), sh = Math.max(16, Math.round(h * k)), n = sw * sh, p = alpha(img, X, Y, w, h, sw, sh), m = alpha(hide, X, Y, w, h, sw, sh), a = new Uint8Array(n * 3), b = new Uint8Array(n), on = new Uint8Array(n);
  let hole = 0; for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) a[c * n + i] = p[i * 4 + c]; if (m[i * 4 + 3] > 20) { hole++; on[i] = 1; } else b[i] = 255; } if (!hole) return img; if (hole > n * 0.92) { if (hide !== mk) return redrawn(img, mk, [x0, y0, x1, y1], step, signal, mk, turn); throw new Error("That is nearly the whole photo. Choose smaller parts, one after another."); }
  const r = await think("wipe", { image: ["uint8", a, [1, 3, sh, sw]], mask: ["uint8", b, [1, 1, sh, sw]] }, step, signal), d = r.first.data, z = new ImageData(sw, sh); for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) z.data[i * 4 + c] = on[i] ? d[c * n + i] : p[i * 4 + c]; z.data[i * 4 + 3] = 255; }
  const photo = canvas(w, h); photo.getContext("2d").drawImage(img, -X, -Y); let small = canvas(sw, sh); if (ring) small.getContext("2d").putImageData(z, 0, 0); else small = grained(z, on, sw, sh, photo, w, h);
  const patch = canvas(w, h), q = patch.getContext("2d"); q.imageSmoothingQuality = "high"; q.filter = `blur(${Math.max(1, 1.4 / k)}px)`; q.drawImage(mk, X, Y, w, h, 0, 0, w, h); q.filter = "none"; q.drawImage(mk, X, Y, w, h, 0, 0, w, h); q.globalCompositeOperation = "source-in"; q.drawImage(small, 0, 0, w, h);
  const out = canvas(iw, ih), o = out.getContext("2d"); o.drawImage(img, 0, 0); o.drawImage(patch, X, Y); return out;
}
/** Things that are close together are done in one go, others one after another, so each gets the full care. */
function groups(boxes) {
  const l = boxes.map((b) => [...b]); for (let on = true; on; ) { on = false; for (let i = 0; i < l.length && !on; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j], p = 0.6 * Math.max(a[2] - a[0], a[3] - a[1], b[2] - b[0], b[3] - b[1]) + 72; if (a[0] - p < b[2] && b[0] - p < a[2] && a[1] - p < b[3] && b[1] - p < a[3]) { l[i] = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]; l.splice(j, 1); on = true; break; } } } return l;
}
/** mk: a canvas as big as the photo, its alpha is what has to go. Without the helper the older way is used, which copies from around it. → { img, plain } */
export async function wiped(img, mk, boxes, step, signal, keep = [], turn = 1, hide = mk) {
  // people who stay are hidden while the place is drawn, so nothing of their color runs into it. Then their own dots come back on top.
  if (keep.length) { const { over, hide: h, back } = aside(img, mk, keep), r = await wiped(img, over, boxes, step, signal, [], turn, h); return { img: back(r.img), plain: r.plain }; }
  const l = groups(boxes); let out = img, plain = false;
  for (const [i, b] of l.entries()) {
    const say = l.length > 1 ? `Filling place ${i + 1} of ${l.length}…` : "Filling its place…", tell = (p, t) => step(p, t.startsWith("Getting") || t.startsWith("Checking") ? t : say); await step(null, say);
    if (!plain) try { out = await redrawn(out, mk, b, tell, signal, hide, turn); continue; } catch (e) { if (signal.aborted || /whole photo/.test(e.message)) throw e; plain = true; await step(null, say); }
    out = (await filled(out, mk, b, signal)) || out;
  }
  return { img: out, plain };
}
function aside(img, mk, keep) {
  const W = img.width, H = img.height, r = Math.max(3, Math.max(W, H) / 220), all = canvas(W, H), a = all.getContext("2d"); for (const o of keep) a.drawImage(o.c, o.x, o.y);
  const { m: fat } = grown(all, W, H, r), over = canvas(W, H), h = over.getContext("2d"), { m: near } = grown(mk, W, H, r * 2.5); h.drawImage(fat, 0, 0); h.globalCompositeOperation = "destination-in"; h.drawImage(near, 0, 0); h.globalCompositeOperation = "source-over"; h.drawImage(mk, 0, 0);
  const hide = canvas(W, H), g = hide.getContext("2d"); g.drawImage(mk, 0, 0); g.drawImage(fat, 0, 0); for (const o of keep) if (o.rough) g.drawImage(grown(o.rough, W, H, r * 1.6).m, 0, 0);
  return { over, hide, back: (now) => { const c = canvas(W, H), q = c.getContext("2d"); q.drawImage(all, 0, 0); q.globalCompositeOperation = "destination-in"; q.drawImage(grown(over, W, H, r * 1.5).m, 0, 0); const o = canvas(W, H), z = o.getContext("2d"); z.drawImage(now, 0, 0); z.drawImage(c, 0, 0); return o; } };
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
export async function folk(img, step, signal, quick = false) {
  const S = 640, W = img.width, H = img.height, all = [], views = [[0, 0, 1, 1]]; if (!quick && Math.max(W, H) > 700) for (const x of [0, 0.42]) for (const y of [0, 0.42]) views.push([x, y, 0.58, 0.58]);
  for (const [i, [vx, vy, vw, vh]] of views.entries()) {
    await step(i ? i / views.length : null, "Looking for people…"); const p = alpha(img, vx * W, vy * H, vw * W, vh * H, S, S), n = S * S, x = new Float32Array(n * 3); for (let c = 0; c < 3; c++) for (let j = 0; j < n; j++) x[c * n + j] = p[j * 4 + c] / 255;
    const r = await think("folk", { "*": ["float32", x, [1, 3, S, S]] }, step, signal), t = r.logits, b = r.pred_boxes.data, kinds = t.dims[2];
    for (let q = 0; q < t.dims[1]; q++) { const s = 1 / (1 + Math.exp(-t.data[q * kinds])); if (s < (i ? 0.5 : 0.42)) continue; const [cx, cy, w, h] = b.slice(q * 4, q * 4 + 4), o = [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2]; if (i && ((vx > 0 && o[0] < 0.02) || (vy > 0 && o[1] < 0.02) || (vx + vw < 0.99 && o[2] > 0.98) || (vy + vh < 0.99 && o[3] > 0.98))) continue; all.push({ s: s + (i ? 0 : 0.3), b: [vx + clamp(o[0], 0, 1) * vw, vy + clamp(o[1], 0, 1) * vh, vx + clamp(o[2], 0, 1) * vw, vy + clamp(o[3], 0, 1) * vh] }); }
  }
  const keep = []; for (const o of all.sort((a, b) => b.s - a.s)) if (!keep.some((k) => over(k, o.b) > 0.55)) keep.push(o.b); return keep.sort((a, b) => (b[2] - b[0]) * (b[3] - b[1]) - (a[2] - a[0]) * (a[3] - a[1])).slice(0, 40);
}
