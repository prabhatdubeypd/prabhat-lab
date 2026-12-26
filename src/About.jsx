import { useEffect, useState } from "react";
import Demo from "./Demo.jsx";
import { GROUPS, TOOLS } from "./tools/list.js";

/** What a tool is for, how it works and what people ask. It comes last, when the tool itself is ready. */
export default function About({ t, hidden, near = true }) {
  const [all, set] = useState(null), a = all?.[t.id];
  useEffect(() => { let on = true; const go = () => import("./about/words.js").then((m) => { if (on) set(m.ABOUT); }).catch(() => {}), n = window.requestIdleCallback ? requestIdleCallback(go, { timeout: 2500 }) : setTimeout(go, 600); return () => { on = false; (window.cancelIdleCallback || clearTimeout)(n); }; }, []);
  useEffect(() => { if (a) document.title = `${a.title} | Pip Lab`; }, [a]);
  if (!a) return null;
  return <section className="about" hidden={hidden}><h2>{a.title}</h2><p>{a.what}</p><h3>How it works</h3><Demo key={t.id} id={t.id} name={t.name} steps={a.steps} /><ol>{a.steps.map((s) => <li key={s}>{s}</li>)}</ol>
    <h3>Questions</h3>{a.asked.map(([q, r]) => <details key={q}><summary>{q}</summary><p>{r}</p></details>)}<details><summary>Is it free, and where do my files go?</summary><p>It is free, with no account and no watermark. The work happens in your own browser, so your files stay on your device.</p></details>
    {near && <><h3>More tools</h3><nav aria-label="More tools">{TOOLS.filter((x) => x.group === t.group && x.id !== t.id).slice(0, 12).map((x) => <a key={x.id} href={`/t/${x.id}/`}><x.Icon size={16} />{x.name}</a>)}</nav></>}</section>;
}

/** Every tool with a real link, under Pip's first question: a visitor sees what is here before typing a name. */
export function Everything() {
  return <section className="about is-every"><h2>75+ free tools in one place</h2><p>For PDFs, Word, Excel and PowerPoint, photos, video, study, money and code. No account, no watermark, and your files stay on your device.</p>
    {GROUPS.map(([id, name]) => <div key={id}><h3>{name}</h3><nav aria-label={name}>{TOOLS.filter((t) => t.group === id).map((t) => <a key={t.id} href={`/t/${t.id}/`} title={t.what}><t.Icon size={16} />{t.name}</a>)}</nav></div>)}</section>;
}
