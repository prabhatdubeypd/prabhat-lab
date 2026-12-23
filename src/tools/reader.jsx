import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, ChevronUp, Highlighter, LayoutGrid, Minus, Moon, NotebookPen, Plus, Search, Share2, Sun, Trash2, X } from "lucide-react";
import { Sheet } from "../Bar.jsx";
import { Area, Busy, CopyBtn, Drop, Save } from "./kit.jsx";
import { drawPage, inked, openPdf, words } from "./pdf.js";
import { INKS, chosen, hit } from "./marks.js";
import { uid, useSaved } from "./data.js";
import { canShare, size, useTask } from "./use.js";
import Ways from "./Ways.jsx";

const NONE = {}, EMPTY = [];

/** One page. It is drawn when it is close, and let go when it is far, so a long book does not fill the phone. */
function Leaf({ doc, n, w, first, go, find, marks, edit }) {
  const el = useRef(null), [ratio, setRatio] = useState(first), [near, setNear] = useState(false), latest = useRef({ go, find });
  useEffect(() => { latest.current = { go, find }; });
  useEffect(() => { const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { root: el.current.closest(".rd-pages"), rootMargin: "900px 0px" }); io.observe(el.current); return () => io.disconnect(); }, []);
  const mark = () => { const q = latest.current.find; el.current?.querySelectorAll(".words span").forEach((s) => s.classList.toggle("is-hit", !!q && s.textContent.toLowerCase().includes(q))); };
  useEffect(() => {
    if (!near || !w) return;
    const stop = new AbortController(), host = el.current;
    (async () => {
      try {
        const { canvas: c, view } = await drawPage(doc, n, w * Math.min(devicePixelRatio || 1, 2.5), { signal: stop.signal });
        if (stop.signal.aborted) return;
        const layer = document.createElement("div"); layer.className = "words";
        setRatio(view.height / view.width); host.querySelectorAll("canvas").forEach((x) => { x.width = 0; }); host.replaceChildren(c, layer);
        await words(doc, n, w, layer, (p) => latest.current.go(p)); if (!stop.signal.aborted) mark();
      } catch { /* left before it was ready */ }
    })();
    return () => stop.abort();
  }, [doc, n, w, near]);
  useEffect(() => { if (near) return; const host = el.current; host.querySelectorAll("canvas").forEach((x) => { x.width = 0; }); host.replaceChildren(); }, [near]);
  useEffect(mark, [find]);
  const mine = marks.filter((m) => m.at.some((a) => a.n === n));
  const tap = (e) => { if (!mine.length || e.target.closest("a, button") || !getSelection().isCollapsed) return; const b = e.currentTarget.getBoundingClientRect(), m = hit(mine, n, (e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height); if (m) edit(m.id); };
  return <div className="leaf" data-n={n} style={{ width: w, height: w * ratio }} onClick={tap}><div ref={el} className="leaf-in" role="group" aria-label={`Page ${n}`} />
    {mine.map((m) => m.at.filter((a) => a.n === n).map((a) => a.r.map((r, i) => <i key={`${m.id}${i}`} className="ink" style={{ left: `${r[0] * 100}%`, top: `${r[1] * 100}%`, width: `${r[2] * 100}%`, height: `${r[3] * 100}%`, background: INKS[m.color] }} />)))}
    {mine.filter((m) => m.note && m.at[0].n === n).map((m, i) => { const r = m.at[0].r[0]; return <button type="button" key={m.id} className="pin" style={r ? { left: `min(calc(100% - 30px), ${(r[0] + r[2]) * 100}%)`, top: `max(0px, calc(${r[1] * 100}% - 14px))` } : { right: 8, top: 8 + i * 32 }} aria-label={`Note: ${m.note.slice(0, 80)}`} title={m.note} onClick={() => edit(m.id)}><NotebookPen size={14} /></button>; })}</div>;
}

