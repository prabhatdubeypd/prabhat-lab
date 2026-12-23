// Finding a page in a photo and pulling it straight.
import { canvas, shrink } from "./use.js";

/** Four corners (0..1), clockwise from top left. */
export function corners(img) {
  const c = shrink(img, 220), w = c.width, h = c.height, d = c.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h).data, grey = new Uint8Array(w * h), hist = new Uint32Array(256);
  for (let i = 0; i < grey.length; i++) hist[(grey[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8)]++;
  let sum = 0, sb = 0, wb = 0, best = 0, cut = 128; for (let i = 0; i < 256; i++) sum += i * hist[i];
  for (let i = 0; i < 256; i++) { wb += hist[i]; const wf = grey.length - wb; if (!wb || !wf) continue; sb += i * hist[i]; const v = wb * wf * (sb / wb - (sum - sb) / wf) ** 2; if (v > best) { best = v; cut = i; } }
  const seen = new Uint8Array(w * h), plain = [[0.05, 0.05], [0.95, 0.05], [0.95, 0.95], [0.05, 0.95]]; let top = null;
  for (let s = 0; s < grey.length; s++) {
    if (seen[s] || grey[s] <= cut) continue; const q = [s]; seen[s] = 1; let n = 0, a = [1e9], b = [-1e9], e = [1e9], f = [-1e9];
    while (q.length) { const p = q.pop(), x = p % w, y = (p / w) | 0; n++; if (x + y < a[0]) a = [x + y, x, y]; if (x + y > b[0]) b = [x + y, x, y]; if (y - x < e[0]) e = [y - x, x, y]; if (y - x > f[0]) f = [y - x, x, y]; for (const [t, ok] of [[p - 1, x], [p + 1, x < w - 1], [p - w, y], [p + w, y < h - 1]]) if (ok && !seen[t] && grey[t] > cut) { seen[t] = 1; q.push(t); } }
    if (!top || n > top.n) top = { n, q: [a, e, b, f] };
  }
  if (!top || top.n < grey.length * 0.18) return plain;
  const q = top.q.map(([, x, y]) => [x / (w - 1), y / (h - 1)]); let area = 0; q.forEach(([x, y], i) => { const [X, Y] = q[(i + 1) % 4]; area += (x * Y - X * y) / 2; });
  return area > 0.15 && top.n / grey.length / area > 0.72 && top.n / grey.length / area < 1.15 ? q : plain;
}
function solve(m) { const n = m.length; for (let i = 0; i < n; i++) { let p = i; for (let r = i; r < n; r++) if (Math.abs(m[r][i]) > Math.abs(m[p][i])) p = r; [m[i], m[p]] = [m[p], m[i]]; if (Math.abs(m[i][i]) < 1e-9) return null; for (let r = 0; r < n; r++) if (r !== i) { const f = m[r][i] / m[i][i]; for (let c = i; c <= n; c++) m[r][c] -= f * m[i][c]; } } return m.map((r, i) => r[n] / r[i]); }
/** Is this the answer corners() gives when it saw no page? */
export const unseen = (q) => q[0][0] === 0.05 && q[1][0] === 0.95 && q[2][1] === 0.95;
/** How sharp a photo is. Under about 45 small letters are hard to read. */
export function sharp(img) {
  const c = shrink(img, 900), w = c.width, h = c.height, d = c.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h).data, g = (i) => (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8, cell = 60, all = [];
  for (let Y = 1; Y < h - cell; Y += cell) for (let X = 1; X < w - cell; X += cell) { let s = 0, t = 0, n = 0; for (let y = Y; y < Y + cell; y += 2) for (let x = X; x < X + cell; x += 2) { const i = y * w + x, v = 4 * g(i) - g(i - 1) - g(i + 1) - g(i - w) - g(i + w); s += v; t += v * v; n++; } all.push(t / n - (s / n) ** 2); }
  all.sort((a, b) => b - a); return all[Math.floor(all.length * 0.08)] || 0; // the busiest parts: that is where the words are
}
/** Coloured ink, stamps and pictures stay in colour. Plain papers become black and white. */
export function best(c) {
  const s = shrink(c, 240), d = s.getContext("2d").getImageData(0, 0, s.width, s.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 52) n++; return n / (d.length / 4) > 0.006 ? "clean" : "bw";
}
/** bend: how far the middle of the top and bottom edge is from a straight line, for pages that curl. */
export function straighten(img, q, look, most = 1900, bend = null) {
  const W = img.width, H = img.height, p = q.map(([x, y]) => [x * (W - 1), y * (H - 1)]), len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let w = Math.max(len(p[0], p[1]), len(p[3], p[2])), h = Math.max(len(p[0], p[3]), len(p[1], p[2])); const k = Math.min(1, most / Math.max(w, h)); w = Math.max(40, Math.round(w * k)); h = Math.max(40, Math.round(h * k));
  const to = [[0, 0], [w, 0], [w, h], [0, h]], m = []; to.forEach(([x, y], i) => { m.push([x, y, 1, 0, 0, 0, -x * p[i][0], -y * p[i][0], p[i][0]], [0, 0, 0, x, y, 1, -x * p[i][1], -y * p[i][1], p[i][1]]); });
  const s = solve(m); if (!s) throw new Error("Those corners do not make a page. Move them apart.");
  const from = canvas(W, H); from.getContext("2d").drawImage(img, 0, 0); const src = from.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, W, H).data, out = canvas(w, h), g = out.getContext("2d"), px = g.createImageData(w, h), D = px.data;
  for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o += 4) {
    const z = s[6] * x + s[7] * y + 1, u4 = bend ? (4 * x * (w - x)) / (w * w) : 0, dn = y / h, X = Math.min(W - 1.001, Math.max(0, (s[0] * x + s[1] * y + s[2]) / z + (bend ? u4 * ((1 - dn) * bend[0][0] + dn * bend[1][0]) * W : 0))), Y = Math.min(H - 1.001, Math.max(0, (s[3] * x + s[4] * y + s[5]) / z + (bend ? u4 * ((1 - dn) * bend[0][1] + dn * bend[1][1]) * H : 0))), i = X | 0, j = Y | 0, a = X - i, b = Y - j, t = (j * W + i) * 4, u = W > 1 ? 4 : 0, v = H > 1 ? W * 4 : 0;
    for (let c = 0; c < 3; c++) D[o + c] = (src[t + c] * (1 - a) + src[t + u + c] * a) * (1 - b) + (src[t + v + c] * (1 - a) + src[t + v + u + c] * a) * b; D[o + 3] = 255;
  }
  if (look === "auto") { clean(D, w, h, "clean"); g.putImageData(px, 0, 0); if (best(out) === "clean") return out; for (let i = 0; i < D.length; i += 4) { const v = (D[i] * 77 + D[i + 1] * 150 + D[i + 2] * 29) / 256; D[i] = D[i + 1] = D[i + 2] = v > 185 ? 255 : v < 95 ? v * 0.45 : (v - 95) * 2.36 + 43; } }
  else if (look !== "photo") clean(D, w, h, look);
  g.putImageData(px, 0, 0); return out;
}
/** Divides by the light around each spot, so shadows go and paper turns white. */
export function clean(D, w, h, look) {
  const cell = Math.max(8, Math.round(Math.max(w, h) / 48)), cw = Math.ceil(w / cell) + 1, ch = Math.ceil(h / cell) + 1, lit = [0, 1, 2].map(() => new Float32Array(cw * ch));
  for (let cy = 0; cy < ch; cy++) for (let cx = 0; cx < cw; cx++) { const v = [[], [], []]; for (let y = Math.max(0, (cy - 1) * cell); y < Math.min(h, (cy + 1) * cell); y += 3) for (let x = Math.max(0, (cx - 1) * cell); x < Math.min(w, (cx + 1) * cell); x += 3) { const i = (y * w + x) * 4; v[0].push(D[i]); v[1].push(D[i + 1]); v[2].push(D[i + 2]); } v.forEach((l, c) => { l.sort((a, b) => a - b); lit[c][cy * cw + cx] = Math.max(40, l[Math.floor(l.length * 0.85)] || 255); }); }
  for (let y = 0, i = 0; y < h; y++) { const Y = y / cell, j = Y | 0, b = Y - j; for (let x = 0; x < w; x++, i += 4) { const X = x / cell, k = X | 0, a = X - k, t = j * cw + k, r = Math.min(k + 1, cw - 1) - k, dn = (Math.min(j + 1, ch - 1) - j) * cw; for (let c = 0; c < 3; c++) { const L = lit[c], m = (L[t] * (1 - a) + L[t + r] * a) * (1 - b) + (L[t + dn] * (1 - a) + L[t + dn + r] * a) * b, v = Math.min(1, D[i + c] / m); D[i + c] = 255 * Math.min(1, Math.max(0, (v - 0.12) / 0.78)); } if (look === "bw") { const v = (D[i] * 77 + D[i + 1] * 150 + D[i + 2] * 29) / 256, z = v > 175 ? 255 : v < 95 ? v * 0.25 : (v - 95) * 2.9 + 24; D[i] = D[i + 1] = D[i + 2] = Math.min(255, z); } } }
}
