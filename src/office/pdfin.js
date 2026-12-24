// Looks inside a page of a PDF: where every letter and every picture is put, so that chosen ones can be taken out of the file for good.
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream, PDFRef, PDFStream, decodePDFRawStream } from "pdf-lib";

const N = (s) => PDFName.of(s), WHITE = new Uint8Array(256), END = new Uint8Array(256); for (const c of [0, 9, 10, 12, 13, 32]) WHITE[c] = END[c] = 1; for (const c of "()<>[]{}/%") END[c.charCodeAt(0)] = 1;
const enc = (s) => { const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };

/** The steps of a page → [{ op, a: what it is given, from, to }] with places in the bytes. */
export function steps(b) {
  const out = []; let i = 0, a = [], from = -1;
  const text = () => { const l = []; let deep = 1; i++; while (i < b.length) { let c = b[i++]; if (c === 40) deep++; else if (c === 41 && !--deep) break; if (c === 92) { c = b[i++]; const k = { 110: 10, 114: 13, 116: 9, 98: 8, 102: 12 }[c]; if (k) c = k; else if (c === 13) { if (b[i] === 10) i++; continue; } else if (c === 10) continue; else if (c >= 48 && c < 56) { let v = c - 48; for (let q = 0; q < 2 && b[i] >= 48 && b[i] < 56; q++) v = v * 8 + b[i++] - 48; c = v & 255; } } l.push(c); } return Uint8Array.from(l); };
  const hexes = () => { const l = []; let hi = -1; i++; while (i < b.length && b[i] !== 62) { const v = parseInt(String.fromCharCode(b[i++]), 16); if (Number.isNaN(v)) continue; if (hi < 0) hi = v; else { l.push(hi * 16 + v); hi = -1; } } i++; if (hi >= 0) l.push(hi * 16); return Uint8Array.from(l); };
  const word = () => { const s = i; while (i < b.length && !END[b[i]]) i++; if (i === s) i++; let t = ""; for (let k = s; k < i; k++) t += String.fromCharCode(b[k]); return t; };
  const skip = () => { for (;;) { while (i < b.length && WHITE[b[i]]) i++; if (b[i] !== 37) return; while (i < b.length && b[i] !== 10 && b[i] !== 13) i++; } };
  const one = () => { const c = b[i]; if (c === 40) return { s: text() }; if (c === 60 && b[i + 1] !== 60) return { s: hexes() }; if (c === 60) { i += 2; const d = {}; for (;;) { skip(); if (i >= b.length) break; if (b[i] === 62) { i += 2; break; } const k = one(), v = (skip(), one()); if (k?.n) d[k.n] = v; } return { d }; } if (c === 91) { i++; const l = []; for (;;) { skip(); if (i >= b.length) break; if (b[i] === 93) { i++; break; } l.push(one()); } return { l }; } if (c === 47) { i++; return { n: i < b.length && !END[b[i]] ? word() : "" }; } const w = word(), v = Number(w); return w !== "" && /^[-+.\d]/.test(w) ? { v: Number.isNaN(v) ? parseFloat(w) || 0 : v } : { w }; };
  for (;;) {
    skip(); if (i >= b.length) return out; if (from < 0) from = i; const x = one(); if (!x.w) { a.push(x); continue; }
    if (x.w === "true" || x.w === "false" || x.w === "null") { a.push({ w2: x.w }); continue; }
    if (x.w === "BI") { const d = {}; for (;;) { skip(); if (i >= b.length) break; const k = one(); if (k.w === "ID") break; skip(); if (k.n) d[k.n] = one(); } i++; while (i < b.length && !(b[i] === 69 && b[i + 1] === 73 && WHITE[b[i - 1]] && (i + 2 >= b.length || WHITE[b[i + 2]]))) i++; i += 2; a = [{ d }]; }
    out.push({ op: x.w, a, from, to: i }); a = []; from = -1;
  }
}
const mul = (m, t) => [m[0] * t[0] + m[1] * t[2], m[0] * t[1] + m[1] * t[3], m[2] * t[0] + m[3] * t[2], m[2] * t[1] + m[3] * t[3], m[4] * t[0] + m[5] * t[2] + t[4], m[4] * t[1] + m[5] * t[3] + t[5]];
const at = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]], ONE = [1, 0, 0, 1, 0, 0], pen = () => (pen.g ??= typeof document === "undefined" ? { measureText: () => ({ width: 520 }) } : document.createElement("canvas").getContext("2d"));

