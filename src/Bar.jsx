import { useEffect, useRef, useState } from "react";
import { FolderOpen, Search, WandSparkles, X } from "lucide-react";
import { backup, restore, wipe, dayOf } from "./tools/data.js";
import { useRecent } from "./tools/recent.js";
import { download, say } from "./tools/use.js";
import { findTools, TOOLS, toolOf } from "./tools/list.js";
import { inside } from "./inside.js";
import { bigJob } from "./saying.js";
import { grant, wish } from "./wish.js";
import { near } from "./region.js";
import { askPip } from "./pipai/open.js";
import { Sure, Tick } from "./tools/kit.jsx";
import { lang, LANGS, speak } from "./lang.js";
import { useDark } from "./dark.js";
import Install from "./Install.jsx";
import { MAIL, mail } from "./help.js";

/** On a phone and a tablet a panel is pulled down to close it. */
function usePull(close) {
  const from = useRef(null), panel = (e) => e.currentTarget.closest("dialog");
  const down = (e) => { if (!/phone|tablet/.test(document.documentElement.dataset.ui) || e.target.closest("button, a, input")) return; from.current = e.clientY; panel(e).style.setProperty("transition", "none"); e.currentTarget.setPointerCapture(e.pointerId); };
  const move = (e) => { if (from.current !== null) panel(e).style.setProperty("translate", `0 ${Math.max(0, e.clientY - from.current)}px`); };
  const end = (e) => { if (from.current === null) return; const d = e.clientY - from.current, st = panel(e).style; from.current = null; st.setProperty("transition", "translate .24s cubic-bezier(.16,1,.3,1)"); if (d > 90 && e.type === "pointerup") { st.setProperty("translate", "0 100%"); setTimeout(close, 180); } else st.removeProperty("translate"); };
  return { onPointerDown: down, onPointerMove: move, onPointerUp: end, onPointerCancel: end };
}

export function Sheet({ label, close, children, className = "" }) {
  const box = useRef(null), pull = usePull(close);
  useEffect(() => { box.current.showModal(); }, []);
  return <dialog ref={box} className={`pop ${className}`} aria-label={label} onClose={close} onClick={(e) => e.target === box.current && close()}><div className="lid" {...pull}><h2>{label}</h2><button type="button" className="ib" aria-label="Close" onClick={close}><X size={18} /></button></div>{children}</dialog>;
}

/** ask: the same field also answers sums, dates and "remind me", on Enter or with its own row. */
export function Finder({ close, ask }) {
  const box = useRef(null), [q, setQ] = useState(""), [at, setAt] = useState(0);
  useEffect(() => { box.current.showModal(); }, []);
  const [mine, setMine] = useState([]); useEffect(() => { let on = true; const t = setTimeout(() => inside(q).then((l) => on && setMine(l)), 160); return () => { on = false; clearTimeout(t); }; }, [q]);
  const list = (q.trim() ? findTools(q) : near(TOOLS)).slice(0, 40);
  const go = (t) => { close(); if (t) location.hash = `#/t/${t.id}`; };
  const big = q.trim() ? bigJob(q) : null, does = big || (q.trim() ? wish(q) : null), doIt = () => { close(); if (big) { big.go(); location.hash = "#/open"; return; } grant(does); location.hash = `#/t/${does.id}`; };
  const reply = () => { close(); setTimeout(() => askPip(q.trim())); };
  return <dialog ref={box} className="pop finder" aria-label="Find a tool" onClose={close} onClick={(e) => e.target === box.current && close()}>
    <div className="find"><Search size={18} aria-hidden="true" /><input autoFocus aria-label="Find a tool" placeholder="What do you need to do?" value={q} spellCheck="false" enterKeyHint="search" onChange={(e) => { setQ(e.target.value); setAt(0); }} onKeyDown={(e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setAt((a) => (a + (e.key === "ArrowDown" ? 1 : -1) + list.length) % Math.max(1, list.length)); } if (e.key === "Enter") { e.preventDefault(); if (does) doIt(); else if (ask && q.trim() && (!list.length || /^(add|remind|todo|note)\b|\d/i.test(q.trim()))) reply(); else go(list[at]); } }} /><button type="button" className="ib" aria-label="Close" onClick={close}><X size={18} /></button></div>
    {does && <button type="button" className="askp is-wish" onClick={doIt}><WandSparkles size={18} aria-hidden="true" /><span><b>{does.say}</b></span></button>}
    {ask && q.trim() && <button type="button" className="askp" onClick={reply}><i aria-hidden="true" /><span>Ask Pip: <b>{q.trim()}</b></span></button>}
    <ul>{list.map((t, i) => <li key={t.id}><a href={`/t/${t.id}/`} aria-current={i === at || undefined} ref={(n) => { if (i === at) n?.scrollIntoView({ block: "nearest" }); }} onClick={close} onPointerEnter={() => t.load().catch(() => {})}><t.Icon size={18} /><b>{t.name}</b><span>{t.what}</span></a></li>)}</ul>
    {mine.length > 0 && <><h3 className="hush pad">In your work</h3><ul>{mine.map((x, i) => { const t = toolOf(x.id); return <li key={i}><a href={x.to} onClick={close}>{t ? <t.Icon size={18} /> : <FolderOpen size={18} />}<b>{t?.name || "Project"}</b><span data-as-is>{x.line}</span></a></li>; })}</ul></>}
    {!list.length && !mine.length && <p className="hush pad">No tool does that yet. Try one word, like “pdf” or “photo”.</p>}
  </dialog>;
}

