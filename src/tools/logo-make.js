// Logos as real vector files: the letters become shapes, so no font is needed to open them.
import arch from "@fontsource/archivo-black/files/archivo-black-latin-400-normal.woff?url";
import osw from "@fontsource/oswald/files/oswald-latin-600-normal.woff?url";
import paci from "@fontsource/pacifico/files/pacifico-latin-400-normal.woff?url";
import play from "@fontsource/playfair-display/files/playfair-display-latin-700-normal.woff?url";
import pop from "@fontsource/poppins/files/poppins-latin-600-normal.woff?url";
import thin from "@fontsource/poppins/files/poppins-latin-400-normal.woff?url";
import space from "@fontsource/space-grotesk/files/space-grotesk-latin-600-normal.woff?url";

export const FACES = { pop: ["Friendly", pop], space: ["Tech", space], arch: ["Strong", arch], osw: ["Tall", osw], play: ["Elegant", play], paci: ["Script", paci], thin: ["Light", thin] };
const kept = new Map();
export async function face(k) { if (!kept.has(k)) kept.set(k, (async () => { const { parse } = await import("opentype.js"); return parse(await (await fetch(FACES[k][1])).arrayBuffer()); })()); try { return await kept.get(k); } catch (e) { kept.delete(k); throw e; } }
export async function faces(l) { return Object.fromEntries(await Promise.all([...new Set(l)].map(async (k) => [k, await face(k)]))); }
/** Words as one shape. → { d, w, top, low } with its own left edge at 0 and the line of the letters at 0. */
export function shape(font, text, size, gap = 0) {
  let x = 0; const out = []; let box = [1e9, 1e9, -1e9, -1e9]; const glyphs = font.stringToGlyphs(text);
  glyphs.forEach((g, i) => { const p = g.getPath(x, 0, size), b = p.getBoundingBox(); if (p.commands.length) { out.push(p.toPathData(2)); box = [Math.min(box[0], b.x1), Math.min(box[1], b.y1), Math.max(box[2], b.x2), Math.max(box[3], b.y2)]; } x += (g.advanceWidth * size) / font.unitsPerEm + gap * size + (glyphs[i + 1] ? (font.getKerningValue(g, glyphs[i + 1]) * size) / font.unitsPerEm : 0); });
  return out.length ? { d: out.join(""), x: box[0], w: box[2] - box[0], top: box[1], low: box[3] } : { d: "", x: 0, w: 0, top: -size * 0.7, low: 0 };
}
export const BACKS = { none: "None", circle: "Circle", tile: "Tile", squircle: "Soft tile", shield: "Shield", hexa: "Hexagon", drop: "Leaf", ring: "Ring" };
const back = (k, c) => ({ circle: `<circle cx="50" cy="50" r="50" fill="${c}"/>`, tile: `<rect width="100" height="100" rx="10" fill="${c}"/>`, squircle: `<rect width="100" height="100" rx="30" fill="${c}"/>`, shield: `<path fill="${c}" d="M50 0C66 9 80 13 94 14v34c0 28-19 44-44 52C25 92 6 76 6 48V14C20 13 34 9 50 0z"/>`, hexa: `<path fill="${c}" stroke="${c}" stroke-width="10" stroke-linejoin="round" d="M50 5l39 22.5v45L50 95 11 72.5v-45z"/>`, drop: `<path fill="${c}" d="M0 50A50 50 0 0150 0h50v50a50 50 0 01-100 0z"/>`, ring: `<circle cx="50" cy="50" r="45" fill="none" stroke="${c}" stroke-width="8"/>` })[k] || "";
/** The sign: an icon or letters in a shape, in a box of 100 by 100. */
function sign(o, font) {
  const plain = o.back === "none", ink = plain || o.back === "ring" ? o.color : o.on, room = plain ? 100 : o.back === "ring" ? 54 : 56;
  if (o.mark === "icon") { const k = room / 24; return `${back(o.back, o.color)}<g transform="translate(${50 - room / 2} ${50 - room / 2}) scale(${k.toFixed(4)})" fill="none" stroke="${ink}" stroke-width="${o.thick}" stroke-linecap="round" stroke-linejoin="round">${o.icon || ""}</g>`; }
  const letters = (o.letters || o.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2)).toUpperCase() || "A", s = shape(font, letters, 100), h = s.low - s.top, k = Math.min((room * 0.96) / s.w, (room * (plain ? 1 : 0.8)) / h); return `${back(o.back, o.color)}<path fill="${ink}" transform="translate(${(50 - (s.x + s.w / 2) * k).toFixed(2)} ${(50 - ((s.top + s.low) / 2) * k).toFixed(2)}) scale(${k.toFixed(4)})" d="${s.d}"/>`;
}
export const WAYS = [["side", "Beside"], ["over", "Above"], ["mark", "Only the sign"], ["words", "Only words"]];
/** → { svg, w, h }. paper: a color behind, or "" for see-through. */
export function logo(o, all, paper = "") {
  const f = all[o.font], small = all.pop, name = (o.caps ? o.name.toUpperCase() : o.name).trim() || "Your name", n = shape(f, name, 60, o.gap / 100), t = o.tag.trim() ? shape(small, o.caps ? o.tag.trim().toUpperCase() : o.tag.trim(), 15, 0.08) : null, m = 26, parts = [], put = (p, x, y, c) => parts.push(`<path fill="${c}" transform="translate(${(x - p.x).toFixed(2)} ${y.toFixed(2)})" d="${p.d}"/>`), nh = n.low - n.top, th = t ? 13 + t.low - t.top : 0;
  let w, h; if (o.way === "mark") { w = h = 100 + m * 2; parts.push(`<g transform="translate(${m} ${m})">${sign(o, f)}</g>`); }
  else if (o.way === "over") { const W = Math.max(100, n.w, t?.w || 0); w = W + m * 2; h = m * 2 + 100 + 24 + nh + th; parts.push(`<g transform="translate(${w / 2 - 50} ${m})">${sign(o, f)}</g>`); put(n, (w - n.w) / 2, m + 124 - n.top, o.ink); if (t) put(t, (w - t.w) / 2, m + 124 + nh + 13 - t.top, o.ink); }
  else { const mark = o.way === "side", block = nh + th, H = Math.max(mark ? 84 : 0, block), x = m + (mark ? 84 + 20 : 0); w = x + Math.max(n.w, t?.w || 0) + m; h = H + m * 2; if (mark) parts.push(`<g transform="translate(${m} ${m + (H - 84) / 2}) scale(.84)">${sign(o, f)}</g>`); const y = m + (H - block) / 2; put(n, x, y - n.top, o.ink); if (t) put(t, x, y + nh + 13 - t.top, o.ink); }
  return { w, h, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w.toFixed(1)} ${h.toFixed(1)}" width="${(w * 2).toFixed(0)}" height="${(h * 2).toFixed(0)}">${paper ? `<rect width="100%" height="100%" fill="${paper}"/>` : ""}${parts.join("")}</svg>` };
}
export const svgBlob = (s) => new Blob([s], { type: "image/svg+xml" });
/** An SVG as a picture, w dots wide. */
export async function paint(svg, w, h) { const url = URL.createObjectURL(svgBlob(svg.replace(/(<svg[^>]*?) width="[^"]*" height="[^"]*"/, `$1 width="${Math.round(w)}" height="${Math.round(h)}"`))), i = new Image(); try { await new Promise((ok, no) => { i.onload = ok; i.onerror = () => no(new Error("This logo could not be drawn.")); i.src = url; }); const c = document.createElement("canvas"); c.width = Math.round(w); c.height = Math.round(h); c.getContext("2d").drawImage(i, 0, 0, c.width, c.height); return c; } finally { URL.revokeObjectURL(url); } }
