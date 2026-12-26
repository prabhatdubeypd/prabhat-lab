import { useEffect, useState } from "react";
import { Mail, Sparkle } from "lucide-react";
import { mail } from "./help.js";
import { FIXED, IDEAS, NEWS } from "./news.js";
import { nice } from "./tools/data.js";
import { toolOf } from "./tools/list.js";

/** What was added, and a way to ask for the next thing. */
export default function News() {
  const [want, setWant] = useState([]);
  useEffect(() => { document.title = "What’s new | Pip Lab"; scrollTo(0, 0); }, []);
  return <main className="tool"><header><span className="ic"><Sparkle size={24} /></span><div><h1>What’s new</h1><p>Pip learns something almost every week. This is version {__VERSION__}.</p></div></header>
    {NEWS.map(([day, list]) => <div className="c pane" key={day}><h2>{nice(day, { day: "numeric", month: "long", year: "numeric" })}</h2><ul className="rowsy">{list.map(([a, b, id]) => <li key={a}><span className="t"><b>{a}</b><small>{b}</small></span>{toolOf(id) && <a className="b" href={`/t/${id}/`}>Open</a>}</li>)}</ul></div>)}
    <div className="c pane"><h2>What we fixed</h2>{FIXED.map(([when, l]) => <div key={when}><p className="hush">{when}</p><ul className="points">{l.map((x) => <li key={x}>{x}</li>)}</ul></div>)}</div>
    <div className="c pane"><h2>What should come next?</h2><p>Choose what you would use. It becomes a letter to us that you send yourself.</p><div className="opts" role="group" aria-label="Ideas">{IDEAS.map((x) => <button type="button" key={x} aria-pressed={want.includes(x)} onClick={() => setWant((l) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x]))}>{x}</button>)}</div><div className="row"><a className="b deep" href={mail("My vote for Pip Lab", `I would like:\n${want.map((x) => `- ${x}`).join("\n")}\n\nAnd also: `)}><Mail size={16} />{want.length ? `Send ${want.length === 1 ? "my vote" : `my ${want.length} votes`}` : "Write your own idea"}</a></div></div></main>;
}