/** How wide the letters of a font are, and how many bytes make one letter. */
function fontOf(d) {
  const get = (k) => d.lookup(N(k)), kind = get("Subtype"), num = (x) => (x instanceof PDFNumber ? x.asNumber() : 0);
  if (kind === N("Type0")) {
    const f = get("DescendantFonts")?.lookup(0), W = f?.lookup(N("W")), dw = f?.lookup(N("DW")), any = dw ? num(dw) : 1000, w = new Map(), e = get("Encoding"); let one = false;
    if (W instanceof PDFArray) for (let i = 0; i < W.size(); ) { const a = num(W.lookup(i)), b = W.lookup(i + 1); if (b instanceof PDFArray) { for (let k = 0; k < b.size(); k++) w.set(a + k, num(b.lookup(k))); i += 2; } else { const z = num(b), v = num(W.lookup(i + 2)); if (z - a < 7e4) for (let k = a; k <= z; k++) w.set(k, v); i += 3; } }
    if (e instanceof PDFRawStream) { const t = new TextDecoder("latin1").decode(decodePDFRawStream(e).decode()); one = /begincodespacerange\s*<[\da-f]{2}>/i.test(t); }
    return { two: !one, w: (c) => w.get(c) ?? any };
  }
  const a = num(get("FirstChar")), W = get("Widths"), k = kind === N("Type3") ? num(get("FontMatrix")?.lookup(0)) * 1000 || 1 : 1, miss = num(get("FontDescriptor")?.lookup?.(N("MissingWidth"))), name = String(get("BaseFont") || "");
  if (W instanceof PDFArray) { const l = Array.from({ length: W.size() }, (_, i) => num(W.lookup(i))); return { w: (c) => (l[c - a] ?? miss) * k }; }
  const face = /cour/i.test(name) ? "Courier New" : /times/i.test(name) ? "Times New Roman" : "Arial", seen = []; return { w: (c) => { if (seen[c] === undefined) { const g = pen(); g.font = `${/ital|obl/i.test(name) ? "italic " : ""}${/bold/i.test(name) ? "700 " : ""}1000px "${face}"`; seen[c] = g.measureText(new TextDecoder("windows-1252").decode(Uint8Array.of(c))).width; } return seen[c]; } };
}
const bytesIn = (o) => (o instanceof PDFRawStream ? decodePDFRawStream(o).decode() : o instanceof PDFStream ? o.getContents() : new Uint8Array()), hex = (l) => { let s = ""; for (const c of l) s += c.toString(16).padStart(2, "0"); return s; };
const join = (l) => { const o = new Uint8Array(l.reduce((n, x) => n + x.length + 1, 0)); let i = 0; for (const x of l) { o.set(x, i); i += x.length; o[i++] = 10; } return o; };
export function streamOf(page) { const c = page.node.lookup(N("Contents")); if (c instanceof PDFArray) return join(Array.from({ length: c.size() }, (_, i) => { try { return bytesIn(c.lookup(i)); } catch { return new Uint8Array(); } })); return c ? bytesIn(c) : new Uint8Array(); }

/**
 * Goes through one page. word(x, y, size) says whether the letter with its middle there is to go, pic(i) the same for the picture number i.
 * Letters that go leave their room behind, so nothing else moves. → { bytes, res, gone, pics: [{ i, m, name }] }, bytes only when something went
 */
