// The code reader: opened once, asked one picture at a time.
import wasm from "zxing-wasm/reader/zxing_reader.wasm?url";
import { canvas, picture } from "../tools/use.js";

let one = null;
/** → { find(px, w, h, more) → codes, close() } */
export function reader() {
  if (one) return one; const w = new Worker(new URL("./look.worker.js", import.meta.url), { type: "module" }), wait = []; w.onmessage = ({ data }) => { const p = wait.shift(); if (data.error) p?.[1](new Error(data.error)); else p?.[0](data.ok); }; w.onerror = () => { while (wait.length) wait.shift()[1](new Error("The code reader could not be opened. Load the page again.")); one = null; };
  const ask = (m, move) => new Promise((ok, no) => { wait.push([ok, no]); w.postMessage(m, move || []); }), open = ask({ wasm: new URL(wasm, document.baseURI).href });
  one = open.then(() => ({ find: (px, a, b, more) => ask({ px, w: a, h: b, ...more }, [px.buffer]) })).catch((e) => { one = null; w.terminate(); throw e; }); return one;
}
const same = (a, b) => a.text === b.text && a.type === b.type;
/** Looks at a canvas: first as it is, then bigger, then piece by piece, until something is found. */
export async function search(c, signal) {
  const r = await reader(), out = [], look = async (x, y, w, h, k, filter = "none") => { if (signal?.aborted) throw new Error("stopped"); const o = canvas(w * k, h * k), g = o.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#fff"; g.fillRect(0, 0, o.width, o.height); g.imageSmoothingQuality = "high"; g.filter = filter; g.drawImage(c, x, y, w, h, 0, 0, o.width, o.height); const d = g.getImageData(0, 0, o.width, o.height), l = await r.find(d.data, d.width, d.height, { many: 40, deep: true }); o.width = 0; for (const f of l) { const q = { ...f, at: f.at.map(([a, b]) => [(x + a * w) / c.width, (y + b * h) / c.height]) }; if (!out.some((p) => same(p, q) && Math.hypot(p.at[0][0] - q.at[0][0], p.at[0][1] - q.at[0][1]) < 0.05)) out.push(q); } };
  const W = c.width, H = c.height, big = Math.max(W, H); await look(0, 0, W, H, Math.min(1, 2200 / big)); if (out.length) return out;
  if (big < 1100) await look(0, 0, W, H, Math.min(4, 1600 / big)); if (out.length) return out;
  await look(0, 0, W, H, Math.min(1, 1500 / big), "grayscale(1) contrast(2) brightness(1.1)"); if (out.length) return out;
  if (big > 900) for (const n of [2, 3]) { const w = W / (n * 0.75), h = H / (n * 0.75); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) await look(((W - w) * i) / (n - 1), ((H - h) * j) / (n - 1), w, h, Math.min(3, 1700 / Math.max(w, h))); if (out.length) return out; } return out;
}
/** Every code in a picture or a PDF. → [{ text, type, at, from }] */
export async function inFile(file, { step, signal }) {
  if (/pdf$/i.test(file.type) || /\.pdf$/i.test(file.name)) { const { openPdf, drawPage } = await import("../tools/pdf.js"), pdf = await openPdf(file), out = []; try { for (let n = 1; n <= pdf.n; n++) { await step((n - 1) / pdf.n, `Looking at page ${n}`); const { canvas: c } = await drawPage(pdf.doc, n, 0, { scale: 3, signal }); out.push(...(await search(c, signal)).map((x) => ({ ...x, from: `${file.name}, page ${n}` }))); c.width = 0; } } finally { pdf.close(); } return out; }
  await step(null, "Looking for codes…"); const im = await picture(file), k = Math.min(1, 4200 / Math.max(im.w, im.h)), c = canvas(im.w * k, im.h * k), g = c.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im.img, 0, 0, c.width, c.height); im.img.close?.(); const l = await search(c, signal); c.width = 0; return l.map((x) => ({ ...x, from: file.name }));
}
