// Turns something that is shown on the page into PDF pages: a sharp picture of it, with the words hidden behind so they can be searched and copied.
import { hider } from "./hide.js";
import { pdfBlob, PDFDocument } from "./pdf.js";
import { canvas, toBlob } from "./use.js";

const PX = 0.75, TWINS = { calibri: ["carlito", "Carlito"], arial: ["arimo", "Arimo"], helvetica: ["arimo", "Arimo"], "times new roman": ["tinos", "Tinos"], times: ["tinos", "Tinos"], "courier new": ["cousine", "Cousine"] };
const FILES = import.meta.glob("/node_modules/@fontsource/{carlito,arimo,tinos,cousine}/files/*-latin-{400,700}-{normal,italic}.woff2", { query: "?url", import: "default", eager: true });
const data = async (b) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); });
/** Fonts that this device does not have are swapped for free ones with the same widths. → css for them */
export async function fontsFor(names) {
  const g = canvas(1, 1).getContext("2d"), wide = (f) => { g.font = `40px ${f}`; return g.measureText("mmmiiiWQ@19 The quick").width; }, has = (n) => ["monospace", "serif", "sans-serif"].some((b) => Math.abs(wide(`"${n}", ${b}`) - wide(b)) > 0.1); let css = "";
  for (const n of new Set([...names].map((x) => x.toLowerCase()))) { const t = TWINS[n]; if (!t || has(n)) continue; for (const [w, s] of [[400, "normal"], [700, "normal"], [400, "italic"], [700, "italic"]]) { const url = Object.entries(FILES).find(([k]) => k.endsWith(`${t[0]}-latin-${w}-${s}.woff2`))?.[1]; if (!url) continue; const src = await data(await (await fetch(url)).blob()); css += `@font-face{font-family:"${n}";font-weight:${w};font-style:${s};src:url(${src}) format("woff2")}`; const f = new FontFace(n, `url(${src})`, { weight: String(w), style: s }); await f.load(); document.fonts.add(f); } }
  return css;
}
/** A place on the page, out of sight, where things are laid out for measuring. */
export function stage(width) { const host = document.createElement("div"); host.setAttribute("aria-hidden", "true"); host.inert = true; host.style.cssText = `all:initial;display:block;position:fixed;left:-20000px;top:0;width:${width}px;visibility:visible;pointer-events:none;contain:layout style`; document.body.append(host); return { host, root: host.attachShadow({ mode: "open" }), end: () => host.remove() }; }
/** Pictures inside are packed into the page itself, because a picture of a page cannot fetch anything. */
export async function pack(root, signal) {
  for (const i of root.querySelectorAll("img, image")) { const src = i.getAttribute("src") || i.getAttribute("href") || i.getAttribute("xlink:href") || ""; if (!src || src.startsWith("data:")) continue; let to = ""; try { const r = await fetch(src, { signal, referrerPolicy: "no-referrer", credentials: "omit" }), b = await r.blob(); if (r.ok && b.type.startsWith("image/")) to = await data(b); } catch { if (signal?.aborted) throw new Error("stopped"); } if (i.localName === "image") { i.removeAttribute("xlink:href"); i.setAttribute("href", to); } else { i.removeAttribute("srcset"); if (to) i.src = to; else i.removeAttribute("src"); } }
  await Promise.all([...root.querySelectorAll("img")].map((i) => i.getAttribute("src") && i.decode().catch(() => {}))); await document.fonts.ready;
}
/** Every word that can be seen, with its place inside el. */
function wordsIn(el) {
  const o = el.getBoundingClientRect(), out = [], walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), r = document.createRange(); let n; while ((n = walk.nextNode())) { if (!n.data.trim()) continue; const s = getComputedStyle(n.parentElement); if (s.visibility === "hidden" || s.display === "none") continue; const size = parseFloat(s.fontSize); for (const m of n.data.matchAll(/\S+/g)) { r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); const q = r.getClientRects(); if (!q.length || !q[0].width) continue; if (q.length === 1 || q[0].top === q[q.length - 1].top) { const a = q[0], b = q[q.length - 1]; out.push({ t: m[0], x: a.left - o.left, w: b.right - a.left, y: a.top - o.top, h: a.height, size }); } else { let k = 0; for (const a of q) { const c = Math.max(1, Math.round((m[0].length * a.width) / [...q].reduce((z, v) => z + v.width, 0))), t = m[0].slice(k, k + c); k += c; if (t) out.push({ t, x: a.left - o.left, w: a.width, y: a.top - o.top, h: a.height, size }); } } } }
  return out;
}
/** Where the pages end, so that no line, row or picture is cut in two. → [[from, to], …] */
export function cuts(el, tall, words, start = 0, end = el.scrollHeight) {
  const o = el.getBoundingClientRect(), all = Math.max(1, end), solid = [...words.map((w) => [w.y, w.y + w.h]), ...[...el.querySelectorAll("img, tr, svg, canvas, video, [data-whole]")].map((x) => { const r = x.getBoundingClientRect(); return [r.top - o.top, r.bottom - o.top]; }), ...[...el.querySelectorAll("h1, h2, h3, h4, h5, h6")].map((x) => { const r = x.getBoundingClientRect(); return [r.top - o.top, r.bottom - o.top + 46]; })].filter(([a, b]) => b > a && b <= all && b - a < tall), stops = [...el.querySelectorAll("*")].flatMap((x) => { const s = getComputedStyle(x), r = x.getBoundingClientRect(), hit = (v) => /^(page|always|left|right)$/.test(v); return [...(hit(s.breakBefore) ? [r.top - o.top] : []), ...(hit(s.breakAfter) ? [r.bottom - o.top] : [])]; }).filter((y) => y > start + 2 && y < all - 2).sort((a, b) => a - b), out = []; let y = start;
  while (y < all - 1 && out.length < 2000) { let to = Math.min(all, y + tall); const stop = stops.find((s) => s > y + 2 && s <= to); if (stop) to = stop; else if (to < all) { for (let i = 0; i < 40; i++) { const hit = solid.filter(([a, b]) => a < to - 0.5 && b > to + 0.5); if (!hit.length) break; to = hit.reduce((m, h) => Math.min(m, h[0]), to); } if (to < y + tall * 0.25) to = y + tall; } out.push([y, to]); y = to; }
  // an empty end is not a page
  const last = solid.reduce((m, s) => Math.max(m, s[1]), 0); while (out.length > 1 && out.at(-1)[0] >= last - 1) out.pop(); return out;
}
// signs that are not allowed in XML
const BAD = /(?![\t\n\r])\p{Cc}|\ufffe|\uffff/gu;
/** A picture of el that can be drawn at any size. */
async function shot(el, css, tweak) {
  const r = el.getBoundingClientRect(), W = Math.ceil(r.width), H = Math.ceil(Math.max(r.height, el.scrollHeight)), copy = el.cloneNode(true), box = document.createElement("div"); box.setAttribute("xmlns", "http://www.w3.org/1999/xhtml"); box.setAttribute("style", "all:initial;display:block"); const st = document.createElement("style"); st.textContent = css; tweak?.(copy); box.append(st, copy); copy.style.margin = "0"; const x = new XMLSerializer().serializeToString(box).replace(BAD, ""), svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject x="0" y="0" width="${W}" height="${H}">${x}</foreignObject></svg>`, i = new Image(); i.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  try { await i.decode(); } catch { throw new Error("This browser could not draw the page. Try it in Chrome or Edge."); } return { i, W, H };
}
/** A picture of el, k times as big. Pictures in it must be packed before. */
export async function toCanvas(el, css, k = 2) { const s = await shot(el, css), c = canvas(s.W * k, s.H * k), g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(s.i, 0, 0, c.width, c.height); return c; }
/** Each entry is one PDF page, all in screen pixels.
    pages: [{ w, h, back, parts: [{ el, from, to, at, left, zoom, tweak, key }] }] */
export async function toPdf(pages, css, { step, signal }, { dpi = 200, title = "" } = {}) {
  const d = await PDFDocument.create(), put = hider(d), k = dpi / 96; let n = 0, old = new Map();
  for (const p of pages) {
    await step(n / pages.length, `Page ${++n} of ${pages.length}`); if (signal.aborted) throw new Error("stopped"); const now = new Map(), c = canvas(p.w * k, p.h * k), g = c.getContext("2d", { willReadFrequently: true }), hid = []; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
    for (const { el, from, to, at = 0, left = 0, zoom: z = 1, tweak, key = "" } of p.parts) {
      const id = `${idOf(el)}${key}`; let it = now.get(id) || old.get(id); if (!it) { const live = tweak && mark(el, tweak); it = { s: await shot(el, css, tweak), words: wordsIn(el) }; live?.(); } now.set(id, it); const { s, words } = it;
      g.save(); g.beginPath(); g.rect(0, at * k, c.width, (to - from) * z * k - 1.5); g.clip(); g.drawImage(s.i, left * k, (at - from * z) * k, s.W * z * k, s.H * z * k); g.restore(); for (const w of words) { const m = w.y + w.h / 2; if (m >= from && m < to) hid.push({ t: w.t, x: (left + w.x * z) * PX, w: w.w * z * PX, base: (at + (w.y + w.h * 0.79 - from) * z) * PX, size: w.size * z * PX }); }
    }
    old = now; const px = g.getImageData(0, 0, c.width, c.height).data, few = new Set(); for (let q = 0; q < px.length && few.size < 900; q += 188) few.add((px[q] << 16) | (px[q + 1] << 8) | px[q + 2]); const png = few.size < 900, b = await (await toBlob(c, png ? "image/png" : "image/jpeg", 0.9)).arrayBuffer(), pic = png ? await d.embedPng(b) : await d.embedJpg(b), W = p.w * PX, H = p.h * PX, page = d.addPage([W, H]); c.width = 0; page.drawImage(pic, { x: 0, y: 0, width: W, height: H }); put(page, { convertToPdfPoint: (x, y) => [x, H - y] }, hid);
  }
  if (title) d.setTitle(title); d.setProducer("Pip Lab"); return pdfBlob(d);
}
const ids = new WeakMap(); let last = 0; const idOf = (el) => { if (!ids.has(el)) ids.set(el, ++last); return `${ids.get(el)}:`; };
/** The same change on the real thing while its words are read, and back again. */
function mark(el, tweak) { const was = [...el.querySelectorAll("*")].map((x) => [x, x.style.cssText]), w = el.style.cssText, t = []; const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; while ((n = walk.nextNode())) t.push([n, n.data]); tweak(el); return () => { el.style.cssText = w; for (const [x, c] of was) x.style.cssText = c; for (const [x, c] of t) if (x.data !== c) x.data = c; }; }
export const PAPER = { a4: [794, 1123], letter: [816, 1056], a3: [1123, 1587], a5: [559, 794] };
/** One long piece on pages of one size. */
export function flowPages(el, { w, h, m, zoom = 1 }) { return cuts(el, (h - m * 2) / zoom, wordsIn(el)).map(([from, to]) => ({ w, h, parts: [{ el, from, to, at: m, left: m, zoom }] })); }
const NO = "script,iframe,frame,frameset,object,embed,applet,link,meta,base,template,noscript,portal,audio,video,source,track,animate,set,animateTransform,animateMotion,use";
/** Text from a file → real parts of a page, with everything that could run or load by itself taken out. */
export function safe(html, mine) {
  const d = new DOMParser().parseFromString(html, "text/html"); for (const x of d.querySelectorAll(NO)) x.remove(); for (const x of d.querySelectorAll("*")) for (const a of [...x.attributes]) if (/^on/i.test(a.name) || /^(srcdoc|action|formaction|autofocus|ping)$/i.test(a.name) || (/^(href|xlink:href|src)$/i.test(a.name) && !(mine && /^blob:/.test(a.value)) && !/^(https?:|data:image\/|#|mailto:|tel:)/i.test(a.value.trim()))) x.removeAttribute(a.name); return d;
}
/** The same pages as real words instead of pictures: every part is a window onto a copy of the whole. */
export const leaves = (pages) => pages.map((p) => { const l = document.createElement("div"); l.style.cssText = `position:relative;overflow:hidden;width:${p.w}px;height:${p.h - 1}px;background:#fff`; for (const { el, from, to, at = 0, left = 0, zoom = 1, tweak } of p.parts) { const w = document.createElement("div"), c = el.cloneNode(true); w.style.cssText = `position:absolute;left:0;top:${at}px;width:100%;height:${(to - from) * zoom}px;overflow:hidden`; tweak?.(c); c.style.position = "absolute"; c.style.width = `${el.getBoundingClientRect().width}px`; c.style.left = `${left}px`; c.style.top = `${-from * zoom}px`; c.style.transformOrigin = "0 0"; if (zoom !== 1) c.style.transform = `scale(${zoom})`; w.append(c); l.append(w); } return l; });
/** Opens the print window with only these pieces in it. That way a browser writes real, sharp letters. */
export function printOut(els, css, { w, h, m = 0, zoom = 1 }, title) {
  const host = document.createElement("div"), root = host.attachShadow({ mode: "open" }), st = document.createElement("style"), page = document.createElement("style"); host.className = "print-out"; host.style.cssText = "font:16px serif;line-height:normal;color:#000;letter-spacing:normal;text-align:left"; st.textContent = `${css} *{print-color-adjust:exact;-webkit-print-color-adjust:exact} .leaf{break-after:page} .leaf:last-child{break-after:auto}`; page.textContent = `@page{size:${w}px ${h}px;margin:${m}px} @media screen{.print-out{display:none!important}} @media print{html,body{background:#fff!important;margin:0!important;padding:0!important;height:auto!important;overflow:visible!important}body>*:not(.print-out){display:none!important}}`; root.append(st); for (const e of els) { const l = document.createElement("div"); l.className = "leaf"; if (zoom !== 1) l.style.zoom = zoom; l.append(e.cloneNode(true)); root.append(l); } document.body.append(host, page);
  const was = document.title; document.title = title || was; const back = () => { host.remove(); page.remove(); document.title = was; removeEventListener("afterprint", back); }; addEventListener("afterprint", back); setTimeout(() => window.print(), 120);
}
export { wordsIn };
