// The strip of open tools on a computer, the tray, and choosing a second tool for the other half of the screen.
import { useEffect, useState } from "react";
import { Columns2, Download, House, Inbox, Plus, Search, Trash2, X } from "lucide-react";
import { Sheet } from "./Bar.jsx";
import { ago } from "./core/ago.js";
import { shut, useJobs, useOpen } from "./kept.js";
import { hand, toolsFor } from "./tools/inbox.js";
import { findTools, toolOf } from "./tools/list.js";
import { download, size, useUrl } from "./tools/use.js";
import { lift, useTray } from "./tray.js";
import { goTo, sheet } from "./ui.js";

/** Open tools, one click apart. It shows as soon as there are two. */
export function Strip({ id, by }) {
  const open = useOpen(), jobs = useJobs(), tray = useTray();
  const close = (x) => { const i = open.findIndex((k) => k.id === x), next = open[i + 1] || open[i - 1]; if (x === id) goTo(next ? `#/t/${next.id}` : "#/tools"); if (x !== id) shut(x); else setTimeout(() => shut(x), 400); };
  return <nav className="strip-t" aria-label="Open tools"><a className="ib" href="#/" aria-label="Home" title="Home"><House size={15} /></a>
    <div>{open.map((k) => { const t = toolOf(k.id), j = jobs[k.id]; return t && <span key={k.id} data-on={k.id === id || k.id === by || undefined}><a href={`#/t/${k.id}`} aria-current={k.id === id ? "page" : undefined}><t.Icon size={14} aria-hidden="true" />{t.name}{j && <em>{j.p ? `${Math.round(j.p * 100)}%` : "…"}</em>}</a><button type="button" aria-label={`Close ${t.name}`} onClick={() => close(k.id)}><X size={13} /></button></span>; })}</div>
    <button type="button" className="ib" aria-label="Open another tool" title="Open another tool" onClick={() => sheet("find")}><Plus size={15} /></button><i />
    {innerWidth >= 1100 && (by ? <a className="st-b" href={`#/t/${id}`}><Columns2 size={14} />One tool</a> : <button type="button" className="st-b" onClick={() => sheet("beside")}><Columns2 size={14} />Two side by side</button>)}
    <button type="button" className="st-b" onClick={() => sheet("tray")}><Inbox size={14} />Tray{tray.length > 0 && <em>{tray.length}</em>}</button></nav>;
}

function Thumb({ x }) { const url = useUrl(/^image\/(png|jpe?g|webp|gif|svg)/.test(x.blob.type) ? x.blob : null); return url ? <img src={url} alt="" /> : <span className="ext" aria-hidden="true">{(x.name.match(/\.(\w{1,5})$/)?.[1] || "file").toUpperCase()}</span>; }
/** Everything made since the page was opened. */
export function Tray({ close }) {
  const l = useTray(), [on, setOn] = useState(""), go = (x, id) => { hand([x.file]); close(); goTo(`#/t/${id}`); };
  return <Sheet label="Tray" close={close}>{l.length ? <><ul className="rowsy tray">{l.map((x) => { const to = toolsFor([x.file]).filter((i) => i !== x.from).slice(0, 8).map(toolOf).filter(Boolean); return <li key={x.id}><Thumb x={x} /><span className="t">{x.name}<small>{size(x.blob.size)}, {ago(x.at)}{!x.saved && ", not saved yet"}</small></span><button type="button" className="ib" aria-label={`Save ${x.name}`} title="Save" onClick={() => download(x.blob, x.name)}><Download size={16} /></button>{to.length > 0 && <button type="button" className="b" aria-expanded={on === x.id} onClick={() => setOn(on === x.id ? "" : x.id)}>Use in…</button>}<button type="button" className="ib" aria-label={`Take ${x.name} out of the tray`} title="Take out" onClick={() => lift(x.id)}><X size={16} /></button>{on === x.id && <div className="row">{to.map((t) => <button type="button" className="b" key={t.id} onClick={() => go(x, t.id)}><t.Icon size={15} />{t.name}</button>)}</div>}</li>; })}</ul><button type="button" className="b" style={{ justifySelf: "start" }} onClick={() => lift()}><Trash2 size={15} />Empty the tray</button><p className="hush">The tray is empty again when you close the page. Save what you want to keep.</p></> : <p className="hush">What you make lands here, so you can use it in the next tool without saving it first.</p>}</Sheet>;
}

/** Which tool should stand beside this one? */
export function Beside({ id, close }) {
  const [q, setQ] = useState(""), open = useOpen(), l = q.trim() ? findTools(q) : [...new Set([...open.map((k) => k.id), "notes", "calculator", "read-pdf", "compress-image", "caption", "palette", "text", "translate"])].map(toolOf).filter(Boolean);
  useEffect(() => { if (!id) close(); }, [id, close]);
  return <Sheet label="Which tool beside it?" close={close}><div className="find-b"><Search size={16} aria-hidden="true" /><input autoFocus aria-label="Find a tool" placeholder="Find a tool" value={q} onChange={(e) => setQ(e.target.value)} /></div><div className="row">{l.filter((t) => t.id !== id).slice(0, 14).map((t) => <a className="b" key={t.id} href={`#/t/${id}/with/${t.id}`} onClick={close}><t.Icon size={15} />{t.name}</a>)}</div></Sheet>;
}
