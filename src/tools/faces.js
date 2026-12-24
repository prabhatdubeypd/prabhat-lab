// Finds faces in a photo, on this device. YuNet by Shiqi Yu, MIT licence, 0.2 MB.
import ortWasm from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import { canvas } from "./use.js";

export const FACE = ["https://huggingface.co/opencv/face_detection_yunet/resolve/main/face_detection_yunet_2023mar.onnx", 232589];
const MODEL = "https://huggingface.co/opencv/face_detection_yunet/resolve/main/face_detection_yunet_2023mar.onnx", SIZE = 232589, SIDE = 640;
let helper = null, turn = Promise.resolve();
async function getModel() {
  const store = await caches.open("lab-models").catch(() => null), had = await store?.match(MODEL); if (had) return had.arrayBuffer();
  const r = await fetch(MODEL, { referrerPolicy: "no-referrer", credentials: "omit" }).catch(() => null), b = r?.ok ? await r.arrayBuffer() : null;
  if (b?.byteLength !== SIZE) throw new Error("The face finder could not be downloaded. Check the internet and try again. It is only needed once.");
  await store?.put(MODEL, new Response(b.slice(0))).catch(() => {}); return b;
}
const drop = () => { helper?.terminate(); helper = null; };
async function look(img, x, y, w, h, signal) {
  const k = SIDE / Math.max(w, h), c = canvas(SIDE, SIDE), g = c.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#000"; g.fillRect(0, 0, SIDE, SIDE); g.imageSmoothingQuality = "high"; g.drawImage(img, x, y, w, h, 0, 0, w * k, h * k);
  const model = helper ? null : await getModel(); helper ??= new Worker(new URL("./cut.worker.js", import.meta.url), { type: "module" });
  const list = await new Promise((ok, no) => { const stop = () => { drop(); no(new Error("stopped")); }, bad = () => { signal?.removeEventListener("abort", stop); drop(); no(new Error("The face finder could not start. Check the internet and try again.")); }; if (signal?.aborted) return stop(); signal?.addEventListener("abort", stop, { once: true }); helper.onerror = bad; helper.onmessage = ({ data }) => { if (data.error) return bad(); signal?.removeEventListener("abort", stop); ok(data.faces); }; helper.postMessage({ model, which: "face", wasm: new URL(ortWasm, document.baseURI).href, px: g.getImageData(0, 0, SIDE, SIDE).data, w: SIDE, h: SIDE }); });
  return list.map((f) => ({ score: f.score, x: x + f.x / k, y: y + f.y / k, w: f.w / k, h: f.h / k, eyes: f.eyes.map(([a, b]) => [x + a / k, y + b / k]) }));
}
/** → [{ x, y, w, h, score, eyes }] in the photo's own points, the biggest first. careful also looks closer, for small faces in a crowd. */
export function faces(img, signal, careful) {
  const job = turn.catch(() => {}).then(async () => {
    const W = img.width, H = img.height, all = await look(img, 0, 0, W, H, signal);
    if (careful && Math.max(W, H) > 900) for (const a of [0, 0.4]) for (const b of [0, 0.4]) all.push(...(await look(img, W * a, H * b, W * 0.6, H * 0.6, signal)));
    const keep = []; for (const f of all.sort((p, q) => q.score - p.score)) { const same = keep.some((o) => { const w = Math.min(f.x + f.w, o.x + o.w) - Math.max(f.x, o.x), h = Math.min(f.y + f.h, o.y + o.h) - Math.max(f.y, o.y); return w > 0 && h > 0 && (w * h) / Math.min(f.w * f.h, o.w * o.h) > 0.45; }); if (!same) keep.push(f); }
    return keep.sort((p, q) => q.w * q.h - p.w * p.h);
  });
  turn = job; return job;
}
export const known = () => !!helper;
