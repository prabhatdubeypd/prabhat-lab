// Turns a person's own letters into a way of writing: from a printed sheet that was filled in, or from a finger on the screen.
import { canvas } from "./use.js";
export const LETTERS = [..."abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,?!'\"-:;()/&+=@%₹"];
/* one box: 100 high, 100 wide. BASE is the line the letters stand on. */
export const BOX = 100, BASE = 70, MID = 40;
const COLS = 8, PW = 595, PH = 842, M = 34, GX = 44, GY = 92, CW = (PW - 2 * GX) / COLS, CH = 67, LAB = 11, BW = Math.min(CW - 6, CH - LAB - 3);
const place = (i) => { const c = i % COLS, r = Math.floor(i / COLS); return [GX + c * CW + (CW - BW) / 2, GY + r * CH + LAB]; };

/** The sheet to print. Black squares in the corners show where it is in the photo. */
export async function printSheet() {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib"), d = await PDFDocument.create(), p = d.addPage([PW, PH]), f = await d.embedFont(StandardFonts.Helvetica), k = rgb(0, 0, 0), pale = rgb(0.8, 0.86, 0.92), y = (v) => PH - v;
  for (const [a, b] of [[M, M], [PW - M, M], [M, PH - M], [PW - M, PH - M]]) p.drawRectangle({ x: a - 9, y: y(b + 9), width: 18, height: 18, color: k }); p.drawRectangle({ x: M + 22, y: y(M + 5), width: 10, height: 10, color: k });
  p.drawText("Write each letter in its box with a dark pen, standing on the lower line.", { x: 84, y: y(38), size: 11, font: f, color: rgb(0.25, 0.25, 0.25) }); p.drawText("Then take a photo from above in good light, with all four black squares in it.", { x: 84, y: y(54), size: 11, font: f, color: rgb(0.25, 0.25, 0.25) });
  LETTERS.forEach((ch, i) => { const [a, b] = place(i); try { p.drawText(ch === "₹" ? "Rs sign" : ch, { x: a, y: y(b - 3), size: 8, font: f, color: rgb(0.45, 0.45, 0.45) }); } catch { /* not in this font */ } p.drawRectangle({ x: a, y: y(b + BW), width: BW, height: BW, borderColor: pale, borderWidth: 0.8 }); for (const l of [BASE, MID]) p.drawLine({ start: { x: a, y: y(b + (BW * l) / BOX) }, end: { x: a + BW, y: y(b + (BW * l) / BOX) }, thickness: l === BASE ? 0.8 : 0.4, color: pale }); });
  return new Blob([await d.save()], { type: "application/pdf" });
}

/** ink: 0..255 for each point of an n × n box → { src, w, top, h } in units of the box, or null when it is empty */
function letter(ink, n) {
  let x0 = n, x1 = -1, y0 = n, y1 = -1, sum = 0; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (ink[y * n + x] > 90) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); sum++; }
  if (sum < n * n * 0.0012) return null; x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); x1 = Math.min(n - 1, x1 + 1); y1 = Math.min(n - 1, y1 + 1);
  const w = x1 - x0 + 1, h = y1 - y0 + 1, c = canvas(w, h), g = c.getContext("2d"), d = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d.data[(y * w + x) * 4 + 3] = ink[(y + y0) * n + x + x0]; g.putImageData(d, 0, 0); const k = BOX / n; return { src: c.toDataURL("image/png"), w: w * k, h: h * k, top: y0 * k };
}
/** Takes out specks that are not joined to the main strokes and touch the edge of the box. */
function tidy(ink, n) {
  const seen = new Uint8Array(n * n), st = []; for (let s = 0; s < n * n; s++) { if (seen[s] || ink[s] < 60) continue; const got = [s]; let edge = false; seen[s] = 1; st.push(s); while (st.length) { const p = st.pop(), x = p % n, y = (p / n) | 0; if (x < 2 || y < 2 || x > n - 3 || y > n - 3) edge = true; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b, q = Y * n + X; if (X >= 0 && Y >= 0 && X < n && Y < n && !seen[q] && ink[q] >= 60) { seen[q] = 1; got.push(q); st.push(q); } } } if (got.length < n * n * 0.0008 || (edge && got.length < n * n * 0.012)) for (const p of got) ink[p] = 0; } return ink;
}

