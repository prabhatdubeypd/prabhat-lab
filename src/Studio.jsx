import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Files, Search, History, FilePlus, Upload, Download, Pencil, Trash2, X, Sun, Moon, ChevronRight, Save, Command, RotateCcw, Copy, Share2 } from "lucide-react";
import { createProject, getFiles, getProject, listVersions, saveFiles, saveVersion, updateProject, versionFiles } from "./core/store.js";
import { cleanPath, isText, settingsIn, makeZip, readFiles, sizeOf } from "./core/files.js";
import { pagesOf } from "./core/bundle.js";
import { ago } from "./core/ago.js";
import { TEMPLATES } from "./core/templates.js";
import { envNote, readEnv } from "./core/env.js";
import { changes } from "./core/changes.js";
import Preview from "./Preview.jsx";
import Share from "./Share.jsx";
import Settings from "./Settings.jsx";

const Code = lazy(() => import("./Code.jsx"));
const Compare = lazy(() => import("./Code.jsx").then((m) => ({ default: m.Compare })));

function tree(paths) {
  const root = { dirs: new Map(), files: [] };
  for (const p of paths) {
    const parts = p.split("/"); let at = root;
    parts.slice(0, -1).forEach((d, i) => { if (!at.dirs.has(d)) at.dirs.set(d, { path: parts.slice(0, i + 1).join("/"), dirs: new Map(), files: [] }); at = at.dirs.get(d); });
    at.files.push(p);
  }
  return root;
}

function Branch({ node, shut, flip, active, pick, deep = 0 }) {
  const pad = { paddingLeft: 10 + deep * 14 };
  return <>
    {[...node.dirs].sort(([a], [b]) => a.localeCompare(b)).map(([name, d]) => (
      <li key={d.path}>
        <button className="leaf" style={pad} aria-expanded={!shut.has(d.path)} onClick={() => flip(d.path)}><ChevronRight size={14} className="chev" />{name}</button>
        {!shut.has(d.path) && <ul><Branch node={d} shut={shut} flip={flip} active={active} pick={pick} deep={deep + 1} /></ul>}
      </li>
    ))}
    {[...node.files].sort((a, b) => a.localeCompare(b)).map((p) => <li key={p}><button className="leaf file" style={pad} aria-current={p === active || undefined} onClick={() => pick(p)}>{p.split("/").pop()}</button></li>)}
  </>;
}

