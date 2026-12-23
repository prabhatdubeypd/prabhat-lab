import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, ChevronUp, LayoutGrid, Minus, Moon, Plus, Search, Share2, Sun, X } from "lucide-react";
import { Sheet } from "../Bar.jsx";
import { Busy, Drop } from "./kit.jsx";
import { drawPage, openPdf, words } from "./pdf.js";
import { useSaved } from "./data.js";
import { canShare, size, useTask } from "./use.js";
import Ways from "./Ways.jsx";

const NONE = {};

/** One page. It is drawn when it is close, and let go when it is far, so a long book does not fill the phone. */
function Leaf({ doc, n, w, first, go, find }) {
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
  return <div className="leaf" data-n={n} style={{ width: w, height: w * ratio }}><div ref={el} className="leaf-in" role="group" aria-label={`Page ${n}`} /></div>;
}

function Reader({ pdf, file, first, close }) {
  const box = useRef(null), key = `${pdf.name}|${pdf.size}`, [places, setPlaces] = useSaved("reading", NONE), [night, setNight] = useSaved("readnight", false);
  const [fit, setFit] = useState(0), [zoom, setZoom] = useState(1), [at, setAt] = useState(1), [typed, setTyped] = useState(null), [more, setMore] = useState(false);
  const [open, setOpen] = useState(false), [q, setQ] = useState(""), [found, setFound] = useState(null), texts = useRef([]), back = useRef(places[key]), hold = useRef(null);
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
  const keys = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") { e.preventDefault(); setOpen(true); } else if (e.key === "Escape" && !more) { if (open) shut(); else close(); } };
  return createPortal(<div className="lab rd" data-night={night} role="dialog" aria-label={`Reading ${pdf.name}`} onKeyDown={keys}>
    <header><button type="button" className="ib round" aria-label="Close the reader" onClick={close}><X size={18} /></button><b className="rd-name">{pdf.name}</b>
      <button type="button" className="ib round" aria-label="Find words" aria-expanded={open} onClick={() => (open ? shut() : setOpen(true))}><Search size={18} /></button>
      <button type="button" className="ib round" aria-label={night ? "White pages" : "Dark pages"} onClick={() => setNight(!night)}>{night ? <Sun size={18} /> : <Moon size={18} />}</button>
      <button type="button" className="b lime" onClick={() => setMore(true)}><LayoutGrid size={16} />Tools</button></header>
    {open && <form className="rd-find" onSubmit={search}><input autoFocus aria-label="Find in this PDF" placeholder="Find a word" enterKeyHint="search" value={q} onChange={(e) => setQ(e.target.value)} /><span aria-live="polite">{!found ? "" : found.busy ? "Looking…" : found.hits.length ? `${found.i + 1} of ${found.hits.length} ${found.hits.length === 1 ? "page" : "pages"}` : "Not found. A scan has no words to find."}</span><button type="button" className="ib" aria-label="Page before" onClick={() => step(-1)}><ChevronUp size={18} /></button><button type="button" className="ib" aria-label="Next page" onClick={() => (found?.word === word ? step(1) : search())}><ChevronDown size={18} /></button></form>}
    <div className="rd-pages" ref={box} tabIndex={0} onScroll={scroll}>{w > 0 && Array.from({ length: pdf.n }, (_, i) => <Leaf key={i} doc={pdf.doc} n={i + 1} w={w} first={first} go={go} find={found && !found.busy ? found.word : ""} />)}</div>
    <footer><button type="button" className="ib round" aria-label="Smaller" onClick={() => size2(zoom / 1.25)}><Minus size={18} /></button><button type="button" className="rd-zoom" aria-label="Fit the width" onClick={() => size2(1)}>{Math.round(zoom * 100)}%</button><button type="button" className="ib round" aria-label="Bigger" onClick={() => size2(zoom * 1.25)}><Plus size={18} /></button>
      <form onSubmit={(e) => { e.preventDefault(); const n = Math.round(Number(typed)); if (n >= 1) go(Math.min(pdf.n, n)); setTyped(null); box.current.focus(); }}><input aria-label="Go to page" inputMode="numeric" value={typed ?? at} onFocus={(e) => { setTyped(String(at)); e.target.select(); }} onBlur={() => setTyped(null)} onChange={(e) => setTyped(e.target.value.replace(/\D/g, ""))} /><span>of {pdf.n}</span></form></footer>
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
