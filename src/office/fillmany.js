// One form, many people: the boxes of a PDF and the columns of a list.
import { canvas, zipAll } from "../tools/use.js";
import { load } from "../tools/pdf.js";
import { addBoxes, gaps } from "./gaps.js";
import { openBook } from "./sheets.js";

/** The first sheet with something in it → { heads, rows } of words */
export async function listOf(file) {
  const b = await openBook(file), ids = b.data.sheetOrder; for (const id of ids) { const s = b.data.sheets[id], ys = Object.keys(s.cellData || {}).map(Number).sort((a, c) => a - c); if (ys.length < 2) continue; const wide = Math.max(...ys.flatMap((y) => Object.keys(s.cellData[y]).map(Number))) + 1, look = (c) => { const st = typeof c.s === "string" ? b.data.styles?.[c.s] : c.s, p = st?.n?.pattern || ""; if (typeof c.v === "number" && /[dy]/i.test(p) && c.v > 1 && c.v < 1e5) return new Date(Math.round((c.v - 25569) * 864e5)).toLocaleDateString("en-GB", { timeZone: "UTC", day: "2-digit", month: "short", year: "numeric" }); if (typeof c.v === "number" && /0\.00/.test(p)) return c.v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); return String(c.v); }, rows = ys.map((y) => Array.from({ length: wide }, (_, x) => { const c = s.cellData[y][x]; return c?.v === undefined || c.v === null ? "" : look(c).trim(); })).filter((r) => r.some(Boolean)); if (rows.length > 1) return { heads: rows[0].map((h, i) => h || `Column ${i + 1}`), rows: rows.slice(1), name: file.name }; }
  throw new Error("This list needs a top row with names, and one row for each person below it.");
}
const KIND = (f, L) => (f instanceof L.PDFCheckBox ? "tick" : f instanceof L.PDFTextField ? "text" : f instanceof L.PDFDropdown || f instanceof L.PDFOptionList || f instanceof L.PDFRadioGroup ? "pick" : "");
/** A form with its boxes. When it has none, the empty lines are found and become boxes. → { bytes, fields: [{ name, kind }], found } */
export async function formOf(pdf, { step }) {
  const L = await import("pdf-lib"); let d = await load(pdf.bytes), fields = d.getForm().getFields().map((f) => ({ name: f.getName(), kind: KIND(f, L) })).filter((f) => f.kind); if (fields.length) return { bytes: pdf.bytes, fields, found: false };
  const at = new Map(); for (let n = 1; n <= Math.min(pdf.n, 20); n++) { await step(n / pdf.n, `Looking for empty lines on page ${n}`); const l = await gaps(pdf.doc, n); if (l.length) at.set(n, l); } if (!at.size) throw new Error("No boxes and no empty lines were found on this form. Open it with “Fill & Sign”, draw the boxes with “Draw a Box”, save it, and bring it here again.");
  d = await load(pdf.bytes); await addBoxes(d, pdf.doc, at); const bytes = await d.save(); fields = d.getForm().getFields().map((f) => ({ name: f.getName(), kind: KIND(f, L) })); return { bytes, fields, found: true };
}
const bare = (t) => t.toLowerCase().replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[^\p{L}\p{N}]+/gu, " ").replace(/\b(the|of|your|please|enter|field|text|box|no|number|full)\b/g, " ").replace(/\s+/g, " ").trim();
/** Which column belongs in which box → { box: column number } */
export function matched(fields, heads) {
  const out = {}, h = heads.map(bare); for (const f of fields) { const n = bare(f.name.split(".").at(-1)), words = n.split(" "); let best = -1, top = 0; h.forEach((x, i) => { if (!x || !n) return; const hw = x.split(" "), same = words.filter((w) => w.length > 1 && hw.some((q) => q === w || (w.length > 3 && q.length > 3 && (q.startsWith(w) || w.startsWith(q))))).length, v = x === n ? 9 : same / Math.max(words.length, hw.length) + (n.includes(x) || x.includes(n) ? 0.35 : 0); if (v > top) { top = v; best = i; } }); if (top >= 0.45) out[f.name] = best; } return out;
}
const YES = /^(y|yes|true|1|x|✓|✔|ok|done|on)$/i;
/** The form for one person. values: { box: words } */
export async function filled(bytes, values, flat = true) {
  const L = await import("pdf-lib"), d = await load(bytes), F = d.getForm(), font = await d.embedFont(L.StandardFonts.Helvetica), odd = [];
  for (const [name, v] of Object.entries(values)) { let f; try { f = F.getField(name); } catch { continue; } try {
    if (f instanceof L.PDFCheckBox) { if (YES.test(v.trim())) f.check(); else f.uncheck(); } else if (f instanceof L.PDFTextField) { let ok = true; try { font.encodeText(v); } catch { ok = false; } const most = f.getMaxLength(), t = most ? v.slice(0, most) : v; if (ok) f.setText(t); else { f.setText(""); odd.push([f, t]); } } else { const o = f.getOptions(), hit = o.find((x) => x.toLowerCase() === v.trim().toLowerCase()); if (hit) f.select(hit); } } catch { /* a box that does not take this */ } }
  // letters the form cannot write, like Hindi, are drawn as a picture in the same place. The box goes, or its white ground would hide them.
  const late = []; for (const [f, t] of odd) { for (const w of f.acroField.getWidgets()) { const page = d.getPages().find((p) => p.ref === w.P()) || d.getPages().find((p) => p.node.Annots()?.asArray().some((a) => d.context.lookup(a) === w.dict)); if (page) late.push([page, w.getRectangle(), t]); } try { F.removeField(f); } catch { /* it stays empty */ } }
  try { F.updateFieldAppearances(font); } catch { /* the reader draws them */ } if (flat) try { F.flatten(); } catch { /* some forms cannot be made fixed */ } 
  for (const [page, r, t] of late) { const k = 4, c = canvas(Math.max(4, r.width * k), Math.max(4, r.height * k)), g = c.getContext("2d"), face = (z) => `${z}px "Nirmala UI", "Noto Sans", sans-serif`; let z = Math.min(12, r.height * 0.7) * k; g.font = face(z); const m = g.measureText(t).width; if (m > c.width - 8) { z *= (c.width - 8) / m; g.font = face(z); } g.fillStyle = "#111"; g.textBaseline = "middle"; g.fillText(t, 4, c.height / 2); page.drawImage(await d.embedPng(c.toDataURL()), { x: r.x, y: r.y, width: r.width, height: r.height }); }
  return d.save();
}
export async function allFilled(bytes, people, { one, names, flat }, { step }) {
  const { PDFDocument } = await import("pdf-lib"); if (one) { const all = await PDFDocument.create(); for (const [i, v] of people.entries()) { await step(i / people.length, `${i + 1} of ${people.length}`); const d = await load(await filled(bytes, v, true)); for (const p of await all.copyPages(d, d.getPageIndices())) all.addPage(p); } return new Blob([await all.save()], { type: "application/pdf" }); }
  const l = [], used = new Set(); for (const [i, v] of people.entries()) { await step(i / people.length, `${i + 1} of ${people.length}`); let n = (names[i] || `${i + 1}`).replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 80) || `${i + 1}`, k = 2; while (used.has(n.toLowerCase())) n = `${names[i] || i + 1} ${k++}`; used.add(n.toLowerCase()); l.push([`${n}.pdf`, new Blob([await filled(bytes, v, flat)], { type: "application/pdf" })]); } return zipAll(l);
}
