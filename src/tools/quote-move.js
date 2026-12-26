// The words of a quote, coming in one after another. mo: { how, t, secs }, or nothing for a still.
const out = (x) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;
export const HOWS = [["rise", "Word by word"], ["type", "Typing"], ["line", "Line by line"], ["mark", "Marker"]];
/** Seconds that the words need. */
const span = (n, secs) => Math.min(secs * 0.6, 0.35 + n * 0.28);
/** The font and color are already set. x is the left edge or the middle, as g.textAlign says. */
export function sayMoving(g, rows, x, y0, gap, size, mo, paper) {
  if (!mo) { rows.forEach((t, i) => g.fillText(t, x, y0 + i * gap)); return; }
  const middle = g.textAlign === "center", ink = g.fillStyle; g.save(); g.textAlign = "left"; const words = rows.flatMap((r, i) => { let at = middle ? x - g.measureText(r).width / 2 : x; return r.split(/(?<= )/).map((w) => { const o = { w, x: at, i, wide: g.measureText(w).width }; at += o.wide; return o; }); }), len = span(words.length, mo.secs), T = mo.t - 0.25;
  if (mo.how === "type") { const full = rows.join("").length; let left = Math.floor((T / len) * full); const done = left >= full; words.forEach((o) => { const s = o.w.slice(0, Math.max(0, left)); if (s) g.fillText(s, o.x, y0 + o.i * gap); if (!done && left >= 0 && left < o.w.length) g.fillRect(o.x + g.measureText(s).width + size * 0.05, y0 + o.i * gap - size * 0.42, size * 0.06, size * 0.8); left -= o.w.length; }); }
  else words.forEach((o, n) => {
    const k = out((T - (mo.how === "line" ? (o.i / rows.length) * len : (n / words.length) * len)) / 0.55), y = y0 + o.i * gap; if (k <= 0) return;
    if (mo.how === "line") { g.save(); g.beginPath(); g.rect(o.x - 4, y - gap * 0.62, o.wide + 8, gap * 1.2); g.clip(); g.fillText(o.w, o.x, y + (1 - k) * gap); g.restore(); }
    else if (mo.how === "mark") { const m = out((T - len - 0.1 - (o.i * 0.35)) / 0.6); g.globalAlpha = k; if (m > 0) { g.fillStyle = ink; const from = rows[o.i], a = middle ? x - g.measureText(from).width / 2 : x, all = g.measureText(from).width, w = Math.min(o.wide, Math.max(0, all * m - (o.x - a))); if (w > 0) { g.fillRect(o.x - 1, y - size * 0.55, w + 1, size * 1.08); g.save(); g.fillText(o.w, o.x, y); g.beginPath(); g.rect(o.x - 1, y - gap, w + 1, gap * 2); g.clip(); g.fillStyle = paper; g.fillText(o.w, o.x, y); g.restore(); } else g.fillText(o.w, o.x, y); } else g.fillText(o.w, o.x, y); g.fillStyle = ink; }
    else { g.globalAlpha = k; g.fillText(o.w, o.x, y + (1 - k) * size * 0.45); }
  });
  g.restore();
}
/** How much the name and the logo show, after the words. */
export const after = (mo, words) => (mo ? out((mo.t - 0.35 - span(words, mo.secs)) / 0.7) : 1);
