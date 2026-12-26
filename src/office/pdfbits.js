// Places, lines of writing and small helpers of the PDF screen. A place is kept in parts of the page (0 to 1), as the page was turned at that time.
import { ENGLISH } from "../region.js";
import { FACE, LEAD, BASE } from "../tools/change.js";
import { wordsAt } from "../tools/hide.js";
import { canvas, lines } from "../tools/use.js";

export { FACE, LEAD };
/** From the page as it is seen into a layer that is turned by d, and back. */
export const into = (d, x, y) => (d === 90 ? [y, 1 - x] : d === 180 ? [1 - x, 1 - y] : d === 270 ? [1 - y, x] : [x, y]);
export const outof = (d, x, y) => into((360 - d) % 360, x, y);
export function rectOut(d, r) { const [a, b] = outof(d, r.x, r.y), [c, e] = outof(d, r.x + r.w, r.y + r.h); return { x: Math.min(a, c), y: Math.min(b, e), w: Math.abs(c - a), h: Math.abs(e - b) }; }
export const swing = (now, then) => (((now - then) % 360) + 360) % 360;

const pen = () => (pen.g ??= canvas(1, 1).getContext("2d")), css = (it, px) => `${it.i ? "italic " : ""}${it.b ? "700" : "400"} ${px}px ${FACE[it.font] || FACE.sans}`;
export const leadOf = (it) => it.lead || LEAD;
/** Where the line of writing is in a row, in parts of the letter size. */
export const baseOf = (it) => BASE[it.font] + (leadOf(it) - LEAD) / 2;
/** The rows a text falls into. W: the page, in points */
export function rowsOf(it, W) { const g = pen(); g.font = css(it, 100); return lines(g, it.text, it.w ? ((it.w * W) / it.size / (it.k || 1)) * 100 + 1 : Infinity); }
export function wideOf(it, W) { if (it.w) return it.w; const g = pen(); g.font = css(it, 100); return (Math.max(0.3, ...it.text.split("\n").map((t) => g.measureText(t).width / 100)) * it.size * (it.k || 1)) / W; }
export const longOf = (it, t) => { const g = pen(); g.font = css(it, 100); return (g.measureText(t).width / 100) * it.size * (it.k || 1); };
export const boxOf = (it, W, H) => (it.kind === "text" ? { x: it.x, y: it.y, w: wideOf(it, W), h: (rowsOf(it, W).length * leadOf(it) * it.size) / H } : it.r ? around(it.r) : it.kind === "note" ? { x: it.x, y: it.y, w: 22 / W, h: 22 / H } : { x: it.x, y: it.y, w: it.w, h: it.h });
export function around(l) { const x = Math.min(...l.map((r) => r[0])), y = Math.min(...l.map((r) => r[1])); return { x, y, w: Math.max(...l.map((r) => r[0] + r[2])) - x, h: Math.max(...l.map((r) => r[1] + r[3])) - y }; }

