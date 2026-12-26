// Exact outlines for the magic eraser: who goes, what they hold, and what has to stay. All of it on this device.
import { think, thingAt } from "./brain.js";
import { around, folk, grown } from "./wipe.js";
import { canvas, clamp, shrink } from "./use.js";

const data = (c) => c.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data;
const part = (c, x, y, w, h, W = w, H = h) => { const o = canvas(W, H), g = o.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; g.drawImage(c, x, y, w, h, 0, 0, o.width, o.height); return o; };
const area = (b) => (b[2] - b[0]) * (b[3] - b[1]), meet = (a, b) => Math.min(a[2], b[2]) > Math.max(a[0], b[0]) && Math.min(a[3], b[3]) > Math.max(a[1], b[1]);
const middle = (b) => [(b[0] + b[2]) / 2, b[1] + (b[3] - b[1]) * 0.42];

const drawn = (on, w, h) => { const c = canvas(w, h), g = c.getContext("2d"), z = g.createImageData(w, h); for (let i = 0; i < on.length; i++) z.data[i * 4 + 3] = on[i] * 255; g.putImageData(z, 0, 0); return c; };
/** The mean of every place and its neighbors, r to each side. */
function mean(a, w, h, r) {
  const t = new Float32Array(a.length), o = new Float32Array(a.length);
  for (let y = 0; y < h; y++) { let s = 0, n = 0; const q = y * w; for (let x = 0; x < Math.min(r, w); x++) { s += a[q + x]; n++; } for (let x = 0; x < w; x++) { if (x + r < w) { s += a[q + x + r]; n++; } if (x - r - 1 >= 0) { s -= a[q + x - r - 1]; n--; } t[q + x] = s / n; } }
  for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let y = 0; y < Math.min(r, h); y++) { s += t[y * w + x]; n++; } for (let y = 0; y < h; y++) { if (y + r < h) { s += t[(y + r) * w + x]; n++; } if (y - r - 1 >= 0) { s -= t[(y - r - 1) * w + x]; n--; } o[y * w + x] = s / n; } }
  return o;
}
/** An outline that is a dot or two off, set right by the colors on both sides of it. The color of the edge is cleaned of what was behind. → a canvas with only the thing */
function clean(photo, on, t) {
  const w = photo.width, h = photo.height, n = w * h, p = data(photo), r = Math.max(1, Math.round(t)), m = mean(on, w, h, r), R = r * 3 + 2, sure = new Float32Array(n), not = new Float32Array(n); for (let i = 0; i < n; i++) { sure[i] = m[i] > 0.98 ? 1 : 0; not[i] = m[i] < 0.02 ? 1 : 0; }
  const a = mean(sure, w, h, R), b = mean(not, w, h, R), A = [], B = []; for (let c = 0; c < 3; c++) { const u = new Float32Array(n), v = new Float32Array(n); for (let i = 0; i < n; i++) { u[i] = p[i * 4 + c] * sure[i]; v[i] = p[i * 4 + c] * not[i]; } A.push(mean(u, w, h, R)); B.push(mean(v, w, h, R)); }
  const soft = mean(on, w, h, 1), out = canvas(w, h), g = out.getContext("2d"), z = g.createImageData(w, h), d = z.data;
  for (let i = 0; i < n; i++) {
    let v = sure[i] ? 1 : not[i] ? 0 : soft[i]; const j = i * 4; let cr = p[j], cg = p[j + 1], cb = p[j + 2];
    if (!sure[i] && !not[i] && a[i] > 0.01) {
      const ar = A[0][i] / a[i], ag = A[1][i] / a[i], ab = A[2][i] / a[i];
      if (b[i] > 0.01) { const br = B[0][i] / b[i], bg = B[1][i] / b[i], bb = B[2][i] / b[i], x = ar - br, y = ag - bg, q = ab - bb, len = x * x + y * y + q * q, s = clamp(((cr - br) * x + (cg - bg) * y + (cb - bb) * q) / Math.max(1, len), 0, 1), t = ((cr - br) * x + (cg - bg) * y + (cb - bb) * q) / Math.max(1, len), odd = Math.hypot(cr - br - x * t, cg - bg - y * t, cb - bb - q * t) + Math.max(0, t - 1, -t) * Math.sqrt(len), f = clamp((len - 300) / 2500, 0, 0.75) * clamp(1.6 - odd / 22, 0, 1); v = v * (1 - f) + s * f; }
      v = clamp((v - 0.2) / 0.65, 0, 1); const k = 1 - v; cr = cr * v + ar * k; cg = cg * v + ag * k; cb = cb * v + ab * k;
    }
    d[j] = cr; d[j + 1] = cg; d[j + 2] = cb; d[j + 3] = v * 255;
  }
  g.putImageData(z, 0, 0); return out;
}
const solid = (c, w = c.width, h = c.height) => { const d = data(w === c.width && h === c.height ? c : part(c, 0, 0, c.width, c.height, w, h)), o = new Float32Array(w * h); for (let i = 0; i < o.length; i++) o[i] = d[i * 4 + 3] > 127 ? 1 : 0; return o; };
/** For somebody who stays: far from the first outline an answer has to be very sure, inside it a little less. near: 0 to 1 */
const certain = (m, near, w, h) => { const s = data(part(m, 0, 0, m.width, m.height, w, h)), o = new Float32Array(w * h); for (let i = 0; i < o.length; i++) { const v = near[i], a = s[i * 4 + 3]; o[i] = v > 0.15 && a > (v > 0.5 ? 127 - (v - 0.5) * 60 : 127 + (0.5 - v) * 340) ? 1 : 0; } return o; };
/** Places well inside an outline and far from each other. → [[x, y]] from 0 to 1 */
function spots(on, w, h, most, off) {
  const f = new Float32Array(w * h); let top = 0; for (let r = 1; r < Math.min(w, h) / 3; r = Math.ceil(r * 1.5)) { const m = mean(on, w, h, r); let any = false; for (let i = 0; i < f.length; i++) if (on[i] && m[i] > 0.985) { f[i] = r; any = true; top = r; } if (!any) break; }
  if (!top) return []; const l = [], far = Math.max(w, h); for (let k = 0; k < most; k++) { let best = 0, at = -1; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const v = f[y * w + x]; if (v < Math.max(1, top * 0.2) || off?.[y * w + x]) continue; let near = far; for (const q of l) near = Math.min(near, Math.hypot(q[0] - x, q[1] - y)); const s = (l.length ? near : far) * (0.35 + 0.65 * (v / top)); if (s > best && (!l.length || near > far * 0.14)) { best = s; at = y * w + x; } } if (at < 0) break; l.push([at % w, Math.floor(at / w)]); }
  return l.map(([x, y]) => [(x + 0.5) / w, (y + 0.5) / h]);
}
/** Crumbs far from the main piece are mistakes. gap: how far a piece may be and still belong. */
function joined(on, w, h, gap) {
  const fat = gap ? mean(on, w, h, gap) : on, id = new Int32Array(on.length), sizes = [0], q = new Int32Array(on.length); for (let s = 0; s < on.length; s++) { if (fat[s] < 0.001 || id[s]) continue; const n = sizes.length; let a = 0, b = 0, c = 0; q[b++] = s; id[s] = n; while (a < b) { const i = q[a++], x = i % w; if (on[i]) c++; for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < on.length && fat[j] >= 0.001 && !id[j]) { id[j] = n; q[b++] = j; } } sizes.push(c); }
  const top = Math.max(...sizes); return on.map((v, i) => (v && sizes[id[i]] > top * 0.3 ? 1 : 0));
}
/** Small holes inside a piece are mistakes too, and so are thin cuts at its edge. */
function filled(on, w, h, r) {
  const fat = mean(on, w, h, r).map((v) => (v > 0.001 ? 0 : 1)), back = mean(fat, w, h, r), o = on.map((v, i) => (v || back[i] < 0.001 ? 1 : 0)), n = o.length, seen = new Uint8Array(n), q = new Int32Array(n), all = o.reduce((a, v) => a + v, 0);
  for (let s = 0; s < n; s++) { if (o[s] || seen[s]) continue; let a = 0, b = 0, edge = false; q[b++] = s; seen[s] = 1; while (a < b) { const i = q[a++], x = i % w; if (x === 0 || x === w - 1 || i < w || i >= n - w) edge = true; for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !o[j] && !seen[j]) { seen[j] = 1; q[b++] = j; } } if (!edge && b < all * 0.004) for (let i = 0; i < b; i++) o[q[i]] = 1; }
  return o;
}
/** What somebody carries: bags, umbrellas, balls, bottles, phones and the like, by their numbers in the finder's list. */
const HELD = new Set([24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 63, 64, 65, 66, 67, 73, 76, 77, 78, 79]);
async function held(img, b, rough, step, signal) {
  const W = img.width, H = img.height, S = 640, w = (b[2] - b[0]) * W, h = (b[3] - b[1]) * H, x = b[0] * W, y = b[1] * H, all = [], side = w * 1.2, on = solid(rough), touches = (z) => { const a = Math.max(0, Math.floor((z[0] - 0.006) * rough.width)), c = Math.max(0, Math.floor((z[1] - 0.006) * rough.height)), e = Math.min(rough.width, (z[2] + 0.006) * rough.width), f = Math.min(rough.height, (z[3] + 0.006) * rough.height); let n = 0; for (let j = c; j < f; j++) for (let i = a; i < e; i++) n += on[j * rough.width + i]; return n > (e - a) * (f - c) * 0.03; };
  const views = [[x - w * 0.15, y - h * 0.06, w * 1.3, h * 1.12]]; if (h > w * 1.4) views.push([x + w / 2 - side / 2, y - h * 0.05, side, side]);
  for (const v of views) {
    const X = clamp(v[0], 0, W - 2), Y = clamp(v[1], 0, H - 2), vw = Math.min(W - X, v[2]), vh = Math.min(H - Y, v[3]), p = data(part(img, X, Y, vw, vh, S, S)), n = S * S, f = new Float32Array(n * 3); for (let c = 0; c < 3; c++) for (let j = 0; j < n; j++) f[c * n + j] = p[j * 4 + c] / 255;
    const r = await think("folk", { "*": ["float32", f, [1, 3, S, S]] }, step, signal), t = r.logits, o = r.pred_boxes.data, kinds = t.dims[2];
    for (let q = 0; q < t.dims[1]; q++) { let s = 0; for (const k of HELD) s = Math.max(s, 1 / (1 + Math.exp(-t.data[q * kinds + k]))); if (s < 0.26) continue; const [cx, cy, a, e] = o.slice(q * 4, q * 4 + 4), z = [(X + (cx - a / 2) * vw) / W, (Y + (cy - e / 2) * vh) / H, (X + (cx + a / 2) * vw) / W, (Y + (cy + e / 2) * vh) / H], [mx, my] = [(z[0] + z[2]) / 2, (z[1] + z[3]) / 2]; if (area(z) < area(b) * 0.4 && mx > b[0] - 0.01 && mx < b[2] + 0.01 && my > b[1] && my < b[1] + (b[3] - b[1]) * 0.66 && touches(z)) all.push(z); }
  }
  return all;
}
const crowds = new WeakMap();
/** The same photo after an erase: the ones still there are known already. */
export function stillThere(from, to, gone) { const l = crowds.get(from); if (l) { const r = l.filter((b) => !gone.some((o) => o && sameOne(o, b))); r.quick = l.quick; crowds.set(to, r); } }
export const sameOne = (a, b) => a === b || a.every((v, i) => Math.abs(v - b[i]) < 0.02);
/** Everybody in this photo, looked up once. */
export async function crowd(img, step, signal, quick = false) { let l = crowds.get(img); if (!l || (l.quick && !quick)) { l = await folk(img, step, signal, quick); l.quick = quick; crowds.set(img, l); } return l; }

