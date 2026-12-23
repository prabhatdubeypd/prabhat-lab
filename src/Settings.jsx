import { secretsIn } from "./core/share.js";
import { useState } from "react";

/** Values a project normally reads from .env. They live beside the project in this browser, never inside its files. */
export default function Settings({ names, env, onSave }) {
  const [error, setError] = useState("");
  const all = [...new Set([...names, ...Object.keys(env)])];
  const save = (e) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const next = Object.fromEntries(all.map((n) => [n, String(data.get(n) || "").trim().replace(/^(["'])(.*)\1$/, "$2")]));
    const bad = secretsIn({ x: Object.values(next).join("\n") });
    if (bad.length) return setError(`One of these is ${bad[0].what}. That must never be in a web page, because every visitor could read it. Use the public one.`);
    onSave(next);
  };
  if (!all.length) return <p>This project does not read any private settings.</p>;
  return <form onSubmit={save} autoComplete="off">
    <p className="quiet">These come from the .env file in your folder, or you can type them here. They are not put in links, zips or versions. A site you publish gets the public ones, so its data loads.</p>
    {all.map((n) => <div key={n}><label htmlFor={`s-${n}`}>{n}</label><input id={`s-${n}`} name={n} className="field" defaultValue={env[n] || ""} spellCheck="false" autoComplete="off" /></div>)}
    {error && <p role="alert" className="note bad">{error}</p>}
    <div className="row"><button className="btn go">Save and run</button></div>
  </form>;
}
