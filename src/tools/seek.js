// Reading scans into a PDF that can be searched, taking words out for good, and comparing two PDFs.

import { drawPage, load, pdfBlob, PDFDocument } from "./pdf.js";
import { hider, wordsAt } from "./hide.js";
import { noLines, withReader } from "./ocr.js";
import { barred } from "./toword.js";
import { diff } from "./diff.js";
import { canvas, toBlob } from "./use.js";

const flatView = (v) => ({ convertToPdfPoint: (x, y) => [x, v.height - y] });
/** Pages that have no words of their own. */
export async function bare(doc, step) { const out = []; for (let n = 1; n <= doc.numPages; n++) { await step?.((n - 1) / doc.numPages, `Looking at page ${n}`); const p = await doc.getPage(n), t = await p.getTextContent(); if (t.items.reduce((a, i) => a + (i.str || "").trim().length, 0) < 12) out.push(n); p.cleanup(); } return out; }
/** Cuts a page into strips where there is nothing, so that several readers can work on it. */
function strips(c, many) { if (many < 2) return [[0, c.height]]; const z = canvas(c.width / 4, c.height / 4), g = z.getContext("2d", { willReadFrequently: true }); g.drawImage(c, 0, 0, z.width, z.height); const d = g.getImageData(0, 0, z.width, z.height).data, ink = new Uint32Array(z.height); let sum = 0, got = 0; for (let y = 0; y < z.height; y++) for (let x = Math.round(z.width * 0.03); x < z.width * 0.97; x++) if (d[(y * z.width + x) * 4 + 1] < 170) { ink[y]++; sum++; } const cuts = [0]; for (let y = 1, n = 1; y < z.height - 1 && n < many; y++) { got += ink[y]; if (got < (sum * n) / many) continue; for (let a = 0; a < z.height * 0.08; a++) { const q = [y + a, y - a].find((v) => v > cuts.at(-1) / 4 + 30 && v < z.height - 30 && ink[v] < 3 && ink[v - 1] < 3); if (q) { cuts.push(q * 4); break; } } n++; } z.width = 0; return [...cuts, c.height].slice(1).map((e, i) => [cuts[i], e]); }
/** Reads pages and puts the words behind them. → { blob, words, text, low } */
export async function searchable(pdf, nums, lang, { step, signal }) {
  const d = await load(pdf.bytes), put = hider(d), found = {}, cores = navigator.hardwareConcurrency || 4, room = navigator.deviceMemory || 4, team = cores > 7 && room > 7 ? 4 : cores > 3 && room > 3 ? 2 : 1, ink = lang === "hand", cutUp = !ink && nums.length < team * 2 ? team : 1; let kind = lang, done = 0, next = 0;
  await step(null, ink ? "Opening the handwriting reader…" : "Opening the reader… (once, about 6 MB)"); if (lang === "auto") { kind = "eng"; for (const n of [...new Set([nums[0], nums[nums.length >> 1], nums.at(-1)])]) { const { canvas: c, view } = await drawPage(pdf.doc, n, 0, { scale: 3, signal }), hit = barred(c, c.width / view.width); c.width = 0; if (hit) { kind = "eng+hin"; break; } } }
  // pages are drawn one after the other, a little ahead of the readers
  const jobs = []; let drawing = null; const more = async () => { if (next >= nums.length) return; const n = nums[next++], { canvas: c, view } = await drawPage(pdf.doc, n, 0, { scale: 260 / 72, signal }); if (!ink) noLines(c, (260 * c.width) / ((view.width * 260) / 72)); const l = strips(c, cutUp), page = (await pdf.doc.getPage(n)).getViewport({ scale: 1 }); found[n] = { view: page, l: [], text: [] }; for (const [i, [a, b]] of l.entries()) { const o = canvas(c.width, b - a); o.getContext("2d").drawImage(c, 0, -a); jobs.push({ n, i, y: a, k: c.width / view.width, o, part: 1 / l.length }); } c.width = 0; };
  await withReader(kind, signal, (p, t) => { step(t ? p : (done + (team === 1 || ink ? p : 0)) / nums.length || null, t || `Reading page ${Math.min(nums.length, Math.floor(done) + 1)} of ${nums.length}`).catch(() => {}); }, async (w, other) => {
    const one = async (r) => { for (;;) { while (!jobs.length) { if (next >= nums.length && !drawing) return; await (drawing ??= more().finally(() => { drawing = null; })); } const j = jobs.shift(), { data } = await r.recognize(j.o, {}, { blocks: true, text: false }); j.o.width = 0; if (signal.aborted) throw new Error("stopped"); const f = found[j.n], k = j.k; for (const b of data.blocks || []) for (const p of b.paragraphs) for (const x of p.lines) { const h = (x.bbox.y1 - x.bbox.y0) / k, base = (x.bbox.y1 + j.y) / k - h * 0.22; for (const q of x.words) if (q.text.trim() && q.confidence > (ink ? 0 : 25)) f.l.push({ t: q.text.trim(), x: q.bbox.x0 / k, w: Math.max(1, (q.bbox.x1 - q.bbox.x0) / k), base, size: h * 0.92, low: q.confidence < 60 }); } f.text[j.i] = (data.blocks || []).map((b) => b.text.trim()).join("\n\n"); done += j.part; await step(Math.min(1, done / nums.length), `Reading page ${Math.min(nums.length, Math.floor(done + 0.01) + 1)} of ${nums.length}`); } };
    await Promise.all([one(w), ...Array.from({ length: ink ? 0 : team - 1 }, (_, i) => other(kind, i + 2).then(one))]);
  });
  for (const n of nums) put(d.getPage(n - 1), found[n].view, found[n].l.sort((a, b) => a.base - b.base || a.x - b.x)); const l = nums.flatMap((n) => found[n].l); return { blob: await pdfBlob(d), words: l.length, low: l.filter((w) => w.low).length, text: nums.map((n) => found[n].text.filter(Boolean).join("\n\n")).join("\n\n"), kind };
}

