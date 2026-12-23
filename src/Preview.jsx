import { useEffect, useMemo, useRef, useState } from "react";
import { Smartphone, Tablet, Monitor, LayoutGrid, RotateCw, RefreshCw, Play, Trash2, ChevronRight, CircleAlert, X } from "lucide-react";
import { MIME, bundle, pagesOf, resolve } from "./core/bundle.js";
import { explain } from "./core/explain.js";

const NONE = {};

const SCREENS = [
  { id: "desktop", name: "Desktop", w: 1440, h: 900, Icon: Monitor },
  { id: "tablet", name: "Tablet", w: 820, h: 1180, Icon: Tablet },
  { id: "phone", name: "Phone", w: 390, h: 844, Icon: Smartphone },
];

function Screen({ screen, html, run, turned, bind }) {
  const box = useRef(null);
  const [k, setK] = useState(0.3);
  const [w, h] = turned && screen.id !== "desktop" ? [screen.h, screen.w] : [screen.w, screen.h];
  useEffect(() => {
    const fit = () => setK(Math.min(1, box.current.clientWidth / w, box.current.clientHeight / h) || 0.1);
    const o = new ResizeObserver(fit);
    o.observe(box.current); fit();
    return () => o.disconnect();
  }, [w, h]);
  return (
    <figure className={`screen s-${screen.id}`}>
      <figcaption>{screen.name} <span>{w} × {h}</span></figcaption>
      <div ref={box} className="fit">
        <div className="glass" style={{ width: w * k, height: h * k }}>
          {/* no allow-same-origin, ever: that is what keeps project code away from the Lab */}
          <iframe key={run} ref={(n) => bind(screen.id, n)} title={`${screen.name} preview`} sandbox="allow-scripts allow-pointer-lock" allow="" referrerPolicy="no-referrer" srcDoc={html} style={{ width: w, height: h, transform: `scale(${k})` }} />
        </div>
      </div>
    </figure>
  );
}

