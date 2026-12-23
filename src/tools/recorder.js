import { useEffect, useRef, useState } from "react";
import { mend } from "./video.js";

const best = (l) => l.find((t) => window.MediaRecorder?.isTypeSupported(t)) || "", ext = (t) => (/mp4/.test(t) ? "mp4" : "webm");
/** Records a stream with pause and a clock that leaves the pauses out. */
export function useRecorder(kinds) {
  const [state, setState] = useState("idle"), [clip, setClip] = useState(null), rec = useRef(null), off = useRef(null), t = useRef({ sum: 0, from: 0 }), secs = () => (t.current.sum + (t.current.from ? Date.now() - t.current.from : 0)) / 1000;
  useEffect(() => () => { if (rec.current?.state !== "inactive") rec.current?.stop(); off.current?.(); }, []);
  const start = (stream, close) => { const type = best(kinds), parts = [], r = new MediaRecorder(stream, { ...(type && { mimeType: type }), videoBitsPerSecond: 6e6, audioBitsPerSecond: 160e3 }); off.current = close; rec.current = r; r.ondataavailable = (e) => e.data.size && parts.push(e.data); r.onstop = async () => { t.current = { sum: secs() * 1000, from: 0 }; close(); setState("saving"); const kind = (r.mimeType || type).split(";")[0], raw = new Blob(parts, { type: kind }), blob = raw.size ? await mend(raw, ext(kind)) : null; setClip(blob && { blob, ext: ext(kind), at: new Date() }); setState("idle"); }; t.current = { sum: 0, from: Date.now() }; r.start(1000); setClip(null); setState("on"); };
  return { state, clip, secs, start, clear: () => setClip(null), stop: () => rec.current?.state !== "inactive" && rec.current?.stop(), pause: () => { const r = rec.current; if (r.state === "recording") { r.pause(); t.current = { sum: secs() * 1000, from: 0 }; setState("paused"); } else { r.resume(); t.current.from = Date.now(); setState("on"); } } };
}
export const stamp = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}-${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}`;