/* ---- hide for good ---- */
export const KINDS = { phone: /(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g, mail: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, aadhaar: /(?<!\d)[2-9]\d{3}[\s-]?\d{4}[\s-]?\d{4}(?!\d)/g, pan: /\b[A-Z]{5}\d{4}[A-Z]\b/g, card: /(?<!\d)(?:\d{4}[\s-]?){3}\d{4}(?!\d)/g, account: /(?<!\d)\d{11,18}(?!\d)/g };
/** Everything private at once: phone numbers of all countries, emails, ID, card and account numbers. */
export const PRIVATE = new RegExp([...Object.values(KINDS).map((r) => r.source), "(?<![\\d+])\\+\\d{1,3}[\\s.-]?(?:\\(?\\d{1,4}\\)?[\\s.-]?){2,5}\\d{2,4}(?!\\d)", "(?<!\\d)\\(?\\d{3}\\)?[\\s.-]\\d{3}[\\s.-]\\d{4}(?!\\d)", "(?<!\\d)\\d{3}-\\d{2}-\\d{4}(?!\\d)", "\\b[A-Z]{2}\\d{2}(?:\\s?[A-Z\\d]{4}){3,7}(?:\\s?[A-Z\\d]{1,3})?\\b"].map((x) => `(?:${x})`).join("|"), "g");
/** Names that are said to be names: after Mr, Dear, "Name:" and the like. */
export async function namesIn(doc, step) {
  const found = new Set(), W = "(?:\\p{Lu}[\\p{L}'’-]+|\\p{Lu}\\.)", full = `${W}(?:[ \\t]+${W}){0,3}`, more = `${W}(?:[ \\t]+${W}){1,3}`, put = (t) => { const s = t.replace(/\s+/g, " ").replace(/[.,:;]+$/, "").trim(); if (s.length > 2 && s.length < 50 && !/^(Sir|Madam|Team|Customer|All|The|To|Date|Name|Address|Number|Phone|Email)\b/i.test(s)) found.add(s); };
  const A = new RegExp(`(?:\\b(?:Mr|Mrs|Ms|Miss|Dr|Prof|Shri|Smt|Sri)\\.?|\\bDear)[ \\t]+(${full})`, "gu"), B = new RegExp(`\\b(?:[Nn]ame|NAME|[Cc]lient|[Cc]ustomer|[Tt]enant|[Ll]andlord|[Ee]mployee|[Pp]atient|[Ss]tudent|[Aa]ccount [Hh]older|[Ff]ather|[Mm]other|[Ss]igned by|[Bb]etween|[Aa]ttn|[Bb]ill to)(?:'s)?(?: [Nn]ame)?[ \\t]*[:\\n-]?[ \\t]*(${more})`, "gu");
  for (let n = 1; n <= doc.numPages; n++) { await step((n - 1) / doc.numPages, `Looking for names on page ${n}`); const c = await (await doc.getPage(n)).getTextContent(), t = c.items.map((x) => (x.str || "") + (x.hasEOL ? "\n" : "")).join(""); for (const m of t.replace(/\s+/g, " ").matchAll(new RegExp(`\\bbetween (${more}).{0,60}? and (${more})`.replaceAll("[ \\t]", " "), "gu"))) { put(m[1]); put(m[2]); } for (const re of [A, B]) for (const m of t.matchAll(re)) put(m[1]); }
  return [...found].slice(0, 40);
}
/** The boxes around everything that matches. test: a word to look for, or one of KINDS. */
export async function spots(doc, test, step) {
  const out = [], re = test instanceof RegExp ? test : new RegExp(test.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+"), "giu");
  for (let n = 1; n <= doc.numPages; n++) { await step((n - 1) / doc.numPages, `Looking on page ${n}`); const v = (await doc.getPage(n)).getViewport({ scale: 1 }), l = await wordsAt(doc, n), at = []; let t = ""; for (const w of l) { const up = at.at(-1)?.w; if (up) t += Math.abs(up.base - w.base) > w.size * 0.6 ? "\n" : " "; at.push({ from: t.length, w }); t += w.t; }
    for (const m of t.matchAll(re)) { const a = m.index, b = a + m[0].length, rows = []; for (const { from, w } of at) { const p = Math.max(a, from), q = Math.min(b, from + w.t.length); if (p >= q) continue; const x0 = w.x + (w.w * (p - from)) / w.t.length, x1 = w.x + (w.w * (q - from)) / w.t.length, r = rows.at(-1); if (r && Math.abs(r.base - w.base) < 2) r.x1 = x1; else rows.push({ x0, x1, base: w.base, y: w.y, h: w.h }); } for (const r of rows) out.push({ n, x: Math.max(0, (r.x0 - 2) / v.width), y: Math.max(0, (r.y - 1) / v.height), w: (r.x1 - r.x0 + 4) / v.width, h: (r.h + 2) / v.height, text: m[0] }); } }
  return out;
}
/** Pages with boxes become pictures, so nothing is left under them. The other words stay searchable. */
export async function blackout(pdf, boxes, white, { step, signal }) {
  const src = await load(pdf.bytes), d = await PDFDocument.create(), put = hider(d), by = {}; for (const b of boxes) (by[b.n] ??= []).push(b); const keep = Array.from({ length: pdf.n }, (_, i) => i).filter((i) => !by[i + 1]), copies = await d.copyPages(src, keep), of = Object.fromEntries(keep.map((k, i) => [k, copies[i]]));
  for (let i = 0; i < pdf.n; i++) { await step(i / pdf.n, `Page ${i + 1} of ${pdf.n}`); if (of[i]) { d.addPage(of[i]); continue; } const { canvas: c, view } = await drawPage(pdf.doc, i + 1, 0, { scale: 220 / 72, signal }), g = c.getContext("2d"); g.fillStyle = white ? "#fff" : "#000"; for (const b of by[i + 1]) g.fillRect(Math.floor(b.x * c.width), Math.floor(b.y * c.height), Math.ceil(b.w * c.width), Math.ceil(b.h * c.height)); const j = await d.embedJpg(await (await toBlob(c, "image/jpeg", 0.88)).arrayBuffer()); c.width = 0; const p = d.addPage([view.width, view.height]); p.drawImage(j, { x: 0, y: 0, width: view.width, height: view.height });
    const W = view.width, H = view.height; put(p, flatView(view), (await wordsAt(pdf.doc, i + 1)).filter((w) => !by[i + 1].some((b) => w.x < (b.x + b.w) * W && w.x + w.w > b.x * W && w.y + w.h * 0.12 < (b.y + b.h) * H && w.y + w.h * 0.88 > b.y * H))); }
  return pdfBlob(d);
}

/* ---- compare ---- */
/** → { a: {page: boxes}, b: {page: boxes}, list: [{ n, was, now }], words } */
export async function differ(p, q, step) {
  const get = async (pdf, s) => { const l = []; for (let n = 1; n <= pdf.n; n++) { await step((s + (n - 1) / pdf.n) / 2, `Reading ${pdf.name}, page ${n}`); const v = (await pdf.doc.getPage(n)).getViewport({ scale: 1 }); for (const w of await wordsAt(pdf.doc, n)) l.push({ ...w, box: { x: w.x / v.width, y: w.y / v.height, w: w.w / v.width, h: w.h / v.height } }); } return l; }, A = await get(p, 0), B = await get(q, 1);
  const run = (x, y) => { if (x.length * y.length <= 9e6 || (p.n < 2 && q.n < 2)) return diff(x.map((w) => w.t), y.map((w) => w.t)); const out = []; for (let n = 1; n <= Math.max(p.n, q.n); n++) out.push(...diff(x.filter((w) => w.n === n).map((w) => w.t), y.filter((w) => w.n === n).map((w) => w.t))); return out; }, d = run(A, B), a = {}, b = {}, list = []; let i = 0, j = 0, open = null;
  for (const [k] of d) { if (k === " ") { i++; j++; open = null; continue; } if (!open) { open = { was: [], now: [], n: 0, m: 0, j }; list.push(open); } if (k === "-") { const w = A[i++]; open.was.push(w.t); open.n ||= w.n; (a[w.n] ??= []).push(w.box); } else { const w = B[j++]; open.now.push(w.t); open.m ||= w.n; (b[w.n] ??= []).push(w.box); } }
  return { a, b, list: list.map((x) => ({ n: x.n, m: x.m, before: B.slice(Math.max(0, x.j - 7), x.j).map((w) => w.t).join(" "), after: B.slice(x.j + x.now.length, x.j + x.now.length + 7).map((w) => w.t).join(" "), was: x.was.join(" "), now: x.now.join(" ") })), words: [A.length, B.length] };
}
/** Colors in red what only looks different, even where there are no words. → a canvas and how much changed */
export async function lookDiff(p, q, n, signal) {
  const W = 900, one = await drawPage(q.doc, n, W, { signal }), two = await drawPage(p.doc, n, W, { signal }), c = one.canvas, g = c.getContext("2d"), A = g.getImageData(0, 0, c.width, c.height), t = two.canvas.getContext("2d"), B = t.getImageData(0, 0, c.width, c.height), w = c.width, h = c.height, dark = (d) => { const o = new Uint8Array(w * h); for (let i = 0; i < o.length; i++) o[i] = (d[i * 4] * 3 + d[i * 4 + 1] * 6 + d[i * 4 + 2]) / 10; return o; }, x = dark(A.data), y = dark(B.data), near = (m, i, v) => { const X = i % w, Y = (i / w) | 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const u = X + a, z = Y + b; if (u >= 0 && z >= 0 && u < w && z < h && Math.abs(m[z * w + u] - v) < 70) return true; } return false; }; let n2 = 0;
  for (let i = 0; i < x.length; i++) { const k = i * 4, plus = !near(y, i, x[i]), less = !near(x, i, y[i]); if (plus || less) { n2++; A.data[k] = plus ? 20 : 226; A.data[k + 1] = plus ? 150 : 40; A.data[k + 2] = plus ? 60 : 40; } else for (let z = 0; z < 3; z++) A.data[k + z] = 255 - (255 - A.data[k + z]) * 0.35; }
  g.putImageData(A, 0, 0); two.canvas.width = 0; return { canvas: c, part: n2 / x.length };
}