function Reader({ pdf, file, first, close }) {
  const box = useRef(null), key = `${pdf.name}|${pdf.size}`, [places, setPlaces] = useSaved("reading", NONE), [night, setNight] = useSaved("readnight", false);
  const [fit, setFit] = useState(0), [zoom, setZoom] = useState(1), [at, setAt] = useState(1), [typed, setTyped] = useState(null), [more, setMore] = useState(false);
  const [open, setOpen] = useState(false), [q, setQ] = useState(""), [found, setFound] = useState(null), texts = useRef([]), back = useRef(places[key]), hold = useRef(null);
  const [all, setAll] = useSaved("marks", NONE), marks = all[key] || EMPTY, setMarks = (f) => setAll((x) => { const l = f(x[key] || EMPTY), rest = Object.entries(x).filter(([k]) => k !== key); return Object.fromEntries((l.length ? [[key, l], ...rest] : rest).slice(0, 80)); });
  const [sel, setSel] = useState(null), [mark, setMark] = useState(null), [side, setSide] = useState(false), [inky, setInky] = useSaved("ink", "yellow"), saving = useTask(), [out, setOut] = useState(null), now = marks.find((m) => m.id === mark);
  useEffect(() => { let t; const on = () => { clearTimeout(t); t = setTimeout(() => setSel(chosen(box.current)), 220); }; document.addEventListener("selectionchange", on); return () => { clearTimeout(t); document.removeEventListener("selectionchange", on); }; }, []);
  const ink = (color, note) => { if (!sel) return; const m = { id: uid(), color, note: "", ...sel }; setMarks((l) => [...l, m]); setInky(color); setSel(null); setOut(null); getSelection().removeAllRanges(); if (note) setMark(m.id); };
  const change = (id, d) => { setMarks((l) => (d ? l.map((m) => (m.id === id ? { ...m, ...d } : m)) : l.filter((m) => m.id !== id))); setOut(null); };
  const pageNote = () => { const m = { id: uid(), color: inky, note: "", text: "", at: [{ n: at, r: [] }] }; setMarks((l) => [...l, m]); setOut(null); setSide(false); setMark(m.id); };
  const doneNote = () => { if (now && !now.note.trim() && !now.at[0].r.length) change(now.id); setMark(null); }, sorted = [...marks].sort((a, b) => a.at[0].n - b.at[0].n || (a.at[0].r[0]?.[1] || 0) - (b.at[0].r[0]?.[1] || 0));
  const w = Math.round(fit * zoom);
  useEffect(() => { const e = box.current, o = new ResizeObserver(() => setFit(Math.min(900, e.clientWidth - (e.clientWidth < 700 ? 12 : 48)))); o.observe(e); e.focus(); return () => o.disconnect(); }, []);
  const go = (n, soft) => { const e = box.current?.querySelector(`[data-n="${n}"]`); if (e) box.current.scrollTo({ top: e.offsetTop - 8, behavior: soft ? "smooth" : "instant" }); };
  // the same page after the size changes, and the page where reading stopped last time
  useLayoutEffect(() => { if (!w) return; const e = box.current; if (back.current) { const n = back.current; back.current = null; go(n); } else if (hold.current) { const [y, x] = hold.current; hold.current = null; e.scrollTo(x * e.scrollWidth - e.clientWidth / 2, y * e.scrollHeight - e.clientHeight / 2); } }, [w]);
  const size2 = (z) => { const e = box.current; hold.current = [(e.scrollTop + e.clientHeight / 2) / e.scrollHeight, (e.scrollLeft + e.clientWidth / 2) / e.scrollWidth]; setZoom(Math.min(4, Math.max(0.5, z))); };
  const wait = useRef(0);
  const scroll = () => { if (wait.current) return; wait.current = requestAnimationFrame(() => { wait.current = 0; const e = box.current; if (!e) return; const y = e.scrollTop + e.clientHeight / 3, l = e.querySelectorAll(".leaf"); let a = 0, b = l.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (l[m].offsetTop <= y) a = m; else b = m - 1; } setAt(a + 1); }); };
  useEffect(() => { const t = setTimeout(() => setPlaces((p) => (p[key] === at || (at === 1 && !p[key]) ? p : Object.fromEntries([[key, at], ...Object.entries(p).filter(([k]) => k !== key)].slice(0, 40)))), 700); return () => clearTimeout(t); }, [at, key, setPlaces]);
  const word = q.trim().toLowerCase(), run = useRef(0);
  const search = async (e) => {
    e?.preventDefault(); if (word.length < 2) return;
    if (found?.word === word) return step(1);
    const mine = ++run.current, hits = []; setFound({ word, hits, i: 0, busy: true });
    for (let n = 1; n <= pdf.n; n++) { const t = (texts.current[n] ??= await pdf.doc.getPage(n).then((p) => p.getTextContent()).then((c) => c.items.map((x) => x.str + (x.hasEOL ? " " : "")).join("").toLowerCase()).catch(() => "")); if (mine !== run.current) return; if (t.includes(word)) hits.push(n); }
    const i = Math.max(0, hits.findIndex((n) => n >= at)); setFound({ word, hits, i, busy: false }); if (hits.length) go(hits[i]);
  };
  const step = (d) => { if (!found?.hits.length) return; const i = (found.i + d + found.hits.length) % found.hits.length; setFound({ ...found, i }); go(found.hits[i]); };
  const shut = () => { run.current++; setOpen(false); setFound(null); setQ(""); box.current.focus(); };
  const keys = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") { e.preventDefault(); setOpen(true); } else if (e.key === "Escape" && !more && !side && !mark) { if (open) shut(); else close(); } };
  return createPortal(<div className="lab rd" data-night={night} role="dialog" aria-label={`Reading ${pdf.name}`} onKeyDown={keys}>
    <header><button type="button" className="ib round" aria-label="Close the reader" onClick={close}><X size={18} /></button><b className="rd-name">{pdf.name}</b>
      <button type="button" className="ib round" aria-label="Find words" aria-expanded={open} onClick={() => (open ? shut() : setOpen(true))}><Search size={18} /></button>
      <button type="button" className="ib round" aria-label="Highlights and notes" onClick={() => setSide(true)}><Highlighter size={18} /></button>
      <button type="button" className="ib round" aria-label={night ? "White pages" : "Dark pages"} onClick={() => setNight(!night)}>{night ? <Sun size={18} /> : <Moon size={18} />}</button>
      <button type="button" className="b lime" onClick={() => setMore(true)}><LayoutGrid size={16} />Tools</button></header>
    {open && <form className="rd-find" onSubmit={search}><input autoFocus aria-label="Find in this PDF" placeholder="Find a word" enterKeyHint="search" value={q} onChange={(e) => setQ(e.target.value)} /><span aria-live="polite">{!found ? "" : found.busy ? "Looking…" : found.hits.length ? `${found.i + 1} of ${found.hits.length} ${found.hits.length === 1 ? "page" : "pages"}` : "Not found. A scan has no words to find."}</span><button type="button" className="ib" aria-label="Page before" onClick={() => step(-1)}><ChevronUp size={18} /></button><button type="button" className="ib" aria-label="Next page" onClick={() => (found?.word === word ? step(1) : search())}><ChevronDown size={18} /></button></form>}
    <div className="rd-pages" ref={box} tabIndex={0} onScroll={scroll}>{w > 0 && Array.from({ length: pdf.n }, (_, i) => <Leaf key={i} doc={pdf.doc} n={i + 1} w={w} first={first} go={go} find={found && !found.busy ? found.word : ""} marks={marks} edit={setMark} />)}</div>
    {sel && <div className="rd-ink" role="toolbar" aria-label="Highlight these words" onPointerDown={(e) => e.preventDefault()}>{Object.entries(INKS).map(([k, c]) => <button type="button" key={k} aria-label={`Highlight in ${k}`} style={{ background: c }} onClick={() => ink(k)} />)}<button type="button" className="b" onClick={() => ink(inky, true)}><NotebookPen size={16} />Note</button><CopyBtn text={sel.text} /></div>}
    <footer><button type="button" className="ib round" aria-label="Smaller" onClick={() => size2(zoom / 1.25)}><Minus size={18} /></button><button type="button" className="rd-zoom" aria-label="Fit the width" onClick={() => size2(1)}>{Math.round(zoom * 100)}%</button><button type="button" className="ib round" aria-label="Bigger" onClick={() => size2(zoom * 1.25)}><Plus size={18} /></button>
      <form onSubmit={(e) => { e.preventDefault(); const n = Math.round(Number(typed)); if (n >= 1) go(Math.min(pdf.n, n)); setTyped(null); box.current.focus(); }}><input aria-label="Go to page" inputMode="numeric" value={typed ?? at} onFocus={(e) => { setTyped(String(at)); e.target.select(); }} onBlur={() => setTyped(null)} onChange={(e) => setTyped(e.target.value.replace(/\D/g, ""))} /><span>of {pdf.n}</span></form></footer>
    {now && <Sheet label={now.at[0].r.length ? "Highlight" : `Note on page ${now.at[0].n}`} close={doneNote}><div className="stack">{now.text && <blockquote className="quoted" style={{ borderColor: INKS[now.color] }}>{now.text.slice(0, 400)}</blockquote>}{now.at[0].r.length > 0 && <div className="inks" role="group" aria-label="Colour">{Object.entries(INKS).map(([k, c]) => <button type="button" key={k} aria-label={k} aria-pressed={now.color === k} style={{ background: c }} onClick={() => change(now.id, { color: k })} />)}</div>}<Area label="Your note" rows={4} value={now.note} onChange={(note) => change(now.id, { note })} /><div className="row"><button type="button" className="b lime" onClick={doneNote}>Done</button><button type="button" className="b" onClick={() => { change(now.id); setMark(null); }}><Trash2 size={16} />Delete</button></div></div></Sheet>}
    {side && <Sheet label="Highlights and notes" close={() => setSide(false)}><div className="stack">{sorted.length ? <ul className="rowsy">{sorted.map((m) => <li key={m.id}><button type="button" className="inked" onClick={() => { setSide(false); go(m.at[0].n); }}><i style={{ background: INKS[m.color] }} /><span><b>Page {m.at[0].n}</b>{m.text && <span>{m.text.slice(0, 140)}</span>}{m.note && <em>{m.note.slice(0, 200)}</em>}</span></button></li>)}</ul> : <p>Select words on the page to highlight them. On a phone, press and hold a word. A scan has no words, so use a page note there.</p>}<div className="row"><button type="button" className="b" onClick={pageNote}><NotebookPen size={16} />Note on page {at}</button>{sorted.length > 0 && <CopyBtn text={sorted.map((m) => `Page ${m.at[0].n}: ${[m.text, m.note && `Note: ${m.note}`].filter(Boolean).join("\n")}`).join("\n\n")}>Copy all</CopyBtn>}</div>{sorted.length > 0 && (out ? <Save blob={out} name={`${pdf.name}-notes.pdf`} /> : <button type="button" className="b lime" disabled={saving.busy} onClick={() => saving.run(async () => setOut(await inked(pdf, marks)))}>Save a PDF with these in it</button>)}<Busy task={saving} /><p className="hush">They are kept in this browser and come back when you open this PDF again.</p></div></Sheet>}
    {more && <Sheet label="Do more with this PDF" close={() => setMore(false)}><p className="hush">{pdf.name}, {size(pdf.size)}</p>{canShare(file, file.name) && <div className="row"><button type="button" className="b" onClick={() => navigator.share({ files: [file] }).catch(() => {})}><Share2 size={16} />Send it on</button></div>}<Ways files={[file]} skip="read-pdf" /></Sheet>}
  </div>, document.body);
}

