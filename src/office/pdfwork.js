// The bigger jobs of the PDF screen: other file formats, printing, pictures of pages.
import { build, fromPics } from "./pdfout.js";
import { newId } from "./store.js";
import { isPdf } from "../tools/inbox.js";
import { drawPage, openPdf } from "../tools/pdf.js";
import { asData, base, canvas, picture, shrink, toBlob, zipAll } from "../tools/use.js";

export const OLD = {};
/** A short message that goes away by itself. */
export const tell = (set, t) => { set(t); setTimeout(() => set((x) => (x === t ? "" : x)), 3800); };
export const loose = ({ x, y }) => ({ x: Math.min(x, innerWidth - 230), y: Math.min(y, innerHeight - 60) });
/** The state of a file that was just opened. */
export const fresh = (p) => ({ main: p.id, pages: Array.from({ length: p.n }, (_, i) => ({ id: newId(), src: p.id, n: i + 1, turn: 0 })), items: [], form: {}, deco: {}, dropped: {}, marks: null, meta: null, lock: null, white: false });

/** The PDF as it would be saved, opened again to be read by a converter. */
async function whole(s, srcs, name, t, more) { const b = await build(s, srcs, { ...t, step: (p, x) => t.step(p === null ? null : p * 0.15, x) }, { bare: true, flat: true, ...more }); return openPdf(new File([b], `${name}.pdf`, { type: "application/pdf" }), undefined, { fontExtraProperties: true }); }
const all = (n) => Array.from({ length: n }, (_, i) => i + 1), rest = (t) => ({ ...t, step: (p, x) => t.step(p === null ? null : 0.15 + p * 0.85, x) }), AUTO = { how: "auto", lang: "auto" };
const via = (s, srcs, name, f) => async (t) => { const p = await whole(s, srcs, name, t); try { return await f(p, all(p.n), rest(t)); } finally { p.close(); } };

/** What the file can be saved as. */
export const FORMATS = (s, srcs, name) => [
  ["PDF", "pdf", "Everything stays: comments can still be changed", (t) => build(s, srcs, t), "pdf"],
  ["PDF, fixed", "pdf", "Comments and form answers become part of the page", (t) => build(s, srcs, t, { flat: true }), "pdf"],
  ["Word", "docx", "Words, tables and pictures to change in Word", via(s, srcs, name, async (p, nums, t) => { const { read, toDocx } = await import("../tools/toword.js"), r = await read(p, nums, { ...AUTO, ...t }); return toDocx(r.pages, { heads: true }, { title: name, lang: "auto", breaks: true, marks: true }); }), "word"],
  ["Excel", "xlsx", "The tables of every page, one sheet each", via(s, srcs, name, async (p, nums, t) => { const [{ read, shape }, { sheetsOf, xlsx }] = await Promise.all([import("../tools/toword.js"), import("../tools/xlsx.js")]), r = await read(p, nums, { ...AUTO, ...t }), pages = shape(r.pages, { heads: false }).pages, l = sheetsOf(pages, nums, "page", false); return xlsx(l.length ? l : sheetsOf(pages, nums, "page", true)); }), "excel"],
  ["PowerPoint", "pptx", "Every page becomes a slide", via(s, srcs, name, async (p, nums, t) => { const [{ slidesOf }, { pptx }] = await Promise.all([import("../tools/slides.js"), import("../tools/pptx.js")]); return pptx((await slidesOf(p, nums, AUTO, t)).slides, name); }), "slides"],
  ["Pictures", "zip", "Every page as a sharp JPG", via(s, srcs, name, async (p, nums, t) => { const out = []; for (const n of nums) { await t.step((n - 1) / nums.length, `Page ${n} of ${nums.length}`); const { canvas: c } = await drawPage(p.doc, n, 0, { scale: 200 / 72, signal: t.signal }); out.push([`${name}-${String(n).padStart(String(p.n).length, "0")}.jpg`, await toBlob(c, "image/jpeg", 0.92)]); c.width = 0; } return zipAll(out); }), "pics"],
  ["Plain text", "txt", "Only the words", via(s, srcs, name, async (p, nums, t) => { const l = []; for (const n of nums) { await t.step((n - 1) / nums.length, `Page ${n}`); const c = await (await p.doc.getPage(n)).getTextContent(); l.push(c.items.map((x) => (x.str || "") + (x.hasEOL ? "\n" : "")).join("").trim()); } if (!l.some(Boolean)) throw new Error("This PDF has no words, it is made of pictures. Use “Recognise Text” first."); return new Blob([`${l.join("\r\n\r\n").replace(/\r?\n/g, "\r\n")}\r\n`], { type: "text/plain;charset=utf-8" }); }), "textdoc"],
];

