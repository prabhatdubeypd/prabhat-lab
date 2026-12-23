import { useEffect, useState } from "react";
import { Copy, Check, Globe } from "lucide-react";
import { MAX_LINK, pack, secretsIn } from "./core/share.js";
import { publicEnv } from "./core/env.js";
import { publish, slug } from "./core/publish.js";

function CopyButton({ text, copied, copy, children }) {
  const yes = copied === text;
  return <button type="button" className="btn" onClick={() => copy(text)}>{yes ? <Check size={15} /> : <Copy size={15} />}{yes ? "Copied" : children}</button>;
}

export default function Share({ project, files, onPublished }) {
  const [link, setLink] = useState(null);
  const [copied, setCopied] = useState("");
  const [name, setName] = useState(() => project.repo?.split("/")[1] || slug(project.name));
  const [token, setToken] = useState("");
  const [step, setStep] = useState("");
  const [withCode, setWithCode] = useState(!!project.code);
  const { give, held } = publicEnv(project.env, files);
  const values = Object.keys(give);
  const [error, setError] = useState("");
  const [done, setDone] = useState(project.site || "");
  const [secrets] = useState(() => secretsIn(files));
  useEffect(() => { let on = true; pack(project.name, files).then((p) => on && setLink(p.length > MAX_LINK ? "" : `${location.origin}${location.pathname}#/view/${p}`)); return () => { on = false; }; }, [project.name, files]);
  const copy = async (text) => { await navigator.clipboard.writeText(text); setCopied(text); };

  if (secrets.length) return <div className="share"><p role="alert" className="note bad">This project has secret keys in it. Anyone with the link could use them, so sharing is off until you take them out.</p><ul>{secrets.map((s) => <li key={s.path + s.what}>{s.path}: {s.what}</li>)}</ul></div>;

  const go = async (e) => {
    e.preventDefault(); setError(""); setStep("Starting…");
    try {
      const r = await publish({ token: token.trim(), name: slug(name), known: project.repo, source: files, env: give, withCode, onStep: setStep });
      await onPublished({ repo: r.id, site: r.url, code: withCode || !!project.code }); setDone(r.url); setToken("");
    } catch (x) { if (x.made) await onPublished({ repo: x.made }); setError(x.message === "Failed to fetch" ? "GitHub could not be reached. Check your connection." : x.message); }
    setStep("");
  };
  return <div className="share">
    <section>
      <h3>Send a link</h3>
      <p>The whole project is packed inside the link. It opens in a locked viewer, where it cannot use the internet or ask for passwords.</p>
      {link === null ? <p>Packing…</p> : link ? <CopyButton copied={copied} copy={copy} text={link}>Copy the link</CopyButton> : <p className="note">This project is too big for a link. Publish it below, or download the zip.</p>}
    </section>
    <section>
      <h3>Publish a real website</h3>
      <p>Send this one to a client: the whole site, with live data, at its own address. It goes to your own GitHub, free, and Pip Lab keeps no copy.</p>
      {done && <><p className="note">Your website is at <a href={done} target="_blank" rel="noopener noreferrer">{done}</a>. The first time takes a minute or two.</p><div className="row"><CopyButton copied={copied} copy={copy} text={done}>Copy the address</CopyButton>{project.code && <CopyButton copied={copied} copy={copy} text={`${location.origin}${location.pathname}#/gh/${project.repo}`}>Copy a link to the code in Pip Lab</CopyButton>}</div></>}
      <form onSubmit={go} autoComplete="off">
        <label htmlFor="site-name">Name</label>
        <input id="site-name" className="field" value={name} disabled={!!project.repo} onChange={(e) => setName(e.target.value)} spellCheck="false" />
        <label htmlFor="site-token">GitHub token</label>
        <input id="site-token" className="field" type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} />
        <p><a href="https://github.com/settings/tokens/new?scopes=public_repo&description=Pip%20Lab" target="_blank" rel="noopener noreferrer">Make a token on GitHub</a>, choose a short expiry and paste it here. It is sent only to GitHub and forgotten when you close this page.</p>
        {values.length > 0 && <p>Your site gets {values.join(", ")} so its data loads. Visitors can see {values.length === 1 ? "this value" : "these values"}, as on any website, so your database rules must protect private data.</p>}
        {held.length > 0 && <p className="note">Not published, because {held.length === 1 ? "it looks" : "they look"} private: {held.join(", ")}.</p>}
        <label className="tick"><input type="checkbox" checked={withCode} onChange={(e) => setWithCode(e.target.checked)} /> Put my project files on GitHub too, where everyone can see them</label>
        <button className="btn go" disabled={!!step || !token.trim()}><Globe size={15} />{project.repo ? "Publish again" : "Publish"}</button>
      </form>
      {step && <p role="status" className="note">{step}</p>}
      {error && <p role="alert" className="note bad">{error}</p>}
    </section>
  </div>;
}