/** The pieces of writing on a page, put together to paragraphs where the lines run on. All of it as the page stands in the file. */
export async function blocksAt(doc, n) {
  const ws = await wordsAt(doc, n), pg = await doc.getPage(n), v = pg.getViewport({ scale: 1 }), l = []; await pg.getOperatorList().catch(() => {});
  for (const w of ws) { const o = l.at(-1); if (o && Math.abs(o.base - w.base) < w.size * 0.25 && w.x > o.x && w.x - o.x - o.w < w.size * 1.3 && o.f === w.font && Math.abs(o.size - w.size) < 0.6) { o.t += ` ${w.t}`; o.w = w.x + w.w - o.x; } else l.push({ t: w.t, x: w.x, w: w.w, base: w.base, size: w.size, f: w.font }); }
  const look = (f) => { let name = ""; try { name = pg.commonObjs.has(f) ? pg.commonObjs.get(f).name || "" : ""; } catch { /* the look is only a guess then */ } return { font: /times|serif(?!.*sans)|georgia|roman|garamond|cambria|minion|tinos|song|ming/i.test(name) && !/sans/i.test(name) ? "serif" : /courier|mono|consol|cousine/i.test(name) ? "mono" : "sans", b: /bold|black|heavy|semib|demi/i.test(name), i: /ital|obliq/i.test(name) }; };
  const out = []; for (const a of l) {
    const b = out.at(-1), p = b?.l.at(-1), gap = p ? a.base - p.base : 0, alone = (o) => !l.some((q) => q !== o && Math.abs(q.base - o.base) < o.size * 0.4 && Math.abs(q.x - o.x - o.w) < o.size * 1.5), right = b ? Math.max(...b.l.map((q) => q.x + q.w)) : 0;
    if (b && b.f === a.f && Math.abs(b.size - a.size) < 0.3 && gap > a.size * 0.95 && gap < a.size * 2 && (!b.gap || Math.abs(b.gap - gap) < a.size * 0.12) && (Math.abs(a.x - p.x) < a.size * 0.5 || (b.l.length === 1 && p.x - a.x > 0 && p.x - a.x < a.size * 5)) && p.x + p.w > Math.max(right, a.x + a.w) - a.size * 4.5 && p.w > a.size * 14 && !/^([•▪●○–\-*]|\(?\w{1,3}[.)])\s/.test(a.t) && alone(p) && alone(a)) { b.l.push(a); b.gap = b.gap || gap; } else out.push({ f: a.f, size: a.size, l: [a] });
  }
  return { W: v.width, H: v.height, l: out.map((b, k) => { const x = Math.min(...b.l.map((q) => q.x)), r = Math.max(...b.l.map((q) => q.x + q.w)); return { k, ...look(b.f), size: b.size, lines: b.l.map(({ x: a, w, base, size }) => ({ x: a, w, base, size })), t: b.l.map((q) => q.t).join(" "), many: b.l.length > 1, lead: b.gap ? b.gap / b.size : LEAD, x, w: r - x, y: b.l[0].base - b.size * 0.95, h: b.l.at(-1).base - b.l[0].base + b.size * 1.25 }; }) };
}
/** The item that stands for a piece of writing which is being changed. */
export function takeBlock(b, W, H, ink) {
  const it = { kind: "text", text: b.t, size: Math.round(b.size * 10) / 10, font: b.font, b: b.b, i: b.i, color: ink, lead: Math.round(b.lead * 1000) / 1000, gone: { lines: b.lines, pics: [] }, was: b.t, t: 0 }, set = (k) => { it.k = k; };
  it.x = b.x / W; it.y = (b.lines[0].base - baseOf(it) * it.size) / H; it.w = 0;
  const long = longOf({ ...it, k: 1 }, b.many ? b.t : b.t.replace(/\s+$/, ""));
  if (!b.many) { set(clip(b.w / (long || 1), 0.72, 1.35)); return it; }
  // the same number of rows as before, with letters that are a little narrower or wider if they have to be
  it.w = (b.w + b.size * 0.3) / W; const near = clip((b.lines.slice(0, -1).reduce((s, l) => s + l.w, 0) + b.lines.at(-1).w) / (long || 1), 0.72, 1.35); for (let k = near; k > near * 0.9; k -= 0.005) { set(k); if (rowsOf(it, W).length <= b.lines.length) break; } return it;
}
export const clip = (v, a, b) => Math.min(b, Math.max(a, v));