/** The thing in this outline once more, from close by. rough: a canvas over the whole photo. → { c, x, y } a piece of the photo's size, or null */
async function closer(img, rough, [x0, y0, x1, y1], ask, step, signal) {
  const W = img.width, H = img.height, x = Math.floor(clamp(x0, 0, W - 8)), y = Math.floor(clamp(y0, 0, H - 8)), w = Math.ceil(Math.min(W, x1)) - x, h = Math.ceil(Math.min(H, y1)) - y, photo = part(img, x, y, w, h), k = rough.width / W, like = part(rough, x * k, y * k, w * k, h * k, w, h), z = Math.min(1, 340 / Math.max(w, h)), sw = Math.max(8, Math.round(w * z)), sh = Math.max(8, Math.round(h * z)), was = solid(like, sw, sh);
  const { yes, no = [], box, stay } = ask(was, sw, sh, (v) => [(v[0] * W - x) / w, (v[1] * H - y) / h]); if (!yes.length) return null;
  const wide = mean(was, sw, sh, Math.max(1, Math.round(Math.max(sw, sh) * 0.045))), got = [await thingAt(photo, { box, yes: yes.flat(), no, like }, step, signal)], on = stay ? certain(got[0], wide, sw, sh) : solid(got[0], sw, sh); let same = 0, one = 0; for (let i = 0; i < on.length; i++) { if (on[i] && was[i]) same++; if (on[i] || was[i]) one++; } if (same / Math.max(1, one) < 0.55) return null;
  // parts of it with another color, a hand at the end of a sleeve, are asked for one by one
  for (let n = 0; n < 5; n++) { const left = was.map((v, i) => (v && !on[i] ? 1 : 0)), [q] = spots(left, sw, sh, 1); if (!q) break; const m = await thingAt(photo, { yes: q, like: drawn(left, sw, sh) }, step, signal), s = solid(m, sw, sh); let a = 0, inn = 0; for (let i = 0; i < s.length; i++) if (s[i]) { a++; if (wide[i] > 0.12 && (!box || ((i % sw) / sw > box[0] - 0.01 && (i % sw) / sw < box[2] + 0.01))) inn++; } const good = a && inn / a > (box ? 0.85 : 0.6) && a < was.reduce((v, i) => v + i, 0) * 0.6; if (good) got.push(m); const gap = mean(left, sw, sh, 1); for (let i = 0; i < on.length; i++) if (good ? s[i] : gap[i] && Math.hypot((i % sw) / sw - q[0], Math.floor(i / sw) / sh - q[1]) < 0.12) on[i] = 1; }
  const all = new Float32Array(w * h), near = stay && Float32Array.from({ length: w * h }, ((d) => (_, i) => d[i * 4 + 3] / 255)(data(part(drawn(wide, sw, sh), 0, 0, sw, sh, w, h)))); for (const [n, m] of got.entries()) {
    const s = near && !n ? certain(m, near, w, h) : solid(m, w, h); for (let i = 0; i < all.length; i++) if (s[i]) all[i] = 1; }
  const calm = mean(all, w, h, Math.max(1, Math.round(Math.max(w, h) / (stay ? 170 : 260)))).map((v) => (v > 0.5 ? 1 : 0)); const mine = joined(calm, w, h, Math.max(1, Math.round(Math.max(w, h) / (stay ? 60 : 110)))); return { c: clean(photo, stay ? filled(mine, w, h, Math.max(1, Math.round(Math.max(w, h) / 200))) : mine, Math.max(1.5, Math.max(w, h) / 200)), x, y };
}
const bounds = (m, W) => { const b = around(m); return b && b.map((v) => (v * W) / m.width); };
const wider = (b, p, least, W, H) => { const w = Math.max(least, (b[2] - b[0]) * (1 + p * 2)), h = Math.max(least, (b[3] - b[1]) * (1 + p * 2)), x = clamp((b[0] + b[2]) / 2 - w / 2, 0, Math.max(0, W - w)), y = clamp((b[1] + b[3]) / 2 - h / 2, 0, Math.max(0, H - h)); return [x, y, Math.min(W, x + w), Math.min(H, y + h)]; };
const ROOM = 1500, sized = (W, H) => { const k = Math.min(1, ROOM / Math.max(W, H)); return canvas(W * k, H * k); };

