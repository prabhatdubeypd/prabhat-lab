import { useEffect, useRef, useState } from "react";
import { mend } from "./video.js";

const best = (l) => l.find((t) => window.MediaRecorder?.isTypeSupported(t)) || "", ext = (t) => (/mp4/.test(t) ? "mp4" : "webm");
/** The kinds of video, best first. */
export const FILM = ["video/mp4;codecs=avc1.640033,mp4a.40.2", "video/mp4;codecs=avc1.64002a,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"];
/** The first recording after a page opens can lose its first seconds of picture, because the device's video encoder starts slowly. So it is started once before, and that piece is thrown away. */
let hot = null;
export const warm = (stream) => (hot ??= new Promise((ok) => {
  const v = stream.getVideoTracks(); if (!v.length || !window.MediaRecorder) return ok(); let r; const type = best(FILM.map((t) => t.replace(/,(mp4a.40.2|opus)/, "")));
  const end = () => { clearTimeout(late); if (r?.state !== "inactive") r?.stop(); ok(); }, late = setTimeout(end, 7000);
  try { r = new MediaRecorder(new MediaStream(v), { ...(type && { mimeType: type }), videoBitsPerSecond: sharp(stream) }); r.ondataavailable = (e) => { if (e.data.size > 3000) end(); }; r.onerror = end; r.start(200); } catch { end(); }
}).then(() => true));
/** Bits a second for the size of the picture: 9 million for Full HD, 28 for 4K. */
const sharp = (s) => { const { width: w = 1280, height: h = 720 } = s.getVideoTracks()[0]?.getSettings?.() || {}; return Math.max(4e6, Math.min(28e6, w * h * 4.4)); };
/** Records a stream with pause and a clock that leaves the pauses out. */
export function useRecorder(kinds) {
  const [state, setState] = useState("idle"), [clip, setClip] = useState(null), rec = useRef(null), off = useRef(null), t = useRef({ sum: 0, from: 0 }), secs = () => (t.current.sum + (t.current.from ? Date.now() - t.current.from : 0)) / 1000;
  useEffect(() => () => { if (rec.current?.state !== "inactive") rec.current?.stop(); off.current?.(); }, []);
  const start = async (stream, close) => { if (stream.getVideoTracks().length) { setState("soon"); await warm(stream); if (stream.getVideoTracks()[0].readyState === "ended") { close(); setState("idle"); return; } } const type = best(kinds), parts = [], r = new MediaRecorder(stream, { ...(type && { mimeType: type }), videoBitsPerSecond: sharp(stream), audioBitsPerSecond: 160e3 }); off.current = close; rec.current = r; r.ondataavailable = (e) => e.data.size && parts.push(e.data); r.onstop = async () => { t.current = { sum: secs() * 1000, from: 0 }; close(); setState("saving"); const kind = (r.mimeType || type).split(";")[0], raw = new Blob(parts, { type: kind }), blob = raw.size ? await mend(raw, ext(kind)) : null; setClip(blob && { blob, ext: ext(kind), at: new Date() }); setState("idle"); }; t.current = { sum: 0, from: Date.now() }; r.start(1000); setClip(null); setState("on"); };
  return { state, clip, secs, start, clear: () => setClip(null), stop: () => rec.current?.state !== "inactive" && rec.current?.stop(), pause: () => { const r = rec.current; if (r.state === "recording") { r.pause(); t.current = { sum: secs() * 1000, from: 0 }; setState("paused"); } else { r.resume(); t.current.from = Date.now(); setState("on"); } } };
}
export const stamp = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}-${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}`;
