// Windows of the spreadsheet: every function with its help, summary tables, page settings.
import { useMemo, useState } from "react";
import { Ic } from "./frame.jsx";
import { Text } from "../tools/kit.jsx";
import { FAMILY, PAGES } from "./excellist.js";

/** Mistakes in the sheet, one line each. A press goes to the cell. */
export function SheetCheck({ look, go, close }) {
  const [l] = useState(look), fix = l.filter((x) => x.kind === "text");
  return <div className="stack of-fn"><p role="status">{l.length ? <><b>{l.length}</b> {l.length === 1 ? "thing" : "things"} to look at.</> : <b>No mistakes found in totals, numbers or rows.</b>}</p><div className="of-fns">{l.map((x, i) => <button type="button" className="of-li" key={i} onClick={() => { go(x.y, x.x); if (innerWidth < 768) close(); }}><span><b>{x.a1}</b><small>{x.say}</small></span></button>)}</div>{fix.length > 0 && <button type="button" className="b lime" onClick={() => { go(fix); close(); }}>Make {fix.length === 1 ? "it a number" : `all ${fix.length} real numbers`}</button>}<p className="hush">It looks for wrong totals, numbers kept as words, errors and rows that are there twice. It cannot know if a price itself is right.</p></div>;
}
/** A sentence becomes a formula. */
export function InWords({ heads, ask, go, close, a1, full }) {
  const [t, setT] = useState(""), r = t.trim().length > 3 ? ask(t) : null, names = heads.map((h) => h.name).filter(Boolean), one = names[1] || names[0] || "Amount";
  return <form className="stack of-fn" onSubmit={(e) => { e.preventDefault(); if (r?.f) { close(); go(r.f); } }}><Text label="What do you want to know" value={t} onChange={setT} autoFocus placeholder={`total of ${one}`} /><div className="row chips">{[`total of ${one}`, `average of ${one}`, `highest ${one}`, `count where ${names[0] || "Status"} is …`].map((x) => <button type="button" className="b" key={x} onClick={() => setT(x.replace("…", ""))}>{x}</button>)}</div>{names.length > 0 ? <p className="hush">Your columns: {names.slice(0, 12).join(", ")}.</p> : <p className="oops">Choose a cell inside your table first. Its top row must have names.</p>}{r && (r.f ? <><p className="hush of-code">{r.f}</p><p>{r.say}{full && ` ${a1} is not empty, so this takes its place. Choose an empty cell to keep it.`}</p></> : <p role="status">{r.oops}</p>)}<button type="submit" className="b lime" disabled={!r?.f}>Put it in {a1}</button></form>;
}
/** Choose a function, fill in what it needs, put it in the cell. */
export function Functions({ all, family, go, close, a1 }) {
  const [q, setQ] = useState(""), [fam, setFam] = useState(family ?? "all"), [f, setF] = useState(null), [v, setV] = useState([]), w = q.trim().toLowerCase();
  const list = useMemo(() => all.filter((x) => (fam === "all" || x.type === fam) && (!w || x.name.toLowerCase().includes(w) || x.about.toLowerCase().includes(w))).sort((a, b) => b.name.toLowerCase().startsWith(w || "~") - a.name.toLowerCase().startsWith(w || "~") || a.name.localeCompare(b.name)), [all, fam, w]);
  if (f) {
    const need = f.args.filter((a) => a.must).length, last = v.reduce((n, t, i) => (t.trim() ? i + 1 : n), 0), done = `=${f.name}(${v.slice(0, Math.max(last, 0)).map((t) => t.trim().replace(/^=/, "")).join(",")})`, more = f.args.at(-1)?.again;
    return <form className="stack of-fn" onSubmit={(e) => { e.preventDefault(); if (last < need) return; close(); go(done); }}><button type="button" className="of-li" onClick={() => setF(null)}><Ic n="back" s={18} /><span>All functions</span></button><p><b>{f.name}</b> {f.about}</p>
      {v.map((t, i) => { const a = f.args[Math.min(i, f.args.length - 1)]; return a && <Text key={i} label={`${a.name}${a.must && i < f.args.length ? "" : " (if you want)"}`} hint={a.about} value={t} placeholder={a.like} autoFocus={!i} onChange={(x) => setV(v.map((o, k) => (k === i ? x : o)))} />; })}
      {more && v.length < 12 && <button type="button" className="b" onClick={() => setV([...v, ""])}>One more</button>}<p className="hush of-code">{done}</p><button type="submit" className="b lime" disabled={last < need}>Put it in {a1}</button></form>;
  }
  return <div className="stack of-fn"><Text label="Search for a function" value={q} onChange={setQ} autoFocus placeholder="sum, find, date…" />{family === undefined && <label className="f"><span>Kind</span><select value={fam} onChange={(e) => setFam(e.target.value === "all" ? "all" : Number(e.target.value))}><option value="all">All</option>{FAMILY.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>}
    <div className="of-fns">{list.slice(0, 250).map((x) => <button type="button" className="of-li" key={x.name} onClick={() => { setF(x); setV(x.args.map(() => "")); }}><span><b>{x.name}</b><small>{x.about}</small></span></button>)}{!list.length && <p className="hush">No function has this name.</p>}</div></div>;
}

/** A summary of a long list: choose what goes in the rows, the columns and the middle. */
export function Pivot({ heads, go, close }) {
  const num = heads.findIndex((h) => h.num), word = heads.findIndex((h) => !h.num), [r, setR] = useState(Math.max(0, word)), [c, setC] = useState(-1), [m, setM] = useState(num < 0 ? 0 : num), [f, setF] = useState(num < 0 ? "COUNT" : "SUM"), pick = (label, v, set, none) => <label className="f"><span>{label}</span><select value={v} onChange={(e) => set(Number(e.target.value))}>{none && <option value={-1}>Nothing</option>}{heads.map((h, i) => <option key={i} value={i}>{h.name}</option>)}</select></label>;
  return <form className="stack" onSubmit={(e) => { e.preventDefault(); close(); go(r, c, m, f); }}><p className="hush">Makes a new sheet that adds up your list. It follows when the numbers change.</p>{pick("Rows", r, setR)}{pick("Columns", c, setC, true)}{pick("Values", m, setM)}<label className="f"><span>Do this with them</span><select value={f} onChange={(e) => setF(e.target.value)}>{[["SUM", "Sum"], ["COUNT", "Count"], ["AVERAGE", "Average"], ["MAX", "Largest"], ["MIN", "Smallest"]].map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label><button type="submit" className="b lime">Make the summary</button></form>;
}

/** Everything about the printed page in one window. */
export function PageBox({ page, go, close }) {
  const [o, set] = useState({ ...page }), up = (d) => set({ ...o, ...d }), n = (k, l) => <Text label={l} value={String(o[k])} inputMode="decimal" onChange={(v) => up({ [k]: v })} />, num = (v) => Math.min(8, Math.max(0, Number(String(v).replace(",", ".")) || 0));
  return <form className="stack" onSubmit={(e) => { e.preventDefault(); close(); go({ ...o, left: num(o.left), right: num(o.right), top: num(o.top), bottom: num(o.bottom) }); }}><label className="f"><span>Paper</span><select value={o.size} onChange={(e) => up({ size: Number(e.target.value) })}>{PAGES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label><div className="of-two">{n("left", "Left (cm)")}{n("right", "Right (cm)")}{n("top", "Top (cm)")}{n("bottom", "Bottom (cm)")}</div>{[["wide", "Landscape"], ["fit", "Fit all columns on one page"], ["grid", "Print the gridlines"], ["center", "Center on the page"]].map(([k, l]) => <label className="of-check" key={k}><input type="checkbox" checked={!!o[k]} onChange={(e) => up({ [k]: e.target.checked })} /><span>{l}</span></label>)}<button type="submit" className="b lime">OK</button></form>;
}

/** How a table style looks, small. */
export const TableLook = ({ t: [, , head, band, ink] }) => <svg viewBox="0 0 48 34" width="58" height="40" aria-hidden="true">{[0, 1, 2, 3].map((y) => <rect key={y} x="0.5" y={y * 8.2 + 0.5} width="47" height="8.2" fill={!y ? head : y % 2 ? "#fff" : band} stroke={ink} strokeWidth=".7" />)}{[16, 32].map((x) => <path key={x} d={`M${x} .5v33`} stroke={ink} strokeWidth=".7" />)}</svg>;