/** One person. going: everybody who goes. → { m, box, keep: [{ who, c, x, y }] }, keep = pieces of the people who stay, laid back on top afterwards */
export async function person(img, b, going, people, step, signal) {
  const W = img.width, H = img.height, tall = (b[3] - b[1]) * H, others = people.filter((c) => c !== b && meet(b, c) && area(c) > area(b) * 0.15).slice(0, 4), m = sized(W, H), g = m.getContext("2d"), k = m.width / W; g.imageSmoothingQuality = "high";
  let rough = tall > 70 && b[3] - b[1] > 0.05 ? await thingAt(img, { box: b, yes: middle(b), no: others.map(middle) }, step, signal) : null; const big = tall > 160 && b[3] - b[1] > 0.22; let z = rough && bounds(rough, W);
  if (!z || area(z) > area(b) * W * H * 2.2) { g.beginPath(); g.roundRect(b[0] * m.width - 2, b[1] * m.height - 2, (b[2] - b[0]) * m.width + 4, (b[3] - b[1]) * m.height + 4, Math.min(b[2] - b[0], b[3] - b[1]) * m.width * 0.3); g.fill(); return { m, box: [b[0] * W - 3, b[1] * H - 3, b[2] * W + 3, b[3] * H + 3], keep: [] }; }
  let tight = null; if (big) tight = await closer(img, rough, wider(b.map((v, i) => v * (i % 2 ? H : W)), 0.1, 64, W, H), (was, w, h, to) => ({ box: [...to(b), ...to(b.slice(2))], yes: [to(middle(b))], no: others.map(middle).map(to).filter((q) => q.every((v) => v > 0.02 && v < 0.98)) }), step, signal);
  const both = part(rough, 0, 0, rough.width, rough.height); if (tight) { const c = canvas(W, H); c.getContext("2d").drawImage(tight.c, tight.x, tight.y); rough = shrink(c, ROOM); c.width = 0; both.getContext("2d").drawImage(rough, 0, 0, both.width, both.height); }
  // a raised hand the closer look lost: taken from the first look, but only up there and never close to somebody who stays
  const pure = rough; if (tight) { const w = rough.width, h = rough.height, on = solid(both, w, h), off = new Float32Array(w * h); for (const c of others) if (!going.includes(c)) { const l = mean(solid(await outline(img, c, step, signal), w, h), w, h, Math.round(w * 0.03)); for (let i = 0; i < off.length; i++) if (l[i] > 0.001) off[i] = 1; } const y0 = b[1] * h, y1 = (b[1] + (b[3] - b[1]) * 0.5) * h, x0 = b[0] * w, x1 = b[2] * w, c = canvas(w, h), q = c.getContext("2d"); q.drawImage(rough, 0, 0); q.drawImage(drawn(on.map((v, i) => (v && !off[i] && i % w >= x0 && i % w <= x1 && i / w >= y0 && i / w <= y1 ? 1 : 0)), w, h), 0, 0); rough = c; }
  if (big) for (const o of await held(img, b, both, step, signal)) { const p = 0.004, c = canvas(rough.width, rough.height), q = c.getContext("2d"); if (area(o) > area(b) * 0.1) q.drawImage(await thingAt(img, { box: o, yes: [(o[0] + o[2]) / 2, (o[1] + o[3]) / 2], no: [] }, step, signal), 0, 0, c.width, c.height); else q.fillRect((o[0] - p) * c.width, (o[1] - p) * c.height, (o[2] - o[0] + p * 2) * c.width, (o[3] - o[1] + p * 2) * c.height); q.globalCompositeOperation = "destination-over"; q.drawImage(rough, 0, 0); rough = c; }
  const { m: full } = grown(rough, m.width, m.height, Math.max(2, Math.max(m.width, m.height) / (tight ? 280 : 170))); g.drawImage(full, 0, 0);
  const keep = []; for (const who of others) if (!going.includes(who)) { const r = await stays(img, m, pure, who, b, step, signal); if (r) keep.push({ who, rough: whole.get(img).get(who), ...r }); }
  if (big) keep.push(...await beside(img, m, b, keep, step, signal));
  // nothing of the ones who stay is marked
  g.globalCompositeOperation = "destination-out"; for (const o of keep) g.drawImage(o.c, o.x * k, o.y * k, o.c.width * k, o.c.height * k); g.globalCompositeOperation = "source-over"; return { m, box: bounds(m, W) || b.map((v, i) => v * (i % 2 ? H : W)), keep };
}
/** Small things on the ground that touch the marked place, a shoe or a bag: they stay, and the filler must not smear them. */
export const THING = [9, 9, 9, 9];
async function beside(img, m, b, keep, step, signal) {
  const W = img.width, H = img.height, S = 480, z = S / Math.max(W, H), w = Math.round(W * z), h = Math.round(H * z), c = canvas(w, h), g = c.getContext("2d"); g.drawImage(m, 0, 0, w, h); const on = solid(c); for (const o of keep) g.drawImage(o.rough || o.c, 0, 0, w, h); const busy = mean(solid(c), w, h, 1), near = mean(on, w, h, 4), p = data(part(img, 0, 0, W, H, w, h)), wide = 26, free = busy.map((v) => (v > 0.001 ? 0 : 1)), sum = mean(free, w, h, wide), tone = [0, 1, 2].map((k) => mean(free.map((v, i) => v * p[i * 4 + k]), w, h, wide)), low = (b[1] + (b[3] - b[1]) * 0.6) * h, odd = new Float32Array(w * h);
  for (let i = 0; i < odd.length; i++) if (free[i] && near[i] > 0.001 && i / w > low && sum[i] > 0.05 && Math.hypot(...tone.map((t, k) => t[i] / sum[i] - p[i * 4 + k])) > 95) odd[i] = 1;
  const l = [], left = mean(odd, w, h, 2); for (let n = 0; n < 3; n++) {
    let at = -1, best = 0.3; for (let i = 0; i < left.length; i++) if (odd[i] && left[i] > best) { best = left[i]; at = i; } if (at < 0) break; const X = at % w, Y = Math.floor(at / w); for (let i = 0; i < left.length; i++) if (Math.hypot((i % w) - X, Math.floor(i / w) - Y) < 22) left[i] = 0;
    const s = Math.max(160, Math.max(W, H) * 0.17), x = Math.round(clamp(X / z - s / 2, 0, Math.max(0, W - s))), y = Math.round(clamp(Y / z - s / 2, 0, Math.max(0, H - s))), a = Math.round(Math.min(s, W)), e = Math.round(Math.min(s, H)), photo = part(img, x, y, a, e), got = solid(await thingAt(photo, { yes: [(X / z - x) / a, (Y / z - y) / e] }, step, signal), a, e), k = m.width / W, his = solid(part(m, x * k, y * k, a * k, e * k, a, e)); let all = 0, both = 0; for (let i = 0; i < got.length; i++) if (got[i]) { all++; both += his[i]; }
    if (!all || all > a * e * 0.3 || both > all * 0.35) continue; const o = clean(photo, filled(got, a, e, 1), 1.5), big = canvas(W, H); big.getContext("2d").drawImage(o, x, y); l.push({ who: THING, c: o, x, y, rough: shrink(big, 640) }); big.width = 0;
  }
  return l;
}
const whole = new WeakMap();
async function outline(img, who, step, signal) { let mine = whole.get(img); if (!mine) whole.set(img, (mine = new Map())); let r = mine.get(who); if (!r) { r = await thingAt(img, { yes: middle(who) }, step, signal); mine.set(who, r); } return r; }
/** The piece of somebody who stays that is close to what goes. */
async function stays(img, m, goes, who, b, step, signal) {
  const rough = await outline(img, who, step, signal), W = img.width, H = img.height, S = 320, z = S / Math.max(W, H), w = Math.round(W * z), h = Math.round(H * z), one = solid(part(m, 0, 0, m.width, m.height, w, h)), two = solid(part(rough, 0, 0, rough.width, rough.height, w, h)), a = mean(one, w, h, 6), e = mean(two, w, h, 6); let x0 = w, y0 = h, x1 = -1, y1 = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (a[y * w + x] > 0.001 && e[y * w + x] > 0.001) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (x1 < 0) return null;
  const f = part(goes, 0, 0, goes.width, goes.height); return closer(img, rough, wider([x0 / z, y0 / z, (x1 + 1) / z, (y1 + 1) / z], 0.22, Math.max(W, H) * 0.12, W, H), (was, sw, sh, to) => { const [p0, p1] = [to([0, 0]), to([1, 1])], c = canvas(sw, sh), g = c.getContext("2d"); g.drawImage(f, p0[0] * sw, p0[1] * sh, (p1[0] - p0[0]) * sw, (p1[1] - p0[1]) * sh); const his = solid(c), only = his.map((v, i) => (v && !was[i] ? 1 : 0)), mine = was.map((v, i) => (v && !his[i] ? 1 : 0)); return { yes: spots(mine, sw, sh, 5), no: spots(only, sw, sh, 4), stay: true }; }, step, signal);
}
/** Whatever is under one tap. A person comes whole and with what they hold. */
export async function tapped(img, at, step, signal) {
  const W = img.width, H = img.height, people = await crowd(img, step, signal, true).catch((e) => { if (signal?.aborted) throw e; return []; }), under = people.filter((b) => at[0] > b[0] && at[0] < b[2] && at[1] > b[1] && at[1] < b[3]), rough = await thingAt(img, { yes: at, tap: true }, step, signal), z = bounds(rough, W); if (!z) return null;
  // the person whose frame fits the outline best, if there is one
  let who = null, top = 0.45; for (const b of under) { const f = b.map((v, i) => v * (i % 2 ? H : W)), w = Math.min(f[2], z[2]) - Math.max(f[0], z[0]), h = Math.min(f[3], z[3]) - Math.max(f[1], z[1]), s = w > 0 && h > 0 ? (w * h) / (area(f) + area(z) - w * h) : 0; if (s > top) { top = s; who = b; } } if (who) return { ...(await person(img, who, [who], people, step, signal)), who };
  const share = area(z) / (W * H), near = share < 0.4 ? await closer(img, rough, wider(z, 0.2, Math.max(W, H) * 0.06, W, H), (was, w, h, to) => ({ yes: [to(at)] }), step, signal) : null; let t = rough; if (near) { const c = canvas(W, H); c.getContext("2d").drawImage(near.c, near.x, near.y); t = shrink(c, ROOM); c.width = 0; }
  const s = sized(W, H), { m, box } = grown(t, s.width, s.height, Math.max(4, Math.max(s.width, s.height) / (near ? 280 : 170))); return box && { m, box: box.map((v) => (v * W) / m.width), keep: [] };
}
