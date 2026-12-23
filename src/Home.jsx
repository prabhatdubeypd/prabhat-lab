import { useEffect, useRef, useState } from "react";
import { FolderOpen, FileArchive, Trash2, ArrowRight } from "lucide-react";
import { createProject, deleteProject, listProjects } from "./core/store.js";
import { readDrop, readFiles } from "./core/files.js";
import { openRepo } from "./core/github.js";
import { TEMPLATES } from "./core/templates.js";
import { envNote, readEnv } from "./core/env.js";
import { ago } from "./core/ago.js";

const open = (p) => { location.hash = `#/edit/${p.id}`; };

export default function Home() {
  const [projects, setProjects] = useState([]);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [repo, setRepo] = useState("");
  const [sure, setSure] = useState(null);
  const folder = useRef(null), zip = useRef(null);

  const refresh = () => listProjects().then(setProjects);
  useEffect(() => {
    document.title = "Lab by Prabhat Dubey";
    let on = true;
    listProjects().then((l) => on && setProjects(l), () => on && setError("This browser is blocking storage, so projects cannot be saved here."));
    return () => { on = false; };
  }, []);

  async function take(job, label) {
    setError(""); setBusy(label);
    try {
      const { files, envs, left, name } = await job();
      if (!Object.keys(files).length) throw new Error("There were no files to open in there.");
      const got = readEnv(envs || {}, files);
      const notes = [
        ...envNote(got),
        left.secret.length && `Left out for your safety, because they hold secrets: ${left.secret.slice(0, 4).join(", ")}.`,
        left.big.length && `Left out ${left.big.length} large ${left.big.length === 1 ? "file" : "files"}, mostly ${/\.(mp4|webm|mov|mp3|wav)$/i.test(left.big[0]) ? "videos" : "media"}, because a project can hold 150 MB. All the code is here unless it is listed: ${left.big.slice(0, 3).join(", ")}${left.big.length > 3 ? " and more" : ""}.`,
        left.built && `Skipped ${left.built} files of an old finished build, because the code itself is here.`,
        left.bad.length && `${left.bad.length} files had names that cannot be used.`,
      ].filter(Boolean);
      open(await createProject(name || "My drop", files, { env: got.env, ...(notes.length ? { notes } : {}) }));
    } catch (e) { setError(e.message || "That could not be opened."); setBusy(""); }
  }

  return (
    <div className="home">
      <header className="top"><a className="mark" href="#/"><i aria-hidden="true" />Lab</a><a href="https://prabhatdubey.com">prabhatdubey.com</a></header>
      <main>
        <section
          className={`drop ${over ? "is-over" : ""}`}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(false); }}
          onDrop={(e) => { e.preventDefault(); setOver(false); const items = e.dataTransfer.items; if (!busy) take(() => readDrop(items), "Reading your files…"); }}
        >
          <h1>{over ? "Let go" : "Drop a website here"}</h1>
          <p>A folder, a zip or a few files. It opens in an editor with a phone, a tablet and a desktop beside it, and stays in your browser.</p>
          <div className="row">
            <button className="btn go" disabled={!!busy} onClick={() => folder.current.click()}><FolderOpen size={17} />Choose a folder</button>
            <button className="btn" disabled={!!busy} onClick={() => zip.current.click()}><FileArchive size={17} />Choose a zip or files</button>
          </div>
          <input ref={folder} hidden type="file" webkitdirectory="" onChange={(e) => { const l = [...e.target.files]; e.target.value = ""; if (l.length) take(() => readFiles(l.map((f) => [f.webkitRelativePath || f.name, f])), "Reading your files…"); }} />
          <input ref={zip} hidden type="file" multiple onChange={(e) => { const l = [...e.target.files]; e.target.value = ""; if (l.length) take(() => readFiles(l.map((f) => [f.name, f])), "Reading your files…"); }} />
          <form className="row repo" onSubmit={(e) => { e.preventDefault(); take(() => openRepo(repo, (n, all) => setBusy(`Fetching ${n} of ${all} files…`)), "Asking GitHub…"); }}>
            <label htmlFor="repo">Or open a public GitHub project</label>
            <input id="repo" value={repo} onChange={(e) => setRepo(e.target.value)} placeholder="github.com/name/project" spellCheck="false" />
            <button className="btn" disabled={!!busy || !repo.trim()}>Open</button>
          </form>
          {busy && <p role="status" className="note">{busy}</p>}
          {error && <p role="alert" className="note bad">{error}</p>}
        </section>

        <section>
          <h2>Start with something that works</h2>
          <div className="tiles">
            {TEMPLATES.map((t) => (
              <button key={t.id} className="tile" disabled={!!busy} onClick={async () => open(await createProject(t.name, t.files, { last: t.open }))}>
                <b>{t.name}</b><span>{t.note}</span><ArrowRight size={17} aria-hidden="true" />
              </button>
            ))}
          </div>
        </section>

        {projects.length > 0 && (
          <section>
            <h2>Your projects</h2>
            <ul className="list">
              {projects.map((p) => (
                <li key={p.id}>
                  <a href={`#/edit/${p.id}`}><b>{p.name}</b><span>Changed {ago(p.changed)}</span></a>
                  {sure === p.id
                    ? <span className="row"><button className="btn bad" onClick={async () => { await deleteProject(p.id); setSure(null); refresh(); }}>Delete for good</button><button className="btn" onClick={() => setSure(null)}>Keep</button></span>
                    : <button className="icon" aria-label={`Delete ${p.name}`} onClick={() => setSure(p.id)}><Trash2 size={16} /></button>}
                </li>
              ))}
            </ul>
            <p className="quiet">These are saved in this browser only. Clearing its data removes them, so download a zip of anything you care about.</p>
          </section>
        )}
      </main>
    </div>
  );
}
