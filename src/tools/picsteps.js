// One step after another on a picture. Used by “Same steps for many photos” and by whole jobs.
import { under } from "./check.js";
import { EXT, canvas, flat, num, picture, toBlob } from "./use.js";

export const KINDS = { shape: ["Cut to a shape", { r: "1" }], side: ["Longest side", { px: "1600" }], light: ["Light and color", { b: 105, s: 105 }], grey: ["Black and white", {}], turn: ["Turn", { by: "90" }], words: ["Put words on it", { text: "© Your name" }], frame: ["Frame", { px: 40, color: "#ffffff" }] };
export const paint = (w, h, f) => { const c = canvas(w, h), g = c.getContext("2d"); g.imageSmoothingQuality = "high"; f(g, c.width, c.height); return c; };
/** One step on one picture. */
export const DO = {
  shape: (c, o) => { const r = Number(o.r), w = Math.min(c.width, c.height * r), h = w / r; return paint(w, h, (g, W, H) => g.drawImage(c, (c.width - w) / 2, (c.height - h) / 2, w, h, 0, 0, W, H)); },
  side: (c, o) => { const k = Math.min(1, Math.max(16, num(o.px) || 1600) / Math.max(c.width, c.height)); return paint(c.width * k, c.height * k, (g, W, H) => g.drawImage(c, 0, 0, W, H)); },
  light: (c, o) => tone(c, (r, g, b) => { const m = r * 0.3 + g * 0.59 + b * 0.11, k = o.b / 100, s = o.s / 100; return [(m + (r - m) * s) * k, (m + (g - m) * s) * k, (m + (b - m) * s) * k]; }),
  grey: (c) => tone(c, (r, g, b) => { const m = r * 0.3 + g * 0.59 + b * 0.11; return [m, m, m]; }),
  turn: (c, o) => { const side = o.by !== "180"; return paint(side ? c.height : c.width, side ? c.width : c.height, (g, W, H) => { g.translate(W / 2, H / 2); g.rotate((Number(o.by) * Math.PI) / 180); g.drawImage(c, -c.width / 2, -c.height / 2); }); },
  words: (c, o) => paint(c.width, c.height, (g, W, H) => { g.drawImage(c, 0, 0); let s = Math.min(W, H) * 0.045; const font = () => { g.font = `700 ${s}px "Inter Variable", "Nirmala UI", sans-serif`; }; font(); const w = g.measureText(o.text).width; if (w > W * 0.9) { s *= (W * 0.9) / w; font(); } g.textAlign = "right"; g.textBaseline = "bottom"; g.fillStyle = "#fff"; g.shadowColor = "#000a"; g.shadowBlur = s * 0.2; g.fillText(o.text, W - s * 0.8, H - s * 0.7); }),
  frame: (c, o) => { const m = (Math.min(c.width, c.height) * o.px) / 1000; return paint(c.width + m * 2, c.height + m * 2, (g, W, H) => { g.fillStyle = o.color; g.fillRect(0, 0, W, H); g.drawImage(c, m, m); }); },
};
function tone(c, f) { return paint(c.width, c.height, (g, W, H) => { g.drawImage(c, 0, 0); const d = g.getImageData(0, 0, W, H); for (let i = 0; i < d.data.length; i += 4) { const [r, a, b] = f(d.data[i], d.data[i + 1], d.data[i + 2]); d.data[i] = r; d.data[i + 1] = a; d.data[i + 2] = b; } g.putImageData(d, 0, 0); }); }
export async function through(f, steps, end) {
  const p = await picture(f); let c = paint(p.w, p.h, (g) => g.drawImage(p.img, 0, 0)); p.img.close?.();
  for (const s of steps) { const next = DO[s.kind](c, s); c.width = 0; c = next; }
  const kb = num(end.kb), w = c.width, h = c.height; let blob, type = end.type; if (kb > 0) { ({ blob } = await under(c, w, h, kb * 1000)); type = "image/jpeg"; } else blob = await toBlob(type === "image/jpeg" ? flat(c) : c, type, 0.9);
  c.width = 0; return { name: p.name, blob, ext: EXT[blob.type] || "png", type };
}
