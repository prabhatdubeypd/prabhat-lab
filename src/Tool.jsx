import { Component, lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, Share2, ShieldCheck, Star } from "lucide-react";
import { used, useSaved } from "./tools/data.js";
import { TOOLS, toolOf } from "./tools/list.js";
import { say } from "./tools/use.js";
import { problem } from "./help.js";
import { ToolSkel } from "./Skel.jsx";
import After, { ShareTool } from "./After.jsx";

const EMPTY = [];
const PARTS = Object.fromEntries(TOOLS.map((t) => [t.id, lazy(() => t.load().then((m) => ({ default: m[t.C] })))]));

/** One tool that breaks must not take the page with it. */
class Net extends Component {
  state = { e: null };
  static getDerivedStateFromError(e) { return { e }; }
  render() { const { e } = this.state; return e ? <div className="c pane"><h2>This tool stopped</h2><p className="oops">{say(e)}</p><div className="row"><button type="button" className="b deep" onClick={() => location.reload()}>Open it again</button><a className="b" href={problem(this.props.name, say(e))}>Tell us about it</a></div></div> : this.props.children; }
}

/** Grey shapes, and after a while the reason and a way out. */
function Slow() {
  const [long, set] = useState(false);
  useEffect(() => { const t = setTimeout(() => set(true), 6000); return () => clearTimeout(t); }, []);
  return <>{long && <div className="c pane slow" role="status"><p><b>Still opening.</b> {navigator.onLine ? "Your internet looks slow right now. It is only slow the first time." : "You are offline. This tool has to load once with internet."}</p><div className="row"><button type="button" className="b deep" onClick={() => location.reload()}>Try again</button></div></div>}<ToolSkel /></>;
}

/** Chosen once: swapping the part while it is open would lose what was typed. */
function Open({ t }) { const [Part] = useState(() => t.load.here?.[t.C] || PARTS[t.id]); return <Part />; }

/** On a phone the picture stays on screen while its options move under it, and a button says when more options are below. */
function useFits(box, id) {
  const [more, setMore] = useState(false);
  useEffect(() => {
    const el = box.current; if (!el) return; let f = 0;
    const look = () => { f = 0; const H = innerHeight, small = innerWidth <= 900;
      for (const l of el.querySelectorAll(".split > .live")) { const pin = small && H > 520 && l.offsetHeight <= H * 0.58 && l.parentElement.offsetHeight - l.offsetHeight > 120; if (("pin" in l.dataset) !== pin) l.toggleAttribute("data-pin", pin); }
      const last = [...el.querySelectorAll(".pane")].filter((p) => !p.matches(".live")).at(-1), end = last && last.querySelector("button, input, select, textarea") ? last.getBoundingClientRect().bottom : 0;
      setMore(small && end > H + 56); };
    const soon = () => { f ||= requestAnimationFrame(look); }, size = new ResizeObserver(soon), kids = new MutationObserver(soon);
    size.observe(el); kids.observe(el, { childList: true, subtree: true }); addEventListener("scroll", soon, { passive: true }); addEventListener("resize", soon); soon();
    return () => { cancelAnimationFrame(f); size.disconnect(); kids.disconnect(); removeEventListener("scroll", soon); removeEventListener("resize", soon); };
  }, [box, id]);
  return more;
}

export default function Tool({ id }) {
  const box = useRef(null), more = useFits(box, id);
  const t = toolOf(id), [stars, setStars] = useSaved("stars", EMPTY), [share, setShare] = useState(false), [turn, setTurn] = useState(0);
  // “Do another”: the tool starts empty again, and its settings are still there
  useEffect(() => { const on = () => { setTurn((n) => n + 1); scrollTo({ top: 0, behavior: "smooth" }); }; addEventListener("lab-again", on); return () => removeEventListener("lab-again", on); }, []);
  useEffect(() => { if (!t) return; document.title = `${t.name} | Pip Lab`; used(t.id); scrollTo(0, 0); }, [t]);
  const near = useMemo(() => (t ? TOOLS.filter((x) => x.group === t.group && x.id !== t.id).slice(0, 6) : []), [t]);
  if (!t) return <main className="tool"><div className="c pane"><h1>There is no tool here</h1><p>The link may be old.</p><div className="row"><a className="b deep" href="#/tools">See all tools</a></div></div></main>;
  const on = stars.includes(t.id);
  return <main className="tool" ref={box}><header><a className="ib round" href="#/tools" aria-label="All tools"><ArrowLeft size={18} /></a><span className="ic"><t.Icon size={24} /></span><div><h1>{t.name}</h1><p>{t.what}</p></div>
    <span className="grow" /><span className="safe"><ShieldCheck size={15} />Stays on your device</span><button type="button" className="star" aria-label="Share this tool" onClick={() => setShare(true)}><Share2 size={18} /></button><button type="button" className="star" aria-pressed={on} aria-label={on ? "Remove from favourites" : "Add to favourites"} onClick={() => setStars((l) => (on ? l.filter((x) => x !== t.id) : [...l, t.id]))}><Star size={18} /></button></header>
    <Net key={`${t.id}${turn}`} name={t.name}><Suspense fallback={<Slow />}><Open t={t} /></Suspense></Net>
    <button type="button" className="more" data-on={more} tabIndex={more ? 0 : -1} aria-hidden={!more} onClick={() => scrollBy({ top: innerHeight * 0.45, behavior: "smooth" })}>More options<ArrowDown size={16} /></button>
    <After key={`${t.id}-after`} t={t} onShare={() => setShare(true)} />{share && <ShareTool t={t} close={() => setShare(false)} />}
    <nav className="near" aria-label="More tools">{near.map((x) => <a key={x.id} href={`#/t/${x.id}`} onPointerEnter={() => x.load().catch(() => {})}><x.Icon size={16} />{x.name}</a>)}</nav></main>;
}
