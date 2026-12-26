// Writes the PDF: pages in their new order, changed words and pictures, comments that other readers know, form answers, bookmarks and the password.
import { PDFBool, PDFDict, PDFHexString, PDFName, PDFNumber, PDFPageTree, PDFString, StandardFonts } from "pdf-lib";
import { hider } from "../tools/hide.js";
import { load, openPdf, spot } from "../tools/pdf.js";
import { canvas, toBlob } from "../tools/use.js";
import { baseOf, boxOf, CORNERS, cloud, endsOf, everyPage, FACE, leadOf, longOf, rectOut, rowsOf, SIGNS, swing } from "./pdfbits.js";
import { dropNotes, takeOut } from "./pdfin.js";

const N = (s) => PDFName.of(s), f = (v) => Math.round(v * 1000) / 1000, rgb = (h) => [1, 3, 5].map((i) => f(parseInt(h.slice(i, i + 2), 16) / 255)), STD = { sans: ["Helvetica", "HelveticaBold", "HelveticaOblique", "HelveticaBoldOblique"], serif: ["TimesRoman", "TimesRomanBold", "TimesRomanItalic", "TimesRomanBoldItalic"], mono: ["Courier", "CourierBold", "CourierOblique", "CourierBoldOblique"] };
const css = (it, px) => `${it.i ? "italic " : ""}${it.b ? "700" : "400"} ${px}px ${FACE[it.font]}`, stamp = (d) => { const p = (v) => String(v).padStart(2, "0"); return PDFString.of(`D:${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`); };

