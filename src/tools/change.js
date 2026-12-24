// Writes the changes of the PDF editor into the PDF itself.
import { BlendMode, PDFName, StandardFonts, rgb } from "pdf-lib";
import { hider } from "./hide.js";
import { load, pdfBlob, spot } from "./pdf.js";
import { canvas, lines, toBlob } from "./use.js";

export const FACE = { sans: 'Arial, Arimo, Helvetica, "Nirmala UI", "Noto Sans", sans-serif', serif: '"Times New Roman", Tinos, Times, "Nirmala UI", "Noto Serif", serif', mono: '"Courier New", Cousine, Courier, "Nirmala UI", monospace' };
/** Where the line of writing is in a row that is 1.2 letters tall. */
export const BASE = { sans: 0.947, serif: 0.938, mono: 0.867 };
export const LEAD = 1.2;
const STD = { sans: ["Helvetica", "HelveticaBold", "HelveticaOblique", "HelveticaBoldOblique"], serif: ["TimesRoman", "TimesRomanBold", "TimesRomanItalic", "TimesRomanBoldItalic"], mono: ["Courier", "CourierBold", "CourierOblique", "CourierBoldOblique"] };
const pen = () => (pen.g ??= canvas(1, 1).getContext("2d")), css = (it, px) => `${it.i ? "italic " : ""}${it.b ? "700" : "400"} ${px}px ${FACE[it.font]}`;
/** The rows a text falls into. wide: the page, in points */
export function rowsOf(it, wide) { const g = pen(); g.font = css(it, 100); return lines(g, it.text, it.w ? ((it.w * wide) / it.size) * 100 + 1 : Infinity); }
export function widthOf(it, wide) { const g = pen(); g.font = css(it, 100); return (Math.max(1, ...it.text.split("\n").map((t) => g.measureText(t).width)) * it.size) / 100 / wide; }
const col = (h) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); return rgb(...v); }, f = (v) => Math.round(v * 1000) / 1000;

