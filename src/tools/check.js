// Small checks on finished pictures.
import { canvas, clamp, flat, toBlob } from "./use.js";
/** How close a saved picture is to the first one, in dB (PSNR). Looked at half size, so camera grain does not count. Under about 38 people start to see it. */
export async function closeness(img, blob) {
  const b = await createImageBitmap(blob), W = Math.min(768, b.width) & ~7, H = Math.min(768, b.height) & ~7; if (W < 16 || H < 16) return 99;
  const x = (b.width - W) / 2, y = (b.height - H) / 2, px = (m, kx, ky) => { const c = canvas(W / 2, H / 2), g = c.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = "high"; g.drawImage(m, x * kx, y * ky, W * kx, H * ky, 0, 0, c.width, c.height); return g.getImageData(0, 0, c.width, c.height).data; };
  const A = px(img, img.width / b.width, img.height / b.height), B = px(b, 1, 1); b.close(); let s = 0; for (let i = 0; i < A.length; i++) if (i % 4 < 3) s += (A[i] - B[i]) ** 2;
  return 10 * Math.log10(65025 / (s / (A.length * 0.75) + 1e-9));
}
/** Makes a JPG heavier without touching the picture, for forms with a smallest size. */
export async function heavier(blob, least) {
  const b = new Uint8Array(await blob.arrayBuffer()); let need = least - b.length; if (need <= 0) return blob; const at = b[2] === 0xff && b[3] === 0xe0 ? 4 + ((b[4] << 8) | b[5]) : 2, add = [];
  while (need > 0) { const n = Math.min(65000, Math.max(8, need)), p = new Uint8Array(n).fill(32); p[0] = 0xff; p[1] = 0xfe; p[2] = (n - 2) >> 8; p[3] = (n - 2) & 255; add.push(p); need -= n; }
  return new Blob([b.subarray(0, at), ...add, b.subarray(at)], { type: "image/jpeg" });
}
/** The best looking JPG under a limit: quality first, then fewer pixels. */
export async function under(img, w, h, limit, step) {
  let k = 1;
  for (let round = 0; round < 14; round++) { const c = flat(img, w * k, h * k); let a = 0.3, b = 0.95; const low = await toBlob(c, "image/jpeg", a); await step?.(null, "Trying sizes…"); if (low.size <= limit) { let best = low; for (let i = 0; i < 7; i++) { const q = (a + b) / 2, t = await toBlob(c, "image/jpeg", q); if (t.size <= limit) { best = t; a = q; } else b = q; } return { blob: best, w: c.width, h: c.height }; } k *= clamp(Math.sqrt(limit / low.size) * 0.97, 0.4, 0.92); if (w * k < 24) break; }
  throw new Error("That limit is too small for a picture.");
}
