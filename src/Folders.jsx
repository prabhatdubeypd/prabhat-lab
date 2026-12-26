import { useState } from "react";
import { CalendarDays, FolderOpen, Plus, Trash2, X } from "lucide-react";
import { Sheet } from "./Bar.jsx";
import { asFile, begin, drop, edit, remove, store, useFiles } from "./projects.js";
import { nice, useSaved } from "./tools/data.js";
import { hand, receive, toolsFor } from "./tools/inbox.js";
import { findTools, toolOf } from "./tools/list.js";
import { Area, Drop, Sure, Text } from "./tools/kit.jsx";
import { download, say, size } from "./tools/use.js";
import { useTray } from "./tray.js";
import { goTo } from "./ui.js";

const NONE = [];
function Folder({ f, close }) {
  const files = useFiles(f.id), tray = useTray(), [bad, setBad] = useState(""), [q, setQ] = useState(""), take = (l) => store(f.id, l).then(setBad, (e) => setBad(say(e))), open = (x) => { const file = asFile(x), to = toolsFor([file])[0]; if (to) { hand([file]); goTo(`#/t/${to}`); } else { receive([file]); goTo("#/open"); } close(); };
  const more = tray.filter((t) => !files.some((x) => x.name === t.name && x.size === t.blob.size));
  return <Sheet label={f.name} close={close} className="folder"><div className="row nowrap"><Text label="Name" value={f.name} maxLength={60} onChange={(name) => edit(f.id, { name })} /><Text label="Ready by" type="date" value={f.due} onChange={(due) => edit(f.id, { due })} /></div>
    {files.length > 0 && <ul className="rowsy">{files.map((x) => <li key={x.id}><button type="button" className="t as-row" onClick={() => open(x)}>{x.name}<small>{size(x.size)}</small></button><button type="button" className="b" onClick={() => download(x.blob, x.name)}>Save</button><button type="button" className="ib" aria-label={`Take ${x.name} out`} onClick={() => drop(x.id)}><X size={15} /></button></li>)}</ul>}
    <Drop many small aside accept="*/*" title="Add files" onFiles={take} />{more.length > 0 && <div className="row before"><span className="hush">From the tray</span>{more.slice(0, 5).map((t) => <button type="button" className="b" key={t.id} onClick={() => take([t.file])}><Plus size={14} />{t.name.slice(0, 26)}</button>)}</div>}{bad && <p className="oops" role="alert">{bad}</p>}
    <div className="f"><span>Tools for it</span><div className="row before">{f.tools.map(toolOf).filter(Boolean).map((t) => <span className="chip-x" key={t.id}><a href={`#/t/${t.id}`} onClick={close}><t.Icon size={14} />{t.name}</a><button type="button" aria-label={`Remove ${t.name}`} onClick={() => edit(f.id, { tools: f.tools.filter((x) => x !== t.id) })}><X size={13} /></button></span>)}<input className="in" aria-label="Add a tool" placeholder="Add a tool" value={q} onChange={(e) => setQ(e.target.value)} />{q.trim() && findTools(q).filter((t) => !f.tools.includes(t.id)).slice(0, 4).map((t) => <button type="button" className="b" key={t.id} onClick={() => { edit(f.id, { tools: [...f.tools, t.id] }); setQ(""); }}><Plus size={14} />{t.name}</button>)}</div></div>
    <Area label="Notes" rows={3} value={f.note} onChange={(note) => edit(f.id, { note })} /><Sure ask="Delete the project and its files" onYes={() => { remove(f.id); close(); }}><Trash2 size={15} />Delete</Sure></Sheet>;
}
/** The projects on the page Saved. */
export default function Folders() {
  const [l] = useSaved("folders", NONE), [on, setOn] = useState(""), [name, setName] = useState(""), f = l.find((x) => x.id === on);
  return <section className="c"><header><h2>Projects</h2></header>{l.length > 0 ? <ul className="its">{l.map((x) => <li key={x.id}><button type="button" className="it" onClick={() => setOn(x.id)}><FolderOpen size={19} strokeWidth={1.9} aria-hidden="true" /><span><b data-as-is>{x.name || "No name"}</b><small>{x.due ? <><CalendarDays size={12} aria-hidden="true" /> {nice(x.due, { day: "numeric", month: "short" })}</> : `${x.tools.length} ${x.tools.length === 1 ? "tool" : "tools"}`}</small></span></button></li>)}</ul> : <p className="hush">Keep the files, tools and notes of one job together.</p>}
    <form className="quick" onSubmit={(e) => { e.preventDefault(); if (name.trim()) { setOn(begin(name)); setName(""); } }}><input aria-label="Name of a new project" placeholder="New project, like Sister’s wedding" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /><button aria-label="Make it"><Plus size={18} /></button></form>{f && <Folder key={f.id} f={f} close={() => setOn("")} />}</section>;
}