/* ---- the photo ---- */
function solve(A, b) { const n = b.length; for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]]; for (let r = i + 1; r < n; r++) { const f = A[r][i] / A[i][i]; for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]; b[r] -= f * b[i]; } } const x = Array(n); for (let i = n - 1; i >= 0; i--) x[i] = (b[i] - A[i].reduce((s, v, c) => (c > i ? s + v * x[c] : s), 0)) / A[i][i]; return x; }
/** page point → photo point */
function warp(from, to) { const A = [], b = []; from.forEach(([x, y], i) => { const [u, v] = to[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(u, v); }); const h = solve(A, b); return (x, y) => { const w = h[6] * x + h[7] * y + 1; return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]; }; }
/** The four black squares. */
function corners(g, w, h) {
  // darker than the paper around it, whatever the light is
  const sum = new Float64Array((w + 1) * (h + 1)); for (let y = 0; y < h; y++) { let r = 0; for (let x = 0; x < w; x++) { r += g[y * w + x]; sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + r; } }
  const R = Math.round(Math.max(w, h) / 14), dark = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = Math.max(0, x - R), b = Math.max(0, y - R), c = Math.min(w, x + R), d = Math.min(h, y + R), m = (sum[d * (w + 1) + c] - sum[b * (w + 1) + c] - sum[d * (w + 1) + a] + sum[b * (w + 1) + a]) / ((c - a) * (d - b)); dark[y * w + x] = g[y * w + x] < m * 0.66 ? 1 : 0; }
  const out = [], st = []; for (let s = 0; s < w * h; s++) { if (dark[s] !== 1) continue; dark[s] = 2; st.push(s); let n = 0, sx = 0, sy = 0, x0 = w, x1 = 0, y0 = h, y1 = 0; while (st.length) { const p = st.pop(), x = p % w, y = (p / w) | 0; n++; sx += x; sy += y; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); if (x && dark[p - 1] === 1) { dark[p - 1] = 2; st.push(p - 1); } if (x < w - 1 && dark[p + 1] === 1) { dark[p + 1] = 2; st.push(p + 1); } if (y && dark[p - w] === 1) { dark[p - w] = 2; st.push(p - w); } if (y < h - 1 && dark[p + w] === 1) { dark[p + w] = 2; st.push(p + w); } } const a = x1 - x0 + 1, b = y1 - y0 + 1, side = Math.sqrt(n); if (a / b > 0.5 && a / b < 2 && n / (a * b) > 0.55 && side > Math.max(w, h) * 0.009 && side < Math.max(w, h) * 0.07) out.push({ x: sx / n, y: sy / n, side }); }
  // the squares are the biggest solid spots of about the same size: the four that enclose the most
  const l = out.sort((a, b) => b.side - a.side).slice(0, 14); let best = null, most = 0; for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) for (let c = b + 1; c < l.length; c++) for (let d = c + 1; d < l.length; d++) { const q = [l[a], l[b], l[c], l[d]]; if (q[3].side < q[0].side * 0.5) continue; const cx = q.reduce((s, p) => s + p.x, 0) / 4, cy = q.reduce((s, p) => s + p.y, 0) / 4; q.sort((m, n) => Math.atan2(m.y - cy, m.x - cx) - Math.atan2(n.y - cy, n.x - cx)); const area = Math.abs(q.reduce((s, p, i) => { const n = q[(i + 1) % 4]; return s + p.x * n.y - n.x * p.y; }, 0)) / 2; if (area > most) { most = area; best = q; } }
  return best && most > w * h * 0.12 ? best : null;
}
export async function readSheet(img, { step }) {
  const k = Math.min(1, 2600 / Math.max(img.width, img.height)), w = Math.round(img.width * k), h = Math.round(img.height * k), c = canvas(w, h), q = c.getContext("2d", { willReadFrequently: true }); q.imageSmoothingQuality = "high"; q.drawImage(img, 0, 0, w, h); const px = q.getImageData(0, 0, w, h).data, g = new Uint8Array(w * h); for (let i = 0; i < g.length; i++) g[i] = (px[i * 4] * 77 + px[i * 4 + 1] * 150 + px[i * 4 + 2] * 29) >> 8;
  await step(null, "Looking for the black squares…"); const z = Math.max(1, Math.round(Math.max(w, h) / 1100)), sw = Math.floor(w / z), sh = Math.floor(h / z), small = new Uint8Array(sw * sh); for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) { let s = 0; for (let b = 0; b < z; b++) for (let a = 0; a < z; a++) s += g[(y * z + b) * w + x * z + a]; small[y * sw + x] = s / (z * z); }
  const four = corners(small, sw, sh); if (!four) throw new Error("The four black squares were not found. Take the photo from above, in good light, with the whole sheet in it.");
  const at = (x, y) => { const X = Math.max(0, Math.min(w - 1.01, x)), Y = Math.max(0, Math.min(h - 1.01, y)), a = X | 0, b = Y | 0, u = X - a, v = Y - b, i = b * w + a; return (g[i] * (1 - u) + g[i + 1] * u) * (1 - v) + (g[i + w] * (1 - u) + g[i + w + 1] * u) * v; }, page = [[M, M], [PW - M, M], [PW - M, PH - M], [M, PH - M]];
  // the small square beside the first corner says which way is up
  let map = null, low = 1; for (let r = 0; r < 4; r++) { const to = [0, 1, 2, 3].map((i) => { const p = four[(i + r) % 4]; return [(p.x + 0.5) * z, (p.y + 0.5) * z]; }), f = warp(page, to), v = at(...f(M + 27, M)) / Math.max(1, at(...f(M + 27, M + 16))); if (v < low) { low = v; map = f; } }
  if (!map || low > 0.7) throw new Error("This does not look like the Pip Lab sheet. Print the sheet from here and fill it in.");
  const n = 120, out = {}; for (const [i, ch] of LETTERS.entries()) {
    const [a, b] = place(i), v = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) v[y * n + x] = at(...map(a + ((x + 0.5) / n) * BW, b + ((y + 0.5) / n) * BW));
    const paper = Float32Array.from(v).sort()[Math.floor(n * n * 0.8)] || 1, ink = new Uint8ClampedArray(n * n); for (let y = 5; y < n - 5; y++) for (let x = 5; x < n - 5; x++) ink[y * n + x] = ((1 - v[y * n + x] / paper - 0.25) / 0.22) * 255; const l = letter(tidy(ink, n), n); if (l) out[ch] = l; if (i % 16 === 0) await step(i / LETTERS.length, "Cutting out your letters…");
  }
  if (Object.keys(out).length < 5) throw new Error("Almost no letters were found on the sheet. Use a darker pen, and more light."); return out;
}
/** What was drawn on the screen, on a see-through canvas. */
export function drawnLetter(c) { const n = 160, s = canvas(n, n), g = s.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, n, n); const d = g.getImageData(0, 0, n, n).data, ink = new Uint8ClampedArray(n * n); for (let i = 0; i < ink.length; i++) ink[i] = d[i * 4 + 3]; return letter(ink, n); }

