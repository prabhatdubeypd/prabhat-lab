// Words that cannot be seen but can be searched and copied, and where the words of a page stand.
import { PDFName, PDFRawStream, PDFString } from "pdf-lib";

const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
const pen = () => (pen.g ??= document.createElement("canvas").getContext("2d"));
/** Every word of a page with its place, as the page is seen. slanted text is left out. */
export async function wordsAt(doc, n) {
  const page = await doc.getPage(n), v = page.getViewport({ scale: 1 }), tc = await page.getTextContent(), out = []; let glue = null;
  for (const it of tc.items) {
    if (!it.str) { glue = null; continue; } const m = mul(v.transform, it.transform), size = Math.hypot(m[2], m[3]); if (size < 1 || Math.abs(m[1]) > Math.abs(m[0]) * 0.12) { glue = null; continue; }
    const g = pen(); g.font = `100px ${/mono/.test(tc.styles[it.fontName]?.fontFamily) ? "monospace" : /^serif/.test(tc.styles[it.fontName]?.fontFamily) ? "serif" : "sans-serif"}`; const all = g.measureText(it.str).width || 1, k = it.width / all;
    for (const f of it.str.matchAll(/\S+/g)) { const x = m[4] + g.measureText(it.str.slice(0, f.index)).width * k, w = g.measureText(f[0]).width * k, b = { t: f[0], x, w, base: m[5], size, y: m[5] - size * 0.86, h: size * 1.12, n, font: it.fontName }; if (glue && f.index === 0 && Math.abs(glue.base - b.base) < 1 && Math.abs(x - glue.x - glue.w) < size * 0.12) { glue.t += b.t; glue.w = x + w - glue.x; } else out.push(b); glue = out.at(-1); }
    if (/\s$/.test(it.str) || it.hasEOL) glue = null;
  }
  page.cleanup(); return out;
}
const hex = (t) => [...Array(t.length)].map((_, i) => t.charCodeAt(i).toString(16).padStart(4, "0")).join("");
const MAP = "/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def /CMapName /Adobe-Identity-UCS def /CMapType 2 def 1 begincodespacerange <0000> <FFFF> endcodespacerange ";
/** → (page, view, words): writes hidden words on a page of d. Works for every script, because no letters are drawn. */
export function hider(d) {
  const cx = d.context, N = PDFName.of; let font;
  return (page, view, words) => {
    // ranges may not cross the last two digits, so there are 256 of them, in groups of 100
    if (!font) { const rows = Array.from({ length: 256 }, (_, i) => { const h = i.toString(16).padStart(2, "0"); return `<${h}00> <${h}ff> <${h}00>`; }), parts = []; for (let i = 0; i < 256; i += 100) parts.push(`${Math.min(100, 256 - i)} beginbfrange ${rows.slice(i, i + 100).join(" ")} endbfrange`); const to = cx.register(cx.flateStream(`${MAP}${parts.join(" ")} endcmap CMapName currentdict /CMap defineresource pop end end`)); const fd = cx.register(cx.obj({ Type: "FontDescriptor", FontName: "PipHidden", Flags: 4, FontBBox: [0, -200, 500, 900], ItalicAngle: 0, Ascent: 900, Descent: -200, CapHeight: 700, StemV: 80 })), cid = cx.register(cx.obj({ Type: "Font", Subtype: "CIDFontType2", BaseFont: "PipHidden", CIDSystemInfo: { Registry: PDFString.of("Adobe"), Ordering: PDFString.of("Identity"), Supplement: 0 }, FontDescriptor: fd, DW: 500, CIDToGIDMap: "Identity" })); font = cx.register(cx.obj({ Type: "Font", Subtype: "Type0", BaseFont: "PipHidden", Encoding: "Identity-H", DescendantFonts: [cid], ToUnicode: to })); }
    if (!words.length) return; const f = (v) => Math.round(v * 1000) / 1000, l = ["q BT 3 Tr"]; for (const w of words) { const s = Math.max(1, w.size), [x, y] = view.convertToPdfPoint(w.x, w.base), [x2, y2] = view.convertToPdfPoint(w.x + 10, w.base), c = (x2 - x) / 10, z = (y2 - y) / 10, wide = w.t.length * s * 0.5; l.push(`/PipH ${f(s)} Tf ${f((w.w / wide) * 100)} Tz ${f(c)} ${f(z)} ${f(-z)} ${f(c)} ${f(x)} ${f(y)} Tm <${hex(`${w.t} `)}> Tj`); } l.push("ET Q");
    page.node.normalize(); page.node.setFontDictionary(N("PipH"), font); page.node.addContentStream(cx.register(cx.flateStream(l.join("\n"))));
  };
}
export const isStream = (o) => o instanceof PDFRawStream;
