// Words that are typed on a slide: from the page to the file and back, and where everything on a slide stands.
import { useMemo } from "react";
import { safe } from "../tools/pageup.js";

export const nodes = (html) => [...document.importNode(safe(html, true).body, true).childNodes];
const ZERO = /\u200b/g, rad = (d) => (d * Math.PI) / 180;
/** Where everything on the slide is, read from its picture. */
export function boxesOf(html) { const o = {}; for (const m of html.matchAll(/<div data-k="([\d.]+)" data-kind="(\w+)"(?: data-f="(\w+)")?[^>]*? ?style="position:absolute;left:(-?[\d.]+)px;top:(-?[\d.]+)px;width:(-?[\d.]+)px;height:(-?[\d.]+)px;(?:transform:rotate\((-?[\d.]+)deg\);)?/g)) if (!m[1].includes(".")) o[m[1]] = { k: m[1], kind: m[2], flip: m[3] || "", x: Number(m[4]), y: Number(m[5]), w: Number(m[6]), h: Number(m[7]), rot: Number(m[8] || 0) }; return o; }
export const outer = (b) => { const a = rad(b.rot || 0), w = Math.abs(b.w * Math.cos(a)) + Math.abs(b.h * Math.sin(a)), h = Math.abs(b.w * Math.sin(a)) + Math.abs(b.h * Math.cos(a)), x = b.x + b.w / 2, y = b.y + b.h / 2; return { x0: x - w / 2, y0: y - h / 2, x1: x + w / 2, y1: y + h / 2 }; };

/* ---- the words that are being typed ---- */
const isBlock = (n) => n.nodeType === 1 && /^(DIV|P|LI|UL|OL)$/.test(n.tagName);
/** What stands in the box now → [{ p, bits }] for setWords */
export function readWords(el) {
  const out = []; let now = null; const start = (p) => { now = { p, bits: [] }; out.push(now); }, shut = () => { if (now) { while (now.bits.at(-1)?.br && now.bits.at(-1).last) now.bits.pop(); } now = null; };
  const walk = (n, q) => { if (n.nodeType === 3) { const t = n.data.replace(ZERO, "").replace(/\u00a0/g, " ").replace(/\n/g, ""); if (t) { if (!now) start(out.at(-1)?.p ?? 0); now.bits.push({ q, t }); } return; } if (n.nodeType !== 1 || n.dataset.dot !== undefined) return; if (n.tagName === "BR") { if (!now) start(out.at(-1)?.p ?? 0); now.bits.push({ br: true, q, last: !n.nextSibling && !(n.parentNode !== el && !isBlock(n.parentNode) && n.parentNode.nextSibling) }); return; } if (isBlock(n)) { shut(); const inner = [...n.childNodes].some(isBlock); if (!inner) start(Number(n.dataset.p ?? out.at(-1)?.p ?? 0)); for (const c of n.childNodes) walk(c, q); shut(); return; } const r = n.dataset.q ? n.dataset.q.split(",").map(Number) : q; for (const c of n.childNodes) walk(c, r); };
  for (const c of el.childNodes) walk(c, null); if (!out.length) start(0); return out;
}
export const blocks = (el) => [...el.querySelectorAll("[data-p]")], letters = (n) => (n.nodeType === 3 ? n.data.replace(ZERO, "").length : n.tagName === "BR" ? 1 : n.dataset?.dot !== undefined ? 0 : [...n.childNodes].reduce((s, c) => s + letters(c), 0));
function placeOf(el, node, off) {
  const l = blocks(el); let b = (node.nodeType === 1 ? node : node.parentElement).closest?.("[data-p]"); if (!b || !el.contains(b)) { b = l[Math.min(l.length - 1, node === el ? off : 0)]; if (!b) return [0, 0]; return [l.indexOf(b), node === el && off >= l.length ? letters(b) : 0]; }
  if ((node.nodeType === 1 ? node : node.parentElement).closest("[data-dot]")) return [l.indexOf(b), 0]; let n = 0, done = false; const walk = (x) => { if (done) return; if (x === node) { if (x.nodeType === 3) n += x.data.slice(0, off).replace(ZERO, "").length; else for (const c of [...x.childNodes].slice(0, off)) n += letters(c); done = true; return; } if (x.nodeType === 3 || x.tagName === "BR") { n += letters(x); return; } if (x.dataset?.dot !== undefined) return; for (const c of x.childNodes) walk(c); }; walk(b); return [l.indexOf(b), n];
}
/** → [[paragraph, letter], [paragraph, letter]] or null */
export function rangeIn(el) { const s = getSelection(); if (!s.rangeCount || !el || !el.contains(s.anchorNode)) return null; const r = s.getRangeAt(0); return [placeOf(el, r.startContainer, r.startOffset), placeOf(el, r.endContainer, r.endOffset)]; }
function pointAt(el, [p, o]) { const b = blocks(el)[p] || blocks(el).at(-1); if (!b) return [el, 0]; let left = o, hit = null, end = null; const walk = (x) => { if (hit) return; if (x.nodeType === 3) { const t = x.data, n = t.replace(ZERO, "").length; end = [x, t.length]; if (left <= n && (left > 0 || n || !o)) { let i = 0, k = 0; while (k < left) { if (t[i] !== "\u200b") k++; i++; } while (t[i] === "\u200b") i++; hit = [x, i]; return; } left -= n; return; } if (x.tagName === "BR") { left -= 1; return; } if (x.dataset?.dot !== undefined) return; for (const c of x.childNodes) walk(c); }; walk(b); return hit || end || [b, b.childNodes.length]; }
export function choose(el, [a, b]) { const r = document.createRange(); r.setStart(...pointAt(el, a)); r.setEnd(...pointAt(el, b)); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
/** The bullet before a line is no place to type: the caret goes behind it. */
export function pastDot(el) { const s = getSelection(), dot = (n) => n && el?.contains(n) && (n.nodeType === 1 ? n : n.parentElement).closest("[data-dot]"); const f = dot(s.focusNode), b = f || (s.focusNode?.dataset?.p !== undefined && s.focusOffset === 0 && s.focusNode.firstChild?.dataset?.dot !== undefined && el?.contains(s.focusNode) ? s.focusNode.firstChild : null); if (!b) return; const to = pointAt(el, [blocks(el).indexOf(b.closest("[data-p]")), 0]); if (s.isCollapsed) s.collapse(...to); else s.extend(...to); }
export const under = (x, y) => { if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(x, y); return p && [p.offsetNode, p.offset]; } const r = document.caretRangeFromPoint?.(x, y); return r && [r.startContainer, r.startOffset]; };
export const useBoxes = (html) => useMemo(() => boxesOf(html), [html]);