function walk(cx, b, res, start, word, pic, seen, deep = 0) {
  const fonts = new Map(), fontsIn = res?.lookup(N("Font")), objs = res?.lookup(N("XObject")), cuts = [], swap = {}; let gone = 0;
  const S = { m: start, f: null, z: 0, c: 0, w: 0, h: 1, l: 0, r: 0, t: 0 }, kept = []; let s = S, tm = ONE, tl = ONE; const n = (o, i) => o.a[i]?.v || 0, next = () => { tl = mul([1, 0, 0, 1, 0, -s.l], tl); tm = tl; };
  const show = (o, list, before = "") => {
    const f = s.f, parts = []; let lost = 0, run = []; if (seen) { if (s.t === 3) seen.hidden = (seen.hidden || 0) + 1; else seen.plain = (seen.plain || 0) + 1; } if (!f) return; const push = () => { if (run.length) { parts.push(`<${hex(run)}>`); run = []; } }, step = (v) => { tm = mul([1, 0, 0, 1, v, 0], tm); };
    for (const x of list) {
      if (x.v !== undefined) { push(); parts.push(`${x.v}`); step((-x.v / 1000) * s.z * s.h); continue; } if (!x.s) continue;
      for (let i = 0; i < x.s.length; i += f.two ? 2 : 1) {
        const code = f.two ? (x.s[i] << 8) | (x.s[i + 1] || 0) : x.s[i], w = (f.w(code) / 1000) * s.z, more = s.c + (!f.two && code === 32 ? s.w : 0), adv = (w + more) * s.h, M = mul(tm, s.m), p = at(M, (w * s.h) / 2, s.r), size = Math.hypot(M[2], M[3]) * Math.abs(s.z);
        if (word?.(p[0], p[1], size)) { push(); parts.push(`${s.z ? Math.round((-(w + more) * 1e6) / s.z) / 1e3 : 0}`); lost++; } else { run.push(x.s[i]); if (f.two) run.push(x.s[i + 1] || 0); }
        step(adv);
      }
    }
    push(); if (lost) { gone += lost; cuts.push([o.from, o.to, enc(`${before}[${parts.join(" ")}] TJ`)]); }
  };
  for (const o of steps(b)) {
    switch (o.op) {
      case "q": kept.push({ ...s }); break; case "Q": if (kept.length) s = kept.pop(); break;
      case "cm": s.m = mul([0, 1, 2, 3, 4, 5].map((i) => n(o, i)), s.m); break;
      case "BT": tm = tl = ONE; break; case "Tc": s.c = n(o, 0); break; case "Tw": s.w = n(o, 0); break; case "Tz": s.h = n(o, 0) / 100; break; case "TL": s.l = n(o, 0); break; case "Ts": s.r = n(o, 0); break; case "Tr": s.t = n(o, 0); break;
      case "Tf": { const k = o.a[0]?.n; if (!fonts.has(k)) { let f = null; try { const d = fontsIn?.lookup(N(k)); f = d instanceof PDFDict ? fontOf(d) : null; } catch { /* a font that is not there */ } fonts.set(k, f); } s.f = fonts.get(k); s.z = n(o, 1); break; }
      case "Td": tl = mul([1, 0, 0, 1, n(o, 0), n(o, 1)], tl); tm = tl; break; case "TD": s.l = -n(o, 1); tl = mul([1, 0, 0, 1, n(o, 0), n(o, 1)], tl); tm = tl; break;
      case "Tm": tl = tm = [0, 1, 2, 3, 4, 5].map((i) => n(o, i)); break; case "T*": next(); break;
      case "Tj": show(o, o.a); break; case "TJ": show(o, o.a[0]?.l || []); break; case "'": next(); show(o, o.a, "T* "); break; case '"': s.w = n(o, 0); s.c = n(o, 1); next(); show(o, o.a.slice(2), `${s.w} Tw ${s.c} Tc T* `); break;
      case "gs": try { const f = res?.lookup(N("ExtGState"))?.lookup(N(o.a[0]?.n))?.lookup(N("Font")); if (f instanceof PDFArray) { s.f = fontOf(f.lookup(0)); s.z = f.lookup(1).asNumber(); } } catch { /* no font in it */ } break;
      case "BI": { const i = seen.length; seen.push({ i, m: s.m, w: o.a[0]?.d?.W?.v || o.a[0]?.d?.Width?.v, h: o.a[0]?.d?.H?.v || o.a[0]?.d?.Height?.v }); if (pic?.(i)) { gone++; cuts.push([o.from, o.to, new Uint8Array()]); } break; }
      case "Do": {
        const k = o.a[0]?.n; let x; try { x = objs?.lookup(N(k)); } catch { x = null; } if (!(x instanceof PDFStream)) break; const kind = x.dict.lookup(N("Subtype"));
        if (kind === N("Image")) { const i = seen.length; seen.push({ i, m: s.m, w: x.dict.lookup(N("Width"))?.asNumber?.(), h: x.dict.lookup(N("Height"))?.asNumber?.(), mask: String(x.dict.lookup(N("ImageMask"))) === "true" }); if (pic?.(i)) { gone++; cuts.push([o.from, o.to, new Uint8Array()]); } }
        else if (kind === N("Form") && deep < 6) {
          const M = x.dict.lookup(N("Matrix")), m = M instanceof PDFArray ? [0, 1, 2, 3, 4, 5].map((i) => M.lookup(i).asNumber()) : ONE, r = x.dict.lookup(N("Resources")) || res; let w; try { w = walk(cx, bytesIn(x), r, mul(m, s.m), word, pic, seen, deep + 1); } catch { break; }
          // a form can be on many pages, so this place gets its own copy of it
          if (w.bytes) { gone += w.gone; const d = x.dict.clone(cx); for (const z of ["Filter", "DecodeParms", "Length"]) d.delete(N(z)); if (w.res) d.set(N("Resources"), w.res); const name = `PipF${deep}_${o.from}`; swap[name] = cx.register(PDFRawStream.of(d, w.bytes)); d.set(N("Length"), PDFNumber.of(w.bytes.length)); cuts.push([o.from, o.to, enc(`/${name} Do`)]); }
        }
        break;
      }
      default:
    }
  }
  if (!cuts.length) return { gone };
  const l = []; let from = 0; for (const [a, z, put] of cuts) { l.push(b.subarray(from, a), put); from = z; } l.push(b.subarray(from));
  let r2 = null; if (Object.keys(swap).length) { r2 = res.clone(cx); const o = objs.clone(cx); for (const [k, v] of Object.entries(swap)) o.set(N(k), v); r2.set(N("XObject"), o); }
  return { bytes: join(l), res: r2, gone };
}
/** The pictures of a page: { i, m: how the square of 1 by 1 is put on the page, w, h }. */
export function picsOf(d, n) { const page = d.getPage(n - 1), seen = []; try { walk(d.context, streamOf(page), page.node.Resources(), ONE, null, null, seen); } catch { /* an odd page has no pictures to change */ } return seen; }