/** A pen made of these letters. Letters that are missing are written in the other font. */
export function pen(set, pictures, px, ink, font) {
  const u = (px * 2.1) / BOX, soft = px * 0.05, plain = canvas(4, 4).getContext("2d"); plain.font = font; const own = (c) => (set[c] && pictures[c] ? c : null), width = (t) => { let n = 0; for (const c of t) n += c === " " ? px * 0.42 : own(c) ? set[c].w * u + soft * 1.6 : plain.measureText(c).width; return n; }, whole = (t) => /^[\u0000-\u007f₹\s‘’“”–]*$/.test(t), easy = (t) => t.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/–/g, "-"); // eslint-disable-line no-control-regex
  const dyed = {}; const dye = (c) => (dyed[c] ??= (() => { const p = pictures[c], k = canvas(p.width, p.height), g = k.getContext("2d"); g.drawImage(p, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = ink; g.fillRect(0, 0, k.width, k.height); return k; })());
  return { measureText: (t) => ({ width: whole(t) ? width(easy(t)) : plain.measureText(t).width }), write(g, t, r) { if (!whole(t)) return g.fillText(t, 0, 0); let x = 0; for (const c of easy(t)) { if (own(c)) { const l = set[c], z = 1 + r() * 0.07; g.drawImage(dye(c), x, (l.top - BASE) * u + r() * px * 0.05, l.w * u * z, l.h * u * z); x += l.w * u + soft * (1.6 + r()); } else { g.fillText(c, x, 0); x += plain.measureText(c).width; } } } };
}