export function YourData({ close, name, onName }) {
  const [note, setNote] = useState(""), [typed, setTyped] = useState(name), file = useRef(null), [keeps, setKeeps, old] = useRecent(), [dark, setDark] = useDark();
  const move = async () => { const f = new File([await backup()], `lab-backup-${dayOf()}.txt`, { type: "text/plain" }); if (navigator.canShare?.({ files: [f] })) navigator.share({ files: [f] }).then(() => setNote("Open Pip Lab on the other device, and choose “Bring one back” there."), () => {}); else setNote("This browser cannot send files. Download the backup and send it to yourself."); };
  return <Sheet label="You and your data" close={close}>
    <form className="stack" onSubmit={(e) => { e.preventDefault(); onName(typed.trim().slice(0, 40)); setNote("Saved."); }}><label className="f"><span>Your name</span><span className="row nowrap"><input value={typed} maxLength={40} onChange={(e) => setTyped(e.target.value)} /><button className="b deep">Save</button></span></label></form>
    <p className="hush">Notes, tasks, invoices and everything else you save in the tools are kept in this browser only. Clearing its data removes them, so keep a backup of what matters. Code projects are not in it: download those as a zip.</p>
    <div className="row"><button type="button" className="b lime" onClick={async () => { download(await backup(), `lab-backup-${dayOf()}.json`); setNote("The backup is in your downloads."); }}>Download a backup</button><button type="button" className="b" onClick={() => file.current.click()}>Bring one back</button>{!!navigator.canShare && <button type="button" className="b" onClick={move}>Send to my other device</button>}
      <Sure ask="Delete all saved tool data" onYes={async () => { await wipe(); setNote("Everything saved in the tools is gone."); }}>Delete it all</Sure></div>
    <input ref={file} hidden type="file" accept=".json,.txt,application/json,text/plain" onChange={async (e) => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; try { const n = await restore(f); onName(localStorage.getItem("lab_name") || name); setNote(`Brought back ${n} saved ${n === 1 ? "list" : "lists"}.`); } catch (x) { setNote(say(x)); } }} />
    {note && <p role="status" className="ok">{note}</p>}
    <Tick label="Dark colors" value={dark} onChange={setDark} />
    <div><Tick label="Keep the last files I open, to open them again" value={keeps} onChange={setKeeps} /><p className="hush">{keeps ? `${old.length} kept on this device, at most 12. Turning it off deletes them.` : "Off. Leave it off on a computer that others use too."}</p></div>
    <p><a className="as-link" href="#/offline" onClick={close}>Use Pip Lab without internet</a></p>
    <Install />
    <p>Need help? Write to <a className="as-link" href={mail("Hello from Pip Lab")}>{MAIL}</a></p>
  </Sheet>;
}

export function Tongue({ close }) {
  return <Sheet label="Language" close={close}><ul className="tongues" data-as-is>{LANGS.map(([v, n]) => <li key={v}><button type="button" className="b" lang={v} aria-pressed={v === lang} onClick={() => (v === lang ? close() : speak(v))}>{n}</button></li>)}</ul><p className="hush">Names, menus and the main buttons change. Many words inside the tools are still in English. The translations were made by AI, so <a className="as-link" href={mail("A better translation")}>tell us</a> if a word is wrong.</p></Sheet>;
}

