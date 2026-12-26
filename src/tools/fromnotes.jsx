// Notes or a PDF go in, cards come out, and you choose which to keep.
import { useState } from "react";
import { Mic, Sparkles, Square, X } from "lucide-react";
import { Area, Busy, Drop, Tick } from "./kit.jsx";
import { makeCards, wordsOf } from "./cards.js";
import { withReader } from "./ocr.js";
import { asData, flat, picture, useTask } from "./use.js";

export function FromNotes({ onAdd, word = "Add" }) {
  const [text, setText] = useState(""), [list, setList] = useState(null), [off, setOff] = useState(() => new Set()), task = useTask(), left = list?.filter((_, i) => !off.has(i)) || [];
  const find = (t) => { setOff(new Set()); setList(makeCards(t)); };
  return <div className="stack" style={{ marginTop: 10 }}>{!list ? <><Drop small many accept="image/*,.pdf,.docx,.txt,.md" title="Photos of your notes, or a PDF, Word or text file" hint="Clear print works best. Read the words once after." onFiles={(l) => task.run(async (t) => { const pics = l.filter((f) => f.type.startsWith("image/")); if (pics.length) { setText(await seen(pics.slice(0, 10), t)); return; } find(await wordsOf(l[0], t)); })} /><Busy task={task} /><Area label="Or paste your notes" rows={6} placeholder={"Photosynthesis is how plants make food from light.\nOsmosis: water moving through a thin skin"} value={text} onChange={setText} /><button type="button" className="b deep" disabled={!text.trim()} onClick={() => find(text)}><Sparkles size={16} />Find the cards</button></>
    : !list.length ? <><p role="status">No clear facts were found. Lines like “Osmosis: water moving through a thin skin” work best.</p><button type="button" className="b" onClick={() => setList(null)}>Try other notes</button></>
      : <><p role="status"><b>{list.length} {list.length === 1 ? "card" : "cards"} found.</b> Untick what you do not need, and read them once: they are made by simple rules.</p><ul className="rowsy" style={{ maxHeight: 340, overflowY: "auto" }}>{list.map((c, i) => <li key={i}><Tick label={<><b style={{ overflowWrap: "anywhere" }}>{c.q}</b><small style={{ display: "block", overflowWrap: "anywhere" }}>{c.a}</small></>} value={!off.has(i)} onChange={() => setOff((o) => { const n = new Set(o); if (!n.delete(i)) n.add(i); return n; })} /></li>)}</ul><div className="row"><button type="button" className="b lime" disabled={!left.length} onClick={() => { onAdd(left.map(({ q, a }) => ({ q, a }))); setList(null); setText(""); }}>{word} {left.length}</button><button type="button" className="b" onClick={() => setList(null)}>Leave it</button></div></>}</div>;
}

/** The printed words of a few photos. */
async function seen(files, { step, signal }) {
  await step(0, "Getting ready. The first time downloads about 6 MB."); const out = []; let i = 0;
  await withReader("eng", signal, (p) => step((i + p) / files.length, "Reading your notes…").catch(() => {}), async (w) => { for (const f of files) { const im = await picture(f), k = Math.min(3, Math.max(1, 1600 / Math.max(im.w, im.h)), 4200 / Math.max(im.w, im.h)), c = flat(im.img, im.w * k, im.h * k); im.img.close?.(); const { data } = await w.recognize(c); c.width = 0; out.push(data.text.trim()); i++; } });
  const all = out.join("\n\n").trim(); if (all.length < 20) throw new Error("No printed words were found. Try a sharper photo with more light. For handwriting, use Text from a photo and paste the words here."); return all;
}

const LONGEST = 20000;
/** Your own voice on a card, at most 20 seconds. It stays on this device. */
export function VoiceNote({ value, onChange }) {
  const [rec, setRec] = useState(null), [bad, setBad] = useState("");
  const start = async () => { setBad(""); let s; try { s = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { setBad("The microphone is not allowed. Allow it next to the address of this page."); return; } const r = new MediaRecorder(s, { audioBitsPerSecond: 32000 }), parts = [], late = setTimeout(() => r.state !== "inactive" && r.stop(), LONGEST); r.ondataavailable = (e) => parts.push(e.data); r.onstop = async () => { clearTimeout(late); s.getTracks().forEach((t) => t.stop()); setRec(null); onChange(await asData(new Blob(parts, { type: r.mimeType.split(";")[0] }))); }; r.start(); setRec(r); };
  return <>{rec ? <button type="button" className="b deep" onClick={() => rec.stop()}><Square size={16} />Stop</button> : value ? <button type="button" className="b" onClick={() => onChange("")}><X size={16} />Take the voice off</button> : !!window.MediaRecorder && <button type="button" className="b" onClick={start}><Mic size={16} />Say it</button>}{bad && <p className="oops">{bad}</p>}</>;
}
