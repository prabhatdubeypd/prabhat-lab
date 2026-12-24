// The text reader. It runs here; the photo is never sent anywhere.
import { shrink } from "./use.js";

/** Takes the lines of tables out of a picture, because the reader takes a table for a drawing and leaves its words out. dpi: how fine the picture is */
export function noLines(c, dpi = 260) {
  const k = Math.max(1, dpi / 90), s = shrink(c, Math.max(c.width, c.height) / k), W = s.width, H = s.height, d = s.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, W, H).data, dark = new Uint8Array(W * H); let hits = 0; for (let i = 0; i < dark.length; i++) dark[i] = d[i * 4] * 3 + d[i * 4 + 1] * 6 + d[i * 4 + 2] < 1600 ? 1 : 0; s.width = 0;
  const g = c.getContext("2d", { willReadFrequently: true }), at = c.width / W, runs = (long, wide, least, put, get) => { for (let y = 0; y < long; y++) for (let x = 0, from = -1; x <= wide; x++) { if (x < wide && get(x, y)) { if (from < 0) from = x; continue; } if (from < 0) continue; const len = x - from; if (len >= least) { let a = 0, b = 0; for (let q = from; q < x; q++) { if (y > 3 && get(q, y - 4)) a++; if (y < long - 4 && get(q, y + 4)) b++; } if (a < len * 0.35 && b < len * 0.35) { put(from, y, len); hits++; } } from = -1; } };
  const tone = (x, y) => { const p = g.getImageData(Math.min(c.width - 1, Math.max(0, Math.round(x))), Math.min(c.height - 1, Math.max(0, Math.round(y))), 1, 1).data; return `rgb(${p[0]},${p[1]},${p[2]})`; };
  runs(H, W, Math.max(40, W * 0.12), (x, y, l) => { g.fillStyle = tone((x + l / 2) * at, (y - 3) * at); g.fillRect((x - 1) * at, (y - 0.6) * at, (l + 2) * at, 2.2 * at); }, (x, y) => dark[y * W + x]); runs(W, H, Math.max(30, H * 0.045), (y, x, l) => { g.fillStyle = tone((x - 3) * at, (y + l / 2) * at); g.fillRect((x - 0.6) * at, (y - 1) * at, 2.2 * at, (l + 2) * at); }, (y, x) => dark[y * W + x]); return hits;
}
async function opened(lang, onPart) {
  const { createWorker } = await import("tesseract.js"), root = new URL("helpers/ocr/", document.baseURI).href;
  return createWorker(lang.split("+"), 1, { workerPath: `${root}worker.min.js`, corePath: root.slice(0, -1), langPath: root.slice(0, -1), workerBlobURL: false, logger: (m) => { if (m.status === "recognizing text") onPart(m.progress); } });
}
/** Opens it, gives it to `job`, and always closes it again. onPart gets 0..1 of the page being read. job(w, other): other(lang, n) opens one more reader, once for each language and n. */
export async function withReader(lang, signal, onPart, job) {
  if (lang === "hand") return (await import("./handread.js")).withHandWords(signal, onPart, job);
  const all = {}, tell = (p) => { if (!signal.aborted) onPart(p); }, get = (l, n = 1) => (all[l + n] ??= opened(l, n > 1 ? () => {} : tell)), stop = () => { for (const p of Object.values(all)) p.then((w) => w.terminate()).catch(() => {}); }; signal.addEventListener("abort", stop);
  try { const w = await get(lang); if (signal.aborted) throw new Error("stopped"); return await job(w, get); }
  finally { signal.removeEventListener("abort", stop); await Promise.all(Object.values(all).map((p) => p.then((w) => w.terminate()).catch(() => {}))); }
}
