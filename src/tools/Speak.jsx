import { ENGLISH } from "../region.js";
import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { again, why } from "../pipai/ears.js";
import { useSaved } from "./data.js";

const Ear = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canHear = !!Ear;
/** Speaking instead of typing. The browser does the listening, so people are told who hears them before the first time. */
export default function Speak({ value, onChange }) {
  const [ok, setOk] = useSaved("voice-ok", false), [lang, setLang] = useSaved("voice-lang", ENGLISH), [ask, setAsk] = useState(false), [on, setOn] = useState(false), [half, setHalf] = useState(""), [oops, setOops] = useState(""), ear = useRef(null), now = useRef(null);
  useEffect(() => { now.current = { value, onChange }; });
  useEffect(() => () => ear.current?.abort(), []);
  const start = (tries = 0) => {
    setAsk(false); setOops(""); const e = new Ear(); e.lang = lang; e.continuous = true; e.interimResults = true;
    let bad = ""; e.onresult = (r) => { tries = 0; let mid = ""; for (let i = r.resultIndex; i < r.results.length; i++) { const t = r.results[i][0].transcript.trim(); if (r.results[i].isFinal) { const was = now.current.value || ""; now.current.onChange(`${was}${was && !/\s$/.test(was) ? " " : ""}${t}`); } else mid += ` ${t}`; } setHalf(mid.trim()); };
    e.onerror = (x) => { if (x.error !== "no-speech" && x.error !== "aborted") bad = x.error; }; e.onend = () => { setHalf(""); if (ear.current !== e) return; if (again(bad, tries)) { const id = setTimeout(() => start(tries + 1), 350 + tries * 700), off = () => { clearTimeout(id); setOn(false); ear.current = null; }; ear.current = { stop: off, abort: off }; return; } setOn(false); ear.current = null; if (bad) setOops(why(bad)); };
    try { ear.current = e; e.start(); setOn(true); } catch { setOops("Voice typing could not start."); }
  };
  return <span className="speak"><button type="button" className="ib" aria-label={on ? "Stop listening" : "Speak instead of typing"} title={on ? "Stop" : "Speak instead of typing"} aria-pressed={on} onClick={() => (on ? ear.current?.stop() : ok ? start() : setAsk(!ask))}>{on ? <Square size={15} /> : <Mic size={16} />}</button>
    {(ask || on) && <span className="heard" role="status">{ask && <>Your browser listens and writes. In Chrome, Google hears what you say. Pip Lab does not.</>}{on && (half || "Listening…")}<span className="row"><span className="opts" role="group" aria-label="Language you speak">{[[ENGLISH, "English"], ["hi-IN", "Hindi"]].map(([v, n]) => <button type="button" key={v} aria-pressed={lang === v} disabled={on} onClick={() => setLang(v)}>{n}</button>)}</span>{ask && <button type="button" className="b deep" onClick={() => { setOk(true); start(); }}>Start</button>}</span></span>}
    {oops && <span className="heard oops" role="alert">{oops}</span>}</span>;
}
