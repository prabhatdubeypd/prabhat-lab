// Turns the words of a photo, with their places, into rows and columns.
/** words: [{ text, x0, y0, x1, y1 }] → [[cell, …], …] */
export function table(words) {
  const l = words.filter((w) => w.text.trim() && !/^[|_\-—–=[\]{}]+$/.test(w.text.trim())); if (!l.length) return [];
  const tall = l.map((w) => w.y1 - w.y0).sort((a, b) => a - b)[l.length >> 1], rows = [];
  for (const w of [...l].sort((a, b) => a.y0 + a.y1 - b.y0 - b.y1)) { const y = (w.y0 + w.y1) / 2, r = rows.at(-1); if (r && Math.abs(y - r.y) < tall * 0.6) { r.w.push(w); r.y += (y - r.y) / r.w.length; } else rows.push({ y, w: [w] }); }
  // words close together are one cell
  const lines = rows.map((r) => { const out = []; for (const w of r.w.sort((a, b) => a.x0 - b.x0)) { const c = out.at(-1); if (c && w.x0 - c.x1 < tall * 0.95) { c.text += ` ${w.text.trim()}`; c.x1 = Math.max(c.x1, w.x1); } else out.push({ text: w.text.trim(), x0: w.x0, x1: w.x1 }); } return out; });
  // a column is a stripe that cells of more than a few rows stand in
  const many = lines.filter((r) => r.length > 1), use = many.length ? many : lines, end = Math.ceil(Math.max(...l.map((w) => w.x1))) + 1, count = new Uint16Array(end + 1);
  for (const r of use) for (const c of r) for (let x = Math.max(0, Math.floor(c.x0)); x < c.x1; x++) count[x]++;
  const least = Math.max(1, Math.floor(use.length * 0.12) + (use.length > 8 ? 1 : 0)), cols = []; let from = -1;
  for (let x = 0; x <= end; x++) { const on = x < end && count[x] >= least; if (on && from < 0) from = x; if (!on && from >= 0) { cols.push([from, x]); from = -1; } }
  return lines.map((r) => { const out = cols.map(() => ""); for (const c of r) { let best = 0, most = -Infinity; cols.forEach(([a, b], i) => { const o = Math.min(b, c.x1) - Math.max(a, c.x0); if (o > most) { most = o; best = i; } }); out[best] = out[best] ? `${out[best]} ${c.text}` : c.text; } return out; });
}
export const csv = (rows) => `\ufeff${rows.map((r) => r.map((c) => { const s = /^[=+\-@]/.test(c) && !/^[+-]?[\d.,\s]+%?$/.test(c) ? `'${c}` : c; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(",")).join("\r\n")}`;
