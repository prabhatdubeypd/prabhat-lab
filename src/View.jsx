import { useEffect, useState } from "react";
import { Play, Pencil, Flag, X } from "lucide-react";
import { fingerprint, unpack } from "./core/share.js";
import { openRepo } from "./core/github.js";
import { createProject } from "./core/store.js";
import Preview from "./Preview.jsx";
import { MAIL, mail } from "./help.js";

/** Somebody else's project. Nothing runs before a click, and it runs under the strict rules. */
export default function View({ from }) {
  const { packed, repo } = from;
  const [got, setGot] = useState(null);
  const [error, setError] = useState("");
  const [running, setRunning] = useState(false);
  const [step, setStep] = useState("Opening…");
  useEffect(() => {
    let on = true;
    (async () => {
      const [mark, list] = await Promise.all([fingerprint(packed || repo.toLowerCase()), fetch("./blocked.json", { cache: "no-store" }).then((r) => r.json()).catch(() => [])]);
      if (on) setStep(mark.slice(0, 16));
      if (list.includes(mark.slice(0, 16))) throw new Error("This project was taken down.");
      const r = packed ? await unpack(packed) : await openRepo(repo);
      if (!Object.keys(r.files).length) throw new Error("This project is empty.");
      if (on) setGot(r);
    })().catch((e) => on && setError(e.message));
    return () => { on = false; };
  }, [packed, repo]);
  const remix = async () => { const p = await createProject(got.name, got.files, { guest: true }); location.hash = `#/edit/${p.id}`; };
  if (error) return <div className="view"><div className="gate"><h1>This cannot be opened</h1><p>{error}</p><a className="btn go" href="#/">Go to Pip Lab</a></div></div>;
  if (!got) return <p className="wait">Opening the project…</p>;
  if (!running) return (
    <div className="view"><div className="gate">
      <h1>{got.name}</h1>
      <p>Someone shared this project with you. It was not made or checked by Pip Lab. {repo && `The code is from github.com/${repo}.`}</p>
      <p className="quiet">It runs in a locked frame that cannot use the internet. Do not type passwords or personal details into it.</p>
      <div className="row"><button className="btn go" onClick={() => setRunning(true)}><Play size={16} />Run it</button><button className="btn" onClick={remix}><Pencil size={15} />Open a copy in the editor</button><a className="btn" href="#/"><X size={15} />Close</a></div>
    </div></div>
  );
  return (
    <div className="view">
      <div className="bar"><b className="cut">{got.name}</b><span className="quiet">Made by a visitor. Do not type passwords here.</span><span className="grow" />
        <a className="btn" href={mail(`Report a shared page: ${step}`, `Why should this page be removed?\n\n\nPage code: ${step}`)} title={`Report this page to ${MAIL}`}><Flag size={14} />Report {step.slice(0, 6)}</a>
        <button className="btn go" onClick={remix}><Pencil size={14} />Edit a copy</button>
        <button className="btn" onClick={() => setRunning(false)}><X size={15} />Close</button></div>
      <Preview id={`view-${step}`} files={got.files} policy="locked" bare full={Object.keys(got.files).length === 1 && /<meta name="generator" content="Pip Lab page">/.test(got.files["index.html"] || "")} />
    </div>
  );
}
