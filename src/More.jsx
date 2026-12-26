import { useMemo } from "react";
import { History, Palette, Volume2 } from "lucide-react";
import { Sheet } from "./Bar.jsx";
import { ago } from "./core/ago.js";
import { useSaved } from "./tools/data.js";
import { toolOf } from "./tools/list.js";
import { chime, size, useNow } from "./tools/use.js";
import { Tick } from "./tools/kit.jsx";
import { setTone, TONES, useTone } from "./tone.js";
import { bringBack, gist, PAPERS } from "./versions.js";

const NONE = [], ZERO = {};
/** What a tool had before. One press brings it back, and the version of now is kept too. */
export function Before({ id, close }) {
  const [k, name] = PAPERS[id] || ["", ""], [l] = useSaved(`old-${k}`, NONE); if (!k) return null;
  return <details className="was"><summary><History size={16} aria-hidden="true" />Earlier versions{l.length > 0 && <em>{l.length}</em>}</summary>{l.length ? <ul className="rowsy">{l.map((x) => { const g = gist(x.v); return <li key={x.at}><span className="t">{ago(x.at)}<small>{g.line}{g.n > 12 && `… (${g.n} words)`}</small></span><button type="button" className="b" onClick={() => { bringBack(k, x.v); close(); }}>Bring back</button></li>; })}</ul> : <p className="hush">{name} versions appear here while you work, one every few minutes. They stay on this device.</p>}</details>;
}

const KEYS = [["Ctrl K or /", "Find a tool"], ["Ctrl S", "Press the main button of a tool, such as Save"], ["Ctrl J", "Ask Pip"], ["H", "Home"], ["T", "All tools"], ["S", "Saved"], ["D", "Dark or light"], ["Esc", "Close a panel"], ["?", "This list"]];
export function Keys({ close }) { return <Sheet label="Keyboard shortcuts" close={close}><ul className="rowsy keys">{KEYS.map(([k, w]) => <li key={k}><span className="t">{w}</span><kbd>{k}</kbd></li>)}</ul><p className="hush">Letters work on the menu pages, not while you type. On a Mac use ⌘ for Ctrl. The video and photo editors have more keys of their own.</p></Sheet>; }

/** Colour, text size and sound. */
export function Looks({ close }) {
  const tone = useTone(), [big, setBig] = useSaved("set-big", false), [sound, setSound] = useSaved("set-done-sound", false);
  return <Sheet label="Look and sound" close={close}><div className="stack"><div><b className="lbl"><Palette size={16} aria-hidden="true" />Colour</b><div className="tones" role="group" aria-label="Colour">{TONES.map(([v, n, c]) => <button type="button" key={v} aria-pressed={tone === v} onClick={() => setTone(v)}><i style={{ background: c }} />{n}</button>)}</div></div>
    <Tick label="Bigger words" value={big} onChange={(v) => { setBig(v); document.documentElement.toggleAttribute("data-big", v); }} /><Tick label="A sound and a small shake when something is ready" value={sound} onChange={(v) => { setSound(v); if (v) chime(); }} />{sound && <button type="button" className="b" onClick={chime}><Volume2 size={16} />Hear it</button>}</div></Sheet>;
}

/** The last thirty days, counted on this device only. */
export function Month() {
  const [uses] = useSaved("uses", ZERO), [made] = useSaved("made", ZERO), [focus] = useSaved("focus", ZERO), ms = useNow(3600000);
  const s = useMemo(() => { const from = new Date(ms - 30 * 864e5).toISOString().slice(0, 10), n = {}; let days = 0, files = 0, bytes = 0, mins = 0; for (const [d, l] of Object.entries(uses)) if (d >= from) { days++; for (const [id, k] of Object.entries(l || {})) n[id] = (n[id] || 0) + k; } for (const [d, m] of Object.entries(made)) if (d >= from) { files += m.n; bytes += m.b; } for (const [d, m] of Object.entries(focus)) if (d >= from) mins += m; return { days, files, bytes, mins, top: Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => toolOf(id)).filter(Boolean) }; }, [uses, made, focus, ms]);
  if (s.days < 2 && !s.files) return null;
  return <section className="c month"><header><h2>Your last 30 days</h2></header><div className="figs"><p><b>{s.files}</b><span>{s.files === 1 ? "file" : "files"} made</span></p><p><b>{s.days}</b><span>days used</span></p><p><b>{s.mins ? `${Math.round(s.mins)}` : size(s.bytes)}</b><span>{s.mins ? "focus minutes" : "saved"}</span></p></div>{s.top.length > 0 && <div className="row">{s.top.map((t) => <a key={t.id} className="b" href={`/t/${t.id}/`}><t.Icon size={15} />{t.name}</a>)}</div>}<p className="hush">Counted on this device. Nobody else can see it.</p></section>;
}
