// The first page of Word, Excel, PowerPoint and Text: open a file, start a new one, or go on with one from before.
import { useEffect, useRef, useState } from "react";
import { Pencil, Plus, Share2, Trash2 } from "lucide-react";
import { Drop, Sure } from "../tools/kit.jsx";
import { canShare, size } from "../tools/use.js";
import { ago } from "../core/ago.js";
import { Ic } from "./frame.jsx";
import "./office.css";
import { dropDoc, fileOf, nameDoc, useDocs } from "./store.js";

/** Documents kept in this browser. */
export function Docs({ kind, open, empty, show, order, icon }) {
  const every = useDocs(kind), l = show ? every.filter(show).sort(order) : every, [name, setName] = useState(null);
  if (!l.length) return empty || null;
  return <ul className="rowsy">{l.map((d) => <li key={d.id}>{name?.id === d.id ? <form className="row" onSubmit={(e) => { e.preventDefault(); if (name.t.trim()) nameDoc(d.id, name.t.trim()); setName(null); }}><input autoFocus aria-label="New name" value={name.t} maxLength={80} onChange={(e) => setName({ id: d.id, t: e.target.value })} /><button type="submit" className="b lime">Keep</button></form>
    : <>{icon && <i className="of-kind is-big" data-kind={d.kind} aria-hidden="true"><Ic n={d.kind} s={18} /></i>}<button type="button" className="t as-t" onClick={() => open(d)}>{d.name}<small>{size(d.size)}, {ago(d.at)}</small></button><button type="button" className="ib" aria-label={`Rename ${d.name}`} onClick={() => setName({ id: d.id, t: d.name })}><Pencil size={16} /></button>{canShare(d.blob, fileOf(d).name) && <button type="button" className="ib" aria-label={`Share ${d.name}`} onClick={() => navigator.share({ files: [fileOf(d)] }).catch(() => {})}><Share2 size={16} /></button>}<Sure className="ib" ask="Delete?" onYes={() => dropDoc(d.id)}><Trash2 size={16} /></Sure></>}</li>)}</ul>;
}
/** news: [[name, picture of the page, what it starts with]] */
export default function Start({ kind, accept, title, hint, news, wide, open, fresh, note }) {
  const l = useDocs(kind), first = useRef(null); useEffect(() => { first.current?.querySelector("input"); }, []);
  return <div className="of-start" ref={first}><div className="c pane"><Drop accept={accept} title={title} hint={hint} onFiles={(f) => open(f[0])} />{note}</div>
    <div className="c pane"><h2>Start a new one</h2><div className={`of-new${wide ? " is-wide" : ""}`}>{news.map(([n, look, what]) => <button type="button" key={n} onClick={() => fresh(n, what)}>{look ? <span aria-hidden="true">{look}</span> : <span className="is-plus" aria-hidden="true"><Plus size={34} strokeWidth={1.6} /></span>}{n}</button>)}</div></div>
    {l.length > 0 && <div className="c pane"><h2>Your documents</h2><p className="hush">Kept in this browser only, so you can go on later. Clearing the browser removes them.</p><Docs kind={kind} open={(d) => open(fileOf(d), d)} /></div>}</div>;
}
