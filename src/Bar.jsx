import { useEffect, useRef, useState } from "react";
import { Languages, Moon, Search, Settings2, Sun, X } from "lucide-react";
import { backup, restore, useTrouble, wipe, dayOf } from "./tools/data.js";
import { useRecent } from "./tools/recent.js";
import { download, say } from "./tools/use.js";
import { findTools, TOOLS } from "./tools/list.js";
import { Sure, Tick } from "./tools/kit.jsx";
import { lang, LANGS, speak } from "./lang.js";
import { useDark } from "./dark.js";
import Install from "./Install.jsx";
import { MAIL, mail } from "./help.js";

export function Sheet({ label, close, children, className = "" }) {
  const box = useRef(null);
  useEffect(() => { box.current.showModal(); }, []);
  return <dialog ref={box} className={`pop ${className}`} aria-label={label} onClose={close} onClick={(e) => e.target === box.current && close()}><div className="lid"><h2>{label}</h2><button type="button" className="ib" aria-label="Close" onClick={close}><X size={18} /></button></div>{children}</dialog>;
}

function Finder({ close }) {
  const box = useRef(null), [q, setQ] = useState(""), [at, setAt] = useState(0);
  useEffect(() => { box.current.showModal(); }, []);
  const list = (q.trim() ? findTools(q) : TOOLS).slice(0, 40);
  const go = (t) => { close(); if (t) location.hash = `#/t/${t.id}`; };
  return <dialog ref={box} className="pop finder" aria-label="Find a tool" onClose={close} onClick={(e) => e.target === box.current && close()}>
    <div className="find"><Search size={18} aria-hidden="true" /><input autoFocus aria-label="Find a tool" placeholder="What do you need to do?" value={q} spellCheck="false" onChange={(e) => { setQ(e.target.value); setAt(0); }} onKeyDown={(e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setAt((a) => (a + (e.key === "ArrowDown" ? 1 : -1) + list.length) % Math.max(1, list.length)); } if (e.key === "Enter") { e.preventDefault(); go(list[at]); } }} /><button type="button" className="ib" aria-label="Close" onClick={close}><X size={18} /></button></div>
    <ul>{list.map((t, i) => <li key={t.id}><a href={`#/t/${t.id}`} aria-current={i === at || undefined} ref={(n) => { if (i === at) n?.scrollIntoView({ block: "nearest" }); }} onClick={close} onPointerEnter={() => t.load().catch(() => {})}><t.Icon size={18} /><b>{t.name}</b><span>{t.what}</span></a></li>)}</ul>
    {!list.length && <p className="hush pad">No tool does that yet. Try one word, like “pdf” or “photo”.</p>}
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
    <Tick label="Dark colours" value={dark} onChange={setDark} />
    <div><Tick label="Keep the last files I open, to open them again" value={keeps} onChange={setKeeps} /><p className="hush">{keeps ? `${old.length} kept on this device, at most 12. Turning it off deletes them.` : "Off. Leave it off on a computer that others use too."}</p></div>
    <Install />
    <p>Need help? Write to <a className="as-link" href={mail("Hello from Pip Lab")}>{MAIL}</a></p>
  </Sheet>;
}

function Tongue({ close }) {
  return <Sheet label="Language" close={close}><ul className="tongues" data-as-is>{LANGS.map(([v, n]) => <li key={v}><button type="button" className="b" lang={v} aria-pressed={v === lang} onClick={() => (v === lang ? close() : speak(v))}>{n}</button></li>)}</ul><p className="hush">Names, menus and the main buttons change. Many words inside the tools are still in English. The translations were made by AI, so <a className="as-link" href={mail("A better translation")}>tell us</a> if a word is wrong.</p></Sheet>;
}

export default function Bar({ page, name, onName }) {
  const [dark, setDark] = useDark(), [open, setOpen] = useState(""), trouble = useTrouble();
  useEffect(() => {
    const k = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen("find"); } };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, []);
  return <>
    <header className="nav"><a className="logo" href="#/" aria-label="Pip Lab, home"><i aria-hidden="true" />Pip Lab</a>
      <nav aria-label="Main"><a href="#/" aria-current={page === "home" ? "page" : undefined}>Home</a><a href="#/tools" aria-current={page === "tools" ? "page" : undefined}>Tools</a><a href="#/build" aria-current={page === "build" ? "page" : undefined}>Code</a></nav>
      <span className="grow" /><a className="by" href="https://www.instagram.com/prabhatcreatives/" target="_blank" rel="noopener noreferrer" title="Prabhatcreatives on Instagram">By Prabhatcreatives</a>
      <button type="button" className="ib round" aria-label="Find a tool" title="Find a tool (Ctrl K)" onClick={() => setOpen("find")}><Search size={18} /></button>
      <button type="button" className="ib round" aria-label="Language" title="Language" onClick={() => setOpen("tongue")}><Languages size={18} /></button>
      <button type="button" className="ib round" data-dark aria-label={dark ? "Light colours" : "Dark colours"} onClick={() => setDark(!dark)}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
      <button type="button" className="ib round" aria-label="You and your data" onClick={() => setOpen("data")}><Settings2 size={18} /></button></header>
    {trouble && <p role="alert" className="oops wide">{trouble}</p>}
    {open === "find" && <Finder close={() => setOpen("")} />}
    {open === "tongue" && <Tongue close={() => setOpen("")} />}
    {open === "data" && <YourData close={() => setOpen("")} name={name} onName={onName} />}
  </>;
}
