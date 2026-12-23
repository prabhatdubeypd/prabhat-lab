// The drawing behind the photo editor: where the picture sits, its colours, what lies on top, and the frame.
import { canvas } from "./use.js";

export const LIGHT = [["light", "Light"], ["contrast", "Contrast"], ["high", "Highlights"], ["low", "Shadows"], ["sat", "Colour"], ["warm", "Warmth"], ["tint", "Tint"], ["sharp", "Sharpness", 0], ["fade", "Fade", 0], ["dark", "Dark edges", 0], ["grain", "Grain", 0]];
export const FILTERS = [["none", "Original", {}], ["vivid", "Vivid", { contrast: 18, sat: 38, light: 4 }], ["golden", "Golden", { warm: 48, light: 8, sat: 10, fade: 12 }], ["film", "Film", { fade: 38, contrast: 12, sat: -14, warm: 12, grain: 22, lo: [-0.01, 0.015, 0.03] }], ["clean", "Clean", { light: 14, contrast: 8, low: 26, high: -10 }], ["cool", "Cool", { warm: -42, contrast: 10 }], ["teal", "Cinema", { contrast: 20, sat: 6, lo: [-0.05, 0.02, 0.07], hi: [0.06, 0.02, -0.05] }], ["rose", "Rose", { tint: 26, light: 8, fade: 18, sat: -6 }], ["retro", "Retro", { fade: 45, warm: 34, sat: -22, contrast: 8, dark: 26 }], ["mono", "Mono", { sat: -100, contrast: 10 }], ["noir", "Noir", { sat: -100, contrast: 52, dark: 38, grain: 16 }], ["sepia", "Sepia", { sat: -100, fade: 12, lo: [0.05, 0, -0.05], hi: [0.05, 0.01, -0.09] }]];
export const mix = (adj, filter, amount) => { const f = FILTERS.find((x) => x[0] === filter)?.[2] || {}, k = amount / 100, out = { ...adj }; for (const [n, v] of Object.entries(f)) out[n] = Array.isArray(v) ? v.map((x) => x * k) : Math.max(-100, Math.min(100, (adj[n] || 0) + v * k)); return out; };

/** From the photo's own pixels to the pixels of the result. */
export function place(w, h, d, width) {
  const odd = d.turn % 2, rw = odd ? h : w, rh = odd ? w : h, c = d.crop, s = width / (rw * c.w), a = (Math.abs(d.tilt) * Math.PI) / 180, z = Math.max(Math.cos(a) + (rh / rw) * Math.sin(a), Math.cos(a) + (rw / rh) * Math.sin(a));
  const m = new DOMMatrix().scaleSelf(s, s).translateSelf(-c.x * rw, -c.y * rh).translateSelf(rw / 2, rh / 2).rotateSelf(d.tilt).scaleSelf(z * (d.flipX ? -1 : 1), z * (d.flipY ? -1 : 1)).rotateSelf(d.turn * 90).translateSelf(-w / 2, -h / 2);
  return { m, W: Math.max(1, Math.round(width)), H: Math.max(1, Math.round(rh * c.h * s)) };
}
export const natural = (w, h, d) => (d.turn % 2 ? h : w) * d.crop.w;
/** w, h: the photo's size, when what is laid is a smaller mask of it. */
export function lay(img, d, width, w = img.width, h = img.height) { const { m, W, H } = place(w, h, d, width), c = canvas(W, H), g = c.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; g.setTransform(m); g.drawImage(img, 0, 0, w, h); g.setTransform(1, 0, 0, 1, 0, 0); return c; }

