// The big one-tap jobs of the photo editor: words that can be typed again, and a photo with more room around it.
import { wiped } from "./wipe.js";
import { FONTS } from "./look.js";
import { canvas, flat, shrink } from "./use.js";

/** The color of the words in one box: what differs most from the edge of the box. */
function ink(img, x, y, w, h) {
  const c = canvas(Math.min(160, w), Math.min(60, h)), g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, x, y, w, h, 0, 0, c.width, c.height); const d = g.getImageData(0, 0, c.width, c.height).data, rim = [[], [], []];
  for (let i = 0; i < c.width; i++) for (const j of [0, c.height - 1]) for (let k = 0; k < 3; k++) rim[k].push(d[(j * c.width + i) * 4 + k]); const mid = rim.map((l) => l.sort((a, b) => a - b)[l.length >> 1]), px = []; for (let i = 0; i < d.length; i += 4) px.push([Math.abs(d[i] - mid[0]) + Math.abs(d[i + 1] - mid[1]) + Math.abs(d[i + 2] - mid[2]), i]);
  px.sort((a, b) => b[0] - a[0]); const best = px.slice(0, Math.max(4, px.length * 0.06)); return `#${[0, 1, 2].map((k) => Math.round(best.reduce((s, [, i]) => s + d[i + k], 0) / best.length).toString(16).padStart(2, "0")).join("")}`;
}
/** Light and dark words alike become dark on white: how much each dot differs from the color around it. */
function evened(img) {
  const w = img.width, h = img.height, k = 24 / Math.max(w, h), s = canvas(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k))), c = canvas(w, h), g = c.getContext("2d", { willReadFrequently: true }), sg = s.getContext("2d"); sg.imageSmoothingQuality = "high"; sg.drawImage(img, 0, 0, s.width, s.height); g.imageSmoothingQuality = "high"; g.drawImage(s, 0, 0, w, h);
  const a = g.getImageData(0, 0, w, h).data; g.drawImage(img, 0, 0); const p = g.getImageData(0, 0, w, h), d = p.data; for (let i = 0; i < d.length; i += 4) { const v = Math.abs(d[i] - a[i]) + Math.abs(d[i + 1] - a[i + 1]) + Math.abs(d[i + 2] - a[i + 2]); d[i] = d[i + 1] = d[i + 2] = 255 - Math.max(0, v - 60) * 1.2; } g.putImageData(p, 0, 0); s.width = 0; return c;
}
/** Reads the words, takes them off the photo and gives them back as text. → { img, items: [{ text, x, y, size, color, font }] }, places from 0 to 1 */
export async function grabbed(img, lang, step, signal) {
  await step(null, "Getting ready. The first time downloads about 6 MB."); const { withReader } = await import("./ocr.js"), W = img.width, H = img.height, k = Math.min(3, Math.max(1, 1600 / Math.max(W, H)), 3200 / Math.max(W, H)), big = flat(img, W * k, H * k), l = [];
  await withReader(lang, signal, (p) => step(p, "Reading the words…").catch(() => {}), async (w) => { for (const mode of ["3", "11", "even"]) { const even = mode === "even", see = even ? evened(big) : big; await w.setParameters({ tessedit_pageseg_mode: even ? "11" : mode }); const { data } = await w.recognize(see, {}, { blocks: true }); if (even) see.width = 0; for (const b of data.blocks || []) for (const p of b.paragraphs) for (const n of p.lines) { const good = n.words.filter((o) => o.confidence > (even ? 70 : 55) && /[\p{L}\p{N}]/u.test(o.text)); if (!good.length) continue; const text = good.map((o) => o.text).join(" "); if (text.length < 2) continue; const x0 = Math.min(...good.map((o) => o.bbox.x0)) / k, y0 = Math.min(...good.map((o) => o.bbox.y0)) / k, x1 = Math.max(...good.map((o) => o.bbox.x1)) / k, y1 = Math.max(...good.map((o) => o.bbox.y1)) / k; if (y1 - y0 > 6 && !l.some((q) => q.x0 < x1 && q.x1 > x0 && q.y0 < y1 && q.y1 > y0)) l.push({ text, x0, y0, x1, y1 }); } } });
  big.width = 0; if (!l.length) throw new Error("No printed words were found. Big, clear words work best."); const mk = canvas(W, H), g = mk.getContext("2d"), t = canvas(1, 1).getContext("2d"), boxes = [], items = [];
  for (const o of l.slice(0, 40)) {
    const w = o.x1 - o.x0, h = o.y1 - o.y0, pad = Math.max(3, h * 0.16), low = /[gjpqy,;]/.test(o.text), tall = h * (low ? 1.06 : 1.36), fonts = lang === "eng" ? ["bold", "plain"] : ["bold"]; const fit = fonts.map((f) => { t.font = FONTS[f][1].replace("{}", 100); return [f, (w / t.measureText(o.text).width) * 100]; }).sort((a, b) => Math.abs(a[1] - tall) - Math.abs(b[1] - tall))[0];
    items.push({ text: o.text, x: (o.x0 + o.x1) / 2 / W, y: (o.y0 + o.y1) / 2 / H, size: fit[1] / W, color: ink(img, o.x0 - 2, o.y0 - 2, w + 4, h + 4), font: fit[0] }); g.fillRect(o.x0 - pad, o.y0 - pad, w + pad * 2, h + pad * 2); boxes.push([o.x0 - pad, o.y0 - pad, o.x1 + pad, o.y1 + pad]);
  }
  const r = await wiped(img, mk, boxes, step, signal); return { img: r.img, items };
}

/** More room around the photo, drawn to fit. ratio: width by height, or 0 for a little on every side. */
export async function wider(img, ratio, step, signal) {
  const s = shrink(img, 3000), w = s.width, h = s.height; let W = Math.round(w * 1.3), H = Math.round(h * 1.3); if (ratio) { W = Math.max(w, Math.round(h * ratio)); H = Math.max(h, Math.round(w / ratio)); } if (W - w < 4 && H - h < 4) throw new Error("It has this shape already.");
  if (Math.max(W / w, H / h) > 2.4) throw new Error("That is too much new room for this photo. Choose a shape closer to it.");
  let now = s, a = w, b = h; const rounds = Math.max(1, Math.ceil(Math.log(Math.max(W / w, H / h)) / Math.log(1.32)));
  for (let i = 1; i <= rounds; i++) { // a ring at a time, so the new part keeps to the old one
    const nw = i === rounds ? W : Math.round(w * (W / w) ** (i / rounds)), nh = i === rounds ? H : Math.round(h * (H / h) ** (i / rounds)), c = canvas(nw, nh), g = c.getContext("2d"), x = Math.round((nw - a) / 2), y = Math.round((nh - b) / 2), mk = canvas(nw, nh), m = mk.getContext("2d");
    g.imageSmoothingQuality = "high"; g.drawImage(now, 0, 0, nw, nh); g.drawImage(now, x, y); m.fillRect(0, 0, nw, nh); const in_ = Math.round(Math.min(a, b) * 0.006) + 2; m.clearRect(nw > a ? x + in_ : 0, nh > b ? y + in_ : 0, nw > a ? a - in_ * 2 : nw, nh > b ? b - in_ * 2 : nh);
    const r = await wiped(c, mk, [[0, 0, nw, nh]], async (p, t) => step(p, rounds > 1 && !t.startsWith("Getting") ? `Part ${i} of ${rounds}…` : t), signal); if (r.plain) throw new Error("The helper could not be used. Check the internet and try again. It is only needed once."); now = r.img; a = nw; b = nh;
  }
  return now;
}