const hex = (r, g, b) => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
/** The color of the paper and of the ink in one place of a drawn page. */
export function tones(c, x, y, w, h) { const X = Math.max(0, Math.floor(x * c.width) - 3), Y = Math.max(0, Math.floor(y * c.height) - 2), W = Math.max(4, Math.min(c.width - X, Math.ceil(w * c.width) + 6)), H = Math.max(4, Math.min(c.height - Y, Math.ceil(h * c.height) + 4)), d = c.getContext("2d", { willReadFrequently: true }).getImageData(X, Y, W, H).data, m = new Map(); for (let i = 0; i < d.length; i += 4) { const k = ((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3), e = m.get(k) || [0, 0, 0, 0]; e[0]++; e[1] += d[i]; e[2] += d[i + 1]; e[3] += d[i + 2]; m.set(k, e); } const l = [...m.values()].sort((a, b) => b[0] - a[0]), rgb = (e) => [e[1] / e[0], e[2] / e[0], e[3] / e[0]], paper = rgb(l[0]), far = (e) => { const q = rgb(e); return Math.hypot(q[0] - paper[0], q[1] - paper[1], q[2] - paper[2]); }, ink = l.filter((e) => e[0] > 2).sort((a, b) => far(b) - far(a))[0] || l[0]; return { paper: hex(...paper), ink: far(ink) > 40 ? hex(...rgb(ink)) : "#111111" }; }

/* ---- what is on every page: numbers, header, footer, watermark, paper ---- */
const DAY = () => new Date().toLocaleDateString(ENGLISH), fill = (t, i, n, name) => t.replace(/\{page\}/gi, i).replace(/\{pages\}/gi, n).replace(/\{date\}/gi, DAY()).replace(/\{name\}/gi, name || "");
const ROMAN = (n) => { let s = ""; for (const [v, r] of [[1000, "m"], [900, "cm"], [500, "d"], [400, "cd"], [100, "c"], [90, "xc"], [50, "l"], [40, "xl"], [10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"]]) while (n >= v) { s += r; n -= v; } return s; };
/** i: 0 for the first page. on: pages that have it → { under, over } */
export function everyPage(deco, i, n, W, H, name) {
  const under = [], over = [], has = (d) => d && (!d.pages || d.pages.includes(i + 1)), put = (at, text, d) => { const it = { kind: "text", text, size: d.size || 10, font: d.font || "sans", b: !!d.b, i: !!d.i, color: d.color || "#333333", t: 0, w: 0, x: 0, y: 0 }, w = wideOf(it, W), m = 30 / W, e = (22 + it.size) / H; it.x = at[1] === "l" ? m : at[1] === "r" ? 1 - m - w : 0.5 - w / 2; it.y = at[0] === "t" ? 20 / H : 1 - e; over.push(it); };
  if (has(deco.paper)) under.push(deco.paper.src ? { kind: "pic", src: deco.paper.src, x: 0, y: 0, w: 1, h: 1, op: deco.paper.op ?? 1 } : { kind: "cover", x: 0, y: 0, w: 1, h: 1, color: deco.paper.color });
  const m = deco.mark; if (has(m)) { const to = m.behind ? under : over, one = (x, y, k = 1) => { const it = m.src ? { kind: "pic", src: m.src, w: 0.5 * (m.big || 1) * k, h: 0, op: m.op, rot: m.rot } : { kind: "text", text: m.text, size: m.size * k, font: m.font || "sans", b: m.b !== false, i: false, color: m.color, op: m.op, rot: m.rot, w: 0 }; if (m.src) it.h = (it.w * W * m.ratio) / H; const b = m.src ? it : boxOf({ ...it, x: 0, y: 0 }, W, H); to.push({ ...it, x: x - b.w / 2, y: y - b.h / 2 }); }; if (m.tile) { for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) one((x + (y % 2 ? 0.75 : 0.25)) / 3 + (y % 2 ? 0 : 0.08), (y + 0.5) / 5, 0.42); } else one(0.5, 0.5); }
  for (const [k, d] of [["t", deco.head], ["b", deco.foot]]) if (has(d)) for (const a of ["l", "c", "r"]) if (d[a]?.trim()) put(k + a, fill(d[a], i + 1, n, name), d);
  const d = deco.nums; if (has(d)) { const k = i + 1 - (d.first || 1) + (d.from || 1); if (i + 1 >= (d.first || 1)) put(d.mirror && i % 2 ? d.at.replace(/[lr]$/, (c) => (c === "l" ? "r" : "l")) : d.at, { n: `${k}`, of: `${k} / ${n - (d.first || 1) + (d.from || 1)}`, page: `Page ${k}`, dash: `- ${k} -`, roman: ROMAN(k) }[d.look || "n"], d); }
  return { under, over };
}
/** A line goes from one corner of its box to the other. */
export const endsOf = (it) => { const l = it.x, r = it.x + it.w, t = it.y, b = it.y + it.h; return { rd: [[l, t], [r, b]], ld: [[r, t], [l, b]], ru: [[l, b], [r, t]], lu: [[r, b], [l, t]] }[it.dir || "rd"]; };
/** Points of the shapes with corners, in a box of 1 by 1. */
export const CORNERS = { tri: [[0.5, 0], [1, 1], [0, 1]], dia: [[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]], five: [[0.5, 0], [1, 0.38], [0.81, 1], [0.19, 1], [0, 0.38]], six: [[0.25, 0], [0.75, 0], [1, 0.5], [0.75, 1], [0.25, 1], [0, 0.5]], star: Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5 - Math.PI / 2, r = i % 2 ? 0.2 : 0.5; return [0.5 + r * Math.cos(a), 0.5 + r * Math.sin(a)]; }) };
/** Ticks and crosses are lines, so they stay sharp. */
export const SIGNS = { tick: [[[0.06, 0.55], [0.36, 0.86], [0.94, 0.14]]], cross: [[[0.1, 0.1], [0.9, 0.9]], [[0.9, 0.1], [0.1, 0.9]]] };
/** The bumps of a cloud around a box, in points. */
export function cloud(w, h, r = 7) { const out = [], side = (x0, y0, x1, y1) => { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(L / (r * 1.7))); for (let i = 0; i < n; i++) out.push([x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]); }; side(0, 0, w, 0); side(w, 0, w, h); side(w, h, 0, h); side(0, h, 0, 0); return out.map((p, i) => { const q = out[(i + 1) % out.length], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = (q[1] - p[1]) / l, ny = -(q[0] - p[0]) / l, b = l * 0.62; return [p, [p[0] + nx * b, p[1] + ny * b], [q[0] + nx * b, q[1] + ny * b], q, mx, my]; }); }
/** Where a thing goes when the page is cut to r (a part of the page as it stands in the file). W, H: the old page in points */
export function cropItem(it, r, W, H) {
  const c = rectOut(it.t || 0, r), o = { ...it }, X = (v) => (v - c.x) / c.w, Y = (v) => (v - c.y) / c.h; if (it.x !== undefined) { o.x = X(it.x); o.y = Y(it.y); } if (it.w) o.w = it.w / c.w; if (it.h) o.h = it.h / c.h; if (it.r) o.r = it.r.map(([a, b, w, h]) => [X(a), Y(b), w / c.w, h / c.h]);
  if (it.gone) o.gone = { ...it.gone, lines: it.gone.lines.map((l) => ({ ...l, x: l.x - r.x * W, base: l.base - r.y * H })) }; if (it.spot) o.spot = { x: (it.spot.x - r.x) / r.w, y: (it.spot.y - r.y) / r.h, w: it.spot.w / r.w, h: it.spot.h / r.h }; return o;
}
/** Finds the letters that look most like the ones in the picture of a page. l: { x, w, base, size } in points → { font, b, i } */
export function alike(c, W, l, text) {
  const k = c.width / W, X = Math.round(l.x * k), w = Math.round(l.w * k), up = l.size * k, h = Math.round(up * 1.3), Y = Math.round(l.base * k - up); if (w < 8 || h < 6 || X < 0 || Y < 3 || X + w > c.width || Y + h + 3 > c.height) return {};
  const read = (g, x, y, n) => { const d = g.getImageData(x, y, w, n).data, o = new Float32Array(w * n), f = []; for (let i = 0; i < o.length; i++) { o[i] = (d[i * 4] * 3 + d[i * 4 + 1] * 6 + d[i * 4 + 2]) / 2550; if (i % 11 === 0) f.push(o[i]); } f.sort((a, b) => a - b); const paper = f[f.length >> 1]; let most = 0.001; for (let i = 0; i < o.length; i++) { o[i] = Math.abs(o[i] - paper); if (o[i] > most) most = o[i]; } for (let i = 0; i < o.length; i++) o[i] /= most; return o; };
  const seen = read(c.getContext("2d", { willReadFrequently: true }), X, Y - 3, h + 6), t = canvas(w, h), g = t.getContext("2d", { willReadFrequently: true }); let best = { e: Infinity };
  for (const font of ["sans", "serif", "mono"]) for (const b of [false, true]) for (const i of [false, true]) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.fillStyle = "#000"; g.font = css({ font, b, i }, up); const wide = g.measureText(text).width; if (!wide) return {}; g.scale(w / wide, 1); g.fillText(text, 0, up); const m = read(g, 0, 0, h); for (let y = 0; y <= 6; y++) { let e = Math.abs(Math.log(w / wide)) * w * h * 0.08; for (let q = 0, z = y * w; q < m.length; q += 2, z += 2) e += Math.abs(m[q] - seen[z]) * 2; if (e < best.e) best = { e, font, b, i }; } }
  t.width = 0; return { font: best.font, b: best.b, i: best.i };
}
