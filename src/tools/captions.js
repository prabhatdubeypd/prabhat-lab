// Words on a video. The same drawing is used for looking and for the finished file.
import { emojiFor } from "./filmplus.js";
import { lines } from "./use.js";
export const CAPTION = { size: 5, color: "#ffffff", hot: "#dfff4f", back: true, y: 88, mode: "line" };
export const captionFonts = () => Promise.all([document.fonts.load('600 40px "Inter Variable"'), document.fonts.load('800 40px "Inter Variable"'), document.fonts.load("400 40px Kalam")]).catch(() => {});
const text = (g, t, x, y, s, o, color) => { if (!o.back) { g.strokeStyle = "#000"; g.lineWidth = s * 0.18; g.lineJoin = "round"; g.strokeText(t, x, y); } g.fillStyle = color; g.fillText(t, x, y); };
export const MODES = [["word", "Word by word"], ["pop", "One big word"], ["bar", "Marker"], ["type", "Typing"], ["line", "Whole line"]];
const face = (o, s, w = 800) => (o.font === "hand" ? `700 ${s * 1.12}px Kalam, sans-serif` : `${w} ${s}px "Inter Variable", "Kalam", sans-serif`), say = (o, t) => (o.upper ? t.toUpperCase() : t);
/** Three words at a time, with the spoken one in color. When each word is said is worked out from its length. */
export function nowWords(cue, t, many = 3) {
  const w = cue.text.split(/\s+/).filter(Boolean), len = w.map((x) => x.length + 2), all = len.reduce((a, b) => a + b, 0); let at = cue.a, i = 0, was = at;
  for (; i < w.length - 1; i++) { was = at; at += ((cue.b - cue.a) * len[i]) / all; if (t < at) break; was = at; } const from = Math.floor(i / many) * many; return { words: w.slice(from, from + many), hot: i - from, since: Math.max(0, t - was) };
}
export function caption(g, W, H, cues, t, o) {
  const on = cues.filter((x) => t >= x.a && t < x.b && x.text.trim()); if (!on.length) return; g.save(); g.textBaseline = "middle"; const y = (H * o.y) / 100, box = (x, w, s, color) => { g.fillStyle = color; g.beginPath(); g.roundRect(x - s * 0.4, y - s * 0.75, w + s * 0.8, s * 1.5, s * 0.3); g.fill(); };
  if (o.mode === "word" || o.mode === "bar" || o.mode === "pop") {
    const pop = o.mode === "pop"; let s = (Math.max(H, W) * o.size * (pop ? 1.9 : 1.25)) / 100; const { words: raw, hot, since } = nowWords(on[0], t, pop ? 1 : 3), words = raw.map((w) => say(o, w)), font = () => { g.font = face(o, s); }; font(); const gap = o.mode === "bar" ? 0.46 : 0.3, all = () => words.reduce((n, w) => n + g.measureText(w).width, 0) + (words.length - 1) * s * gap; if (all() > W * 0.88) { s *= (W * 0.88) / all(); font(); }
    if (pop) { const k = Math.min(1, since / 0.13), z = 0.72 + 0.28 * (1 - (1 - k) ** 3); g.translate(W / 2, y); g.scale(z, z); g.translate(-W / 2, -y); }
    let x = (W - all()) / 2; g.textAlign = "left"; if (o.back) box(x, all(), s, "rgba(0,0,0,.66)"); words.forEach((w, i) => { const n = g.measureText(w).width, me = i === hot; if (me && o.mode === "bar") { g.fillStyle = o.hot; g.beginPath(); g.roundRect(x - s * 0.17, y - s * 0.62, n + s * 0.34, s * 1.24, s * 0.22); g.fill(); g.fillStyle = "#14180c"; g.fillText(w, x, y); } else text(g, w, x, y, s, o, me && (!pop || o.hot) ? o.hot : o.color); x += n + s * gap; });
  } else {
    const s = (Math.min(H, W * 1.2) * o.size) / 100; g.font = face(o, s, 600); g.textAlign = o.mode === "type" ? "left" : "center"; const whole = say(o, on.map((x) => x.text).join("\n")), l = lines(g, whole, W * 0.86), y0 = Math.min(H - s * 0.8 - (l.length - 1) * s * 1.35, y - ((l.length - 1) * s * 1.35) / 2); let left = o.mode === "type" ? Math.ceil(whole.length * Math.min(1, (t - on[0].a) / Math.max(0.3, (on[0].b - on[0].a) * 0.8))) : 1e9;
    l.forEach((x, i) => { const v = y0 + i * s * 1.35, w = g.measureText(x).width, shown = x.slice(0, Math.max(0, left)); left -= x.length + 1; if (!shown) return; if (o.back) { g.fillStyle = "rgba(0,0,0,.66)"; g.beginPath(); g.roundRect(W / 2 - w / 2 - s * 0.4, v - s * 0.7, w + s * 0.8, s * 1.4, s * 0.25); g.fill(); } text(g, shown, o.mode === "type" ? W / 2 - w / 2 : W / 2, v, s, o, o.color); });
  }
  g.restore(); if (o.emoji) sticks(g, W, H, on[0], t, o, y);
}
/** The little picture of a spoken word jumps up over the subtitle, at the moment the word is said. */
function sticks(g, W, H, cue, t, o, y) {
  const w = cue.text.split(/\s+/).filter(Boolean), len = w.map((x) => x.length + 2), all = len.reduce((a, b) => a + b, 0); let at = cue.a, got = null; w.forEach((x, i) => { if (at <= t) { const e = emojiFor(x); if (e && t - at < 1.6) got = [e, t - at]; } at += ((cue.b - cue.a) * len[i]) / all; }); if (!got) return;
  const [e, u] = got, k = Math.min(1, u / 0.18), z = u < 0.18 ? 1.25 * (1 - (1 - k) ** 3) : 1 + 0.25 * Math.max(0, 1 - (u - 0.18) / 0.12), s = Math.max(H, W) * o.size * 0.026; g.save(); g.globalAlpha = Math.min(1, (1.6 - u) / 0.2); g.translate(W / 2, y - Math.max(H, W) * o.size * 0.012 - s * 0.95); g.rotate(Math.sin(u * 5) * 0.08); g.scale(z, z); g.font = `${s}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(e, 0, 0); g.restore();
}
/** Takes out the sounds and words nobody means to say. → [the lines, how many are gone] */
export function noUm(list) { let n = 0; const re = /(^|[\s,.…])(?:u+h+m*|u+m+|e+r+m*|a+h+m*|h+m+|you know|i mean)(?=$|[\s,.…!?])[,.…]?/giu, out = []; for (const x of list) { let t = x.text, was; do { was = t; t = t.replace(re, (_, a) => { n++; return a === "," ? "" : a; }); } while (t !== was); if (t !== x.text) { t = t.replace(/,(?=\s|$)(?!\s+(?:and|but|so|or|because|then)\b)(?=\s{2}|\s*$)/g, "").replace(/[\s,]+$/, ""); const end = /[.!?…]$/.exec(x.text.trim()); if (end && t && !/[.!?…]$/.test(t)) t += end[0]; } t = t.replace(/\s+([,.!?…])/g, "$1").replace(/\s{2,}/g, " ").replace(/^[\s,.]+/, "").trim(); if (t) out.push(t === x.text ? x : { ...x, text: /^\p{Lu}/u.test(x.text) ? t[0].toUpperCase() + t.slice(1) : t }); } return [out, n]; }
/** One word, corrected in every line. → [the lines, how many were changed] */
export function fixWord(list, from, to) { const f = from.trim(); if (!f) return [list, 0]; let n = 0; const re = new RegExp(`(?<![\\p{L}\\p{N}\\p{M}])${f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}\\p{M}])`, "giu"); return [list.map((x) => { const t = x.text.replace(re, () => { n++; return to.trim(); }).replace(/\s{2,}/g, " ").trim(); return t === x.text ? x : { ...x, text: t }; }).filter((x) => x.text), n]; }
