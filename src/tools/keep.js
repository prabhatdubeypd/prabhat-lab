// PDF/A-2b: a PDF that carries everything it needs. Fonts, colours and a note that says so.
import { PDFArray, PDFDict, PDFHexString, PDFName, PDFRawStream, PDFRef } from "pdf-lib";
import { drawPage, load, PDFDocument } from "./pdf.js";
import { hider, wordsAt } from "./hide.js";
import { toBlob } from "./use.js";

/** The smallest sRGB colour profile. */
function icc() {
  const s15 = (v) => { const n = Math.round(v * 65536); return [(n >> 24) & 255, (n >> 16) & 255, (n >> 8) & 255, n & 255]; }, txt = (t) => [...t].map((c) => c.charCodeAt(0)), u32 = (n) => [(n >>> 24) & 255, (n >> 16) & 255, (n >> 8) & 255, n & 255], xyz = (a) => [...txt("XYZ "), 0, 0, 0, 0, ...a.flatMap(s15)], curve = [...txt("curv"), 0, 0, 0, 0, ...u32(1), 2, 0x33, 0, 0], name = "sRGB";
  const desc = [...txt("desc"), 0, 0, 0, 0, ...u32(name.length + 1), ...txt(name), 0, ...Array(4 + 4 + 2 + 1 + 67).fill(0)], tags = [["desc", desc], ["cprt", [...txt("text"), 0, 0, 0, 0, ...txt("Public domain"), 0]], ["wtpt", xyz([0.9642, 1, 0.8249])], ["rXYZ", xyz([0.4361, 0.2225, 0.0139])], ["gXYZ", xyz([0.3851, 0.7169, 0.0971])], ["bXYZ", xyz([0.1431, 0.0606, 0.7141])], ["rTRC", curve], ["gTRC", curve], ["bTRC", curve]];
  let at = 128 + 4 + tags.length * 12; const table = [...u32(tags.length)], body = []; for (const [k, d] of tags) { while (d.length % 4) d.push(0); table.push(...txt(k), ...u32(at), ...u32(d.length)); body.push(...d); at += d.length; }
  const head = [...u32(at), 0, 0, 0, 0, 2, 0x10, 0, 0, ...txt("mntrRGB XYZ "), 7, 0xea, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, ...txt("acsp"), ...Array(28).fill(0), ...s15(0.9642), ...s15(1), ...s15(0.8249), ...Array(48).fill(0)]; return Uint8Array.from([...head, ...table, ...body]);
}
/** Why a PDF cannot be kept as it is, or "". */
function trouble(d) {
  const N = PDFName.of, look = (o, k) => o.lookup(N(k)); if (d.isEncrypted) return "It is locked.";
  for (const [, o] of d.context.enumerateIndirectObjects()) {
    const x = o instanceof PDFRawStream ? o.dict : o instanceof PDFDict ? o : null; if (!x) continue; const type = look(x, "Type"), sub = look(x, "Subtype");
    if (type === N("Font") && sub !== N("Type0") && sub !== N("Type3")) { const f = look(x, "FontDescriptor"); if (!(f instanceof PDFDict) || !["FontFile", "FontFile2", "FontFile3"].some((k) => f.has(N(k)))) return "Some letters in it are borrowed from the computer."; }
    if (look(x, "S") === N("JavaScript") || x.has(N("JS")) || look(x, "S") === N("Launch")) return "It has small programs inside."; if (type === N("EmbeddedFile") || sub === N("RichMedia") || sub === N("Movie") || sub === N("Sound") || sub === N("3D")) return "It has other files inside.";
    if (look(x, "ColorSpace") === N("DeviceCMYK")) return "Its colours are made for a printing press."; if (x.has(N("XFA"))) return "It has an old kind of form."; if (sub === N("Widget") && !x.has(N("AP"))) return "It has empty form boxes."; if (o instanceof PDFRawStream && /LZW|Crypt/.test(String(look(x, "Filter")))) return "It is packed in an old way.";
  }
  return "";
}
const safe = (t) => t.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]).replace(/[^\t\n\r\x20-\uffff]/g, "");
function seal(d, title) {
  const cx = d.context, N = PDFName.of, now = new Date(Math.floor(Date.now() / 1000) * 1000), iso = now.toISOString().replace(".000Z", "Z"); d.setTitle(title); d.setProducer("Pip Lab"); d.setCreator("Pip Lab"); d.setCreationDate(now); d.setModificationDate(now); for (const k of ["Author", "Subject", "Keywords", "Trapped"]) d.getInfoDict?.().delete(N(k)); const info = cx.lookup(cx.trailerInfo.Info); if (info instanceof PDFDict) for (const [k] of info.entries()) if (!["Title", "Producer", "Creator", "CreationDate", "ModDate"].includes(k.decodeText())) info.delete(k);
  const xmp = `<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:pdf="http://ns.adobe.com/pdf/1.3/" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/"><dc:format>application/pdf</dc:format><dc:title><rdf:Alt><rdf:li xml:lang="x-default">${safe(title)}</rdf:li></rdf:Alt></dc:title><xmp:CreatorTool>Pip Lab</xmp:CreatorTool><xmp:CreateDate>${iso}</xmp:CreateDate><xmp:ModifyDate>${iso}</xmp:ModifyDate><pdf:Producer>Pip Lab</pdf:Producer><pdfaid:part>2</pdfaid:part><pdfaid:conformance>B</pdfaid:conformance></rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="w"?>`;
  d.catalog.set(N("Metadata"), cx.register(cx.stream(new TextEncoder().encode(xmp), { Type: "Metadata", Subtype: "XML" }))); const profile = cx.register(cx.flateStream(icc(), { N: 3 })); const said = "sRGB"; d.catalog.set(N("OutputIntents"), cx.obj([cx.obj({ Type: "OutputIntent", S: "GTS_PDFA1", OutputConditionIdentifier: PDFHexString.fromText(said), Info: PDFHexString.fromText(said), DestOutputProfile: profile })]));
  for (const k of ["OpenAction", "AA", "Names", "NeedAppearances"]) if (k !== "Names" || d.catalog.lookup(N("Names"))?.has?.(N("JavaScript"))) d.catalog.delete(N(k)); const id = PDFHexString.of([...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, "0")).join("")), ids = PDFArray.withContext(cx); ids.push(id); ids.push(id); cx.trailerInfo.ID = ids;
  for (const p of d.getPages()) { p.node.delete(N("AA")); const l = p.node.Annots(); for (let i = 0; i < (l?.size() || 0); i++) { const a = l.get(i), x = a instanceof PDFRef ? cx.lookup(a) : a; if (x instanceof PDFDict) x.set(N("F"), cx.obj(4)); } }
}
/** how: "auto" | "flat" → { blob, flat, why } */
export async function archive(pdf, how, { step, signal }) {
  let why = "", d = null; if (how === "auto") { await step(null, "Checking the letters and colours…"); try { d = await load(pdf.bytes); why = trouble(d); } catch { why = "It is built in an unusual way."; } }
  const flat = how === "flat" || !!why; if (flat) { d = await PDFDocument.create(); const put = hider(d); for (let i = 1; i <= pdf.n; i++) { await step((i - 1) / pdf.n, `Page ${i} of ${pdf.n}`); const { canvas: c, view } = await drawPage(pdf.doc, i, 0, { scale: 200 / 72, signal }), j = await d.embedJpg(await (await toBlob(c, "image/jpeg", 0.86)).arrayBuffer()), p = d.addPage([view.width, view.height]); c.width = 0; p.drawImage(j, { x: 0, y: 0, width: view.width, height: view.height }); put(p, { convertToPdfPoint: (x, y) => [x, view.height - y] }, await wordsAt(pdf.doc, i)); } }
  seal(d, pdf.name); return { blob: new Blob([await d.save({ useObjectStreams: false })], { type: "application/pdf" }), flat, why };
}
