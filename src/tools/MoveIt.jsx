// Turns a drawing that knows the time into a video, with a preview that plays.
import { useEffect, useRef, useState } from "react";
import { Film } from "lucide-react";
import { Busy, Player, Save, Seg } from "./kit.jsx";
import { useTask } from "./use.js";
import { drawn } from "./video.js";

export default function MoveIt({ w, h, draw, hows, name, secs: first = 6 }) {
  const [how, setHow] = useState(hows[0][0]), [secs, setSecs] = useState(first), [out, setOut] = useState(null), task = useTask(), box = useRef(null), now = useRef(null), put = (f) => (v) => { f(v); setOut(null); };
  useEffect(() => { now.current = { draw, how, secs }; });
  useEffect(() => { let id = 0, t0 = 0; const c = box.current, g = c.getContext("2d"), k = Math.min(1, 640 / w); c.width = Math.round(w * k); c.height = Math.round(h * k); const go = (t) => { t0 ||= t; const n = now.current; if (!document.hidden) { g.setTransform(k, 0, 0, k, 0, 0); n.draw(g, w, h, { how: n.how, secs: n.secs, t: ((t - t0) / 1000) % (n.secs + 0.6) }); } id = requestAnimationFrame(go); }; id = requestAnimationFrame(go); return () => cancelAnimationFrame(id); }, [w, h]);
  const go = () => task.run(async (t) => setOut(await drawn({ w, h, secs, fps: 30, bitrate: 6e6, draw: (g, at) => { g.save(); draw(g, w, h, { how, secs, t: at }); g.restore(); } }, t)));
  return <><div className="board"><canvas ref={box} role="img" aria-label="The moving picture" style={{ aspectRatio: `${w} / ${h}` }} /></div><Seg label="Words come" value={how} onChange={put(setHow)} options={hows} /><Seg label="Length" value={secs} onChange={put(setSecs)} options={[[4, "4 s"], [6, "6 s"], [8, "8 s"], [12, "12 s"]]} /><div className="row"><button type="button" className="b lime" disabled={task.busy} onClick={go}><Film size={16} />Make the video</button></div><Busy task={task} />{out && <><Player blob={out.blob} /><Save blob={out.blob} name={`${name}.${out.ext}`} /></>}</>;
}
