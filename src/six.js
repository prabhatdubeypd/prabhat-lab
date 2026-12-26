// One file dropped: a few finished results are made at once, to look at and take.
import { useCallback, useEffect, useRef, useState } from "react";
import { kindOf, coverOf, runJob } from "./tools/doit.js";
import { base, shrink, size, picture } from "./tools/use.js";

const thumb = async (b) => { const p = await picture(b instanceof File ? b : new File([b], "x", { type: b.type })), c = shrink(p.img, 240); p.img.close?.(); return c.toDataURL("image/webp", 0.8); };
const S = (id, o = {}) => ({ id, o });
/** [name, steps or function, end of the file name, make it at once?, note] */
const WAYS = {
  img: [["Better light", [S("better")], "better", 1], ["Square", [S("shape", { r: "1" }), S("side", { px: "1080" })], "square", 1], ["Story", [S("story", { r: "0.5625" })], "story", 1], ["Black and white", [S("grey")], "bw", 1], ["Small", [S("side", { px: "1600" }), S("under", { n: "200", unit: "KB" })], "small", 1], ["No background", [S("cut")], "cut", 0, "Tap to make"]],
  pdf: [["Small", [S("under", { n: "1", unit: "MB" })], "small", 1], ["With numbers", [S("numbers")], "numbers", 1], ["First page", "page", "page-1", 1], ["In short", "short", "", 1], ["No empty pages", [S("blank")], "full", 0, "Tap to make"], ["No color", [S("grayp")], "print", 0, "Tap to make"]],
  vid: [["Cover", "cover", "cover", 1], ["Sound", [S("mp3")], "sound", 1], ["Upright", [S("shape", { r: "0.5625" })], "reel", 0, "9:16"], ["Square", [S("shape", { r: "1" })], "square", 0, "1:1"], ["WhatsApp", [S("under", { n: "16", unit: "MB" })], "whatsapp", 0, "Under 16 MB"], ["No sound", [S("mute")], "quiet", 0, "Tap to make"]],
  aud: [["Clean", [S("clean")], "clean", 0, "Less noise"], ["MP3", [S("mp3")], "sound", 0, "Tap to make"]],
};
async function one(file, kind, way, signal) {
  const t = { signal, step: async () => { await new Promise((ok) => setTimeout(ok)); if (signal.aborted) throw new Error("stopped"); } }, [name, how, end] = way; let f;
  if (how === "cover") f = await coverOf(file, t);
  else if (how === "page" || how === "short") { const { openPdf, drawPage } = await import("./tools/pdf.js"), { toBlob } = await import("./tools/use.js"), p = await openPdf(file); try { if (how === "page") { const { canvas: c } = await drawPage(p.doc, 1, 0, { scale: 2, signal }); f = new File([await toBlob(c, "image/jpeg", 0.9)], "p.jpg", { type: "image/jpeg" }); } else { const { shorten } = await import("./tools/short.js"); let all = ""; for (let n = 1; n <= Math.min(p.n, 30); n++) all += ` ${(await (await p.doc.getPage(n)).getTextContent()).items.map((x) => x.str + (x.hasEOL ? "\n" : "")).join("")}\n`; const text = shorten(all, 4).join(" "); if (!text) return { name, bad: "No words in it" }; return { name, say: "Aa", text, note: `${p.n} ${p.n === 1 ? "page" : "pages"}` }; } } finally { p.close(); } }
  else { const r = await runJob([file], how, t); f = r.files[0]; if (!f || (f === file && how[0].id !== "mp3")) return { name, bad: how[0].id === "blank" ? "There are none" : "Already fine" }; }
  if (name === "Small" && f.size >= file.size * 0.97) return { name, bad: "Already small" }; const ext = f.name.split(".").pop(), pic = f.type.startsWith("image/") ? await thumb(f) : ""; return { name, blob: f, thumb: pic, file: `${base(file.name)}-${end}.${ext}`, say: pic ? "" : ext.toUpperCase(), note: size(f.size) };
}
export function useSix(file) {
  const kind = kindOf(file), ways = WAYS[kind], [list, setList] = useState([]), [busy, setBusy] = useState(!!ways), run = useRef(null);
  useEffect(() => {
    if (!ways) return; const c = new AbortController(); run.current = c;
    (async () => { const big = file.size > (kind === "vid" ? 80e6 : 25e6); for (const w of ways) { if (c.signal.aborted) return; if (!w[3] || big) { setList((l) => [...l, { name: w[0], note: w[4] || "Tap to make" }]); continue; } let r; try { r = await one(file, kind, w, c.signal); } catch (e) { r = { name: w[0], bad: /stopped/.test(e.message) ? "" : e.message.length < 40 ? e.message : "Did not work" }; } if (c.signal.aborted) return; setList((l) => [...l, r]); } setBusy(false); })();
    return () => { c.abort(); setList([]); setBusy(true); };
  }, [file, kind, ways]);
  const more = useCallback(async (i) => { const name = ways[i][0], up = (o) => setList((l) => l.map((x) => (x.name === name ? { ...x, ...o } : x))); up({ doing: true, bad: "" }); try { up({ ...(await one(file, kind, ways[i], run.current.signal)), doing: false }); } catch (e) { up({ doing: false, bad: e.message.slice(0, 80) }); } }, [file, kind, ways]);
  return { list, more, busy };
}
