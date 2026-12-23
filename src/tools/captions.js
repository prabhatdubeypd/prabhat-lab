// Words on a video. The same drawing is used for looking and for the finished file.
import { lines } from "./use.js";
export const CAPTION = { size: 5, color: "#ffffff", hot: "#dfff4f", back: true, y: 88, mode: "line" };
export const captionFonts = () => Promise.all([document.fonts.load('600 40px "Inter Variable"'), document.fonts.load('800 40px "Inter Variable"'), document.fonts.load("400 40px Kalam")]).catch(() => {});
const text = (g, t, x, y, s, o, color) => { if (!o.back) { g.strokeStyle = "#000"; g.lineWidth = s * 0.18; g.lineJoin = "round"; g.strokeText(t, x, y); } g.fillStyle = color; g.fillText(t, x, y); };
/** Three words at a time, with the spoken one in colour. When each word is said is worked out from its length. */
export function nowWords(cue, t) {
  const w = cue.text.split(/\s+/).filter(Boolean), len = w.map((x) => x.length + 2), all = len.reduce((a, b) => a + b, 0); let at = cue.a, i = 0;
  for (; i < w.length - 1; i++) { at += ((cue.b - cue.a) * len[i]) / all; if (t < at) break; } const from = Math.floor(i / 3) * 3; return { words: w.slice(from, from + 3), hot: i - from };
}
export function caption(g, W, H, cues, t, o) {
  const on = cues.filter((x) => t >= x.a && t < x.b && x.text.trim()); if (!on.length) return; g.save(); g.textBaseline = "middle"; const y = (H * o.y) / 100;
  if (o.mode === "word") {
    let s = (Math.max(H, W) * o.size * 1.25) / 100; const { words, hot } = nowWords(on[0], t), font = () => { g.font = `800 ${s}px "Inter Variable", "Kalam", sans-serif`; }; font(); const all = () => words.reduce((n, w) => n + g.measureText(w).width, 0) + (words.length - 1) * s * 0.3; if (all() > W * 0.88) { s *= (W * 0.88) / all(); font(); }
    let x = (W - all()) / 2; g.textAlign = "left"; if (o.back) { g.fillStyle = "rgba(0,0,0,.66)"; g.beginPath(); g.roundRect(x - s * 0.4, y - s * 0.75, all() + s * 0.8, s * 1.5, s * 0.3); g.fill(); } words.forEach((w, i) => { text(g, w, x, y, s, o, i === hot ? o.hot : o.color); x += g.measureText(w).width + s * 0.3; });
  } else {
    const s = (Math.min(H, W * 1.2) * o.size) / 100; g.font = `600 ${s}px "Inter Variable", "Kalam", sans-serif`; g.textAlign = "center"; const l = lines(g, on.map((x) => x.text).join("\n"), W * 0.86), y0 = Math.min(H - s * 0.8 - (l.length - 1) * s * 1.35, y - ((l.length - 1) * s * 1.35) / 2);
    l.forEach((x, i) => { const v = y0 + i * s * 1.35, w = g.measureText(x).width; if (o.back) { g.fillStyle = "rgba(0,0,0,.66)"; g.beginPath(); g.roundRect(W / 2 - w / 2 - s * 0.4, v - s * 0.7, w + s * 0.8, s * 1.4, s * 0.25); g.fill(); } text(g, x, W / 2, v, s, o, o.color); });
  }
  g.restore();
}
