// Joins PDFs into one. Links inside each file and its list of chapters keep working, which a plain copy would break.
import { PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFString } from "pdf-lib";
import { contents, load, pdfBlob, sheetsFor } from "./pdf.js";
import { marksOf } from "../office/pdfview.js";
import { outline } from "../office/pdfout.js";

const N = (s) => PDFName.of(s);
/** Where the links of a file go → { the page they are on: [{ i: which note, to: page number, rest }] }. They are taken off the links, so that no old page is dragged along. */
async function linksOf(src, doc) {
  const pages = src.getPages(), at = new Map(pages.map((p, i) => [p.ref.toString(), i])), out = new Map();
  for (const [k, p] of pages.entries()) {
    const l = p.node.lookup(N("Annots")); if (!(l instanceof PDFArray)) continue;
    for (let i = 0; i < l.size(); i++) try {
      const a = l.lookup(i); if (!(a instanceof PDFDict) || a.lookup(N("Subtype")) !== N("Link")) continue; const act = a.lookup(N("A")), go = act instanceof PDFDict && act.lookup(N("S")) === N("GoTo"); let d = a.lookup(N("Dest")) || (go ? act.lookup(N("D")) : null); if (!d) continue;
      let to = -1, rest = [N("Fit")];
      if (d instanceof PDFArray) { to = at.get(d.get(0)?.toString()) ?? -1; rest = Array.from({ length: d.size() - 1 }, (_, j) => d.lookup(j + 1)); }
      else { const name = d instanceof PDFName ? d.decodeText() : d instanceof PDFString || d instanceof PDFHexString ? d.decodeText() : "", x = name && (await doc.getDestination(name)); if (x) to = typeof x[0] === "number" ? x[0] : await doc.getPageIndex(x[0]); }
      a.delete(N("Dest")); if (go) a.delete(N("A")); if (to >= 0) out.set(k, [...(out.get(k) || []), { i, to, rest }]);
    } catch { /* this link was broken before */ }
  } return out;
}
/** list: [{ name, bytes, doc }] in their order. front: a first page with the names. */
export async function joined(list, front, step) {
  const d = await PDFDocument.create(), sheets = front ? Array.from({ length: sheetsFor(list.length) }, () => d.addPage([595, 842])) : [], rows = [], marks = [];
  for (const [i, p] of list.entries()) {
    await step(i / list.length, `Adding ${p.name}`); const s = await load(p.bytes), links = await linksOf(s, p.doc), mine = await d.copyPages(s, s.getPageIndices()), at = d.getPageCount(); for (const x of mine) d.addPage(x);
    for (const [k, l] of links) { const notes = mine[k].node.lookup(N("Annots")); for (const { i: j, to, rest } of l) notes.lookup(j)?.set(N("Dest"), d.context.obj([mine[to].ref, ...rest.map((x) => x ?? null)])); }
    const kids = (m) => m.map((b) => ({ t: b.t, page: mine[b.n - 1]?.ref, kids: kids(b.kids) })); marks.push({ t: p.name, page: mine[0]?.ref, kids: kids(await marksOf(p.doc)) }); rows.push([p.name, at + 1, d.getPage(at)]);
  }
  if (front) await contents(d, sheets, rows, "Contents"); outline(d, marks); return pdfBlob(d);
}
