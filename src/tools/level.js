// Makes scanned pages tidy: finds how far a page leans, turns it straight, makes the paper white and takes fingers off the edge.
import { canvas } from "./use.js";
import { clean } from "./scan.js";

/** How far the lines of a page lean, in degrees. 0 when it cannot be told. */
export function lean(c) {
  const k = Math.min(1, 900 / Math.max(c.width, c.height)), w = Math.round(c.width * k), h = Math.round(c.height * k), s = canvas(w, h), g = s.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data, L = new Float32Array(w * h), pts = []; s.width = 0; for (let i = 0; i < L.length; i++) L[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
  const mx = Math.round(w * 0.06), my = Math.round(h * 0.05); for (let y = my + 2; y < h - my; y++) for (let x = mx; x < w - mx; x++) { const i = y * w + x; if (L[i] < L[i - 2 * w] - 35) pts.push(x - w / 2, y - h / 2); } if (pts.length < 600) return 0;
  const step = Math.max(2, 2 * Math.ceil(pts.length / 60000)), score = (a) => { const t = Math.tan((a * Math.PI) / 180), rows = new Float32Array(h * 2); for (let i = 0; i < pts.length; i += step) { const y = pts[i + 1] - pts[i] * t + h, q = y | 0, f = y - q; if (q > 0 && q < h * 2 - 1) { rows[q] += 1 - f; rows[q + 1] += f; } } let v = 0; for (const r of rows) v += r * r; return v; };
  let at = 0, top = -1; for (let a = -10; a <= 10; a += 0.5) { const v = score(a); if (v > top) { top = v; at = a; } } const flat = score(0); for (let a = at - 0.4; a <= at + 0.41; a += 0.1) { const v = score(a); if (v > top) { top = v; at = a; } } return Math.abs(at) < 0.25 || Math.abs(at) > 9.8 || top < flat * 1.04 ? 0 : at;
}
/** The page turned straight, on paper of the same size. white: also takes the grey and the shadows out. */
export function level(c, { white = true } = {}) {
  const a = lean(c), o = canvas(c.width, c.height), g = o.getContext("2d"), G = c.getContext("2d", { willReadFrequently: true }); let paper = "#fff";
  if (white) { const p = G.getImageData(0, 0, c.width, c.height); clean(p.data, c.width, c.height, "clean"); G.putImageData(p, 0, 0); } else { const e = G.getImageData(0, 0, c.width, Math.max(2, Math.round(c.height * 0.02))).data, m = [[], [], []]; for (let i = 0; i < e.length; i += 52) for (let q = 0; q < 3; q++) m[q].push(e[i + q]); paper = `rgb(${m.map((l) => l.sort((x, y) => x - y)[l.length >> 1]).join()})`; }
  g.fillStyle = paper; g.fillRect(0, 0, o.width, o.height); if (a) { g.translate(o.width / 2, o.height / 2); g.rotate((-a * Math.PI) / 180); g.translate(-o.width / 2, -o.height / 2); } g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0); return { c: o, a };
}
/** Paints over fingers that hold the page: skin-coloured shapes that come in from the edge. → how many */
export function fingers(c) {
  const k = Math.min(1, 460 / Math.max(c.width, c.height)), w = Math.round(c.width * k), h = Math.round(c.height * k), s = canvas(w, h), g = s.getContext("2d", { willReadFrequently: true }); g.drawImage(c, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data, skin = new Uint8Array(w * h); s.width = 0;
  for (let i = 0; i < skin.length; i++) { const r = d[i * 4], v = d[i * 4 + 1], b = d[i * 4 + 2], cb = 128 - 0.169 * r - 0.331 * v + 0.5 * b, cr = 128 + 0.5 * r - 0.419 * v - 0.081 * b; skin[i] = r > 55 && cb > 72 && cb < 124 && cr > 139 && cr < 182 && r > b + 14 && r >= v ? 1 : 0; }
  const seen = new Uint8Array(w * h), found = []; for (let i = 0; i < skin.length; i++) { const x0 = i % w, y0 = (i / w) | 0; if (!skin[i] || seen[i] || (x0 > 1 && x0 < w - 2 && y0 > 1 && y0 < h - 2)) continue; const l = [i]; seen[i] = 1; for (let q = 0; q < l.length; q++) { const j = l[q], x = j % w; for (const n of [x ? j - 1 : -1, x < w - 1 ? j + 1 : -1, j - w, j + w]) if (n >= 0 && n < skin.length && skin[n] && !seen[n]) { seen[n] = 1; l.push(n); } } found.push(l); }
  const G = c.getContext("2d", { willReadFrequently: true }); let n = 0;
  for (const l of found) { const part = l.length / (w * h); if (part < 0.0015 || part > 0.09) continue; let x0 = w, y0 = h, x1 = 0, y1 = 0; const lo = new Map(), up = new Map(); for (const j of l) { const x = j % w, y = (j / w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); lo.set(y, Math.min(lo.get(y) ?? w, x)); up.set(y, Math.max(up.get(y) ?? 0, x)); } if (l.length / ((x1 - x0 + 1) * (y1 - y0 + 1)) < 0.4 || (x1 - x0 > w * 0.6 && y1 - y0 > h * 0.3)) continue;
    const near = [[], [], []]; for (let y = Math.max(0, y0 - 9); y < Math.min(h, y1 + 10); y++) for (let x = Math.max(0, x0 - 9); x < Math.min(w, x1 + 10); x++) { const j = y * w + x; if (skin[j] || (x > x0 - 3 && x < x1 + 3 && y > y0 - 3 && y < y1 + 3)) continue; for (let q = 0; q < 3; q++) near[q].push(d[j * 4 + q]); } if (near[0].length < 20) continue; G.fillStyle = `rgb(${near.map((v) => v.sort((a, b) => a - b)[Math.floor(v.length * 0.7)]).join()})`; const pad = 5; for (const [y, a] of lo) { const b = up.get(y), left = a < 3 ? 0 : a - pad, right = b > w - 4 ? w : b + pad; G.fillRect(Math.floor(left / k), Math.floor((y - (y < 3 ? 9 : pad)) / k), Math.ceil((right - left) / k), Math.ceil((2 * pad + 1 + (y > h - 4 ? 9 : 0)) / k)); } n++; }
  return n;
}
