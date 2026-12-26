// What the PDF screen reads from the open files: pages without the words that were taken out, form fields, comments, bookmarks, and finding words.
import { load, openPdf } from "../tools/pdf.js";
import { asData, canvas, toBlob } from "../tools/use.js";
import { dropNotes, onlyPic, picsOf, single, takeOut } from "./pdfin.js";

export const NAMES = { fontExtraProperties: true };
/** Opens one more file and gives it a name to remember it by. */
export async function source(file, id, word) { const p = await openPdf(file, word, NAMES); if (id) p.id = id; return p; }
const lib = (src) => (src.lib ??= load(src.bytes)), clean = new Map();
export const cleanKey = (src, n, gone, drop) => (gone || drop ? `${src.id}|${n}|${JSON.stringify([gone, drop])}` : "");
/** The page without what was taken out of it, as a small file of its own → { doc, n } */
export async function cleaned(src, n, gone, drop) {
  const key = cleanKey(src, n, gone, drop); if (!key) return { doc: src.doc, n }; const had = clean.get(key); if (had) { clean.delete(key); clean.set(key, had); return had; }
  const view = (await src.doc.getPage(n)).getViewport({ scale: 1 }), made = lib(src).then((d) => single(d, n, (x, p) => { if (gone) takeOut(x, p, view, gone); }, drop && ((p) => dropNotes(d, p, drop)))).then((b) => openPdf(new File([b], "p.pdf"), undefined, NAMES)).then((p) => ({ doc: p.doc, n: 1, close: p.close }));
  clean.set(key, made); if (clean.size > 24) { const [k, p] = clean.entries().next().value; clean.delete(k); p.then((x) => setTimeout(() => x.close?.(), 4000), () => {}); } return made;
}
/** Draws a page for the screen. Form fields are left out, because they can be typed into. */
export async function paint(doc, n, width, turn, signal) {
  const page = await doc.getPage(n), rot = (page.rotate + turn) % 360, one = page.getViewport({ scale: 1, rotation: rot }); let s = width / one.width; s = Math.min(s, Math.sqrt(24e6 / (one.width * one.height)), 8000 / Math.max(one.width, one.height));
  const v = page.getViewport({ scale: s, rotation: rot }), c = canvas(v.width, v.height), job = page.render({ canvas: c, viewport: v, background: "#fff", annotationMode: 2 }), stop = () => job.cancel(); signal?.addEventListener("abort", stop); try { await job.promise; } finally { signal?.removeEventListener("abort", stop); } return c;
}
/** The boxes of a form on one page, in parts of the page as it stands in the file. */
export async function fieldsOf(src, n) {
  return ((src.fields ??= {})[n] ??= (async () => {
    const page = await src.doc.getPage(n), v = page.getViewport({ scale: 1 }); return (await page.getAnnotations()).filter((a) => a.subtype === "Widget" && !a.hidden && a.fieldName).map((a) => {
      const [x1, y1] = v.convertToViewportPoint(a.rect[0], a.rect[1]), [x2, y2] = v.convertToViewportPoint(a.rect[2], a.rect[3]), h = Math.abs(y2 - y1), size = a.defaultAppearanceData?.fontSize; return { id: a.id, name: a.fieldName, say: a.alternativeText || a.fieldName.split(".").pop().replace(/[_-]+/g, " "), kind: a.fieldType === "Tx" ? "text" : a.fieldType === "Ch" ? "pick" : a.fieldType === "Sig" ? "sign" : a.checkBox ? "tick" : a.radioButton ? "one" : "push", value: a.fieldValue, is: a.exportValue, only: a.buttonValue, options: a.options, many: a.multiLine, multi: a.multiSelect, max: a.maxLen || undefined, comb: a.comb, fixed: a.readOnly, size: size > 3 ? size : a.multiLine ? 10 : Math.min(12, h * 0.62), align: ["left", "center", "right"][a.textAlignment || 0], x: Math.min(x1, x2) / v.width, y: Math.min(y1, y2) / v.height, w: Math.abs(x2 - x1) / v.width, h: h / v.height };
    }).filter((a) => a.kind !== "push" && a.w > 0 && a.h > 0);
  })().catch(() => []));
}
/** Comments that are in the file already. */
export async function notesOf(src, n) {
  const l = await (await src.doc.getPage(n)).getAnnotations().catch(() => []); return l.filter((a) => !/^(Link|Widget|Popup)$/.test(a.subtype)).map((a) => ({ id: a.id, n, kind: a.subtype, by: a.titleObj?.str || "", t: a.contentsObj?.str || a.overlaidText || "", at: when(a.modificationDate || a.creationDate), color: a.color ? `rgb(${[...a.color].join(",")})` : "#9aa3b0", y: a.rect?.[3] || 0 })).sort((a, b) => b.y - a.y);
}
const when = (s) => { const m = /D:(\d{4})(\d\d)?(\d\d)?(\d\d)?(\d\d)?/.exec(s || ""); return m ? Date.UTC(+m[1], (+m[2] || 1) - 1, +m[3] || 1, +m[4] || 0, +m[5] || 0) : 0; };
/** The bookmarks of a file → [{ t, n, kids }] */
export async function marksOf(doc) {
  const go = async (l, deep) => { const out = []; for (const x of l || []) { let n = 0; try { const d = typeof x.dest === "string" ? await doc.getDestination(x.dest) : x.dest; if (d) n = (typeof d[0] === "number" ? d[0] : await doc.getPageIndex(d[0])) + 1; } catch { /* it points nowhere */ } out.push({ t: x.title.trim() || "Bookmark", n, kids: deep < 5 ? await go(x.items, deep + 1) : [] }); } return out; }; return go(await doc.getOutline().catch(() => null), 0);
}
export async function attached(doc) { const a = await doc.getAttachments().catch(() => null); const l = await Promise.all((a ? [...(a instanceof Map ? a : Object.entries(a))] : []).map(async ([id, x]) => ({ name: x?.filename || "file", bytes: x?.content || await doc.getAttachmentContent?.(id).catch(() => null) }))); return l.filter((x) => x.bytes); }
/** The words of a page as one text, the way they are searched. */
export async function textOf(src, n) { return ((src.texts ??= {})[n] ??= src.doc.getPage(n).then((p) => p.getTextContent()).then((c) => c.items.map((x) => (x.str || "") + (x.hasEOL ? " " : "")).join("")).catch(() => "")); }
export function hitsIn(t, q, { cased, whole }) { const re = new RegExp(`${whole ? "(?<![\\p{L}\\p{N}])" : ""}${q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+")}${whole ? "(?![\\p{L}\\p{N}])" : ""}`, cased ? "gu" : "giu"); return [...t.matchAll(re)].map((m) => ({ from: m.index, to: m.index + m[0].length, a: t.slice(Math.max(0, m.index - 34), m.index), b: m[0], c: t.slice(m.index + m[0].length, m.index + m[0].length + 60) })); }
/* found words are coloured by the browser itself, so the page is not drawn again */
const shown = new Map(), can = typeof Highlight === "function" && !!globalThis.CSS?.highlights; let now = "";
const push = () => { if (!can) return; const all = [...shown.values()].flat(); CSS.highlights.set("pd-hit", new Highlight(...all.filter((h) => h.k !== now).map((h) => h.r))); CSS.highlights.set("pd-now", new Highlight(...all.filter((h) => h.k === now).map((h) => h.r))); };
const layers = new Map(), partsOf = (layer) => { const parts = []; let t = ""; for (const e of layer.childNodes) { if (e.tagName === "BR") { t += " "; continue; } const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); while (w.nextNode()) { parts.push([t.length, w.currentNode]); t += w.currentNode.data; } } return [t, (i, end) => { let p = parts[0]; for (const x of parts) if (x[0] < i + (end ? 0 : 1)) p = x; else break; return p && [p[1], Math.min(p[1].length, i - p[0])]; }]; };
/** Lights the words that are being read. from, to: places in textOf(). Without a leaf nothing is lit. */
export function lit(leaf, from, to) {
  if (!can) return; CSS.highlights.delete("pd-say"); const layer = leaf && layers.get(leaf); if (!layer?.isConnected) return; const [, at] = partsOf(layer), a = at(from), b = at(to, true); if (!a || !b) return; const r = document.createRange(); try { r.setStart(...a); r.setEnd(...b); } catch { return; } CSS.highlights.set("pd-say", new Highlight(r));
  const q = r.getBoundingClientRect(), box = layer.closest(".pd-pages"), v = box?.getBoundingClientRect(); if (v && q.height && (q.bottom > v.bottom - 70 || q.top < v.top + 10)) box.scrollBy({ top: q.top - v.top - v.height * 0.3, behavior: "smooth" });
}
export function mark(leaf, layer, look) {
  if (layer) layers.set(leaf, layer); shown.delete(leaf); if (layer && look?.q && can) {
    const [t, at] = partsOf(layer);
    const l = []; hitsIn(t, look.q, look).forEach((h, i) => { const a = at(h.from), b = at(h.to, true); if (!a || !b) return; const r = document.createRange(); try { r.setStart(...a); r.setEnd(...b); l.push({ r, k: `${leaf}|${i}` }); } catch { /* the page has changed since */ } }); shown.set(leaf, l);
  } push();
}
export function nowAt(k) { now = k; push(); return shown.get(Number(k.split("|")[0]))?.find((h) => h.k === k)?.r.getBoundingClientRect() || null; }
export function unmark() { shown.clear(); now = ""; push(); }
/** The pictures of a page and where they are, in parts of the page: [{ i, x, y, w, h }]. l.scan: there are unseen words on the page, over its picture */
export async function spotsOf(src, n) { return ((src.spots ??= {})[n] ??= (async () => { const v = (await src.doc.getPage(n)).getViewport({ scale: 1 }), d = await lib(src), seen = picsOf(d, n), out = seen.flatMap(({ i, m, mask }) => { const p = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => v.convertToViewportPoint(m[0] * a + m[2] * b + m[4], m[1] * a + m[3] * b + m[5])), xs = p.map((q) => q[0] / v.width), ys = p.map((q) => q[1] / v.height), x = Math.max(0, Math.min(...xs)), y = Math.max(0, Math.min(...ys)), w = Math.min(1, Math.max(...xs)) - x, h = Math.min(1, Math.max(...ys)) - y; return mask || w * v.width < 6 || h * v.height < 6 ? [] : [{ i, x, y, w, h }]; }); if (seen.hidden) out.scan = true; return out; })().catch(() => [])); }
/** One picture, taken out of the page as it looks there → { x, y, w, h, src } */
export async function picAt(src, n, p) {
  const b = await onlyPic(await lib(src), n, p.i), f = await openPdf(new File([b], "p.pdf"), undefined, NAMES); try {
    const page = await f.doc.getPage(1), one = page.getViewport({ scale: 1 }), s = Math.min(4, 2600 / Math.max(p.w * one.width, p.h * one.height)), v = page.getViewport({ scale: s }), W = Math.max(1, Math.round(p.w * v.width)), H = Math.max(1, Math.round(p.h * v.height)), c = canvas(W, H), g = c.getContext("2d", { willReadFrequently: true });
    await page.render({ canvas: null, canvasContext: g, viewport: v, transform: [1, 0, 0, 1, -p.x * v.width, -p.y * v.height], background: "rgba(0,0,0,0)" }).promise; const d = g.getImageData(0, 0, W, H).data; let clear = false; for (let i = 3; i < d.length && !clear; i += 4 * 13) clear = d[i] < 250;
    return { x: p.x, y: p.y, w: p.w, h: p.h, src: await asData(await toBlob(c, clear ? "image/png" : "image/jpeg", 0.93)) };
  } finally { f.close(); }
}
