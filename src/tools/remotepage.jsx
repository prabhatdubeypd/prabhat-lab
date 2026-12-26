import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ChevronsUp, EyeOff, Minus, Pause, Play, Plus, RotateCcw } from "lucide-react";
import { DOES, isCode, join } from "./remote.js";
import { clock } from "./use.js";
import "./remote.css";

/** The phone's side: big buttons that can be pressed without looking. */
export default function RemotePage({ code }) {
  const good = isCode(code), [link, setLink] = useState("off"), [at, setAt] = useState(null), [near, setNear] = useState(false), line = useRef(null);
  useEffect(() => {
    if (!good) return; let last = 0;
    line.current = join(code, "phone", { state: (s) => { setLink(s); if (s === "on") line.current?.say({ do: "hello" }); }, hear: (m) => { last = Date.now(); setNear(true); setAt(m.bye || !m.at ? null : m.at); if (m.bye) setNear(false); } });
    const t = setInterval(() => { if (Date.now() - last > 6000) setNear(false); }, 1000); return () => { clearInterval(t); line.current.close(); };
  }, [good, code]);
  useEffect(() => { let lock, off = false; const ask = () => navigator.wakeLock?.request("screen").then((l) => { if (off) l.release(); else lock = l; }, () => {}); ask(); const back = () => !document.hidden && ask(); document.addEventListener("visibilitychange", back); return () => { off = true; lock?.release(); document.removeEventListener("visibilitychange", back); }; }, []);
  const tap = (what) => { if (DOES.includes(what) && line.current?.say({ do: what })) navigator.vibrate?.(12); }, off = link !== "on" || !near || !at, rec = at?.rec === "on" || at?.rec === "paused";
  if (!good) return <main className="lab rmt"><h1>This link is not complete</h1><p>Open it on the other screen and scan the code again.</p><a className="b lime" href="/">Open Pip Lab</a></main>;
  if (at?.show) return <main className="lab rmt is-show"><header><b>Your slides</b><span role="status">{link !== "on" ? "Connecting…" : !near ? "Looking for the other screen…" : at.end ? "End of the slides" : at.dark ? "The screen is black" : "Connected"}</span></header><p className="rmt-at"><b>Slide {at.i} of {at.n}{at.more > 0 && `, ${at.more} more to appear`}</b><span>{clock(at.secs)}</span></p><div className={`rmt-notes${at.notes ? "" : " is-none"}`}>{at.notes || "No notes on this slide. Write them under the slide in the editor."}</div><button type="button" className="rmt-go" disabled={off} onClick={() => tap("next")}>Next<ArrowRight size={24} /></button><div className="rmt-row is-3"><button type="button" disabled={off} onClick={() => tap("prev")}><ArrowLeft size={18} />Back</button><button type="button" disabled={off} onClick={() => tap("dark")}><EyeOff size={18} />{at.dark ? "Show" : "Black"}</button><button type="button" disabled={off} onClick={() => tap("first")}><RotateCcw size={18} />First</button></div><p className="rmt-note">Your presses and the notes of this slide travel between the two screens. Nothing is kept.</p></main>;
  return <main className="lab rmt" data-rec={rec || undefined}><header><b>Remote</b><span role="status">{link !== "on" ? "Connecting…" : !near ? "Looking for the other screen…" : !at ? "Connected. Now open the camera or the words on the other screen." : at.n ? `Starts in ${at.n}` : at.rec === "saving" ? "Saving the take…" : rec ? `Recording ${clock(at.secs)}` : at.run ? "The words are moving" : at.cam && !at.fit ? "The camera is getting ready…" : "Ready"}</span></header>
    <div className="rmt-main">{at?.cam && <button type="button" className="rmt-rec" disabled={off || at.rec === "saving" || !at.fit} aria-label={rec ? "Stop recording" : at.n ? "Cancel" : "Record"} onClick={() => tap("record")}><i /></button>}
      <button type="button" className="rmt-roll" disabled={off} onClick={() => tap("roll")}>{at?.run ? <Pause size={34} /> : <Play size={34} />}{at?.run ? "Stop the words" : "Roll the words"}</button></div>
    <div className="rmt-row"><button type="button" disabled={off} onClick={() => tap("top")}><RotateCcw size={22} />Start again</button><button type="button" disabled={off} onClick={() => tap("back")}><ChevronsUp size={24} />One line back</button></div>
    <div className="rmt-row is-speed"><button type="button" aria-label="Slower" disabled={off} onClick={() => tap("slower")}><Minus size={24} /></button><p><b>{at?.wpm || "–"}</b>words a minute</p><button type="button" aria-label="Faster" disabled={off} onClick={() => tap("faster")}><Plus size={24} /></button></div>
    <p className="rmt-note">Only these button presses travel. Your script and video stay on the other screen.</p></main>;
}
