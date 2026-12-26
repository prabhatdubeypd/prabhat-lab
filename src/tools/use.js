import { currency, india } from "../region.js";
import { get, made } from "./data.js";
import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { job as tellJob, Kept, putAway } from "../kept.js";

export const size = (n) => (n < 1000 ? `${n} B` : n < 1e6 ? `${(n / 1000).toFixed(n < 1e5 ? 1 : 0)} KB` : `${(n / 1e6).toFixed(1)} MB`);
export const money = (n, d = 2) => (Number.isFinite(n) ? n : 0).toLocaleString(india ? "en-IN" : "en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
/** The sign of the money somebody uses. */
export const coin = () => get("business", {}).cur || currency;
export const num = (v) => { const n = Number(String(v ?? "").replace(/,/g, "").trim()); return Number.isFinite(n) ? n : 0; };
export const base = (name) => name.replace(/\.[^.]+$/, "").slice(0, 80) || "file";
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const clock = (s) => { const t = Math.max(0, Math.round(s)), h = Math.floor(t / 3600); return `${h ? `${h}:` : ""}${String(Math.floor(t / 60) % 60).padStart(h ? 2 : 1, "0")}:${String(t % 60).padStart(2, "0")}`; };
export const phone = () => matchMedia("(pointer: coarse)").matches;

export function download(blob, name) {
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  if (!/^lab-backup/.test(name)) finished(blob, name);
}
/** Tells the page that somebody has what they came for. */
export function finished(blob = null, name = "") { if (blob) made(blob.size); if (get("set-done-sound", false)) chime(); dispatchEvent(new CustomEvent("lab-done", { detail: { blob, name } })); }
/** Two soft notes, and a small shake on phones that can. */
export function chime() {
  navigator.vibrate?.([30, 50, 30]);
  try { const a = new AudioContext(), g = a.createGain(); g.connect(a.destination); [660, 880].forEach((f, i) => { const o = a.createOscillator(), t = a.currentTime + i * 0.16; o.frequency.value = f; o.connect(g); o.start(t); o.stop(t + 0.14); }); g.gain.value = 0.08; setTimeout(() => a.close(), 900); } catch { /* no sound allowed */ }
}
/** For work that took a while and finished while the person was looking at something else. */
function ring() {
  const was = document.title; document.title = `✓ Ready | ${was}`; document.addEventListener("visibilitychange", () => { if (document.title.startsWith("✓")) document.title = was; }, { once: true });
  chime();
}
export const canShare = (blob, name) => { try { return phone() && !!navigator.canShare?.({ files: [new File([blob], name, { type: blob.type })] }); } catch { return false; } };

const say = (e) => {
  const t = String(e?.message || e);
  if (e?.name === "NotAllowedError") return "The browser was not allowed to do that. Allow it when it asks, or in the site settings next to the address, and try again.";
  if (e?.name === "NotFoundError") return "No camera or microphone was found on this device.";
  if (e?.name === "NotReadableError") return "Another app is using the camera or microphone. Close it and try again.";
  if (e?.name === "PasswordException" || /encrypted/i.test(t)) return "This PDF is locked with a password. Take the password off with Unlock PDF first, then use that copy.";
  if (e?.name === "InvalidPDFException" || /No PDF header|Failed to parse PDF|Invalid PDF/i.test(t)) return "This PDF is damaged or is not really a PDF.";
  if (/memory|allocation|Array buffer/i.test(t)) return "This file is too big for the memory of this device. Try a smaller one.";
  if (/Failed to fetch|NetworkError|dynamically imported/i.test(t)) return "This part could not be loaded. Check the internet connection once, then it works offline.";
  return t.length < 220 ? t : "That did not work with this file.";
};
export { say };

/** Runs slow work with progress, a cancel button and errors in plain words. */
export function useTask() {
  const idle = { busy: false, p: null, note: "", error: "" };
  const [state, set] = useState(idle);
  const now = useRef(null), kept = useContext(Kept);
  // going to another page does not stop the work; closing the tool does
  useLayoutEffect(() => { const stop = () => now.current?.abort(); kept?.stops.add(stop); return () => { if (!putAway()) { stop(); kept?.stops.delete(stop); } }; }, [kept]);
  const run = useCallback(async (job) => {
    now.current?.abort();
    const c = new AbortController(), t0 = performance.now(); now.current = c;
    const left = (p) => { const s = (performance.now() - t0) / 1000; return p > 0.04 && p < 1 && s > 4 ? (s / p) * (1 - p) : 0; };
    set({ busy: true, p: null, note: "", error: "" }); tellJob(kept, { p: null });
    try {
      const r = await job({ signal: c.signal, step: async (p, note = "") => { if (c.signal.aborted) throw new Error("stopped"); set({ busy: true, p, note, error: "", left: left(p) }); tellJob(kept, { p, note }); await new Promise((ok) => setTimeout(ok)); if (c.signal.aborted) throw new Error("stopped"); } });
      if (!c.signal.aborted) { set({ busy: false, p: null, note: "", error: "" }); tellJob(kept, null, true); if (document.hidden && performance.now() - t0 > 4000) ring(); }
      return c.signal.aborted ? undefined : r;
    } catch (e) { if (!c.signal.aborted || now.current === c) tellJob(kept, null); if (!c.signal.aborted) set({ busy: false, p: null, note: "", error: say(e) }); return undefined; }
  }, [kept]);
  const cancel = useCallback(() => { now.current?.abort(); tellJob(kept, null); set({ busy: false, p: null, note: "", error: "" }); }, [kept]);
  const complain = useCallback((error) => set({ busy: false, p: null, note: "", error }), []);
  return { ...state, run, cancel, complain };
}

const gone = new Set();
export function useUrl(blob) {
  const [n, bump] = useState(0), url = useMemo(() => (blob && n >= 0 ? URL.createObjectURL(blob) : ""), [blob, n]);
  // a tool that comes back from the background needs a new address: the old one was given back
  useLayoutEffect(() => { if (gone.has(url)) { gone.delete(url); queueMicrotask(() => bump((x) => x + 1)); return undefined; } return () => { if (url) { URL.revokeObjectURL(url); if (putAway()) gone.add(url); } }; }, [url]);
  return url;
}
export function useNow(ms = 1000) {
  const [now, set] = useState(() => Date.now());
  useEffect(() => { if (!ms) return; const t = setInterval(() => set(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}
/** Canvas text needs its font to be there before drawing. */
export function useFonts(...fonts) {
  const [n, set] = useState(0), key = fonts.join("|");
  useEffect(() => { let on = true; Promise.all(key.split("|").map((f) => document.fonts.load(f, "Aगa"))).then(() => on && set((x) => x + 1), () => {}); return () => { on = false; }; }, [key]);
  return n;
}
export function useKeep(value, ms = 250) { const [v, set] = useState(value); useEffect(() => { const t = setTimeout(() => set(value), ms); return () => clearTimeout(t); }, [value, ms]); return v; }

/* ---- pictures ---- */
const MOST = () => (phone() ? 12e6 : 40e6);
export async function picture(file) {
  let b;
  try { b = await createImageBitmap(file, { imageOrientation: "from-image" }); } catch {
    // svg and a few others only open through an <img>
    const url = URL.createObjectURL(file);
    try { const i = new Image(); i.src = url; await i.decode(); const w = i.naturalWidth || 1000, h = i.naturalHeight || 1000; const c = canvas(w, h); c.getContext("2d").drawImage(i, 0, 0, w, h); b = c; }
    catch { throw new Error(/heic|heif/i.test(file.name + file.type) ? `${file.name} is an iPhone HEIC photo, which this browser cannot open. Share it as JPG first.` : `${file.name || "This file"} is not a picture this browser can open.`); }
    finally { URL.revokeObjectURL(url); }
  }
  const k = Math.min(1, Math.sqrt(MOST() / (b.width * b.height)));
  if (k < 1) { const c = canvas(b.width * k, b.height * k); c.getContext("2d").drawImage(b, 0, 0, c.width, c.height); b.close?.(); b = c; }
  return { img: b, w: b.width, h: b.height, name: base(file.name || "picture"), bytes: file.size, type: file.type, file };
}
export function canvas(w, h) { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
export function shrink(img, max) { const k = Math.min(1, max / Math.max(img.width, img.height)); const c = canvas(img.width * k, img.height * k); const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, c.width, c.height); return c; }
export const toBlob = (c, type = "image/png", q) => new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("This picture is too big for this device."))), type, q));
export const EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
/** JPG has no see-through parts: put white behind. */
export function flat(img, w = img.width, h = img.height, color = "#fff") { const c = canvas(w, h), g = c.getContext("2d"); g.fillStyle = color; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, c.width, c.height); return c; }
/** Fills a box with a picture. at: where to look (0..1), zoom: 1 is the closest fit. */
export function cover(g, img, x, y, w, h, at = { x: 0.5, y: 0.5, zoom: 1 }) {
  const k = Math.max(w / img.width, h / img.height) * (at.zoom || 1), sw = w / k, sh = h / k;
  g.imageSmoothingQuality = "high"; g.drawImage(img, (img.width - sw) * at.x, (img.height - sh) * at.y, sw, sh, x, y, w, h);
}
export function contain(g, img, x, y, w, h) { const k = Math.min(w / img.width, h / img.height), a = img.width * k, b = img.height * k; g.imageSmoothingQuality = "high"; g.drawImage(img, x + (w - a) / 2, y + (h - b) / 2, a, b); }
export function lines(g, text, width) {
  const out = [];
  for (const part of String(text).split("\n")) {
    let line = "";
    for (const word of part.split(/\s+/)) {
      if (g.measureText(line ? `${line} ${word}` : word).width <= width) { line = line ? `${line} ${word}` : word; continue; }
      if (line) out.push(line);
      line = word;
      while (g.measureText(line).width > width && line.length > 1) { let n = line.length - 1; while (n > 1 && g.measureText(line.slice(0, n)).width > width) n--; out.push(line.slice(0, n)); line = line.slice(n); }
    }
    out.push(line);
  }
  return out;
}
/** Picks the biggest size at which the text fits its box. */
export function fit(g, text, font, w, h, most, least = 10, gap = 1.2) {
  const words = String(text).split(/\s+/).filter((x) => x.length < 22); // an ordinary word is never cut in two
  let a = least, b = most, best = { size: least, rows: [] };
  while (a <= b) { const s = Math.floor((a + b) / 2); g.font = font(s); const rows = lines(g, text, w); if (rows.length * s * gap <= h && words.every((x) => g.measureText(x).width <= w) && rows.every((r) => g.measureText(r).width <= w + 1)) { best = { size: s, rows }; a = s + 1; } else b = s - 1; }
  g.font = font(best.size); if (!best.rows.length) best.rows = lines(g, text, w);
  return best;
}
export async function zipAll(files) { const { zipSync } = await import("fflate"); const seen = new Set(), out = {}; for (const [n, blob] of files) { let name = n, i = 2; while (seen.has(name)) name = n.replace(/(\.[^.]+)?$/, ` ${i++}$1`); seen.add(name); out[name] = new Uint8Array(await blob.arrayBuffer()); } return new Blob([zipSync(out, { level: 0 })], { type: "application/zip" }); }
export const asData = (blob) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });
export async function fromData(url) { return picture(new File([await (await fetch(url)).blob()], "saved")); }
