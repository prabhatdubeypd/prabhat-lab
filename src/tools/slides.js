// PDF pages → slides: the page without its words as the background, and the words in boxes that can be changed.
import { drawPage } from "./pdf.js";
import { read, shape } from "./toword.js";
import { toBlob } from "./use.js";

const G = CanvasRenderingContext2D.prototype;
/** Draws a page and leaves the words out. */
async function wordless(doc, n, scale, signal) { const f = G.fillText, s = G.strokeText; G.fillText = G.strokeText = () => {}; try { return (await drawPage(doc, n, 0, { scale, signal })).canvas; } finally { G.fillText = f; G.strokeText = s; } }
/** Paints over a place with the colour that is around it. */
function wipe(g, k, x0, y0, x1, y1) { const X = Math.max(0, Math.floor(x0 * k)), Y = Math.max(0, Math.floor(y0 * k)), w = Math.min(g.canvas.width - X, Math.ceil((x1 - x0) * k)), h = Math.min(g.canvas.height - Y, Math.ceil((y1 - y0) * k)); if (w < 2 || h < 2) return; const d = g.getImageData(X, Y, w, h).data, n = {}; for (let x = 0; x < w; x++) for (const y of [0, h - 1]) { const i = (y * w + x) * 4, c = `${d[i] >> 3},${d[i + 1] >> 3},${d[i + 2] >> 3}`; (n[c] ??= [0, 0, 0, 0])[0]++; n[c][1] += d[i]; n[c][2] += d[i + 1]; n[c][3] += d[i + 2]; } const [m, r, q, b] = Object.values(n).sort((a, c) => c[0] - a[0])[0]; g.fillStyle = `rgb(${Math.round(r / m)} ${Math.round(q / m)} ${Math.round(b / m)})`; g.fillRect(X, Y, w, h); }
const deep = (l) => l.flatMap((b) => (b.kind === "table" ? b.cells.flatMap((c) => deep(c.blocks)) : [b]));
export async function slidesOf(pdf, nums, set, { step, signal }) {
  const raw = await read(pdf, nums, { ...set, step: (p, t) => step(p === null ? null : p * 0.8, t), signal }), made = shape(raw.pages, { heads: false }), out = [];
  for (const [i, n] of nums.entries()) {
    await step(0.8 + (i / nums.length) * 0.2, `Slide ${i + 1} of ${nums.length}`); const p = made.pages[i], src = raw.pages[i], scan = src.bits.some((b) => b.conf !== undefined), c = scan ? (await drawPage(pdf.doc, n, 0, { scale: 2, signal })).canvas : await wordless(pdf.doc, n, 2, signal), g = c.getContext("2d", { willReadFrequently: true }), k = c.width / p.W, all = p.bands.flatMap((b) => (b.blocks ? deep(b.blocks).map((x) => ({ ...x, L: made.look.left })) : b.parts.flatMap((q, z) => deep(q).map((x) => ({ ...x, L: b.cols[z][0] })))));
    if (scan) for (const b of src.bits) if (b.t.trim()) wipe(g, k, b.x - 1, b.y - 1, b.x + b.w + 1, b.y + b.h + 1); const pics = all.filter((x) => x.kind === "pic" && (x.x1 - x.x0) * (x.y1 - x.y0) < p.W * p.H * 0.6); for (const x of pics) wipe(g, k, x.x0 - 1, x.y0 - 1, x.x1 + 1, x.y1 + 1);
    // a white page needs no picture behind it
    const d = g.getImageData(0, 0, c.width, c.height).data; let ink = false; for (let z = 0; z < d.length && !ink; z += 8) ink = d[z] + d[z + 1] + d[z + 2] < 735; const few = new Set(); for (let z = 0; z < d.length && few.size < 300; z += 164) few.add((d[z] << 16) | (d[z + 1] << 8) | d[z + 2]); const type = few.size < 300 ? "image/png" : "image/jpeg";
    out.push({ W: p.W, H: p.H, bg: ink ? { type, bytes: new Uint8Array(await (await toBlob(c, type, 0.9)).arrayBuffer()) } : null, pics, paras: all.filter((x) => x.kind === "para" && x.bits.some((b) => b.t.trim())).map((x) => ({ ...x, many: x.base1 - x.base0 > 1 })) }); c.width = 0;
  }
  return { slides: out, report: raw.report };
}