function painter(d) {
  const cx = d.context, fonts = {}, looks = {}, pics = {}; let named = 0;
  const fontOf = async (it) => { const k = `PipT${it.font[1]}${it.b ? 1 : 0}${it.i ? 1 : 0}`; return [k, (fonts[k] ||= await d.embedFont(StandardFonts[STD[it.font][(it.b ? 1 : 0) + (it.i ? 2 : 0)]]))]; };
  const soft = (op, mul) => { const k = `PipG${Math.round(op * 100)}${mul ? "m" : ""}`; looks[k] ||= cx.register(cx.obj({ Type: "ExtGState", ca: op, CA: op, ...(mul ? { BM: "Multiply" } : {}) })); return [k, looks[k]]; };
  const image = async (src) => (pics[src] ||= await (async () => { const b = await (await fetch(src)).arrayBuffer(), u = new Uint8Array(b, 0, 4), im = u[0] === 0x89 ? await d.embedPng(b) : await d.embedJpg(b); return [`PipX${named++}`, im]; })());
  /** The drawing of one thing in the page's own measures → { ops, res, hid } */
  return async (it, v) => {
    const W = v.width, H = v.height, res = { Font: {}, ExtGState: {}, XObject: {} }, hid = [], pt = (x, y) => v.convertToPdfPoint(x * W, y * H).map(f), P = (x, y) => pt(x, y).join(" "), tone = (h, op) => `${rgb(h).join(" ")} ${op}`, box = (a) => `${P(a.x, a.y)} m ${P(a.x + a.w, a.y)} l ${P(a.x + a.w, a.y + a.h)} l ${P(a.x, a.y + a.h)} l h`, out = [];
    const mul = it.kind === "mark" ? !it.style || it.style === "hi" : !!it.wide, op = it.op ?? 1; if (op < 1 || mul) { const [k, r] = soft(op, mul); res.ExtGState[k] = r; out.push(`/${k} gs`); }
    if (it.rot) { const b = boxOf(it, W, H), [x, y] = pt(b.x + b.w / 2, b.y + b.h / 2), a = (-it.rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); out.push(`${f(c)} ${f(s)} ${f(-s)} ${f(c)} ${f(x - c * x + s * y)} ${f(y - s * x - c * y)} cm`); }
    if (it.kind === "cover") out.push(tone(it.color, "rg"), box(it), "f");
    else if (it.kind === "mark") for (const [x, y, w, h] of it.r) {
      if (!it.style || it.style === "hi") out.push(tone(it.color, "rg"), box({ x, y, w, h }), "f");
      else { const t = Math.max(0.7, h * H * 0.06), low = it.style === "strike" ? y + h * 0.56 : y + h * 0.97; out.push(tone(it.color, "RG"), `${f(t)} w`); if (it.style === "squig") { const k = Math.max(1.6, h * H * 0.12), n = Math.max(2, Math.round((w * W) / k)); out.push(Array.from({ length: n + 1 }, (_, i) => `${P(x + (w * i) / n, low - (i % 2 ? k * 0.7 : 0) / H)} ${i ? "l" : "m"}`).join(" "), "S"); } else out.push(`${P(x, low)} m ${P(x + w, low)} l S`); }
    } else if (it.kind === "draw") { const p = it.pts.map(([x, y]) => pt(it.x + x * it.w, it.y + y * it.h)); out.push(tone(it.color, "RG"), `${it.thick} w 1 J 1 j`, p.length < 2 ? `${p[0].join(" ")} m ${p[0].join(" ")} l` : p.map((q, i) => (i ? (i === p.length - 1 ? `${q.join(" ")} l` : (() => { const r = p[i + 1], m = [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2].map(f); return `${q.join(" ")} ${m.join(" ")} y`; })()) : `${q.join(" ")} m`)).join(" "), "S"); }
    else if (it.kind === "shape") {
      const end = it.fill ? "B" : "S"; out.push(tone(it.color, "RG"), tone(it.fill || it.color, "rg"), `${it.thick} w 1 J 1 j`); if (it.dash) out.push(`[${it.thick * 3} ${it.thick * 2.5}] 0 d`);
      const poly = (l, close) => `${l.map((q, i) => `${P(it.x + q[0] * it.w, it.y + q[1] * it.h)} ${i ? "l" : "m"}`).join(" ")}${close ? " h" : ""}`;
      if (it.form === "box") out.push(box(it), end); else if (CORNERS[it.form]) out.push(poly(CORNERS[it.form], true), end); else if (SIGNS[it.form]) for (const l of SIGNS[it.form]) out.push(poly(l), "S");
      else if (it.form === "oval" || it.form === "dot") { const c = 0.5523, a = it.w / 2, b = it.h / 2, x = it.x + a, y = it.y + b, p = (i, j) => P(x + i * a, y + j * b); out.push(`${p(1, 0)} m ${p(1, c)} ${p(c, 1)} ${p(0, 1)} c ${p(-c, 1)} ${p(-1, c)} ${p(-1, 0)} c ${p(-1, -c)} ${p(-c, -1)} ${p(0, -1)} c ${p(c, -1)} ${p(1, -c)} ${p(1, 0)} c h`, it.form === "dot" ? "f" : end); }
      else if (it.form === "cloud") { const q = (p) => P(it.x + p[0] / W, it.y + p[1] / H); cloud(it.w * W, it.h * H).forEach(([a, b, c, e], i) => out.push(`${i ? "" : `${q(a)} m `}${q(b)} ${q(c)} ${q(e)} c`)); out.push("h", end); }
      else { const [s, e] = endsOf(it), A = [s[0] * W, s[1] * H], B = [e[0] * W, e[1] * H], t = Math.atan2(B[1] - A[1], B[0] - A[0]), L = Math.max(8, it.thick * 4), Q = (q) => v.convertToPdfPoint(...q).map(f).join(" "), head = (E, u) => `${Q(E)} m ${Q([E[0] - L * Math.cos(u + 0.45), E[1] - L * Math.sin(u + 0.45)])} l ${Q([E[0] - L * Math.cos(u - 0.45), E[1] - L * Math.sin(u - 0.45)])} l h f`, back = (E, u) => [E[0] - L * 0.6 * Math.cos(u), E[1] - L * 0.6 * Math.sin(u)], one = /arrow|both/.test(it.form), two = it.form === "both"; out.push(`${Q(two ? back(A, t + Math.PI) : A)} m ${Q(one ? back(B, t) : B)} l S`); if (one) out.push(head(B, t)); if (two) out.push(head(A, t + Math.PI)); }
    } else if (it.kind === "pic") { const [k, im] = await image(it.src), { x, y, rotate } = spot(v, it.x * W, it.y * H, it.h * H), a = (rotate.angle * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), w = it.w * W, h = it.h * H; res.XObject[k] = im.ref; out.push(`${f(c * w)} ${f(s * w)} ${f(-s * h)} ${f(c * h)} ${f(x)} ${f(y)} cm /${k} Do`); }
    else if (it.kind === "text") {
      if (it.bg || it.edge) { const b = boxOf(it, W, H), p = 3; const r = { x: b.x - p / W, y: b.y - p / H, w: b.w + (2 * p) / W, h: b.h + (2 * p) / H }; if (it.bg) out.push(tone(it.bg, "rg"), box(r), "f"); if (it.edge) out.push(tone(it.edge, "RG"), "1 w", box(r), "S"); }
      if (it.text.trim()) {
        const rows = rowsOf(it, W), [key, font] = await fontOf(it), k = it.k || 1, x = it.x * W, y0 = it.y * H, lead = leadOf(it), base = baseOf(it), can = (() => { try { rows.forEach((r) => font.encodeText(r)); return true; } catch { return false; } })(), wide = boxOf(it, W, H).w * W, left = (w) => (it.align === "center" ? (wide - w) / 2 : it.align === "right" ? wide - w : 0);
        if (can) { res.Font[key] = font.ref; for (const [i, r] of rows.entries()) { if (!r) continue; const w = font.widthOfTextAtSize(r, it.size) * k, X = x + left(w), Y = y0 + (i * lead + base) * it.size, s = spot(v, X, Y, 0), a = (s.rotate.angle * Math.PI) / 180; out.push(`BT /${key} ${it.size} Tf ${f(k * 100)} Tz ${tone(it.color, "rg")} ${f(Math.cos(a))} ${f(Math.sin(a))} ${f(-Math.sin(a))} ${f(Math.cos(a))} ${f(s.x)} ${f(s.y)} Tm ${font.encodeText(r)} Tj ET`); } }
        else { // other scripts are drawn as a sharp picture, with the words behind it
          const s = Math.min(6, 4000 / (it.size * 10)), g0 = canvas(1, 1).getContext("2d"); g0.font = css(it, it.size * s); const ws = rows.map((r) => (g0.measureText(r).width / s) * k), pad = it.size * 0.4, w = Math.max(...ws, wide) + pad * 2, h = rows.length * lead * it.size + pad * 2, c = canvas(w * s, h * s), g = c.getContext("2d"); g.font = css(it, it.size * s); g.fillStyle = it.color; g.scale(k, 1); rows.forEach((r, i) => g.fillText(r, ((pad + left(ws[i])) * s) / k, (pad + (i * lead + base) * it.size) * s)); const im = await d.embedPng(await (await toBlob(c)).arrayBuffer()), n = `PipX${named++}`, q = spot(v, x - pad, y0 - pad, h), a = (q.rotate.angle * Math.PI) / 180; c.width = 0; res.XObject[n] = im.ref; out.push(`q ${f(Math.cos(a) * w)} ${f(Math.sin(a) * w)} ${f(-Math.sin(a) * h)} ${f(Math.cos(a) * h)} ${f(q.x)} ${f(q.y)} cm /${n} Do Q`);
          rows.forEach((r, i) => { for (const m of r.matchAll(/\S+/g)) hid.push({ t: m[0], x: x + left(ws[i]) + (g0.measureText(r.slice(0, m.index)).width / s) * k, w: (g0.measureText(m[0]).width / s) * k, base: y0 + (i * lead + base) * it.size, size: it.size }); });
        }
        if (it.u || it.s) for (const [i, r] of rows.entries()) { const w = can ? font.widthOfTextAtSize(r, it.size) * k : longOf(it, r), X = x + left(w), t = Math.max(0.5, it.size * 0.055); for (const y of [it.u && 0.13, it.s && -0.27]) if (y !== false && y !== undefined) out.push(tone(it.color, "RG"), `${f(t)} w ${v.convertToPdfPoint(X, y0 + (i * lead + base + y) * it.size).map(f).join(" ")} m ${v.convertToPdfPoint(X + w, y0 + (i * lead + base + y) * it.size).map(f).join(" ")} l S`); }
      }
    }
    return { ops: `q ${out.join("\n")} Q`, res, hid };
  };
}
const TYPE = { hi: "Highlight", under: "Underline", strike: "StrikeOut", squig: "Squiggly" };
/** One comment, as other PDF readers know it. */
function comment(cx, page, v, it, drawn) {
  const W = v.width, H = v.height, pt = (x, y) => v.convertToPdfPoint(x * W, y * H).map(f), b = boxOf(it, W, H), pad = it.kind === "draw" || it.kind === "shape" ? (it.thick / 2 + (/arrow|both|cloud/.test(it.form) ? 9 : 1)) : it.kind === "text" ? 4 : 0, q = [pt(b.x - pad / W, b.y - pad / H), pt(b.x + b.w + pad / W, b.y + b.h + pad / H)], rect = [Math.min(q[0][0], q[1][0]), Math.min(q[0][1], q[1][1]), Math.max(q[0][0], q[1][0]), Math.max(q[0][1], q[1][1])];
  const T = (s) => PDFHexString.fromText(s), o = { Type: "Annot", Rect: rect, F: 4, P: page.ref, NM: PDFString.of(`pip-${it.id || ""}`.slice(0, 40)), T: T(it.by || "Me"), M: stamp(new Date(it.at || Date.now())), CreationDate: stamp(new Date(it.at || Date.now())), C: it.color ? rgb(it.color) : [1, 0.85, 0.3], CA: it.op ?? 1 }; if (it.note || it.kind === "text") o.Contents = T(it.kind === "text" ? it.text : it.note);
  if (it.kind === "note") { const [x, y] = pt(it.x, it.y); Object.assign(o, { Subtype: "Text", Name: "Comment", Rect: [x, y - 20, x + 20, y], F: 28 }); }
  else if (it.kind === "mark") Object.assign(o, { Subtype: TYPE[it.style || "hi"], QuadPoints: it.r.flatMap(([x, y, w, h]) => [pt(x, y), pt(x + w, y), pt(x, y + h), pt(x + w, y + h)]).flat() });
  else if (it.kind === "draw") Object.assign(o, { Subtype: "Ink", InkList: [it.pts.flatMap(([x, y]) => pt(it.x + x * it.w, it.y + y * it.h))], BS: { W: it.thick } });
  else if (it.kind === "shape") { const line = /^(line|arrow|both)$/.test(it.form); Object.assign(o, { Subtype: line ? "Line" : it.form === "oval" ? "Circle" : CORNERS[it.form] ? "Polygon" : "Square", BS: { W: it.thick, ...(it.dash ? { S: "D", D: [it.thick * 3, it.thick * 2.5] } : {}) }, ...(it.fill ? { IC: rgb(it.fill) } : {}) }); if (line) { const [s, e] = endsOf(it); o.L = [...pt(...s), ...pt(...e)]; o.LE = [it.form === "both" ? "ClosedArrow" : "None", it.form === "line" ? "None" : "ClosedArrow"]; } if (CORNERS[it.form]) o.Vertices = CORNERS[it.form].flatMap(([x, y]) => pt(it.x + x * it.w, it.y + y * it.h)); if (it.form === "cloud") o.BE = { S: "C", I: 1 }; }
  else if (it.kind === "text") Object.assign(o, { Subtype: "FreeText", DA: PDFString.of(`/Helv ${it.size} Tf ${rgb(it.color).join(" ")} rg`), Q: { center: 1, right: 2 }[it.align] || 0 }); else if (it.kind === "pic") Object.assign(o, { Subtype: "Stamp", Name: "PipStamp" });
  if (drawn) o.AP = { N: cx.register(cx.stream(drawn.ops, { Type: "XObject", Subtype: "Form", BBox: rect, Resources: { Font: drawn.res.Font, ExtGState: drawn.res.ExtGState, XObject: drawn.res.XObject } })) };
  page.node.addAnnot(cx.register(cx.obj(o)));
}
/** Writes the answers of a form. What the form's own letters cannot write comes back, to be drawn on the page. */
async function answer(d, form, flat) {
  const { PDFCheckBox, PDFDropdown, PDFOptionList, PDFRadioGroup, PDFTextField } = await import("pdf-lib"), F = d.getForm(), font = await d.embedFont(StandardFonts.Helvetica), odd = [];
  for (const [name, v] of Object.entries(form)) { let x; try { x = F.getField(name); } catch { continue; } try {
    if (x instanceof PDFCheckBox) { if (v) x.check(); else x.uncheck(); } else if (x instanceof PDFRadioGroup) { if (v) { const i = x.getOptions().indexOf(v); x.select(i >= 0 ? v : x.getOptions()[Number(v)] ?? v); } else x.clear(); } else if (x instanceof PDFDropdown || x instanceof PDFOptionList) { if (v && v.length) x.select(v); else x.clear(); }
    else if (x instanceof PDFTextField) { let ok = true; try { font.encodeText(v.replace(/\r?\n/g, " ")); } catch { ok = false; } if (ok) { const most = x.getMaxLength(); x.setText(most !== undefined ? v.slice(0, most) : v); } else { x.setText(""); odd.push(name); } }
  } catch { odd.push(name); } }
  try { F.updateFieldAppearances(font); } catch { F.acroForm.dict.set(N("NeedAppearances"), PDFBool.True); } if (flat) try { F.flatten(); } catch { /* some forms cannot be made fixed; the answers are in it all the same */ } return odd;
}
/** The list of bookmarks: [{ t, page: ref, kids }] */
export function outline(d, list) {
  const cx = d.context, root = cx.nextRef(), make = (l, up) => { const refs = l.map(() => cx.nextRef()); let n = 0; l.forEach((b, i) => { const o = { Title: PDFHexString.fromText(b.t), Parent: up, ...(b.page ? { Dest: [b.page, "Fit"] } : {}), ...(i ? { Prev: refs[i - 1] } : {}), ...(i < l.length - 1 ? { Next: refs[i + 1] } : {}) }; n++; if (b.kids?.length) { const k = make(b.kids, refs[i]); Object.assign(o, { First: k.first, Last: k.last, Count: -k.n }); } cx.assign(refs[i], cx.obj(o)); }); return { first: refs[0], last: refs.at(-1), n }; };
  if (!list.length) return d.catalog.delete(N("Outlines")); const k = make(list, root); cx.assign(root, cx.obj({ Type: "Outlines", First: k.first, Last: k.last, Count: k.n })); d.catalog.set(N("Outlines"), root); d.catalog.set(N("PageMode"), N("UseOutlines"));
}

