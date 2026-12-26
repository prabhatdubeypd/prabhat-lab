import { useEffect } from "react";
import { ArrowLeft, ArrowRight, BookOpenCheck } from "lucide-react";
import Demo from "./Demo.jsx";
import { GUIDES, guideOf } from "./guides.js";
import { toolOf } from "./tools/list.js";

const Row = ([id, title, , line]) => <li key={id}><a className="t" href={`/how/${id}/`}><b>{title}</b><small>{line}</small></a><ArrowRight size={17} aria-hidden="true" /></li>;
/** Short guides, one for each real need. */
export default function Guides({ id }) {
  const g = guideOf(id), t = g && toolOf(g[2]), others = g ? GUIDES.filter((x) => x !== g && toolOf(x[2]).group === t.group).slice(0, 4) : [];
  useEffect(() => { document.title = `${g ? g[1] : "Guides"} | Pip Lab`; scrollTo(0, 0); }, [g]);
  if (!g) return <main className="tool"><header><span className="ic"><BookOpenCheck size={24} /></span><div><h1>Guides</h1><p>{id ? "That guide is not here. These are." : "Short answers for things people often need."}</p></div></header><div className="c pane"><ul className="rowsy">{GUIDES.map(Row)}</ul></div></main>;
  return <main className="tool"><header><a className="ib round" href="/how/" aria-label="All guides"><ArrowLeft size={18} /></a><span className="ic"><t.Icon size={24} /></span><div><h1>{g[1]}</h1><p>{g[3]}</p></div></header>
    <div className="c pane"><ol className="steps">{g[4].map((s) => <li key={s}>{s}</li>)}</ol><Demo key={t.id} id={t.id} name={t.name} /><div className="row"><a className="b lime" href={`/t/${t.id}/`} onPointerEnter={() => t.load().catch(() => {})}><t.Icon size={16} />Open {t.name}</a></div><p><b>Good to know.</b> {g[5]}</p><p className="hush">Free, no account, and your files stay on your device.</p></div>
    {others.length > 0 && <div className="c pane"><h2>More guides</h2><ul className="rowsy">{others.map(Row)}</ul></div>}</main>;
}