/**
 * Takes words and pictures out of a page. lines: [{ x, w, base, size }] as the page is seen, pics: [number], view: pdf.js viewport at size 1. → how many things went
 */
export function takeOut(d, page, view, { lines = [], pics = [] }) {
  const go = new Set(pics), hit = (x, y, size) => { const [a, b] = view.convertToViewportPoint(x, y); return lines.some((l) => a >= l.x - 0.6 && a <= l.x + l.w + 0.6 && Math.abs(b - l.base) < Math.max(1, l.size * 0.3) && Math.abs(size - l.size) < l.size * 0.45 + 0.5); };
  const r = walk(d.context, streamOf(page), page.node.Resources(), ONE, lines.length ? hit : null, (i) => go.has(i), []); if (!r.bytes) return 0;
  page.node.set(N("Contents"), d.context.register(d.context.flateStream(r.bytes))); if (r.res) page.node.set(N("Resources"), r.res); return r.gone;
}
/** Takes comments out of a page. refs: ["12R"], the way pdf.js names them */
export function dropNotes(d, page, refs) {
  const l = page.node.lookup(N("Annots")); if (!(l instanceof PDFArray)) return; const bad = new Set(refs), name = (r) => (r instanceof PDFRef ? `${r.objectNumber}R${r.generationNumber || ""}` : ""), keep = [];
  for (let i = 0; i < l.size(); i++) { const r = l.get(i); if (bad.has(name(r))) continue; const o = l.lookup(i), up = o instanceof PDFDict && (o.get(N("Parent")) || o.get(N("IRT"))); if (up && bad.has(name(up))) continue; keep.push(r); } page.node.set(N("Annots"), d.context.obj(keep));
}
/** One page as a small PDF of its own. change(d, page): what is done to it. before(page): the same, but in the big file, which is put back afterwards */
export async function single(src, n, change, before) { const old = before && src.getPage(n - 1), was = old?.node.get(N("Annots")); before?.(old); try { return await alone(src, n, change); } finally { if (was) old.node.set(N("Annots"), was); } }
async function alone(src, n, change) { const d = await PDFDocument.create(), [p] = await d.copyPages(src, [n - 1]); d.addPage(p); await change?.(d, p); return d.save({ useObjectStreams: true, updateFieldAppearances: false }); }
/** One picture of a page, alone on it. */
export async function onlyPic(src, n, i) { return single(src, n, (d, p) => { const seen = []; walk(d.context, streamOf(p), p.node.Resources(), ONE, () => true, (k) => k !== i, seen); const t = seen.find((x) => x.i === i); if (!t) return; const all = new Set(seen.map((x) => x.i)); all.delete(i); const r = walk(d.context, streamOf(p), p.node.Resources(), ONE, () => true, (k) => all.has(k), []); if (r.bytes) { p.node.set(N("Contents"), d.context.register(d.context.flateStream(noInk(r.bytes)))); if (r.res) p.node.set(N("Resources"), r.res); } p.node.delete(N("Annots")); }); }
/** The same steps without lines, fills and shadings. */
const PAINT = new Set(["S", "s", "f", "F", "f*", "B", "B*", "b", "b*", "sh"]); function noInk(b) { const l = []; let from = 0; for (const o of steps(b)) if (PAINT.has(o.op)) { l.push(b.subarray(from, o.from), enc("n")); from = o.to; } l.push(b.subarray(from)); return join(l); }