/**
 * s: { main, pages: [{ id, src, n, turn }], items, form, deco, dropped, marks, meta, lock }. srcs: Map of open files. → Blob
 * flat: comments become part of the page. bare: without password. only: just these pages (places in the list)
 */
export async function build(s, srcs, { step, signal }, { flat, bare, only } = {}) {
  const first = srcs.get(s.main), d = await load(first.bytes), cx = d.context, old = d.getPages(), used = new Set(), want = new Map(), list = [], pages = only ? only.map((i) => s.pages[i]) : s.pages;
  pages.forEach((p, k) => { if (p.src === s.main && !used.has(p.n)) { used.add(p.n); list[k] = old[p.n - 1]; } else { if (!want.has(p.src)) want.set(p.src, []); want.get(p.src).push([k, p.n]); } });
  for (const [id, l] of want) { const c = await d.copyPages(await load(srcs.get(id).bytes), l.map((x) => x[1] - 1)); l.forEach(([k], i) => { list[k] = c[i]; }); }
  if (want.size || list.length !== old.length || list.some((p, i) => p !== old[i])) { for (const p of list) for (const k of ["Resources", "MediaBox", "CropBox", "Rotate"]) { const v = p.node.getInheritableAttribute(N(k)); if (v) p.node.set(N(k), v); } const tree = PDFPageTree.withContext(cx), root = cx.register(tree); tree.set(N("Kids"), cx.obj(list.map((p) => p.ref))); tree.set(N("Count"), PDFNumber.of(list.length)); for (const p of list) p.node.set(N("Parent"), root); d.catalog.set(N("Pages"), root); d.pageCache?.invalidate?.(); d.pageCount = undefined; for (const k of ["PageLabels", "OpenAction"]) d.catalog.delete(N(k)); }
  let odd = []; if (Object.keys(s.form).length || flat) try { odd = (await answer(d, s.form, flat)) || []; } catch (e) { if (Object.keys(s.form).length) throw new Error("The answers of this form could not be written into it.", { cause: e }); }
  const paint = painter(d), put = hider(d), deco = Object.values(s.deco).some(Boolean);
  for (const [i, p] of pages.entries()) {
    const mine = s.items.filter((x) => x.p === p.id && x.kind !== "hide"), drop = s.dropped[p.src]?.[p.n]; if (!mine.length && !p.turn && !deco && !drop && !odd.length) continue; if (signal?.aborted) throw new Error("stopped"); await step?.(i / pages.length, `Page ${i + 1} of ${pages.length}`);
    const src = srcs.get(p.src), pg = await src.doc.getPage(p.n), page = list[i], views = {}, view = (t) => (views[t] ??= pg.getViewport({ scale: 1, rotation: (pg.rotate + t) % 360 }));
    const gone = { lines: mine.flatMap((x) => x.gone?.lines || []), pics: mine.flatMap((x) => x.gone?.pics || []) }; if (gone.lines.length || gone.pics.length) { const n = takeOut(d, page, view(0), gone); for (const x of [...mine]) if (x.gone && x.paper && (!n || x.gone.cover)) for (const l of x.gone.lines) mine.unshift({ kind: "cover", color: x.paper, x: (l.x - 1) / view(0).width, y: (l.base - l.size * 0.92) / view(0).height, w: (l.w + 2) / view(0).width, h: (l.size * 1.2) / view(0).height, t: 0 }); }
    if (drop) dropNotes(d, page, drop); page.node.normalize();
    const add = async (it, low) => { const v = view(it.t || 0), r = await paint(it, v); for (const [k, x] of Object.entries(r.res.Font)) page.node.setFontDictionary(N(k), x); for (const [k, x] of Object.entries(r.res.ExtGState)) page.node.setExtGState(N(k), x); for (const [k, x] of Object.entries(r.res.XObject)) page.node.setXObject(N(k), x); const c = cx.register(cx.flateStream(r.ops)); if (low) page.node.Contents().insert(0, c); else page.node.addContentStream(c); if (r.hid.length && !it.rot) put(page, v, r.hid); };
    if (odd.length) { const l = await pg.getAnnotations(), v = view(0); for (const a of l) if (odd.includes(a.fieldName)) { const [x1, y1] = v.convertToViewportPoint(a.rect[0], a.rect[1]), [x2, y2] = v.convertToViewportPoint(a.rect[2], a.rect[3]), h = Math.abs(y2 - y1), size = a.multiLine ? 10 : Math.min(12, h * 0.62); mine.push({ kind: "text", text: String(s.form[a.fieldName]), size, font: "sans", color: "#111111", x: (Math.min(x1, x2) + 2) / v.width, y: (Math.min(y1, y2) + (a.multiLine ? 2 : (h - size * 1.2) / 2)) / v.height, w: a.multiLine ? (Math.abs(x2 - x1) - 4) / v.width : 0, t: 0 }); } }
    if (deco) { const v = view(p.turn), { under, over } = everyPage(s.deco, only ? only[i] : i, s.pages.length, v.width, v.height, first.name); for (const x of under.reverse()) await add({ ...x, t: p.turn }, true); for (const x of over) await add({ ...x, t: p.turn }); }
    for (const it of mine) { const v = view(it.t || 0); if (it.kind === "link") { const a = v.convertToPdfPoint(it.x * v.width, it.y * v.height), b = v.convertToPdfPoint((it.x + it.w) * v.width, (it.y + it.h) * v.height), to = it.page && list[pages.findIndex((q) => q.id === it.page)]; page.node.addAnnot(cx.register(cx.obj({ Type: "Annot", Subtype: "Link", F: 4, Border: [0, 0, 0], Rect: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])].map(f), ...(to ? { Dest: [to.ref, "Fit"] } : { A: { S: "URI", URI: PDFString.of(encodeURI(decodeURI(it.url || ""))) } }) }))); } else if (it.say && !flat) comment(cx, page, v, it, it.kind === "note" ? null : await paint(it, v)); else if (it.kind !== "note") await add(it); }
    if (p.turn) page.node.set(N("Rotate"), PDFNumber.of((((pg.rotate + p.turn) % 360) + 360) % 360)); pg.cleanup();
  }
  if (s.marks) { const refs = new Map(pages.map((p, i) => [p.id, list[i].ref])), go = (l) => l.map((b) => ({ t: b.t, page: refs.get(b.p), kids: go(b.kids || []) })); outline(d, go(s.marks)); }
  if (s.meta) { if (s.meta.title !== undefined) d.setTitle(s.meta.title, { showInWindowTitleBar: !!s.meta.title }); if (s.meta.author !== undefined) d.setAuthor(s.meta.author); if (s.meta.clean) { d.catalog.delete(N("Metadata")); for (const k of ["Title", "Author", "Subject", "Keywords", "Creator", "Producer", "CreationDate", "ModDate"]) d.getInfoDict?.().delete(N(k)); const names = d.catalog.lookup(N("Names")); if (names instanceof PDFDict) for (const k of ["EmbeddedFiles", "JavaScript"]) names.delete(N(k)); for (const p of list) for (const k of ["PieceInfo", "Metadata", "Thumb"]) p.node.delete(N(k)); d.catalog.delete(N("OpenAction")); d.catalog.delete(N("AA")); } }
  let b = new Blob([await d.save({ useObjectStreams: true, updateFieldAppearances: false })], { type: "application/pdf" });
  const boxes = s.items.filter((x) => x.kind === "hide").flatMap((x) => { const i = pages.findIndex((p) => p.id === x.p); return i < 0 ? [] : [{ n: i + 1, ...rectOut(swing(pages[i].turn, x.t || 0), x) }]; });
  if (boxes.length) { const { blackout } = await import("../tools/seek.js"), p = await openPdf(new File([b], "a.pdf")); try { b = await blackout(p, boxes, s.white, { step: step || (async () => {}), signal: signal || new AbortController().signal }); } finally { p.close(); } }
  if (s.lock?.word && !bare) { const { lock } = await import("../tools/locks.js"); b = await lock(new Uint8Array(await b.arrayBuffer()), s.lock.word, s.lock); }
  return b;
}
/** Changes one of the open files itself, page for page: the crop. make(d) → nothing */
export async function redo(src, make) { const d = await load(src.bytes); await make(d); return new File([await d.save({ useObjectStreams: true, updateFieldAppearances: false })], `${src.name}.pdf`, { type: "application/pdf" }); }
/** An empty page, or pictures as pages, as a file of its own. */
export async function fromPics(list) { const { PDFDocument } = await import("pdf-lib"), d = await PDFDocument.create(); for (const { src, w, h } of list) { const p = d.addPage([w, h]); if (src) { const b = await (await fetch(src)).arrayBuffer(), im = new Uint8Array(b, 0, 1)[0] === 0x89 ? await d.embedPng(b) : await d.embedJpg(b); p.drawImage(im, { x: 0, y: 0, width: w, height: h }); } } return new File([await d.save()], "pages.pdf", { type: "application/pdf" }); }
