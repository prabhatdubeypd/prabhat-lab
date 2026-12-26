// Notes become a talk to listen to on the way. Two voices, a short version and questions, saved as a file.
import { useState } from "react";
import { Headphones } from "lucide-react";
import { Area, Busy, Drop, Fig, Pick, Player, Save, Slide, Text, Tick } from "./kit.jsx";
import { useSaved } from "./data.js";
import { clock, useTask } from "./use.js";
import { makeCards, wordsOf } from "./cards.js";
import { shorten } from "./short.js";
import { VOICES, speakAll } from "./speak.js";
import { writeSound } from "./sound.js";

const FIRST = { title: "", text: "", a: "0", b: "1", two: true, speed: 1, end: true, ask: true };
const said = (x) => (typeof x === "string" ? x : x?.s || "");
/** The whole talk: who says what. */
function script(o) {
  const a = o.a, b = o.two ? o.b : o.a, paras = o.text.replace(/\r/g, "").split(/\n\s*\n|\n(?=\s*(?:[-•*]|\d+[.)])\s)/).map((p) => p.replace(/\s*\n\s*/g, " ").trim()).filter(Boolean), out = [];
  if (o.title.trim()) out.push({ who: a, text: `${o.title.trim().replace(/[.!?]$/, "")}.`, gap: 0.7 }); paras.forEach((p, i) => out.push({ who: i % 2 ? b : a, text: /[.!?:]$/.test(p) ? p : `${p}.`, gap: 0.55 }));
  const long = o.text.split(/\s+/).length > 90, short = o.end && long ? shorten(o.text, 3).map(said).filter(Boolean) : []; if (short.length) { out.push({ who: b, text: "Here are the main points again.", gap: 0.5 }); short.forEach((s) => out.push({ who: b, text: s, gap: 0.45 })); }
  const cards = o.ask ? makeCards(o.text, 40).filter((c) => c.why !== "gap" && c.q.length < 160 && c.a.length < 220).slice(0, 5) : []; if (cards.length) { out.push({ who: a, text: "Now a few questions. Say the answer before you hear it.", gap: 0.8 }); cards.forEach((c) => { out.push({ who: a, text: /\?$/.test(c.q) ? c.q : `What do you know about ${c.q}?`, gap: 3 }); out.push({ who: b, text: /[.!?]$/.test(c.a) ? c.a : `${c.a}.`, gap: 0.9 }); }); } return out;
}
export default function Podcast() {
  const [o, setO] = useSaved("podcast", FIRST), [got, setGot] = useState(null), task = useTask(), set = (k) => (v) => { setO({ ...FIRST, ...o, [k]: v }); setGot(null); }, parts = script({ ...FIRST, ...o }), letters = parts.reduce((n, p) => n + p.text.length, 0), odd = (o.text.match(/[^\p{ASCII}\p{P}\p{S}\p{Script=Latin}\s]/gu) || []).length > o.text.length * 0.2;
  const go = () => task.run(async (t) => { setGot(null); const { buf, marks } = await speakAll(parts, o.speed || 1, t), blob = await writeSound(buf, "mp3", 96000, t); setGot({ blob, secs: buf.duration, marks: marks.filter(([, i], k) => k && parts[i].text.length > 24).slice(0, 12).map(([s, i]) => [s, parts[i].text]) }); });
  return <div className="split"><div className="c pane"><Text label="Title" placeholder="Biology, chapter 3" value={o.title} onChange={set("title")} /><Area label="Your notes" rows={12} value={o.text} placeholder="Paste your notes. Leave an empty line where the other voice should go on." onChange={set("text")} /><Drop small accept=".pdf,.docx,.txt,.md" title="Or choose a PDF, Word or text file" onFiles={([f]) => task.run(async (t) => { const w = await wordsOf(f, t); setO({ ...FIRST, ...o, text: w.slice(0, 60000), title: o.title || f.name.replace(/\.\w+$/, "") }); setGot(null); })} /><h3>Voices</h3><Tick label="Two people talk" value={o.two} onChange={set("two")} /><div className="cols tight"><Pick label={o.two ? "First voice" : "Voice"} value={o.a} onChange={set("a")} options={VOICES} />{o.two && <Pick label="Second voice" value={o.b} onChange={set("b")} options={VOICES} />}</div><Slide label="Speed" min={0.7} max={1.4} step={0.05} value={o.speed} show={(v) => `${v}×`} onChange={set("speed")} /><Tick label="Main points again at the end" value={o.end} onChange={set("end")} /><Tick label="Ask me questions at the end" value={o.ask} onChange={set("ask")} /></div>
    <div className="c pane live"><div className="figs"><Fig label={got ? "Your talk" : "About"} tone="lime">{got ? clock(got.secs) : letters ? `${Math.max(1, Math.round((letters * 0.07) / 60 / (o.speed || 1)))} min` : "0 min"}</Fig><Fig label="Parts">{parts.length}</Fig></div>{odd ? <p className="oops">This voice speaks English only for now.</p> : <button type="button" className="b lime" disabled={task.busy || !o.text.trim()} onClick={go}><Headphones size={16} />{got ? "Make it again" : "Make the talk"}</button>}<Busy task={task} />{got && <><Player blob={got.blob} audio /><Save blob={got.blob} name={`${o.title.trim().replace(/[\\/:*?"<>|]/g, "").slice(0, 60) || "my notes"}.mp3`} />{got.marks.length > 1 && <ul className="rowsy">{got.marks.map(([s, t]) => <li key={s}><span className="hush" style={{ width: 44 }}>{clock(s)}</span><span className="t">{t.slice(0, 70)}{t.length > 70 && "…"}</span></li>)}</ul>}</>}<p className="hush">Made on this device. The voice comes once, 24 MB, then it works without internet. It is a small voice, so a rare name can sound odd. English only.</p></div></div>;
}
