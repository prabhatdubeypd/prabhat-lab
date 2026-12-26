// Page numbers and a watermark on a PDF.
import { load, pdfBlob, spot } from "./pdf.js";
import { canvas, lines, toBlob } from "./use.js";

export function stamp(o, W, H) {
  // drawn as a picture, so Hindi and every other script works
  const k = 2, c = canvas(W * k, H * k), g = c.getContext("2d"); g.scale(k, k); g.globalAlpha = o.alpha / 100; g.fillStyle = o.color; g.font = `700 ${o.big}px "Inter Variable", sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; const rows = lines(g, o.mark, W * 1.1), a = (-o.angle * Math.PI) / 180;
  const one = (x, y) => { g.save(); g.translate(x, y); g.rotate(a); rows.forEach((r, i) => g.fillText(r, 0, (i - (rows.length - 1) / 2) * o.big * 1.15)); g.restore(); };
  if (o.tile) { const w = Math.max(...rows.map((r) => g.measureText(r).width)) + o.big * 2, h = o.big * (rows.length + 3), R = Math.hypot(W, H); g.translate(W / 2, H / 2); g.rotate(a); let n = 0; for (let y = -R / 2; y < R / 2; y += h, n++) for (let x = -R / 2 - (n % 2) * w * 0.5; x < R / 2 + w; x += w) rows.forEach((r, i) => g.fillText(r, x, y + i * o.big * 1.15)); } else one(W / 2, H / 2);
  return c;
}
/** What is written on each page. cuts: pages where counting starts again at 1. */
export function labels(o, n, cuts) {
  const first = o.skip ? 2 : 1, begin = Number(o.start || 1), at = [first, ...[...new Set(cuts)].filter((p) => p > first).sort((a, b) => a - b)];
  return Array.from({ length: n }, (_, i) => { const p = i + 1; if (p < first) return ""; const k = at.findLastIndex((s) => s <= p), from = k ? 1 : begin, v = p - at[k] + from, end = (at[k + 1] ?? n + 1) - at[k] + from - 1; return o.form === "n" ? `${v}` : o.form === "of" ? `${v} of ${end}` : `Page ${v}`; });
}
/** Where a page number stands. */
export const placeOf = (o, w, h, tw) => { const m = 26, x = o.where[1] === "l" ? m : o.where[1] === "r" ? w - m - tw : (w - tw) / 2; return [x, o.where[0] === "t" ? m : h - m - o.size]; };
export const STAMP = { num: true, form: "n", where: "bc", start: "1", skip: false, size: 11, wm: false, mark: "Draft", alpha: 18, angle: 40, big: 64, color: "#5b6e0b", tile: false };
/** pdf: { bytes, doc, n } → the PDF with numbers, a watermark, or both. */
export async function stamped(pdf, o, again, step) {
  const { StandardFonts, rgb } = await import("pdf-lib"), d = await load(pdf.bytes), font = await d.embedFont(StandardFonts.Helvetica), made = {}, say = labels(o, pdf.n, again);
  for (let i = 0; i < pdf.n; i++) {
    if (i % 5 === 0) await step(i / pdf.n, `Page ${i + 1} of ${pdf.n}`); const v = (await pdf.doc.getPage(i + 1)).getViewport({ scale: 1 }), p = d.getPage(i);
    if (o.wm && o.mark.trim()) { const k = `${Math.round(v.width)}x${Math.round(v.height)}`; made[k] ??= await d.embedPng(await (await toBlob(stamp(o, v.width, v.height))).arrayBuffer()); p.drawImage(made[k], { ...spot(v, 0, 0, v.height), width: v.width, height: v.height }); }
    if (o.num && say[i]) { const t = say[i], [x, y] = placeOf(o, v.width, v.height, font.widthOfTextAtSize(t, o.size)); p.drawText(t, { ...spot(v, x, y, o.size * 0.82), size: o.size, font, color: rgb(0.13, 0.13, 0.13) }); }
  }
  return pdfBlob(d);
}
