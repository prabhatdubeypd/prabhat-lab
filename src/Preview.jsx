import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Smartphone, Tablet, Monitor, LayoutGrid, RotateCw, RefreshCw, Play, Trash2, ChevronRight, ChevronLeft, CircleAlert, X, ExternalLink, Download } from "lucide-react";
import { MIME, bundle, pageAt, pagesOf } from "./core/bundle.js";
import { explain } from "./core/explain.js";

const NONE = {};
const AWAY = "That button leaves for another website, such as a Google sign-in or a payment page. It works on the published site, not in the preview.";

const SCREENS = [
  { id: "desktop", name: "Desktop", w: 1440, h: 900, Icon: Monitor },
  { id: "tablet", name: "Tablet", w: 820, h: 1180, Icon: Tablet },
  { id: "phone", name: "Phone", w: 390, h: 844, Icon: Smartphone },
];

/* one page over the whole window, as a visitor of a website sees it */
const FULL = [{ id: "full", name: "Page", w: 1440, h: 900 }];

function Screen({ screen, html, run, turned, bind, open }) {
  const box = useRef(null);
  const [k, setK] = useState(0.3);
  const [w, h] = turned && screen.id !== "desktop" ? [screen.h, screen.w] : [screen.w, screen.h];
  useEffect(() => {
    const fit = () => box.current && setK(Math.min(1, box.current.clientWidth / w, box.current.clientHeight / h) || 0.1);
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
          <iframe key={run} ref={(n) => bind(screen.id, n)} title={`${screen.name} preview`} sandbox={`allow-scripts allow-pointer-lock allow-forms${open ? " allow-downloads" : ""}`} allow="" referrerPolicy="no-referrer" srcDoc={html} style={{ width: w, height: h, transform: `scale(${k})` }} />
        </div>
      </div>
    </figure>
  );
}

export default function Preview({ id, files, policy = "open", onAllow, bare, full, env = NONE, onEnv, onOpen, onNewPage }) {
  const [view, setView] = useState("all");
  const [turned, setTurned] = useState(false);
  const [page, setPage] = useState(null);
  const [path, setPath] = useState("/"); // the address shown above the preview
  const [typed, setTyped] = useState(null);
  const [notice, setNotice] = useState(null);
  const now = useRef("/"), past = useRef([]), turn = useRef(0), moves = useRef([]);
  // what the page remembers (a sign-in, a cart) lasts while this preview is open, and is never written to disk
  const store = useRef({ localStorage: {}, sessionStorage: {}, cookie: "" });
  const [run, setRun] = useState(0); // the load on screen
  const [ask, setAsk] = useState(0); // asks for a new load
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

  const quick = useRef(false);
  const show = useCallback((to, back) => {
    // a page that keeps sending itself somewhere would never stop
    moves.current = [...moves.current.filter((t) => Date.now() - t < 10000), Date.now()];
    if (moves.current.length > 8) { setNotice({ text: "This page keeps moving to another address, so the preview stopped it. Press Run again to start over." }); return; }
    const u = new URL(to, "https://preview.lab"), next = u.pathname + u.search + u.hash;
    const hit = pageAt(files, u.pathname), app = Object.hasOwn(files, "package.json") && Object.hasOwn(files, "index.html");
    if (!hit) {
      const name = decodeURIComponent(u.pathname.slice(1)), file = [name, `public/${name}`].find((f) => Object.hasOwn(files, f));
      if (file) { setNotice({ text: `This link opens the file ${file.split("/").pop()}.`, file }); return; }
      if (!app) { setNotice({ text: `There is no page called ${u.pathname} in this project.` }); return; }
    }
    if (!back && next !== now.current) past.current = [...past.current.slice(-49), now.current];
    now.current = next; setPath(next); setTyped(null); setNotice(null); quick.current = true;
    setPage(hit || "index.html"); turn.current += 1; setAsk((n) => n + 1);
  }, [files]);
  const goBack = useCallback(() => { const to = past.current.pop(); if (to) show(to, true); }, [show]);

  useEffect(() => {
    if (held) return;
    let on = true;
    const t = setTimeout(async () => {
      try {
        const next = await bundle(files, { page, policy, env, start: now.current, store: store.current, turn: turn.current + 1 });
        if (!on) return;
        turn.current += 1;
        sessionStorage.setItem(flag, "1");
        setRun(turn.current); setLogs([]); setBlank(!next.html); setWaiting(!!next.html); setOut(next);
        if (!next.html) sessionStorage.removeItem(flag);
      } catch (e) { if (on) setOut((o) => ({ ...o, problems: [{ file: "", text: `The preview could not be built: ${e.message}` }] })); }
    }, quick.current ? 0 : 350);
    quick.current = false;
    return () => { on = false; clearTimeout(t); };
  }, [files, page, policy, held, flag, ask, env]);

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
      else if (lab === "reload") show(now.current);
      else if (lab === "route") show(String(data).slice(0, 4000));
      else if (lab === "back") goBack();
      else if (lab === "at") {
        const to = String(data).slice(0, 4000);
        if (!to.startsWith("/") || to === now.current) return;
        past.current = [...past.current.slice(-49), now.current]; now.current = to; setPath(to);
        for (const [k, f] of Object.entries(frames.current)) if (k !== from) f?.contentWindow?.postMessage({ lab: "move", data: to }, "*");
      }
      else if (lab === "say") setNotice({ text: `${policy === "locked" ? "Message from this shared project: " : ""}${String(data).slice(0, 400)}` });
      else if (lab === "out") setNotice(policy === "locked" ? { text: "This link goes to another website. Shared previews cannot open those." } : /^(https?|mailto|tel):/i.test(String(data)) ? { text: `This link goes to ${String(data).replace(/^https?:\/\//i, "").slice(0, 60)}`, link: String(data).slice(0, 4000) } : { text: "This link cannot open in the preview." });
      else if (lab === "left") { if (data === turn.current) { show(now.current, true); setNotice({ text: AWAY }); } }
      else if (lab === "store") {
        const { area, key, value } = data || {}, all = store.current;
        if (area === "cookie") all.cookie = String(value).slice(0, 8000);
        else if ((area === "localStorage" || area === "sessionStorage") && typeof key === "string" && key !== "__proto__") {
          if (value === null) delete all[area][key];
          else if (key.length + String(value).length < 2e6 && Object.keys(all[area]).length < 2000) all[area][key] = String(value);
        }
      }
      else if (lab === "scroll" && Number.isFinite(data)) { for (const [k, f] of Object.entries(frames.current)) if (k !== from) f?.contentWindow?.postMessage({ lab: "scroll", data }, "*"); }
      else if (lab === "log" && from === main) setLogs((l) => [...l.slice(-199), { level: /^(warn|error|result|info)$/.test(data?.level) ? data.level : "log", text: String(data?.text).slice(0, 8000) }]);
      else if (lab === "clear" && from === main) setLogs([]);
    };
    // the Lab's own rules stop a frame that tries to become another website, which leaves it empty: bring the page back
    const stopped = (e) => { if (e.effectiveDirective === "frame-src") { show(now.current, true); setNotice({ text: AWAY }); } };
    addEventListener("message", hear);
    document.addEventListener("securitypolicyviolation", stopped);
    return () => { removeEventListener("message", hear); document.removeEventListener("securitypolicyviolation", stopped); };
  }, [files, main, flag, policy, show, goBack]);

  useEffect(() => { end.current?.scrollTo(0, 1e6); }, [logs, shown]);

  const errors = out.problems.length + logs.filter((l) => l.level === "error").length;
  const causes = useMemo(() => explain({ files, problems: out.problems, logs, blank, policy }), [files, out.problems, logs, blank, policy]);
  const mark = causes.map((c) => c.title).join("|");
  const loading = waiting && !held && !!out.html && !logs.some((l) => l.level === "error");
  const told = causes.length > 0 && !held && hidden !== mark && (blank || causes.some((c) => c.stops));
  const list = SCREENS.filter((s) => view === "all" || s.id === view);
  return (
    <section className="preview" aria-label="Preview">
      {!full && <><div className="bar">
        <div className="seg" role="group" aria-label="Screen">
          <button aria-pressed={view === "all"} onClick={() => setView("all")} title="All three"><LayoutGrid size={15} /><span>All three</span></button>
          {SCREENS.map(({ id: s, name, Icon }) => <button key={s} aria-pressed={view === s} onClick={() => setView(s)} aria-label={name} title={name}><Icon size={15} /></button>)}
        </div>
        {pages.length > 1 && <select aria-label="Page" value={out.page || ""} onChange={(e) => show(`/${e.target.value}`)}>{pages.map((p) => <option key={p}>{p}</option>)}</select>}
        <span className="grow" />
        <button className="icon" aria-label="Turn phone and tablet" aria-pressed={turned} title="Turn phone and tablet" onClick={() => setTurned(!turned)}><RotateCw size={15} /></button>
        <button className="icon" aria-label="Run again" title="Run again" onClick={() => { moves.current = []; show(now.current); }}><RefreshCw size={15} /></button>
      </div>
      <form className="bar where" onSubmit={(e) => { e.preventDefault(); show(`/${(typed ?? path).trim().replace(/^https?:\/\/[^/]+/, "").replace(/^\/+/, "")}`); }}>
        <button type="button" className="icon" aria-label="Back" title="Back" disabled={path === "/" && !past.current.length} onClick={() => (past.current.length ? goBack() : show("/"))}><ChevronLeft size={17} /></button>
        <input aria-label="Page address" value={typed ?? path} onChange={(e) => setTyped(e.target.value)} onBlur={() => setTyped(null)} spellCheck="false" autoComplete="off" />
      </form></>}
      {policy === "locked" && onAllow && <p className="note guard">This is a copy of somebody else's project, so it cannot use the internet yet. <button className="link" onClick={onAllow}>I trust it, allow the internet</button></p>}
      {held ? (
        <div className="held"><p>The preview is paused, because this project did not finish loading last time. Fix the code first if it has an endless loop.</p><button className="btn go" onClick={() => { sessionStorage.removeItem(flag); setHeld(false); }}><Play size={16} />Run it</button></div>
      ) : out.html ? (
        <div className={`stage v-${full ? "full" : view} ${turned ? "is-turned" : ""}`}>{(full ? FULL : list).map((s) => <Screen key={s.id} open={policy === "open"} screen={s} html={out.html} run={run} turned={turned} bind={(k, n) => { frames.current[k] = n; }} />)}</div>
      ) : !causes.length && <div className="held"><p>Starting…</p></div>}
      {loading && !told && !full && <p className="starting" role="status">Starting the project. Big ones can take 20 seconds the first time.</p>}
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
      {notice && <div className="notice" role="status"><span>{notice.text}</span>
        {notice.link && <a className="btn" href={notice.link} target="_blank" rel="noopener noreferrer" onClick={() => setNotice(null)}><ExternalLink size={14} />Open it</a>}
        {notice.file && <button className="btn" onClick={() => { const u = URL.createObjectURL(new Blob([files[notice.file]], { type: "application/octet-stream" })), a = document.createElement("a"); a.href = u; a.download = notice.file.split("/").pop(); a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); setNotice(null); }}><Download size={14} />Download</button>}
        <button className="icon" aria-label="Close this message" onClick={() => setNotice(null)}><X size={15} /></button></div>}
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
