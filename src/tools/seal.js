// Draws a rubber stamp: round, oval or a box, with words around the edge, and worn like real ink.
import { canvas } from "./use.js";

export const FIRST = { shape: "round", top: "YOUR COMPANY", mid: "PAID", low: "THANK YOU", day: true, color: "#1f4fa3", worn: 35, turn: -8 };
export const READY = [["Paid", { mid: "PAID", color: "#1f4fa3" }], ["Approved", { mid: "APPROVED", color: "#2e7d32" }], ["Received", { mid: "RECEIVED", color: "#b3261e" }], ["Checked", { mid: "CHECKED", color: "#2e7d32" }], ["Copy", { mid: "COPY", color: "#5b6150" }], ["Urgent", { mid: "URGENT", color: "#c2410c" }], ["Void", { mid: "VOID", color: "#b3261e" }]];
const F = (z, w = 800) => `${w} ${z}px "Inter Variable", "Segoe UI", "Nirmala UI", sans-serif`;
const fitTo = (g, t, z, w, wt) => { g.font = F(z, wt); const m = g.measureText(t).width; if (m > w) g.font = F((z * w) / m, wt); };
/** Words along a circle or oval. up: over the top, else along the bottom, both readable. */
function bend(g, t, rx, ry, z, up) {
  g.font = F(z, 750); const gap = z * 0.09, w = [...t].map((c) => g.measureText(c).width + gap), all = w.reduce((a, b) => a + b, 0), r = (rx + ry) / 2, most = Math.PI * 1.08, k = Math.min(1, (most * r) / all); if (k < 1) { g.font = F(z * k, 750); w.forEach((_, i) => { w[i] *= k; }); } let a = -(all * k) / r / 2;
  g.textAlign = "center"; g.textBaseline = "middle"; [...t].forEach((c, i) => { const m = a + w[i] / r / 2, th = up ? -Math.PI / 2 + m : Math.PI / 2 - m; g.save(); g.translate(Math.cos(th) * rx, Math.sin(th) * ry); const nx = Math.cos(th) / rx, ny = Math.sin(th) / ry; g.rotate(Math.atan2(ny, nx) + (up ? Math.PI / 2 : -Math.PI / 2)); g.fillText(c, 0, 0); g.restore(); a += w[i] / r; });
}
/** → a canvas with a clear background */
export function seal(o, day = new Date().toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" })) {
  const box = o.shape === "box", W = 900, H = box ? 430 : o.shape === "oval" ? 600 : 900, c = canvas(W, H), g = c.getContext("2d"), R = W / 2 - 40, S = H / 2 - 40, up = (t) => (t || "").trim(); g.translate(W / 2, H / 2); g.rotate((o.turn * Math.PI) / 180); const k = 0.9; g.scale(k, k); g.fillStyle = g.strokeStyle = o.color; g.textAlign = "center"; g.textBaseline = "middle"; const mid = up(o.mid), dat = o.day ? day : "";
  if (box) { g.lineWidth = 13; g.beginPath(); g.roundRect(-R, -S, R * 2, S * 2, 34); g.stroke(); g.lineWidth = 4; g.beginPath(); g.roundRect(-R + 20, -S + 20, R * 2 - 40, S * 2 - 40, 22); g.stroke(); const l = [[up(o.top), 40, 700], [mid, 132, 850], [[up(o.low), dat].filter(Boolean).join("  •  "), 36, 650]].filter(([t]) => t), all = l.reduce((a, [, z]) => a + z * 1.16, 0); let y = -all / 2; for (const [t, z, w] of l) { fitTo(g, t, z, R * 2 - 90, w); g.fillText(t, 0, y + z * 0.62); y += z * 1.16; } }
  else { const ring = (d, w) => { g.lineWidth = w; g.beginPath(); g.ellipse(0, 0, R - d, S - d, 0, 0, 7); g.stroke(); }, edge = o.shape === "oval" ? 92 : 116, z = o.shape === "oval" ? 52 : 66; ring(0, 14); ring(17, 4); ring(edge + 10, 5); bend(g, up(o.top), R - 64, S - 64 + (o.shape === "oval" ? 4 : 0), z, true); bend(g, up(o.low), R - 64, S - 64 + (o.shape === "oval" ? 4 : 0), z, false); for (const s of [-1, 1]) { g.save(); g.translate(s * (R - 64), 0); g.font = F(40); g.fillText("★", 0, 0); g.restore(); }
    const w = (R - edge) * 1.78; fitTo(g, mid, o.shape === "oval" ? 118 : 150, w, 850); g.fillText(mid, 0, dat ? -18 : 6); if (dat) { fitTo(g, dat, 44, w * 0.8, 650); g.fillText(dat, 0, o.shape === "oval" ? 66 : 86); if (mid && o.shape === "round") for (const y of [-118, 134]) { g.lineWidth = 4; g.beginPath(); g.moveTo(-w * 0.33, y); g.lineTo(w * 0.33, y); g.stroke(); } } }
  if (o.worn > 0) { let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "destination-out"; for (let i = 0; i < o.worn * 60; i++) { g.globalAlpha = 0.25 + rnd() * 0.75; g.beginPath(); g.arc(rnd() * W, rnd() * H, 0.6 + rnd() ** 3 * 4.2, 0, 7); g.fill(); } for (let i = 0; i < o.worn / 5; i++) { const x = rnd() * W, y = rnd() * H, r = 60 + rnd() * 130, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgb(0 0 0 / ${o.worn / 220})`); q.addColorStop(1, "rgb(0 0 0 / 0)"); g.globalAlpha = 1; g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); } g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; }
  return c;
}
/** Puts a stamp on pages of a PDF. at: { x, y, w } in parts of the page as it is seen. */
export async function sealed(blob, doc, pages, o, at) {
  const { degrees, PDFDocument } = await import("pdf-lib"), d = await PDFDocument.load(await blob.arrayBuffer(), { updateMetadata: false }), c = seal(o), png = await d.embedPng(c.toDataURL("image/png")), ratio = c.height / c.width;
  for (const n of pages) { const v = (await doc.getPage(n)).getViewport({ scale: 1 }), w = at.w * v.width, h = w * ratio, [x, y] = v.convertToPdfPoint(at.x * v.width, at.y * v.height + h); d.getPage(n - 1).drawImage(png, { x, y, width: w, height: h, rotate: degrees(v.rotation) }); }
  return new Blob([await d.save()], { type: "application/pdf" });
}