export default function Preview({ id, files, policy = "open", onAllow, bare, env = NONE, onEnv, onOpen, onNewPage }) {
  const [view, setView] = useState("all");
  const [turned, setTurned] = useState(false);
  const [page, setPage] = useState(null);
  const [run, setRun] = useState(0);
  const [out, setOut] = useState({ html: "", problems: [], page: null });
  const [logs, setLogs] = useState([]);
  const [shown, setShown] = useState(false);
  const [line, setLine] = useState("");
  const [blank, setBlank] = useState(false);
  const [waiting, setWaiting] = useState(true); // nothing drawn yet, but it is still early
  const [hidden, setHidden] = useState("");
  // a page that froze the tab last time does not start again by itself
  const flag = `lab_run_${id}`;
  const [held, setHeld] = useState(() => !!sessionStorage.getItem(flag));
  const frames = useRef({}), end = useRef(null);
  const pages = useMemo(() => pagesOf(files), [files]);
  const main = view === "all" ? "desktop" : view;

  useEffect(() => {
    if (held) return;
    let on = true;
    const t = setTimeout(async () => {
      try {
        const next = await bundle(files, { page, policy, env });
        if (!on) return;
        sessionStorage.setItem(flag, "1");
        setLogs([]); setBlank(!next.html); setWaiting(!!next.html); setOut(next);
        if (!next.html) sessionStorage.removeItem(flag);
      } catch (e) { if (on) setOut((o) => ({ ...o, problems: [{ file: "", text: `The preview could not be built: ${e.message}` }] })); }
    }, 350);
    return () => { on = false; clearTimeout(t); };
  }, [files, page, policy, held, flag, run, env]);

  useEffect(() => {
    const leave = () => sessionStorage.removeItem(flag);
    addEventListener("pagehide", leave);
    return () => { removeEventListener("pagehide", leave); leave(); };
  }, [flag]);

  useEffect(() => {
    const hear = (e) => {
      const from = Object.keys(frames.current).find((k) => frames.current[k]?.contentWindow === e.source);
      if (!from || !e.data || typeof e.data.lab !== "string") return;
      const { lab, data } = e.data;
      if (lab === "ready") sessionStorage.removeItem(flag);
      else if (lab === "look") { if (from === main) { setBlank(data?.blank === true && data.late === true); setWaiting(data?.blank === true && data.late !== true); } }
      else if (lab === "file") {
        const path = String(data), body = Object.hasOwn(files, path) ? files[path] : "";
        e.source.postMessage({ lab: "file", path, body, type: MIME[path.split(".").pop().toLowerCase()] || "application/octet-stream" }, "*");
      }
      else if (lab === "reload") setLogs((l) => [...l.slice(-199), { level: "info", text: "The page tried to reload itself. Press Run again to do that." }]);
      else if (lab === "route") { const hit = resolve(files, "", String(data)); if (hit && /\.html?$/i.test(hit)) setPage(hit); }
      else if (lab === "scroll" && Number.isFinite(data)) { for (const [k, f] of Object.entries(frames.current)) if (k !== from) f?.contentWindow?.postMessage({ lab: "scroll", data }, "*"); }
      else if (lab === "log" && from === main) setLogs((l) => [...l.slice(-199), { level: /^(warn|error|result|info)$/.test(data?.level) ? data.level : "log", text: String(data?.text).slice(0, 8000) }]);
      else if (lab === "clear" && from === main) setLogs([]);
      else if (lab === "go") {
        const hit = resolve(files, out.page || "", String(data?.to));
        if (hit && /\.html?$/i.test(hit)) setPage(hit);
        else setLogs((l) => [...l.slice(-199), { level: "info", text: `This link leaves the preview: ${String(data?.to).slice(0, 200)}` }]);
      }
    };
    addEventListener("message", hear);
    return () => removeEventListener("message", hear);
  }, [files, out.page, main, flag]);

  useEffect(() => { end.current?.scrollTo(0, 1e6); }, [logs, shown]);

  const errors = out.problems.length + logs.filter((l) => l.level === "error").length;
  const causes = useMemo(() => explain({ files, problems: out.problems, logs, blank, policy }), [files, out.problems, logs, blank, policy]);
  const mark = causes.map((c) => c.title).join("|");
  const loading = waiting && !held && !!out.html && !logs.some((l) => l.level === "error");
  const told = causes.length > 0 && !held && hidden !== mark && (blank || causes.some((c) => c.stops));
  const list = SCREENS.filter((s) => view === "all" || s.id === view);
  return (
    <section className="preview" aria-label="Preview">
      <div className="bar">
        <div className="seg" role="group" aria-label="Screen">
          <button aria-pressed={view === "all"} onClick={() => setView("all")} title="All three"><LayoutGrid size={15} /><span>All three</span></button>
          {SCREENS.map(({ id: s, name, Icon }) => <button key={s} aria-pressed={view === s} onClick={() => setView(s)} aria-label={name} title={name}><Icon size={15} /></button>)}
        </div>
        {pages.length > 1 && <select aria-label="Page" value={out.page || ""} onChange={(e) => setPage(e.target.value)}>{pages.map((p) => <option key={p}>{p}</option>)}</select>}
        <span className="grow" />
        <button className="icon" aria-label="Turn phone and tablet" aria-pressed={turned} title="Turn phone and tablet" onClick={() => setTurned(!turned)}><RotateCw size={15} /></button>
        <button className="icon" aria-label="Run again" title="Run again" onClick={() => setRun(run + 1)}><RefreshCw size={15} /></button>
      </div>
      {policy === "locked" && onAllow && <p className="note guard">This is a copy of somebody else's project, so it cannot use the internet yet. <button className="link" onClick={onAllow}>I trust it, allow the internet</button></p>}
      {held ? (
        <div className="held"><p>The preview is paused, because this project did not finish loading last time. Fix the code first if it has an endless loop.</p><button className="btn go" onClick={() => { sessionStorage.removeItem(flag); setHeld(false); }}><Play size={16} />Run it</button></div>
      ) : out.html ? (
        <div className={`stage v-${view} ${turned ? "is-turned" : ""}`}>{list.map((s) => <Screen key={s.id} screen={s} html={out.html} run={run} turned={turned} bind={(k, n) => { frames.current[k] = n; }} />)}</div>
      ) : !causes.length && <div className="held"><p>Starting…</p></div>}
      {loading && !told && <p className="starting" role="status">Starting the project. Big ones can take 20 seconds the first time.</p>}
      {told && (
        <div className="why" role="alert">
          <div className="bar"><CircleAlert size={18} /><h2>{blank ? "Why the preview is empty" : "Something needs fixing"}</h2><span className="grow" /><button className="icon" aria-label="Hide this" onClick={() => setHidden(mark)}><X size={15} /></button></div>
          <ol>{causes.slice(0, 6).map((c) => (
            <li key={c.title}><h3>{c.title}</h3><p>{c.why}</p><p><b>How to fix it:</b> {c.fix}</p>
              <div className="row">
                {c.action === "env" && onEnv && <button className="btn go" onClick={() => onEnv(out.uses || [])}>Add the values</button>}
                {c.action === "newpage" && onNewPage && <button className="btn go" onClick={onNewPage}>Make index.html</button>}
                {c.file && onOpen && files[c.file] !== undefined && <button className="btn" onClick={() => onOpen(c.file, c.line)}>Open {c.file.split("/").pop()}</button>}
              </div></li>
          ))}</ol>
        </div>
      )}
      {!bare && <div className={`console ${shown ? "is-open" : ""}`}>
        <div className="bar">
          <button className="plain" aria-expanded={shown} onClick={() => setShown(!shown)}><ChevronRight size={15} className="chev" />Console {errors > 0 && <b className="count">{errors}</b>}</button>
          {causes.length > 0 && !told && <button className="link" onClick={() => { setHidden(""); if (!blank && !causes.some((c) => c.stops)) setShown(true); }}>What is wrong?</button>}
          <span className="grow" />
          {shown && <button className="icon" aria-label="Clear the console" onClick={() => setLogs([])}><Trash2 size={14} /></button>}
        </div>
        {shown && <>
          <div className="lines" ref={end} role="log">
            {causes.map((c) => <pre key={c.title} className="info">{`${c.title}. ${c.fix}`}</pre>)}
            {out.problems.map((p, i) => <pre key={`p${i}`} className="error">{p.file ? `${p.file}: ` : ""}{p.text}</pre>)}
            {logs.map((l, i) => <pre key={i} className={l.level}>{l.text}</pre>)}
            {!out.problems.length && !logs.length && <p className="quiet">Messages from your code show here.</p>}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); if (line.trim()) frames.current[main]?.contentWindow?.postMessage({ lab: "run", data: line }, "*"); setLine(""); }}>
            <input aria-label="Run JavaScript in the page" value={line} onChange={(e) => setLine(e.target.value)} placeholder="Run JavaScript in the page" spellCheck="false" />
          </form>
        </>}
      </div>}
    </section>
  );
}