export function colour(c, a) {
  const v = (k) => (a[k] || 0) / 100, W = c.width, H = c.height; if (!Object.values(a).some((x) => (Array.isArray(x) ? x.some(Boolean) : x))) return c;
  const out = canvas(W, H), g = out.getContext("2d", { willReadFrequently: true }); g.drawImage(c, 0, 0); const im = g.getImageData(0, 0, W, H), D = im.data, T = [0, 1, 2].map((ch) => { const t = new Float32Array(256); for (let i = 0; i < 256; i++) { let x = (i / 255) * 2 ** v("light"); x = (x - 0.5) * (1 + v("contrast") * (v("contrast") > 0 ? 0.9 : 0.65)) + 0.5; const q = Math.max(0, Math.min(1, x)); x += v("low") * 1.5 * q * (1 - q) ** 3 + v("high") * 1.5 * q ** 3 * (1 - q); x = x * (1 - v("fade") * 0.22) + v("fade") * 0.13; if (ch === 0) x *= 1 + v("warm") * 0.16 + v("tint") * 0.06; if (ch === 1) x *= 1 - v("tint") * 0.1; if (ch === 2) x *= 1 - v("warm") * 0.18 + v("tint") * 0.05; t[i] = x * 255; } return t; });
  const sat = 1 + v("sat"), lo = a.lo?.map((x) => x * 255), hi = a.hi?.map((x) => x * 255), dark = v("dark"), grain = v("grain") * 46, R2 = (W * W + H * H) / 4; let seed = 7;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) { let r = T[0][D[i]], e = T[1][D[i + 1]], b = T[2][D[i + 2]]; const l = r * 0.2126 + e * 0.7152 + b * 0.0722; r = l + (r - l) * sat; e = l + (e - l) * sat; b = l + (b - l) * sat; if (lo || hi) { const q = Math.max(0, Math.min(1, l / 255)), p = 1 - q; r += (lo?.[0] || 0) * p + (hi?.[0] || 0) * q; e += (lo?.[1] || 0) * p + (hi?.[1] || 0) * q; b += (lo?.[2] || 0) * p + (hi?.[2] || 0) * q; } if (dark) { const u = ((x - W / 2) ** 2 + (y - H / 2) ** 2) / R2, k = 1 - dark * 0.85 * u * u ** 0.4; r *= k; e *= k; b *= k; } if (grain) { seed = (seed * 16807) % 2147483647; const n = (seed / 2147483647 - 0.5) * grain; r += n; e += n; b += n; } D[i] = r; D[i + 1] = e; D[i + 2] = b; }
  if (v("sharp") > 0) { const S = new Uint8ClampedArray(D), k = v("sharp") * 0.9, w4 = W * 4; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = (y * W + x) * 4; for (let q = i; q < i + 3; q++) D[q] = S[q] + k * (S[q] * 4 - S[q - 4] - S[q + 4] - S[q - w4] - S[q + w4]) * 0.5; } }
  g.putImageData(im, 0, 0); return out;
}
/* ---- one part, the background, and skin ---- */
const CAN_BLUR = "filter" in CanvasRenderingContext2D.prototype;
/** A blur that also works where the browser has none of its own (iPhone). */
export function soften(c, r) {
  const out = canvas(c.width, c.height), g = out.getContext("2d", { willReadFrequently: true }); if (r < 0.4) { g.drawImage(c, 0, 0); return out; }
  if (CAN_BLUR) { g.filter = `blur(${r}px)`; g.drawImage(c, 0, 0); return out; }
  let a = c; for (let k = Math.max(1, r * 0.9); k > 1; k /= 2) { const s = canvas(a.width / Math.min(2, k), a.height / Math.min(2, k)), q = s.getContext("2d"); q.imageSmoothingQuality = "high"; q.drawImage(a, 0, 0, s.width, s.height); a = s; } g.imageSmoothingQuality = "high"; g.drawImage(a, 0, 0, out.width, out.height); return out;
}
/** Evens out skin. Edges, eyes, hair and lips differ too much from what is around them, so they stay sharp. */
function smooth(c, amount, mask) {
  const W = c.width, H = c.height, b = soften(c, Math.max(1.2, Math.min(W, H) * 0.0075)).getContext("2d", { willReadFrequently: true }).getImageData(0, 0, W, H).data, out = canvas(W, H), g = out.getContext("2d", { willReadFrequently: true }); g.drawImage(c, 0, 0); const im = g.getImageData(0, 0, W, H), D = im.data, M = mask?.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, W, H).data, k = amount / 100;
  for (let i = 0; i < D.length; i += 4) {
    const r = b[i], e = b[i + 1], u = b[i + 2], y = 0.299 * r + 0.587 * e + 0.114 * u, cb = 128 + (u - y) * 0.564, cr = 128 + (r - y) * 0.713, s = Math.max(0, 1 - Math.max(0, Math.abs(cr - 152) - 13) / 7) * Math.max(0, 1 - Math.max(0, Math.abs(cb - 106) - 17) / 8) * Math.min(1, Math.max(0, (y - 38) / 25)); if (s <= 0) continue;
    const far = Math.abs(D[i] - r) + Math.abs(D[i + 1] - e) + Math.abs(D[i + 2] - u), t = k * s * Math.max(0, 1 - Math.max(0, far - 34) / 44) * (M ? M[i + 3] / 255 : 1); D[i] += (r - D[i]) * t; D[i + 1] += (e - D[i + 1]) * t; D[i + 2] += (u - D[i + 2]) * t;
  }
  g.putImageData(im, 0, 0); return out;
}
/** Where one part is, on a picture this wide. Strokes are kept in the photo's own space, so a new crop does not move them. */
export function partMask(p, d, geo, width) {
  const iw = d.img.width, ih = d.img.height, { m, W, H } = place(iw, ih, geo, width), c = canvas(W, H), g = c.getContext("2d");
  if (p.kind !== "paint" && d.mask) { if (p.kind === "back") { g.fillRect(0, 0, W, H); g.globalCompositeOperation = "destination-out"; } g.drawImage(lay(d.mask, geo, width, iw, ih), 0, 0); }
  g.setTransform(m); g.lineCap = g.lineJoin = "round"; for (const s of p.strokes) { g.globalCompositeOperation = s.out ? "destination-out" : "source-over"; g.lineWidth = s.size * iw; g.beginPath(); s.pts.forEach(([x, y], i) => (i ? g.lineTo(x * iw, y * ih) : (g.moveTo(x * iw, y * ih), g.lineTo(x * iw + 0.01, y * ih)))); g.stroke(); }
  return p.strokes.length ? soften(c, W * 0.006) : c;
}
/** Skin, parts and the background, before the light and the filter of the whole photo. */
export function retouch(c, d, geo) {
  const on = d.parts.filter((p) => p.blur || Object.values(p.adj).some(Boolean)); if (!d.skin && !d.behind && !on.length) return c; const W = c.width, H = c.height, who = d.mask ? lay(d.mask, geo, W, d.img.width, d.img.height) : null; let now = c;
  const put = (layer, mask) => { const g = layer.getContext("2d"); g.globalCompositeOperation = "destination-in"; g.drawImage(mask, 0, 0); g.globalCompositeOperation = "source-over"; const o = canvas(W, H), q = o.getContext("2d", { willReadFrequently: true }); q.drawImage(now, 0, 0); q.drawImage(layer, 0, 0); now = o; }, copy = (x) => { const o = canvas(W, H); o.getContext("2d", { willReadFrequently: true }).drawImage(x, 0, 0); return o; };
  if (d.skin) now = smooth(now, d.skin, who);
  for (const p of on) { let l = colour(now, p.adj); if (p.blur) l = soften(l, (p.blur / 100) * W * 0.03); put(l === now ? copy(l) : l, partMask(p, d, geo, W)); }
  if (d.behind && who) { // the subject is taken out first, so its colour does not glow around it
    const r = (d.behind / 100) * Math.max(W, H) * 0.028, hole = copy(now), h = hole.getContext("2d"); h.globalCompositeOperation = "destination-out"; for (let i = 0; i < 8; i++) h.drawImage(who, Math.cos((i / 8) * 6.283) * W * 0.004, Math.sin((i / 8) * 6.283) * W * 0.004); const b = soften(now, r), q = b.getContext("2d"), s = soften(hole, r); q.filter = "none"; for (let i = 0; i < 4; i++) q.drawImage(s, 0, 0); q.globalCompositeOperation = "source-over"; const top = copy(now), t = top.getContext("2d"); t.globalCompositeOperation = "destination-in"; t.drawImage(who, 0, 0); q.drawImage(top, 0, 0); now = b;
  }
  return now;
}
/** Good light and contrast, read from the photo itself. */
export function auto(c) {
  const D = c.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data, H = new Uint32Array(256); let n = 0, s = 0; for (let i = 0; i < D.length; i += 16) { const l = (D[i] * 0.2126 + D[i + 1] * 0.7152 + D[i + 2] * 0.0722) | 0; H[l]++; n++; s += l; }
  const at = (q) => { let k = 0; for (let i = 0; i < 256; i++) { k += H[i]; if (k >= n * q) return i; } return 255; }, a = at(0.01), b = at(0.99), mid = s / n, clip = (x, lo, hi) => Math.round(Math.max(lo, Math.min(hi, x)));
  return { light: clip((118 - mid) * 0.35, -28, 38), contrast: clip((225 - (b - a)) * 0.3, 0, 40), low: clip((95 - at(0.25)) * 0.25, 0, 30), high: clip((205 - at(0.9)) * 0.2, -14, 14), sat: 8 };
}