export function ReadPdf() {
  const [got, setGot] = useState(null), [lock, setLock] = useState(null), [word, setWord] = useState(""), task = useTask();
  useEffect(() => () => { got?.pdf.close(); }, [got]);
  const open = (file, pass) => task.run(async () => {
    let pdf; try { pdf = await openPdf(file, pass); } catch (e) { if (e?.name !== "PasswordException") throw e; setWord(""); return setLock({ file, wrong: !!pass }); }
    const v = (await pdf.doc.getPage(1)).getViewport({ scale: 1 }); setLock(null); setGot({ pdf, file, first: v.height / v.width });
  });
  return <div className="c pane">{lock ? <form className="stack" onSubmit={(e) => { e.preventDefault(); if (word) open(lock.file, word); }}><h2>This PDF is locked</h2><p>{lock.file.name} needs its password. Banks often use your birth date or part of your name. It is only used here and is not saved.</p><label className="f"><span>Password</span><input type="password" autoFocus autoComplete="off" value={word} onChange={(e) => setWord(e.target.value)} /></label>{lock.wrong && <p role="alert" className="oops">That password does not open it.</p>}<div className="row"><button className="b lime" disabled={!word || task.busy}>Open</button><button type="button" className="b" onClick={() => setLock(null)}>Another file</button></div></form>
    : <Drop accept="application/pdf,.pdf" title="Drop a PDF to read" hint="It opens on this device and works without internet." onFiles={([f]) => open(f)} />}<Busy task={task}>Opening…</Busy>
    {got && <Reader key={got.pdf.id} {...got} close={() => setGot(null)} />}</div>;
}
