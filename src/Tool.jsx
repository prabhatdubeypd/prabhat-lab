import { Component, lazy, Suspense, useEffect, useMemo, useState } from "react";
import { ArrowLeft, ShieldCheck, Star } from "lucide-react";
import { used, useSaved } from "./tools/data.js";
import { TOOLS, toolOf } from "./tools/list.js";
import { say } from "./tools/use.js";
import { problem } from "./help.js";
import { ToolSkel } from "./Skel.jsx";

const EMPTY = [];
const PARTS = Object.fromEntries(TOOLS.map((t) => [t.id, lazy(() => t.load().then((m) => ({ default: m[t.C] })))]));

/** One tool that breaks must not take the page with it. */
class Net extends Component {
  state = { e: null };
  static getDerivedStateFromError(e) { return { e }; }
  render() { const { e } = this.state; return e ? <div className="c pane"><h2>This tool stopped</h2><p className="oops">{say(e)}</p><div className="row"><button type="button" className="b deep" onClick={() => location.reload()}>Open it again</button><a className="b" href={problem(this.props.name, say(e))}>Tell us about it</a></div></div> : this.props.children; }
}

/** Chosen once: swapping the part while it is open would lose what was typed. */
function Open({ t }) { const [Part] = useState(() => t.load.here?.[t.C] || PARTS[t.id]); return <Part />; }

export default function Tool({ id }) {
  const t = toolOf(id), [stars, setStars] = useSaved("stars", EMPTY);
  useEffect(() => { if (!t) return; document.title = `${t.name} | Pip Lab`; used(t.id); scrollTo(0, 0); }, [t]);
  const near = useMemo(() => (t ? TOOLS.filter((x) => x.group === t.group && x.id !== t.id).slice(0, 6) : []), [t]);
  if (!t) return <main className="tool"><div className="c pane"><h1>There is no tool here</h1><p>The link may be old.</p><div className="row"><a className="b deep" href="#/tools">See all tools</a></div></div></main>;
  const on = stars.includes(t.id);
  return <main className="tool"><header><a className="ib round" href="#/tools" aria-label="All tools"><ArrowLeft size={18} /></a><span className="ic"><t.Icon size={24} /></span><div><h1>{t.name}</h1><p>{t.what}</p></div>
    <span className="grow" /><span className="safe"><ShieldCheck size={15} />Stays on your device</span><button type="button" className="star" aria-pressed={on} aria-label={on ? "Remove from favourites" : "Add to favourites"} onClick={() => setStars((l) => (on ? l.filter((x) => x !== t.id) : [...l, t.id]))}><Star size={18} /></button></header>
    <Net key={t.id} name={t.name}><Suspense fallback={<ToolSkel />}><Open t={t} /></Suspense></Net>
    <nav className="near" aria-label="More tools">{near.map((x) => <a key={x.id} href={`#/t/${x.id}`} onPointerEnter={() => x.load().catch(() => {})}><x.Icon size={16} />{x.name}</a>)}</nav></main>;
}
