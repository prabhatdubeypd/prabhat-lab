// PDF work shared by the document tools. Loaded only when one of them opens.
import { park, putAway } from "../kept.js";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.min.mjs";
import worker from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import { PDFArray, PDFDocument, PDFHexString, PDFName, PDFNumber, PDFRawStream, PDFRef, decodePDFRawStream, degrees } from "pdf-lib";
import { canvas, toBlob, base } from "./use.js";

pdfjs.GlobalWorkerOptions.workerSrc = worker;
const root = new URL("helpers/pdf/", document.baseURI).href;
export { PDFDocument, degrees, pdfjs };

/** Opens a PDF for looking at and keeps its bytes for changing it. */
export async function openPdf(file, password, more) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const task = pdfjs.getDocument({ data: bytes.slice(), password, cMapUrl: `${root}cmaps/`, standardFontDataUrl: `${root}fonts/`, wasmUrl: `${root}wasm/`, iccUrl: `${root}iccs/`, isEvalSupported: false, ...more });
  const doc = await task.promise;
  return { doc, bytes, n: doc.numPages, name: base(file.name), size: file.size, id: crypto.randomUUID(), close: () => { if (putAway()) park(() => task.destroy()); else task.destroy(); } };
}
export const load = (bytes) => PDFDocument.load(bytes, { updateMetadata: false });
export const pdfBlob = async (d) => new Blob([await d.save({ useObjectStreams: true })], { type: "application/pdf" });

/** Draws one page. width is in pixels; turn adds to the page's own rotation. */
export async function drawPage(doc, n, width, { turn = 0, scale, signal } = {}) {
  const page = await doc.getPage(n), rot = (page.rotate + turn) % 360, one = page.getViewport({ scale: 1, rotation: rot });
  let s = scale || width / one.width; s = Math.min(s, Math.sqrt(24e6 / (one.width * one.height)), 8000 / Math.max(one.width, one.height));
  const v = page.getViewport({ scale: s, rotation: rot }), c = canvas(v.width, v.height);
  const job = page.render({ canvas: c, viewport: v, background: "#fff" }), stop = () => job.cancel();
  signal?.addEventListener("abort", stop);
  try { await job.promise; } finally { signal?.removeEventListener("abort", stop); page.cleanup(); }
  return { canvas: c, view: one };
}
/** Lays the page's own words and links over its picture, so they can be selected and pressed. */
export async function words(doc, n, width, layer, go, turn = 0) {
  const page = await doc.getPage(n), rotation = (page.rotate + turn) % 360, v = page.getViewport({ scale: width / page.getViewport({ scale: 1, rotation }).width, rotation });
  layer.style.setProperty("--total-scale-factor", v.scale);
  await new pdfjs.TextLayer({ textContentSource: page.streamTextContent(), container: layer, viewport: v }).render();
  for (const a of await page.getAnnotations()) {
    if (a.subtype !== "Link" || (!a.dest && !/^(https?|mailto|tel):/i.test(a.url || ""))) continue;
    const [x1, y1] = v.convertToViewportPoint(a.rect[0], a.rect[1]), [x2, y2] = v.convertToViewportPoint(a.rect[2], a.rect[3]), l = document.createElement("a");
    l.className = "go-to"; l.style.cssText = `left:${Math.min(x1, x2)}px;top:${Math.min(y1, y2)}px;width:${Math.abs(x2 - x1)}px;height:${Math.abs(y2 - y1)}px`;
    if (a.url) { l.href = a.url; l.target = "_blank"; l.rel = "noopener noreferrer"; l.title = a.url.slice(0, 200); l.ariaLabel = a.url.slice(0, 200); }
    else { l.href = location.hash || "#"; l.ariaLabel = "Go to that place in the PDF"; l.onclick = async (e) => { e.preventDefault(); const d = typeof a.dest === "string" ? await doc.getDestination(a.dest) : a.dest; if (d) go((typeof d[0] === "number" ? d[0] : await doc.getPageIndex(d[0])) + 1); }; }
    layer.parentElement?.append(l);
  }
}
/** Puts something on a page where it is seen, whatever way the page is turned. x, y: top left, in points as shown. */
export function spot(view, x, y, h) {
  const [px, py] = view.convertToPdfPoint(x, y + h), [qx, qy] = view.convertToPdfPoint(x + 10, y + h);
  return { x: px, y: py, rotate: degrees((Math.atan2(qy - py, qx - px) * 180) / Math.PI) };
}
/** "1-3, 7, 9-" → [1,2,3,7,9,…] */
export function range(text, n) {
  const out = [];
  for (const part of text.split(/[,\s]+/).filter(Boolean)) {
    const m = part.match(/^(\d+)?(?:([-–])(\d+)?)?$/); if (!m || (!m[1] && !m[3])) throw new Error(`“${part}” is not a page or a range like 2-5.`);
    const a = m[1] ? +m[1] : 1, b = m[2] ? (m[3] ? +m[3] : n) : a; if (a < 1 || b < 1 || a > n || b > n) throw new Error(`This PDF has pages 1 to ${n}.`);
    for (let i = a; a <= b ? i <= b : i >= b; i += a <= b ? 1 : -1) out.push(i);
  }
  return out;
}
export async function take(bytes, pages) {
  const src = await load(bytes), d = await PDFDocument.create();
  for (const p of await d.copyPages(src, pages.map((x) => x - 1))) d.addPage(p);
  return pdfBlob(d);
}