export default function Studio({ id }) {
  const [project, setProject] = useState(undefined);
  const [files, setFiles] = useState({});
  const [tabs, setTabs] = useState([]);
  const [active, setActive] = useState(null);
  const [side, setSide] = useState(() => (innerWidth < 900 ? null : "files"));
  const [pane, setPane] = useState("code"); // phones show one side at a time
  const [shut, setShut] = useState(() => new Set());
  const [versions, setVersions] = useState([]);
  const [compare, setCompare] = useState(null);
  const [dark, setDark] = useState(() => localStorage.getItem("lab_dark") === "1");
  const [wrap, setWrap] = useState(true);
  const [ask, setAsk] = useState(null); // new, rename, save
  const [palette, setPalette] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [keys, setKeys] = useState(null); // names of the settings the project reads
  const [term, setTerm] = useState("");
  const [jump, setJump] = useState(null);
  const [state, setState] = useState("saved");
  const [note, setNote] = useState("");
  const editor = useRef(null), upload = useRef(null), latest = useRef(null);

  useEffect(() => { latest.current = files; });
  useEffect(() => { localStorage.setItem("lab_dark", dark ? "1" : "0"); document.documentElement.dataset.dark = dark ? "1" : "0"; }, [dark]);
  useEffect(() => {
    let on = true;
    Promise.all([getProject(id), getFiles(id), listVersions(id)]).then(([p, f, v]) => {
      if (!on) return;
      setProject(p || null); setFiles(f); setVersions(v);
      if (!p) return;
      document.title = `${p.name} · Lab`;
      const first = [p.last, "src/App.jsx", "src/App.tsx", pagesOf(f)[0], ...Object.keys(f).filter(isText)].find((x) => x && x in f);
      if (first) { setTabs([first]); setActive(first); }
      if (p.notes) { setNote(p.notes.join(" ")); updateProject(id, { notes: null }); }
    }, () => on && setProject(null));
    return () => { on = false; };
  }, [id]);

  const waiting = useRef(null);
  const change = useCallback((next) => {
    setFiles(next); setState("saving"); latest.current = next;
    clearTimeout(waiting.current);
    waiting.current = setTimeout(async () => {
      try { await saveFiles(id, next); setState("saved"); } catch { setState("failed"); }
    }, 400);
  }, [id]);
  useEffect(() => {
    const flush = () => { if (document.visibilityState === "hidden" && latest.current && Object.keys(latest.current).length) saveFiles(id, latest.current); };
    document.addEventListener("visibilitychange", flush);
    return () => document.removeEventListener("visibilitychange", flush);
  }, [id]);

  const pick = useCallback((p, line, column) => {
    setCompare(null); setTabs((t) => (t.includes(p) ? t : [...t, p])); setActive(p); setPane("code");
    if (innerWidth < 900) setSide(null);
    if (line) setJump({ path: p, line, column });
    updateProject(id, { last: p });
  }, [id]);
  const close = (p) => { const i = tabs.indexOf(p), rest = tabs.filter((t) => t !== p); setTabs(rest); if (p === active) setActive(rest[Math.min(i, rest.length - 1)] || null); };

  const paths = useMemo(() => Object.keys(files), [files]);
  const root = useMemo(() => tree(paths), [paths]);
  const [last, setLast] = useState({});
  useEffect(() => { let on = true; if (versions[0]) versionFiles(versions[0]).then((f) => on && setLast(f)); return () => { on = false; }; }, [versions]);
  const changed = useMemo(() => (versions.length ? changes(last, files) : []), [last, files, versions.length]);

  const found = useMemo(() => {
    if (term.length < 2) return [];
    const q = term.toLowerCase(), hits = [];
    for (const [p, body] of Object.entries(files)) {
      if (typeof body !== "string") continue;
      const lines = body.split("\n");
      for (let i = 0; i < lines.length && hits.length < 200; i++) { const c = lines[i].toLowerCase().indexOf(q); if (c >= 0) hits.push({ path: p, line: i + 1, column: c + 1, text: lines[i].slice(Math.max(0, c - 30), c + 90).trim() }); }
    }
    return hits;
  }, [term, files]);

  const download = async () => {
    const url = URL.createObjectURL(new Blob([await makeZip(files)], { type: "application/zip" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `${project.name.replace(/[^\w-]+/g, "-").toLowerCase() || "project"}.zip` });
    a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  const saveNow = async (text) => { await saveFiles(id, files); await saveVersion(id, files, text); setVersions(await listVersions(id)); };
  const restore = async (v) => {
    if (changed.length) await saveVersion(id, files, "Before going back");
    const f = await versionFiles(v);
    change(f); await saveVersion(id, f, `Went back to "${v.note}"`);
    setVersions(await listVersions(id)); setCompare(null);
    setTabs((t) => t.filter((p) => p in f)); setActive((a) => (a in f ? a : pagesOf(f)[0] || Object.keys(f)[0] || null));
  };
  const showChange = async (v, path) => {
    const older = v ? versions[versions.indexOf(v) + 1] : versions[0];
    const [before, after] = [older ? await versionFiles(older) : {}, v ? await versionFiles(v) : files];
    const list = changes(before, after);
    setCompare({ title: v ? v.note : "Since the last version", list, at: path || list[0]?.path, before, after }); setPane("code");
  };

  const submit = async (e) => {
    e.preventDefault();
    const text = new FormData(e.currentTarget).get("text").trim();
    if (ask.kind === "save") { await saveNow(text); return setAsk(null); }
    if (ask.kind === "name") { if (text) { setProject(await updateProject(id, { name: text.slice(0, 60) })); } return setAsk(null); }
    const to = cleanPath(text);
    if (!to) return setAsk({ ...ask, error: "That name cannot be used." });
    if (to in files && to !== ask.path) return setAsk({ ...ask, error: "There is already a file with that name." });
    if (paths.some((p) => p.startsWith(`${to}/`) || to.startsWith(`${p}/`))) return setAsk({ ...ask, error: "A file and a folder cannot share a name." });
    if (ask.kind === "new") { change({ ...files, [to]: "" }); pick(to); }
    else { const { [ask.path]: body, ...rest } = files; change({ ...rest, [to]: body }); setTabs(tabs.map((t) => (t === ask.path ? to : t))); if (active === ask.path) setActive(to); }
    setAsk(null);
  };
  const remove = (p) => { const rest = { ...files }; delete rest[p]; change(rest); close(p); setAsk(null); };
  const bring = async (list) => { try { const got = await readFiles(list); const next = { ...files, ...got.files }; if (Object.keys(got.files).length) change(next); const read = readEnv(got.envs, next); if (Object.keys(read.env).length) setProject(await updateProject(id, { env: { ...project.env, ...read.env } })); const said = envNote(read); if (said.length) setNote(said.join(" ")); if (got.left.secret.length) setNote(`Left out because they hold secrets: ${got.left.secret.join(", ")}.`); } catch (e) { setNote(e.message); } };

  const actions = [
    { name: "Save a version", key: "Ctrl S", run: () => setAsk({ kind: "save" }) },
    { name: "New file", run: () => setAsk({ kind: "new" }) },
    { name: "Tidy up this file", run: () => editor.current?.getAction("editor.action.formatDocument")?.run() },
    { name: "Find in all files", run: () => setSide("search") },
    { name: "Download as a zip", run: download },
    { name: "Private settings (.env values)", run: () => setKeys(settingsIn(files)) },
    { name: "Share or publish", run: () => setSharing(true) },
    { name: wrap ? "Stop wrapping long lines" : "Wrap long lines", run: () => setWrap(!wrap) },
    { name: dark ? "Light colours" : "Dark colours", run: () => setDark(!dark) },
    { name: "Rename the project", run: () => setAsk({ kind: "name" }) },
    { name: "Make a copy of the project", run: async () => { const p = await createProject(`${project.name} copy`, files, { env: project.env, guest: project.guest }); location.hash = `#/edit/${p.id}`; } },
  ];

  useEffect(() => {
    const keys = (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      if (k === "s") { e.preventDefault(); e.stopPropagation(); setAsk({ kind: "save" }); }
      if (k === "p" || k === "k") { e.preventDefault(); e.stopPropagation(); setPalette(true); }
      if (k === "f" && e.shiftKey) { e.preventDefault(); e.stopPropagation(); setSide("search"); }
    };
    addEventListener("keydown", keys, true);
    return () => removeEventListener("keydown", keys, true);
  }, []);

  // what was typed in the last moment is written down before the project closes
  const leave = async () => {
    clearTimeout(waiting.current);
    if (state !== "saved") { try { await saveFiles(id, latest.current); } catch { setState("failed"); setNote("Could not save, because this browser is out of space. Download the zip first, or your last changes are lost."); return; } }
    location.hash = "#/";
  };

  if (project === undefined) return <p className="wait">Opening your project…</p>;
  if (project === null) return <div className="wait"><p>This project is not in this browser. It may have been deleted, or made on another device.</p><a className="btn go" href="#/">Back to the Lab</a></div>;
  const body = active ? files[active] : undefined;

  return (
    <div className={`studio ${side ? "has-side" : ""} p-${pane}`}>
      <header className="bar head">
        <a className="mark" href="#/" aria-label="All projects"><i aria-hidden="true" /></a>
        <button className="plain name" title="Rename" onClick={() => setAsk({ kind: "name" })}>{project.name}</button>
        <span className="quiet" role="status">{state === "saved" ? "Saved" : state === "saving" ? "Saving…" : "Could not save: this browser is out of space"}</span>
        <span className="grow" />
        <div className="seg small" role="group" aria-label="Show"><button aria-pressed={pane === "code"} onClick={() => setPane("code")}>Code</button><button aria-pressed={pane === "preview"} onClick={() => setPane("preview")}>Preview</button></div>
        <button className="icon" aria-label="Search files and actions" title="Files and actions (Ctrl P)" onClick={() => setPalette(true)}><Command size={16} /></button>
        <button className="icon" aria-label={dark ? "Light colours" : "Dark colours"} onClick={() => setDark(!dark)}>{dark ? <Sun size={16} /> : <Moon size={16} />}</button>
        <button className="icon" aria-label="Download as a zip" title="Download as a zip" onClick={download}><Download size={16} /></button>
        <button className="btn" aria-label="Share or publish" onClick={() => setSharing(true)}><Share2 size={15} />Share</button>
        <button className="btn go" aria-label="Save version" onClick={() => setAsk({ kind: "save" })}><Save size={15} />Save version{changed.length > 0 && <b className="count">{changed.length}</b>}</button>
        <button className="btn shut" aria-label="Close the project" title="Close and go back to your projects" onClick={leave}><X size={16} /><span>Close</span></button>
      </header>
      {note && <p className="note banner" role="status">{note}<button className="icon" aria-label="Close" onClick={() => setNote("")}><X size={14} /></button></p>}

      <nav className="rail" aria-label="Panels">
        {[["files", "Files", Files], ["search", "Find in files", Search], ["versions", "Versions", History]].map(([k, name, Icon]) => <button key={k} className="icon" aria-pressed={side === k} aria-label={name} title={name} onClick={() => setSide(side === k ? null : k)}><Icon size={19} /></button>)}
        <button className="icon phone" aria-label="All actions" onClick={() => setPalette(true)}><Command size={19} /></button>
      </nav>

      {side && <aside className="side">
        {side === "files" && <>
          <div className="bar"><h2>Files</h2><span className="grow" />
            <button className="icon" aria-label="New file" title="New file" onClick={() => setAsk({ kind: "new" })}><FilePlus size={16} /></button>
            <button className="icon" aria-label="Add files" title="Add files" onClick={() => upload.current.click()}><Upload size={16} /></button>
            <button className="icon" aria-label="Close the files" title="Close the files" onClick={() => setSide(null)}><X size={16} /></button>
            <input ref={upload} hidden type="file" multiple onChange={(e) => { const l = [...e.target.files]; e.target.value = ""; if (l.length) bring(l.map((f) => [f.name, f])); }} />
          </div>
          <ul className="tree"><Branch node={root} shut={shut} active={active} pick={pick} flip={(p) => setShut((s) => { const n = new Set(s); if (!n.delete(p)) n.add(p); return n; })} /></ul>
          {active && <div className="bar foot"><span className="cut">{active.split("/").pop()}</span><span className="grow" /><button className="icon" aria-label={`Rename ${active}`} onClick={() => setAsk({ kind: "rename", path: active })}><Pencil size={14} /></button><button className="icon" aria-label={`Delete ${active}`} onClick={() => setAsk({ kind: "delete", path: active })}><Trash2 size={14} /></button></div>}
        </>}
        {side === "search" && <>
          <div className="bar"><h2>Find in files</h2><span className="grow" /><button className="icon" aria-label="Close the search" title="Close the search" onClick={() => setSide(null)}><X size={16} /></button></div>
          <input className="field" autoFocus aria-label="Find in files" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Two letters or more" />
          <ul className="hits">{found.map((h) => <li key={`${h.path}:${h.line}`}><button onClick={() => pick(h.path, h.line, h.column)}><span>{h.path}:{h.line}</span><code>{h.text}</code></button></li>)}</ul>
          {term.length > 1 && <p className="quiet pad">{found.length ? `${found.length}${found.length === 200 ? " or more" : ""} places` : "Nothing found."}</p>}
        </>}
        {side === "versions" && <>
          <div className="bar"><h2>Versions</h2><span className="grow" /><button className="icon" aria-label="Close the versions" title="Close the versions" onClick={() => setSide(null)}><X size={16} /></button></div>
          <ol className="versions">
            <li className="now"><b>{changed.length ? `${changed.length} ${changed.length === 1 ? "file" : "files"} changed` : "Nothing new to save"}</b>
              {changed.length > 0 && <span className="row"><button className="btn" onClick={() => showChange(null)}>See changes</button><button className="btn go" onClick={() => setAsk({ kind: "save" })}>Save</button></span>}</li>
            {versions.map((v, i) => <li key={v.id}><b>{v.note}</b><span className="quiet">{ago(v.at)}</span>
              <span className="row"><button className="btn" onClick={() => showChange(v)}>See changes</button>{(i > 0 || changed.length > 0) && <button className="btn" onClick={() => restore(v)}><RotateCcw size={13} />Go back to this</button>}
                <button className="icon" aria-label="Copy as a new project" title="Copy as a new project" onClick={async () => { const p = await createProject(`${project.name} (${v.note})`, await versionFiles(v), { env: project.env, guest: project.guest }); location.hash = `#/edit/${p.id}`; }}><Copy size={14} /></button></span></li>)}
          </ol>
        </>}
      </aside>}

      <section className="work" aria-label="Code">
        {compare ? <>
          <div className="bar"><h2 className="cut">{compare.title}</h2>{compare.list.length > 0 && <select aria-label="File" value={compare.at} onChange={(e) => setCompare({ ...compare, at: e.target.value })}>{compare.list.map((c) => <option key={c.path} value={c.path}>{c.path} ({c.kind})</option>)}</select>}<span className="grow" /><button className="icon" aria-label="Close the comparison" onClick={() => setCompare(null)}><X size={16} /></button></div>
          {!compare.list.length ? <p className="wait">These are the same.</p> : [compare.before[compare.at], compare.after[compare.at]].some((b) => b instanceof Uint8Array) ? <p className="wait">This is a picture or another file without text, so there are no lines to compare.</p>
            : <Suspense fallback={<p className="wait">Loading…</p>}><Compare path={compare.at} before={compare.before[compare.at] || ""} after={compare.after[compare.at] || ""} dark={dark} /></Suspense>}
        </> : <>
          <div className="tabs" role="tablist">{tabs.map((t) => <span key={t} className={t === active ? "is-on" : ""}><button role="tab" aria-selected={t === active} title={t} onClick={() => pick(t)} onAuxClick={(e) => e.button === 1 && close(t)}>{t.split("/").pop()}</button><button className="icon" aria-label={`Close ${t}`} onClick={() => close(t)}><X size={13} /></button></span>)}</div>
          {body === undefined ? <p className="wait">Choose a file to start.</p> : null}
          {body instanceof Uint8Array && <Binary path={active} body={body} />}
          <div className="hold" hidden={typeof body !== "string"}><Suspense fallback={<p className="wait">Loading the editor…</p>}><Code project={id} files={files} path={typeof body === "string" ? active : tabs.find((t) => typeof files[t] === "string") || ""} dark={dark} wrap={wrap} jump={jump} onChange={(p, text) => change({ ...latest.current, [p]: text })} onReady={(e) => { editor.current = e; }} /></Suspense></div>
        </>}
      </section>
      <Preview id={id} files={files} policy={project.guest ? "locked" : "open"} env={project.guest ? undefined : project.env} onEnv={setKeys} onOpen={pick} onNewPage={() => { change({ ...files, "index.html": TEMPLATES[0].files["index.html"].replace(/ *<(link|script)[^\n]*\n/g, "") }); pick("index.html"); }} onAllow={async () => setProject(await updateProject(id, { guest: false }))} />
      {keys && <Dialog close={() => setKeys(null)} label="Private settings"><Settings names={keys} env={project.env || {}} onSave={async (env) => { setProject(await updateProject(id, { env })); setKeys(null); }} /></Dialog>}

      {ask && <Dialog close={() => setAsk(null)} label={{ save: "Save a version", new: "New file", rename: "Rename the file", name: "Rename the project", delete: "Delete the file" }[ask.kind]}>
        {ask.kind === "delete" ? <><p>Delete {ask.path}? You can get it back from a saved version if it was in one.</p><div className="row"><button className="btn bad" autoFocus onClick={() => remove(ask.path)}>Delete</button><button className="btn" onClick={() => setAsk(null)}>Keep</button></div></>
          : <form onSubmit={submit}><label htmlFor="ask">{{ save: "What did you change?", new: "Name, with folders if you like", rename: "New name", name: "Project name" }[ask.kind]}</label>
            <input id="ask" name="text" className="field" autoFocus autoComplete="off" spellCheck="false" defaultValue={ask.path || (ask.kind === "name" ? project.name : "")} placeholder={{ save: "New header", new: "src/menu.js" }[ask.kind]} />
            {ask.error && <p role="alert" className="note bad">{ask.error}</p>}
            <div className="row"><button className="btn go">{ask.kind === "save" ? "Save version" : ask.kind === "new" ? "Create" : "Rename"}</button><button type="button" className="btn" onClick={() => setAsk(null)}>Cancel</button></div></form>}
      </Dialog>}
      {sharing && <Dialog close={() => setSharing(false)} label="Share or publish"><Share project={project} files={files} onPublished={async (patch) => setProject(await updateProject(id, patch))} /></Dialog>}
      {palette && <Palette close={() => setPalette(false)} actions={actions} paths={paths} pick={pick} />}
    </div>
  );
}

function Dialog({ children, label, close }) {
  const box = useRef(null);
  useEffect(() => { box.current.showModal(); }, []);
  return <dialog ref={box} aria-label={label} onClose={close} onClick={(e) => e.target === box.current && close()}><div className="lid"><h2>{label}</h2><button type="button" className="icon" aria-label="Close" title="Close" onClick={close}><X size={18} /></button></div>{children}</dialog>;
}

function Palette({ close, actions, paths, pick }) {
  const box = useRef(null);
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  useEffect(() => { box.current.showModal(); }, []);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const fits = (s) => words.every((w) => s.toLowerCase().includes(w));
  const list = [...paths.filter(fits).slice(0, 30).map((p) => ({ name: p, kind: "File", run: () => pick(p) })), ...actions.filter((a) => fits(a.name)).map((a) => ({ ...a, kind: a.key || "Action" }))];
  const go = (r) => { close(); r?.run(); };
  return <dialog ref={box} className="palette" aria-label="Files and actions" onClose={close} onClick={(e) => e.target === box.current && close()}>
    <div className="find"><input autoFocus aria-label="Search files and actions" value={q} onChange={(e) => { setQ(e.target.value); setAt(0); }} placeholder="A file or an action" spellCheck="false"
      onKeyDown={(e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setAt((at + (e.key === "ArrowDown" ? 1 : -1) + list.length) % Math.max(1, list.length)); } if (e.key === "Enter") { e.preventDefault(); go(list[at]); } }} /><button type="button" className="icon" aria-label="Close" title="Close" onClick={close}><X size={18} /></button></div>
    <ul>{list.map((r, i) => <li key={r.kind + r.name}><button aria-current={i === at || undefined} onMouseMove={() => setAt(i)} onClick={() => go(r)}>{r.name}<span>{r.kind}</span></button></li>)}</ul>
    {!list.length && <p className="quiet pad">Nothing matches.</p>}
  </dialog>;
}

function Binary({ path, body }) {
  const type = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", avif: "image/avif", ico: "image/x-icon" }[path.split(".").pop().toLowerCase()];
  const img = useRef(null);
  useEffect(() => {
    if (!type) return;
    const u = URL.createObjectURL(new Blob([body], { type }));
    img.current.src = u;
    return () => URL.revokeObjectURL(u);
  }, [body, type]);
  return <div className="wait">{type && <img ref={img} alt="" />}<p>{path.split("/").pop()}, {(sizeOf(body) / 1024).toFixed(1)} KB</p></div>;
}
