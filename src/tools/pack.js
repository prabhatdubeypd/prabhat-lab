// Ten stickers from one photo: the same person, each with its own words, tilt and little picture.
import { paint } from "./cut.js";
import { canvas, fit, toBlob } from "./use.js";

export const WORDS = ["Hi!", "OK", "Thank you", "LOL", "Love it", "No way!", "Good night", "On my way", "Happy birthday", "Sorry"], MARKS = ["👋", "👍", "🙏", "😂", "❤️", "😱", "🌙", "🏃", "🎉", "🥺"], TILT = [-5, 4, 0, -8, 5, 7, -3, 6, -4, 3], INK = ["#ffd21f", "#dfff4f", "#ffffff", "#ff8a1f", "#ff5fa2", "#7ad7ff", "#c9b6ff", "#8ff0b0", "#ffd21f", "#ffffff"];
const ring = (g, src, r, x, y) => { for (let i = 0; i < 28; i++) g.drawImage(src, x + Math.cos((i / 28) * 6.2832) * r, y + Math.sin((i / 28) * 6.2832) * r); };
export function drawSticker(p, i, words, on = canvas(512, 512)) {
  const g = on.getContext("2d"), t = (words || "").trim(), room = t ? 128 : 0, one = p.cut ??= paint(p, { shape: "tight", room: 0, back: "none", shade: false, light: false, edge: 0, ink: "" }, null, 700), k = Math.min(440 / one.width, (478 - room) / one.height), w = one.width * k, h = one.height * k, layer = canvas(512, 512), a = layer.getContext("2d");
  g.clearRect(0, 0, 512, 512); a.translate(256, (512 - room) / 2 + 4); a.rotate((TILT[i % 10] * Math.PI) / 180); a.imageSmoothingQuality = "high"; a.drawImage(one, -w / 2, -h / 2, w, h); a.setTransform(1, 0, 0, 1, 0, 0);
  const white = canvas(512, 512), q = white.getContext("2d"); q.drawImage(layer, 0, 0); q.globalCompositeOperation = "source-in"; q.fillStyle = "#fff"; q.fillRect(0, 0, 512, 512); ring(g, white, 9, 0, 0); g.drawImage(layer, 0, 0);
  g.font = '76px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(MARKS[i % 10], i % 2 ? 446 : 66, 72);
  if (t) { const f = fit(g, t, (z) => `900 ${z}px "Inter Tight Variable", sans-serif`, 470, 118, 92, 26, 1.02), l = f.rows, z = f.size; g.lineJoin = "round"; l.forEach((x, n) => { const y = 512 - 62 + (n - (l.length - 1) / 2) * z * 1.02; g.lineWidth = z * 0.34; g.strokeStyle = "#fff"; g.strokeText(x, 256, y); g.lineWidth = z * 0.2; g.strokeStyle = "#14170f"; g.strokeText(x, 256, y); g.fillStyle = INK[i % 10]; g.fillText(x, 256, y); }); }
  return on;
}
/** As WhatsApp wants it: 512 by 512 and under 100 KB. */
export async function stickerFile(c) { let b; for (const q of [0.92, 0.8, 0.65, 0.5, 0.35, 0.2]) { b = await toBlob(c, "image/webp", q); if (b.type !== "image/webp") return [await toBlob(c), "png"]; if (b.size <= 1e5) break; } return [b, "webp"]; }