/** A part of one page as a picture. r: parts of the page as it is seen */
export async function shot(s, srcs, i, r) {
  const p = await openPdf(new File([await build(s, srcs, { step: async () => {} }, { bare: true, only: [i] })], "a.pdf")); try { const page = await p.doc.getPage(1), v1 = page.getViewport({ scale: 1 }), k = Math.min(4, 5000 / Math.max(r.w * v1.width, r.h * v1.height)), v = page.getViewport({ scale: k }), c = canvas(r.w * v.width, r.h * v.height); await page.render({ canvas: null, canvasContext: c.getContext("2d"), viewport: v, transform: [1, 0, 0, 1, -r.x * v.width, -r.y * v.height], background: "#fff" }).promise; return await toBlob(c); } finally { p.close(); }
}
/** All pages under one another in one picture. */
export async function wholePic(s, srcs, t) {
  const p = await whole(s, srcs, "a", t); try { const v = []; for (let n = 1; n <= p.n; n++) v.push((await p.doc.getPage(n)).getViewport({ scale: 1 })); const W = Math.max(...v.map((x) => x.width)), tall = v.reduce((a, x) => a + (x.height * W) / x.width, 0), k = Math.min(2, 30000 / tall, Math.sqrt(9e7 / (tall * W))), c = canvas(W * k, tall * k), g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
    let y = 0; for (let n = 1; n <= p.n; n++) { await t.step(n / p.n, `Page ${n} of ${p.n}`); const one = await drawPage(p.doc, n, W * k, { signal: t.signal }), h = (v[n - 1].height * W * k) / v[n - 1].width; g.drawImage(one.canvas, 0, y, W * k, h); one.canvas.width = 0; y += h; } return await toBlob(c, "image/jpeg", 0.86); } finally { p.close(); }
}
/** Prints the pages, sharp enough for paper. */
export async function paperOut(s, srcs, t, name) {
  const { printOut } = await import("../tools/pageup.js"), p = await whole(s, srcs, name, t), els = []; try {
    let W = 0, H = 0; for (let n = 1; n <= p.n; n++) { await t.step(n / p.n, `Page ${n} of ${p.n}`); const { canvas: c, view } = await drawPage(p.doc, n, 0, { scale: Math.min(2.6, 60 / p.n + 1.3), signal: t.signal }); if (n === 1) { W = view.width; H = view.height; } const i = document.createElement("img"); i.src = URL.createObjectURL(await toBlob(c, "image/jpeg", 0.9)); c.width = 0; await i.decode(); els.push(i); }
    const w = Math.round((W * 96) / 72), h = Math.round((H * 96) / 72); printOut(els, `img{display:block;width:${w}px;height:${h - 1}px;object-fit:contain}`, { w, h }, name); setTimeout(() => els.forEach((i) => URL.revokeObjectURL(i.src)), 6e4);
  } finally { p.close(); }
}
/** Any file that can become pages, as a PDF. */
export async function asPdf(f, t) {
  if (isPdf(f)) return f; if (/^image\//.test(f.type)) { const p = await picture(f), png = /png|webp|gif|svg/.test(f.type) && p.w * p.h < 3e6; return fromPics([{ src: await asData(await toBlob(shrink(p.img, 2600), png ? "image/png" : "image/jpeg", 0.9)), w: 595, h: Math.round((595 * p.h) / p.w) }]); }
  const { convert } = await import("../tools/office.js"), end = f.name.toLowerCase().split(".").pop(), kind = /^docx?$/.test(end) ? "word" : /^xls|^ods|^csv/.test(end) ? "excel" : /^ppt/.test(end) ? "slides" : "web", r = await convert(kind, kind === "web" ? await f.text() : f, t, { paper: "a4", turn: kind === "web" ? "tall" : "auto", edge: 38, screen: "page" }, base(f.name)); try { return new File([r.blob], `${base(f.name)}.pdf`, { type: "application/pdf" }); } finally { r.close(); }
}
