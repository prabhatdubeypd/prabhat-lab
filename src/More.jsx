import { lazy, Suspense, useMemo, useRef, useState } from "react";
import { CalendarHeart, History, ImagePlus, LockKeyhole, Palette, Volume2 } from "lucide-react";
import { Sheet } from "./Bar.jsx";
import { ago } from "./core/ago.js";
import { useSaved } from "./tools/data.js";
import { toolOf } from "./tools/list.js";
import { chime, size, useNow } from "./tools/use.js";
import { Tick } from "./tools/kit.jsx";
import { setSkin, setTone, SKINS, toneFrom, TONES, useSkin, useTone } from "./tone.js";
import { useAuto } from "./dark.js";
import { madeAll } from "./tools/data.js";
import { useUi } from "./ui.js";
import { bringBack, gist, PAPERS } from "./versions.js";

const NONE = [], ZERO = {};
/** What a tool had before. One press brings it back, and the version of now is kept too. */
export function Before({ id, close }) {
  const [k, name] = PAPERS[id] || ["", ""], [l] = useSaved(`old-${k}`, NONE); if (!k) return null;
  return <details className="was"><summary><History size={16} aria-hidden="true" />Earlier versions{l.length > 0 && <em>{l.length}</em>}</summary>{l.length ? <ul className="rowsy">{l.map((x) => { const g = gist(x.v); return <li key={x.at}><span className="t">{ago(x.at)}<small>{g.line}{g.n > 12 && `… (${g.n} words)`}</small></span><button type="button" className="b" onClick={() => { bringBack(k, x.v); close(); }}>Bring back</button></li>; })}</ul> : <p className="hush">{name} versions appear here while you work, one every few minutes. They stay on this device.</p>}</details>;
}

const KEYS = [["Ctrl K or /", "Find a tool"], ["Ctrl S", "Press the main button of a tool, such as Save"], ["Ctrl J", "Ask Pip"], ["H", "Home"], ["T", "All tools"], ["S", "Saved"], ["D", "Dark or light"], ["Esc", "Close a panel"], ["?", "This list"]];
export function Keys({ close }) { return <Sheet label="Keyboard shortcuts" close={close}><ul className="rowsy keys">{KEYS.map(([k, w]) => <li key={k}><span className="t">{w}</span><kbd>{k}</kbd></li>)}</ul><p className="hush">Letters work on the menu pages, not while you type. On a Mac use ⌘ for Ctrl. The video and photo editors have more keys of their own.</p></Sheet>; }

/** Color, text size and sound. */
export function Looks({ close }) {
  const tone = useTone(), [big, setBig] = useSaved("set-big", false), [sound, setSound] = useSaved("set-done-sound", false), skin = useSkin(), n = madeAll(), pic = useRef(null), [bad, setBad] = useState(""), [auto, setAuto] = useAuto(), [simple, setSimple] = useSaved("set-simple", false), [hand, setHand] = useSaved("set-hand", false), [pal, setPal] = useSaved("set-buddy", false), ui = useUi(), root = document.documentElement;
  return <Sheet label="Look and sound" close={close}><div className="stack"><div><b className="lbl"><Palette size={16} aria-hidden="true" />Color</b><div className="tones" role="group" aria-label="Color">{TONES.map(([v, n, c]) => <button type="button" key={v} aria-pressed={tone === v} onClick={() => setTone(v)}><i style={{ background: c }} />{n}</button>)}<button type="button" aria-pressed={tone === "own"} onClick={() => pic.current.click()}><i className="own-i"><ImagePlus size={12} /></i>From a photo</button></div><input ref={pic} hidden type="file" accept="image/*" onChange={async (e) => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; setBad(""); try { await toneFrom(f); } catch (x) { setBad(x.message); } }} />{bad && <p className="oops" role="alert">{bad}</p>}</div>
    <div><b className="lbl">Secret looks</b><div className="tones" role="group" aria-label="Secret looks">{SKINS.map(([v, name, from]) => <button type="button" key={v} disabled={n < from} aria-pressed={skin === v} onClick={() => setSkin(v)}>{n < from && <LockKeyhole size={13} aria-hidden="true" />}{name}{n < from && <small>after {from} files</small>}</button>)}</div>{n < 50 && <p className="hush">You have made {n} {n === 1 ? "file" : "files"} so far.</p>}</div>
    <Tick label="Dark in the evening, light in the day" value={auto} onChange={setAuto} /><Tick label="Simple: show only the main options" value={simple} onChange={(v) => { setSimple(v); root.toggleAttribute("data-simple", v); }} />{ui === "phone" && <Tick label="One hand: put the buttons at the bottom" value={hand} onChange={(v) => { setHand(v); root.toggleAttribute("data-hand", v); }} />}<Tick label="Keep Pip on every page, to drag anywhere" value={pal} onChange={setPal} /><Tick label="Bigger words" value={big} onChange={(v) => { setBig(v); document.documentElement.toggleAttribute("data-big", v); }} /><Tick label="A sound and a small shake when something is ready" value={sound} onChange={(v) => { setSound(v); if (v) chime(); }} />{sound && <button type="button" className="b" onClick={chime}><Volume2 size={16} />Hear it</button>}</div></Sheet>;
}

const Wrapped = lazy(() => import("./Wrapped.jsx"));
/** The last thirty days, counted on this device only. */
export function Month() {
  const [uses] = useSaved("uses", ZERO), [made] = useSaved("made", ZERO), [focus] = useSaved("focus", ZERO), ms = useNow(3600000), [on, setOn] = useState(false);
  const s = useMemo(() => { const from = new Date(ms - 30 * 864e5).toISOString().slice(0, 10), n = {}; let days = 0, files = 0, bytes = 0, mins = 0; for (const [d, l] of Object.entries(uses)) if (d >= from) { days++; for (const [id, k] of Object.entries(l || {})) n[id] = (n[id] || 0) + k; } for (const [d, m] of Object.entries(made)) if (d >= from) { files += m.n; bytes += m.b; } for (const [d, m] of Object.entries(focus)) if (d >= from) mins += m; return { days, files, bytes, mins, top: Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => toolOf(id)).filter(Boolean) }; }, [uses, made, focus, ms]);
  if (s.days < 2 && !s.files) return null;
  return <section className="c month"><header><h2>Your last 30 days</h2></header><div className="figs"><p><b>{s.files}</b><span>{s.files === 1 ? "file" : "files"} made</span></p><p><b>{s.days}</b><span>days used</span></p><p><b>{s.mins ? `${Math.round(s.mins)}` : size(s.bytes)}</b><span>{s.mins ? "focus minutes" : "saved"}</span></p></div>{s.top.length > 0 && <div className="row">{s.top.map((t) => <a key={t.id} className="b" href={`/t/${t.id}/`}><t.Icon size={15} />{t.name}</a>)}</div>}<div className="row"><button type="button" className="b lime" onClick={() => setOn(true)}><CalendarHeart size={16} />Your month with Pip</button></div><p className="hush">Counted on this device. Nobody else can see it.</p>{on && <Suspense fallback={null}><Wrapped now={ms} close={() => setOn(false)} /></Suspense>}</section>;
}
