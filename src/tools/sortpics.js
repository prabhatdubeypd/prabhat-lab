// Which photo of a burst is the best, and which photos are nearly the same. Sums on small copies, nothing is sent.
import { canvas, shrink } from "./use.js";

const G = (c) => c.getContext("2d", { willReadFrequently: true });
/** What one photo is like: how sharp, how well lit, and a short print to compare it with others. */
export function gaugePic(img) {
  const s = shrink(img, 720), w = s.width, h = s.height, d = G(s).getImageData(0, 0, w, h).data, l = new Float32Array(w * h); let sum = 0, hot = 0, black = 0; for (let i = 0; i < l.length; i++) { const v = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114; l[i] = v; sum += v; if (v > 250) hot++; if (v < 6) black++; }
  // the sharpest squares count: a soft background is fine, a soft subject is not
  const T = 36, best = []; for (let y = 1; y + T < h; y += T) for (let x = 1; x + T < w; x += T) { let a = 0, b = 0; for (let v = y; v < y + T; v++) for (let u = x; u < x + T; u++) { const i = v * w + u, e = l[i - 1] + l[i + 1] + l[i - w] + l[i + w] - 4 * l[i]; a += e; b += e * e; } const n = T * T; best.push(b / n - (a / n) ** 2); } best.sort((p, q) => q - p); const top = best.slice(0, Math.max(1, best.length >> 3)), sharp = Math.sqrt(top.reduce((p, q) => p + q, 0) / top.length);
  const mean = sum / l.length, light = 1 - Math.min(1, Math.abs(mean - 122) / 122) * 0.6 - Math.min(0.4, (hot + black) / l.length);
  const c = canvas(9, 8), g = G(c); g.imageSmoothingQuality = "high"; g.drawImage(shrink(s, 72), 0, 0, 9, 8); const q = g.getImageData(0, 0, 9, 8).data, print = [], color = []; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const i = (y * 9 + x) * 4; print.push(q[i] + q[i + 1] + q[i + 2] > q[i + 4] + q[i + 5] + q[i + 6] ? 1 : 0); } for (let i = 0; i < q.length; i += 4) color.push(q[i], q[i + 1], q[i + 2]);
  return { sharp, light, print, color, shape: img.width / img.height, small: shrink(s, 300) };
}
/** Open eyes have a dark middle beside white; closed ones are an even line of skin. */
export function eyesOf(img, f) { const r = Math.max(3, f.w * 0.09); let n = 0; for (const [x, y] of f.eyes) { const c = canvas(24, 16), g = G(c); g.imageSmoothingQuality = "high"; g.drawImage(img, x - r * 1.5, y - r, r * 3, r * 2, 0, 0, 24, 16); const d = g.getImageData(0, 0, 24, 16).data, v = []; for (let i = 0; i < d.length; i += 4) v.push(d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114); let tall = 0; const sorted = [...v].sort((a, b) => a - b), dark = sorted[Math.floor(v.length * 0.12)], mid = sorted[v.length >> 1], cut = dark + (mid - dark) * 0.45; for (let u = 6; u < 18; u++) { let k = 0; for (let z = 0; z < 16; z++) if (v[z * 24 + u] < cut) k++; tall = Math.max(tall, k); } n += Math.min(1, tall / 8) * Math.min(1, (mid - dark) / 45); } return n / 2; }
/** near: 1 = only copies, 100 = the same place or moment. */
export const alike = (a, b, near) => { if (Math.abs(Math.log(a.shape / b.shape)) > 0.12) return false; let h = 0, c = 0; for (let i = 0; i < 64; i++) if (a.print[i] !== b.print[i]) h++; for (let i = 0; i < a.color.length; i++) c += Math.abs(a.color[i] - b.color[i]); c /= a.color.length; return h <= 2 + near * 0.16 && c <= 4 + near * 0.26; };
export const mark = (x, most) => (x.sharp / (most || 1)) * 55 + x.light * 25 + (x.eyes ?? 1) * 20;
/** → groups of photos, each with the best first. */
export function grouped(l, near) { const g = []; for (const x of l) { const m = g.find((q) => q.some((y) => alike(x, y, near))); if (m) m.push(x); else g.push([x]); } return g.map((q) => { const top = Math.max(...q.map((x) => x.sharp)); return q.map((x) => ({ ...x, score: Math.round(mark(x, top)) })).sort((a, b) => b.score - a.score); }); }