/** Makes the pictures inside a PDF lighter and leaves words, links and forms as they are. */
export async function squeeze(bytes, most, q, step) {
  const d = await load(bytes), N = (s) => PDFName.of(s), list = d.context.enumerateIndirectObjects().filter(([, o]) => o instanceof PDFRawStream && o.dict.lookup(N("Subtype")) === N("Image"));
  // small previews and editor leftovers that nobody sees
  for (const p of d.getPages()) for (const k of ["Thumb", "PieceInfo"]) { const r = p.node.get(N(k)); if (r) { p.node.delete(N(k)); if (r instanceof PDFRef) d.context.delete(r); } }
  let done = 0;
  for (const [ref, o] of list) {
    await step(done++ / Math.max(1, list.length), `Picture ${done} of ${list.length}`);
    try {
      const get = (k) => o.dict.lookup(N(k)); let f = get("Filter"); if (f instanceof PDFArray) { if (f.size() !== 1) continue; f = f.lookup(0); }
      const w = get("Width")?.asNumber(), h = get("Height")?.asNumber(), cs = get("ColorSpace"), kind = cs instanceof PDFArray ? cs.lookup(0) : cs, comps = kind === N("ICCBased") ? cs.lookup(1).dict.lookup(N("N"))?.asNumber() : kind === N("DeviceRGB") || kind === N("CalRGB") ? 3 : kind === N("DeviceGray") || kind === N("CalGray") ? 1 : 0;
      if (!w || !h || !comps || comps === 4 || get("ImageMask") || get("Decode") || get("Mask") || o.contents.length < 12000) continue;
      let img;
      if (f === N("DCTDecode")) img = await createImageBitmap(new Blob([o.contents], { type: "image/jpeg" }), { imageOrientation: "none" });
      else if (f === N("FlateDecode") && !get("DecodeParms") && get("BitsPerComponent")?.asNumber() === 8) {
        const raw = decodePDFRawStream(o).decode(); if (raw.length < w * h * comps) continue; const px = new ImageData(w, h);
        for (let i = 0, j = 0; i < px.data.length; i += 4, j += comps) { px.data[i] = raw[j]; px.data[i + 1] = raw[j + (comps > 1 ? 1 : 0)]; px.data[i + 2] = raw[j + (comps > 1 ? 2 : 0)]; px.data[i + 3] = 255; } img = await createImageBitmap(px);
      } else continue;
      const k = Math.min(1, most / Math.max(w, h)), c = canvas(w * k, h * k), g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, c.width, c.height); img.close();
      const jpg = new Uint8Array(await (await toBlob(c, "image/jpeg", q)).arrayBuffer()); if (jpg.length > o.contents.length * 0.92) continue;
      const dict = o.dict.clone(d.context); dict.set(N("Filter"), N("DCTDecode")); dict.set(N("Width"), PDFNumber.of(c.width)); dict.set(N("Height"), PDFNumber.of(c.height)); dict.set(N("ColorSpace"), N("DeviceRGB")); dict.set(N("BitsPerComponent"), PDFNumber.of(8)); dict.set(N("Length"), PDFNumber.of(jpg.length)); dict.delete(N("DecodeParms"));
      d.context.assign(ref, PDFRawStream.of(dict, jpg));
    } catch (e) { if (e.message === "stopped") throw e; /* this picture stays as it was */ }
  }
  return pdfBlob(d);
}
/** Turns every page into one picture. Smallest, but the words can no longer be selected. */
export async function flatten(doc, dpi, q, step, signal, grey) {
  const d = await PDFDocument.create();
  for (let i = 1; i <= doc.numPages; i++) {
    await step((i - 1) / doc.numPages, `Page ${i} of ${doc.numPages}`);
    const { canvas: c, view } = await drawPage(doc, i, 0, { scale: dpi / 72, signal }); if (grey) { const g = c.getContext("2d"); g.globalCompositeOperation = "saturation"; g.fillStyle = "#808080"; g.fillRect(0, 0, c.width, c.height); } const j = await d.embedJpg(await (await toBlob(c, "image/jpeg", q)).arrayBuffer()); c.width = 0;
    d.addPage([view.width, view.height]).drawImage(j, { x: 0, y: 0, width: view.width, height: view.height });
  }
  return pdfBlob(d);
}
/** Puts highlights and notes in as real PDF notes, so other readers show them and can change them. */
export async function inked(pdf, marks) {
  let d; try { d = await load(pdf.bytes); } catch { throw new Error("This PDF is locked, so notes cannot be saved inside it. “Copy all” still works."); }
  const cx = d.context, hex = { yellow: [1, 0.89, 0.36], green: [0.62, 0.94, 0.66], pink: [1, 0.69, 0.82], blue: [0.66, 0.83, 1] }, f = (v) => Math.round(v * 100) / 100;
  for (const m of marks) for (const [i, a] of m.at.entries()) {
    const v = (await pdf.doc.getPage(a.n)).getViewport({ scale: 1 }), page = d.getPage(a.n - 1), rgb = hex[m.color] || hex.yellow, note = !i && m.note ? { Contents: PDFHexString.fromText(m.note) } : {};
    const pt = (x, y) => v.convertToPdfPoint(x * v.width, y * v.height), add = (o) => page.node.addAnnot(cx.register(cx.obj({ Type: "Annot", F: 4, C: rgb, ...note, ...o })));
    if (!a.r.length) { const [x, y] = pt(0.94, 0.03); add({ Subtype: "Text", Name: "Comment", Rect: [f(x), f(y - 20), f(x + 20), f(y)] }); continue; }
    const quads = a.r.map(([x, y, w, h]) => [pt(x, y), pt(x + w, y), pt(x, y + h), pt(x + w, y + h)]), xs = quads.flat().map((p) => p[0]), ys = quads.flat().map((p) => p[1]), box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(f);
    const look = cx.register(cx.stream(`/G gs ${rgb.join(" ")} rg ${quads.map(([p, q, r, s]) => `${[p, q, s, r].map((z, j) => `${f(z[0])} ${f(z[1])} ${j ? "l" : "m"}`).join(" ")} h f`).join(" ")}`, { Type: "XObject", Subtype: "Form", BBox: box, Resources: { ExtGState: { G: { BM: "Multiply" } } } }));
    add({ Subtype: "Highlight", Rect: box, QuadPoints: quads.flat(2).map(f), AP: { N: look } });
  }
  return pdfBlob(d);
}
/** A first page that lists what is inside. Every line can be pressed. rows: [name, page number, page]. */
export async function contents(d, sheets, rows, title) {
  const W = 595, H = 842, per = 24;
  for (const [s, page] of sheets.entries()) {
    const c = canvas(W * 2, H * 2), g = c.getContext("2d"); g.scale(2, 2); g.fillStyle = "#fff"; g.fillRect(0, 0, W, H); g.fillStyle = "#14170f"; g.textBaseline = "middle"; g.font = '700 26px "Inter Variable", sans-serif'; if (!s) g.fillText(title, 56, 78);
    const links = [];
    rows.slice(s * per, s * per + per).forEach(([name, no, to], i) => { const y = 130 + i * 28; g.font = '500 13px "Inter Variable", sans-serif'; let t = name; while (g.measureText(t).width > 410) t = `${t.slice(0, -2).trimEnd()}…`; g.fillText(t, 56, y); const a = 56 + g.measureText(t).width + 8, w = g.measureText(`${no}`).width; g.fillText(`${no}`, W - 56 - w, y); g.fillStyle = "#b9bdb0"; for (let x = a; x < W - 66 - w; x += 6) g.fillRect(x, y + 4, 1.5, 1.5); g.fillStyle = "#14170f"; links.push(d.context.register(d.context.obj({ Type: "Annot", Subtype: "Link", Rect: [50, H - y - 13, W - 50, H - y + 13], Border: [0, 0, 0], Dest: [to.ref, "Fit"] }))); });
    page.drawImage(await d.embedPng(await (await toBlob(c)).arrayBuffer()), { x: 0, y: 0, width: W, height: H }); for (const l of links) page.node.addAnnot(l); c.width = 0;
  }
}
export const sheetsFor = (n) => Math.ceil(n / 24);
/** The pages with nothing on them. */
export async function blanks(doc, step, signal) {
  const out = [];
  for (let n = 1; n <= doc.numPages; n++) { await step((n - 1) / doc.numPages, `Looking at page ${n}`); if ((await (await doc.getPage(n)).getTextContent()).items.some((x) => x.str.trim())) continue; const { canvas: c } = await drawPage(doc, n, 220, { signal }), x = c.width * 0.05, y = c.height * 0.05, d = c.getContext("2d").getImageData(x, y, c.width - x * 2, c.height - y * 2).data; let dark = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 600) dark++; c.width = 0; if (dark / (d.length / 4) < 0.0008) out.push(n); }
  return out;
}
/** Pages that are there a second time. Pages with words must have the same words; every page must look the same too. */
export async function twins(doc, step, signal) {
  const seen = [], out = [];
  for (let n = 1; n <= doc.numPages; n++) {
    await step((n - 1) / doc.numPages, `Looking at page ${n}`); const p = await doc.getPage(n), t = (await p.getTextContent()).items.map((x) => x.str).join(" ").replace(/\s+/g, " ").trim(), { canvas: c } = await drawPage(doc, n, 300, { signal }), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, g = new Uint8Array(d.length / 4); let ink = 0; for (let i = 0; i < g.length; i++) { g[i] = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3; if (g[i] < 200) ink++; } const size = `${c.width}x${c.height}`; c.width = 0;
    const same = seen.some((o) => { if (o.t !== t || o.size !== size) return false; let far = 0; for (let i = 0; i < g.length; i++) if (Math.abs(g[i] - o.g[i]) > 60) far++; return far <= Math.max(3, Math.min(ink, o.ink) * 0.02); }); if (same) out.push(n); else seen.push({ t, size, g, ink });
  } return out;
}
/** Where the chapters start, from the PDF's own list → [[title, page]] */
export async function chapters(doc) {
  let l = (await doc.getOutline()) || []; if (l.length === 1 && l[0].items?.length > 1) l = l[0].items; const out = [];
  for (const x of l) try { const d = typeof x.dest === "string" ? await doc.getDestination(x.dest) : x.dest; if (d) out.push([x.title.trim() || "Chapter", (typeof d[0] === "number" ? d[0] : await doc.getPageIndex(d[0])) + 1]); } catch { /* it points nowhere */ }
  return out.sort((a, b) => a[1] - b[1]).filter((x, i, a) => !i || x[1] !== a[i - 1][1]);
}
/** What makes a PDF heavy: the bytes of its pictures, in all and on each page. */
export async function weigh(bytes) {
  const d = await load(bytes), N = (s) => PDFName.of(s), pic = (o) => o instanceof PDFRawStream && o.dict.lookup(N("Subtype")) === N("Image"); let all = 0;
  for (const [, o] of d.context.enumerateIndirectObjects()) if (pic(o)) all += o.contents.length;
  const pages = d.getPages().map((p) => { let n = 0; try { const x = p.node.Resources()?.lookup(N("XObject")); for (const [, r] of x?.entries() || []) { const o = d.context.lookup(r); if (pic(o)) n += o.contents.length; } } catch { /* an odd page */ } return n; });
  return { all, pages };
}
/** Tries gentle settings first and stops at the first that fits. Never says it fits when it does not. */
export async function under(pdf, most, { step, signal }, grey) {
  let best = null; const keep = (b, way) => { if (!best || b.size < best.blob.size) best = { blob: b, way }; return b.size <= most; };
  if (!grey) for (const [m, q] of [[2200, 0.8], [1750, 0.72], [1400, 0.64], [1000, 0.5]]) { const b = await squeeze(pdf.bytes, m, q, (p, n) => step(null, n)); if (keep(b, "keep")) return best; if (b.size > most * 6) break; }
  // one page tells how small all of them can get, so hopeless settings are skipped
  for (const [dpi, q] of [[170, 0.72], [140, 0.62], [115, 0.55], [96, 0.46], [80, 0.38], [66, 0.32], [54, 0.26]]) {
    const pick = [...new Set([1, Math.ceil(pdf.n / 2), pdf.n])]; let t = 0; for (const n of pick) { await step(null, "Finding the best quality that fits…"); const { canvas: c } = await drawPage(pdf.doc, n, 0, { scale: dpi / 72, signal }); t += (await toBlob(c, "image/jpeg", q)).size; c.width = 0; }
    if ((t / pick.length) * pdf.n > most * 1.15 && dpi > 54) continue;
    if (keep(await flatten(pdf.doc, dpi, q, step, signal, grey), "flat")) return best;
  }
  return best;
}
/** Cuts a PDF into parts that each stay under a size. */
export async function parts(bytes, n, most, step) {
  const out = []; let a = 1;
  while (a <= n) { let k = n - a + 1, b; for (;;) { await step((a - 1) / n, `Part ${out.length + 1}`); b = await take(bytes, Array.from({ length: k }, (_, i) => a + i)); if (b.size <= most || k === 1) break; k = Math.max(1, Math.min(k - 1, Math.floor(k * (most / b.size) * 0.95))); } out.push(b); a += k; }
  return out;
}