export async function changed(pdf, items, { step }) {
  let d; try { d = await load(pdf.bytes); } catch (e) { if (/encrypted/i.test(e.message)) throw new Error("This PDF is locked. Use Unlock PDF first.", { cause: e }); throw e; } const put = hider(d), fonts = {}, pics = {}, cx = d.context, pages = [...new Set(items.map((i) => i.n))].sort((a, b) => a - b); let soft = null;
  for (const [k, n] of pages.entries()) {
    await step(k / pages.length, `Page ${n}`); const pg = await pdf.doc.getPage(n), v = pg.getViewport({ scale: 1 }), page = d.getPage(n - 1), W = v.width, H = v.height, pt = (x, y) => v.convertToPdfPoint(x * W, y * H).map(f), hid = [];
    const raw = (body, gs = "") => { page.node.normalize(); if (gs) { soft ||= cx.register(cx.obj({ BM: "Multiply", ca: 0.55 })); page.node.setExtGState(PDFName.of("PipM"), soft); } page.node.addContentStream(cx.register(cx.flateStream(`q ${gs}${body} Q\n`))); }, tone = (h, op) => { const c = col(h); return `${f(c.red)} ${f(c.green)} ${f(c.blue)} ${op}`; }, box = (a) => `${[[a.x, a.y], [a.x + a.w, a.y], [a.x + a.w, a.y + a.h], [a.x, a.y + a.h]].map((p, i) => `${pt(...p).join(" ")} ${i ? "l" : "m"}`).join(" ")} h`;
    // what covers old words goes under everything new
    const mine = items.filter((i) => i.n === n); for (const it of mine) if (it.cover) raw(`${tone(it.cover.color, "rg")} ${box(it.cover)} f`);
    for (const it of mine) {
      if (it.kind === "cover") raw(`${tone(it.color, "rg")} ${box(it)} f`);
      else if (it.kind === "mark") raw(`${tone(it.color, "rg")} ${box(it)} f`, "/PipM gs ");
      else if (it.kind === "draw") { const p = it.pts.map(([x, y]) => pt(it.x + x * it.w, it.y + y * it.h)); raw(`${tone(it.color, "RG")} ${it.thick} w 1 J 1 j ${p.length < 2 ? `${p[0].join(" ")} m ${p[0].join(" ")} l` : p.map((q, i) => (i ? (i === p.length - 1 ? `${q.join(" ")} l` : (() => { const r = p[i + 1], m = [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2].map(f); return `${q.join(" ")} ${m.join(" ")} y`; })()) : `${q.join(" ")} m`)).join(" ")} S`); }
      else if (it.kind === "shape") {
        const pre = `${tone(it.color, "RG")} ${tone(it.fill || it.color, "rg")} ${it.thick} w 1 J 1 j`; if (it.form === "box") raw(`${pre} ${box(it)} ${it.fill ? "B" : "S"}`);
        else if (it.form === "oval") { const c = 0.5523, a = it.w / 2, b = it.h / 2, x = it.x + a, y = it.y + b, p = (i, j) => pt(x + i * a, y + j * b).join(" "); raw(`${pre} ${p(1, 0)} m ${p(1, c)} ${p(c, 1)} ${p(0, 1)} c ${p(-c, 1)} ${p(-1, c)} ${p(-1, 0)} c ${p(-1, -c)} ${p(-c, -1)} ${p(0, -1)} c ${p(c, -1)} ${p(1, -c)} ${p(1, 0)} c h ${it.fill ? "B" : "S"}`); }
        else { const [s, e] = endsOf(it), A = [s[0] * W, s[1] * H], B = [e[0] * W, e[1] * H], t = Math.atan2(B[1] - A[1], B[0] - A[0]), L = Math.max(8, it.thick * 4), at = (q) => v.convertToPdfPoint(...q).map(f).join(" "), wing = (o) => [B[0] - L * Math.cos(t + o), B[1] - L * Math.sin(t + o)]; raw(it.form === "arrow" ? `${tone(it.color, "RG")} ${tone(it.color, "rg")} ${it.thick} w 1 J 1 j ${at(A)} m ${at([B[0] - L * 0.6 * Math.cos(t), B[1] - L * 0.6 * Math.sin(t)])} l S ${at(B)} m ${at(wing(0.45))} l ${at(wing(-0.45))} l h f` : `${pre} ${at(A)} m ${at(B)} l S`); }
      } else if (it.kind === "pic") { const b = await (await fetch(it.src)).arrayBuffer(), im = (pics[it.src] ||= /^data:image\/png/.test(it.src) ? await d.embedPng(b) : await d.embedJpg(b)); page.drawImage(im, { ...spot(v, it.x * W, it.y * H, it.h * H), width: it.w * W, height: it.h * H }); }
      else if (it.kind === "text" && it.text.trim()) {
        const rows = rowsOf(it, W), key = `${it.font}${it.b ? 1 : 0}${it.i ? 1 : 0}`, font = (fonts[key] ||= await d.embedFont(StandardFonts[STD[it.font][(it.b ? 1 : 0) + (it.i ? 2 : 0)]])), x = it.x * W, y0 = it.y * H, can = (() => { try { rows.forEach((r) => font.encodeText(r)); return true; } catch { return false; } })();
        if (can) for (const [i, r] of rows.entries()) { if (!r) continue; const { rotate, ...p } = spot(v, x, y0 + (i * LEAD + BASE[it.font]) * it.size, 0); page.drawText(r, { ...p, rotate, size: it.size, font, color: col(it.color), blendMode: BlendMode.Normal }); }
        else { // other scripts are drawn as a sharp picture, with the words behind it
          const s = Math.min(6, 4000 / (it.size * 10)), g0 = pen(); g0.font = css(it, it.size * s); const ws = rows.map((r) => g0.measureText(r).width), pad = it.size * 0.4, w = Math.max(...ws) / s + pad * 2, h = rows.length * LEAD * it.size + pad * 2, c = canvas(w * s, h * s), g = c.getContext("2d"); g.font = css(it, it.size * s); g.fillStyle = it.color; rows.forEach((r, i) => g.fillText(r, pad * s, (pad + (i * LEAD + BASE[it.font]) * it.size) * s)); const im = await d.embedPng(await (await toBlob(c)).arrayBuffer()); c.width = 0; page.drawImage(im, { ...spot(v, x - pad, y0 - pad, h), width: w, height: h });
          rows.forEach((r, i) => { for (const m of r.matchAll(/\S+/g)) hid.push({ t: m[0], x: x + g0.measureText(r.slice(0, m.index)).width / s, w: g0.measureText(m[0]).width / s, base: y0 + (i * LEAD + BASE[it.font]) * it.size, size: it.size }); });
        }
      }
    }
    put(page, v, hid); pg.cleanup();
  }
  return pdfBlob(d);
}
/** A line goes from one corner of its box to the other. dir: which corners */
export const endsOf = (it) => { const l = it.x, r = it.x + it.w, t = it.y, b = it.y + it.h; return { rd: [[l, t], [r, b]], ld: [[r, t], [l, b]], ru: [[l, b], [r, t]], lu: [[r, b], [l, t]] }[it.dir || "rd"]; };