export const FONTS = { bold: ["Bold", '900 {}px "Inter Tight Variable", "Kalam", sans-serif'], plain: ["Plain", '500 {}px "Inter Variable", "Kalam", sans-serif'], serif: ["Serif", '700 {}px "Fraunces Variable", "Kalam", serif'], fun: ["Fun", '800 {}px "Bricolage Grotesque Variable", "Kalam", sans-serif'], hand: ["Hand", '400 {}px "Kalam", cursive'], pen: ["Pen", '400 {}px "Caveat", "Kalam", cursive'], code: ["Code", '600 {}px "JetBrains Mono Variable", monospace'] };
const HEART = new Path2D("M0 .42C-.62 0-.5-.42-.24-.42-.1-.42 0-.32 0-.22 0-.32.1-.42.24-.42.5-.42.62 0 0 .42Z"), STAR = new Path2D("M0-.5.147-.202.476-.155.238.077.294.405 0 .25-.294.405-.238.077-.476-.155-.147-.202Z"), TALK = new Path2D("M-.38-.36H.38Q.5-.36.5-.24V.12Q.5.24.38.24H-.12L-.3.44V.24H-.38Q-.5.24-.5.12V-.24Q-.5-.36-.38-.36Z");
/** Draws one thing in the middle of its own space and gives back how big it is. */
function shape(g, o, W, paint = true) {
  const s = o.size * W;
  if (o.type === "text") { g.font = (FONTS[o.font] || FONTS.bold)[1].replace("{}", s); const rows = (o.text || " ").split("\n"), w = Math.max(...rows.map((r) => g.measureText(r).width)), h = rows.length * s * 1.16; if (paint) { const pad = s * 0.28; if (o.back === "box") { g.fillStyle = o.color2; g.beginPath(); g.roundRect(-w / 2 - pad, -h / 2 - pad * 0.45, w + pad * 2, h + pad * 0.9, s * 0.24); g.fill(); } g.textBaseline = "middle"; g.textAlign = "center"; g.lineJoin = "round"; if (o.back === "shadow") { g.shadowColor = "#000b"; g.shadowBlur = s * 0.22; g.shadowOffsetY = s * 0.05; } rows.forEach((r, i) => { const y = (i - (rows.length - 1) / 2) * s * 1.16; if (o.back === "line") { g.strokeStyle = o.color2; g.lineWidth = s * 0.17; g.strokeText(r, 0, y); } g.fillStyle = o.color; g.fillText(r, 0, y); }); } return [w, h]; }
  if (o.type === "emoji") { if (paint) { g.font = `${s}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#000"; g.fillText(o.text, 0, s * 0.05); } return [s * 1.15, s * 1.15]; }
  if (o.type === "pic") { const h = (s * o.img.height) / o.img.width; if (paint) { g.imageSmoothingQuality = "high"; g.drawImage(o.img, -s / 2, -h / 2, s, h); } return [s, h]; }
  const flat = o.kind === "arrow" || o.kind === "line", h = flat ? s * 0.36 : s * (o.tall || 1); if (paint) { g.fillStyle = g.strokeStyle = o.color; g.lineWidth = s * 0.055; g.lineCap = g.lineJoin = "round"; g.beginPath(); if (o.kind === "circle") { g.arc(0, 0, s * 0.47, 0, 7); g.stroke(); } else if (o.kind === "square") { g.roundRect(-s * 0.47, -s * 0.47, s * 0.94, s * 0.94, s * 0.05); g.stroke(); } else if (o.kind === "block") g.fillRect(-s / 2, -h / 2, s, h); else if (o.kind === "shade") { const f = g.createLinearGradient(0, -h / 2, 0, h / 2); f.addColorStop(0, `${o.color}00`); f.addColorStop(0.75, o.color); g.fillStyle = f; g.fillRect(-s / 2, -h / 2, s, h); } else if (flat) { g.moveTo(-s * 0.46, 0); g.lineTo(s * 0.46, 0); if (o.kind === "arrow") { g.moveTo(s * 0.28, -s * 0.15); g.lineTo(s * 0.46, 0); g.lineTo(s * 0.28, s * 0.15); } g.stroke(); } else { g.scale(s, s); g.fill({ heart: HEART, star: STAR, talk: TALK }[o.kind]); } } return [s, h];
}
export const reach = (g, o, W) => { g.save(); const r = shape(g, o, W, false); g.restore(); return r; };
export function top(g, items, W, H) {
  for (const o of items) { g.save(); if (o.type === "ink") { g.globalAlpha = o.soft ? 0.42 : 1; g.strokeStyle = o.color; g.lineWidth = o.size * W; g.lineCap = g.lineJoin = "round"; g.beginPath(); o.pts.forEach(([x, y], i) => { if (!i) g.moveTo(x * W, y * H); const n = o.pts[i + 1]; if (n) g.quadraticCurveTo(x * W, y * H, ((x + n[0]) / 2) * W, ((y + n[1]) / 2) * H); else g.lineTo(x * W + 0.01, y * H); }); g.stroke(); } else { g.translate(o.x * W, o.y * H); g.rotate((o.turn * Math.PI) / 180); g.globalAlpha = (o.alpha ?? 100) / 100; shape(g, o, W); } g.restore(); }
}

export function frameBox(W, H, f) { const b = f.kind === "none" ? 0 : Math.min(W, H) * (f.size / 100), low = f.kind === "polaroid" ? b * 3.2 : b; return f.kind === "round" ? { w: W, h: H, x: 0, y: 0, r: b * 1.6 } : { w: Math.round(W + b * 2), h: Math.round(H + b + low), x: Math.round(b), y: Math.round(b), r: f.kind === "soft" ? b * 0.7 : 0 }; }
export function framed(c, f) { if (f.kind === "none") return c; const b = frameBox(c.width, c.height, f), out = canvas(b.w, b.h), g = out.getContext("2d"); if (f.kind !== "round") { g.fillStyle = f.color; g.fillRect(0, 0, b.w, b.h); } if (b.r) { g.beginPath(); g.roundRect(b.x, b.y, c.width, c.height, b.r); g.clip(); } g.drawImage(c, b.x, b.y); return out; }
