import { Component, lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, AtSign, Droplet, Ellipsis, GraduationCap, ImagePlus, ListChecks, Palette, PanelsTopLeft, Settings2, Share2, ShieldCheck, SlidersHorizontal, Sparkle, Star, Type, UserRound, UsersRound, Wallet } from "lucide-react";
import { useFrame } from "./frame.js";
import { Sheet } from "./Bar.jsx";
import { back, typeInto, useUi } from "./ui.js";
import { used, useSaved } from "./tools/data.js";
import { TOOLS, toolOf } from "./tools/list.js";
import { say } from "./tools/use.js";
import { problem } from "./help.js";
import { ToolSkel } from "./Skel.jsx";
import After, { ShareTool } from "./After.jsx";
import About from "./About.jsx";
import FirstLook from "./FirstLook.jsx";
import { Before } from "./More.jsx";
import { Pal } from "./Eyes.jsx";
import { askPip } from "./pipai/open.js";
import "./pipai/chat.css";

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
function Open({ t, onUp }) { const [Part] = useState(() => t.load.here?.[t.C] || PARTS[t.id]); return <><Part /><Up id={t.id} on={onUp} /></>; }
/** Says that the tool stands: what belongs under it comes only then, so nothing jumps. */
function Up({ id, on }) { useEffect(() => { const t = setTimeout(() => on(id), 300); return () => clearTimeout(t); }, [id, on]); return null; }

/** A picture for every kind of option, so the bar is read at a glance. */
const ICONS = [[/^(words|text|details|your details|letter)/i, Type], [/^(style|look|design)/i, Palette], [/colour/i, Droplet], [/^(adjust|size)/i, SlidersHorizontal], [/^(files|photo)/i, ImagePlus], [/^more$/i, Settings2], [/^(personal|about|client|who)/i, UserRound], [/experience|work|job|earning|taken|money|budget|cost|pay/i, Wallet], [/education|study|exam/i, GraduationCap], [/skill|project|award/i, Sparkle], [/contact|phone|address|link/i, AtSign], [/item|list|line|days|plan|packing/i, ListChecks], [/famil/i, UsersRound]];
const iconOf = (n) => ICONS.find(([re]) => re.test(n))?.[1] || PanelsTopLeft;

/** The handle on the options panel: pull it, or tap it to switch between small and big. */
function Grab() {
  const at = useRef(null), home = (e) => e.currentTarget.parentElement, now = (el) => parseFloat(el.style.getPropertyValue("--ph")) || 300, set = (el, px) => el.style.setProperty("--panel", `${Math.round(Math.min(innerHeight * 0.74, Math.max(150, px)))}px`);
  const down = (e) => { at.current = { y: e.clientY, h: now(home(e)), far: 0 }; home(e).setAttribute("data-pull", ""); e.currentTarget.setPointerCapture(e.pointerId); };
  const drag = (e) => { const a = at.current; if (!a || Number.isNaN(a.y)) return; const d = a.y - e.clientY; a.far = Math.max(a.far, Math.abs(d)); if (a.far > 4) set(home(e), a.h + d); };
  const up = (e) => { home(e).removeAttribute("data-pull"); if (e.type === "pointercancel") at.current = null; else if (at.current) at.current.y = NaN; };
  const tap = (e) => { const pulled = at.current?.far > 4; at.current = null; if (!pulled) set(home(e), now(home(e)) > innerHeight * 0.55 ? innerHeight * 0.36 : innerHeight * 0.7); };
  return <button type="button" className="grab" aria-label="Make the options bigger or smaller" onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up} onClick={tap}><i aria-hidden="true" /></button>;
}

/** The button in the top corner of a phone has little room, so there it has a short name. */
const short = (html, ui) => (ui === "phone" ? html.replace("Save as PDF or print", "Save PDF").replace("Download PNG", "Save").replace(/>Download (?:the |my )?(\w)/, (_, a) => `>Save ${a.toLowerCase()}`) : html);

export default function Tool({ id }) {
  const ui = useUi(), box = useRef(null), { more, go, tabs, tab, setTab, on: framed } = useFrame(box, id, ui), [menu, setMenu] = useState(false);
  const t = toolOf(id), [stars, setStars] = useSaved("stars", EMPTY), [share, setShare] = useState(false), [stands, setStands] = useState(""), [turn, setTurn] = useState(0);
  // “Do another”: the tool starts empty again, and its settings are still there
  useEffect(() => { const on = () => { setTurn((n) => n + 1); box.current?.scrollTo({ top: 0, behavior: "smooth" }); }; addEventListener("lab-again", on); return () => removeEventListener("lab-again", on); }, []);
  useEffect(() => { if (!t) return; document.title = `${t.name} | Pip Lab`; used(t.id); const el = box.current; scrollTo(0, 0); el.scrollTo(0, 0); el.style.removeProperty("--panel"); el.removeAttribute("data-small"); return typeInto(el); }, [t]);
  const near = useMemo(() => (t ? TOOLS.filter((x) => x.group === t.group && x.id !== t.id).slice(0, 6) : []), [t]);
  if (!t) return <main className="tool"><div className="c pane"><h1>There is no tool here</h1><p>The link may be old.</p><div className="row"><a className="b deep" href="/tools/">See all tools</a></div></div></main>;
  const on = stars.includes(t.id);
  return <main className="tool" ref={box}><header>{ui ? <button type="button" className="ib round" aria-label="Back" onClick={() => back()}><ArrowLeft size={18} /></button> : <a className="ib round" href="/tools/" aria-label="All tools"><ArrowLeft size={18} /></a>}<span className="ic"><t.Icon size={24} /></span><div><h1>{t.name}</h1><p>{t.what}</p></div>
    <span className="grow" /><span className="safe"><ShieldCheck size={15} />Stays on your device</span>{ui && <button type="button" className="pip-in" aria-label="Ask Pip" title="Ask Pip" onClick={() => askPip()}><Pal /><span>Ask Pip</span></button>}<button type="button" className="star is-share" aria-label="Share this tool" onClick={() => setShare(true)}><Share2 size={18} /></button><button type="button" className="star" aria-pressed={on} aria-label={on ? "Remove from favourites" : "Add to favourites"} onClick={() => setStars((l) => (on ? l.filter((x) => x !== t.id) : [...l, t.id]))}><Star size={18} /></button>{ui && <button type="button" className="star" aria-label="More" onClick={() => setMenu(true)}><Ellipsis size={19} /></button>}{ui && go && (framed || ui === "desk") && <button type="button" className="b lime st-go" disabled={go.off} dangerouslySetInnerHTML={{ __html: short(go.text, ui) }} onClick={() => go.b.click()} />}</header>
    <Net key={`${t.id}${turn}`} name={t.name}><Suspense fallback={<Slow />}><Open t={t} onUp={setStands} /></Suspense></Net>
    {framed && tabs.length > 0 && <nav className="st-tabs st-auto" aria-label="Options">{tabs.map((n) => { const I = iconOf(n); return <button key={n} type="button" aria-pressed={n === tab} onClick={() => setTab(n)}><I size={20} /><span>{n}</span></button>; })}</nav>}
    {framed && <Grab key={`${t.id}-grab`} />}{!framed && ui && ui !== "desk" && <><div className="act-bar" data-on={!!(more || go)} aria-hidden={!(more || go)}>{more && <button type="button" className="b down" aria-label="More options" onClick={() => box.current.scrollBy({ top: innerHeight * 0.45, behavior: "smooth" })}><ArrowDown size={18} />{!go && "More options"}</button>}{go && <button type="button" className="b lime" dangerouslySetInnerHTML={{ __html: go.text }} onClick={() => go.b.click()} />}</div></>}
    {!ui && <After key={`${t.id}-after`} t={t} onShare={() => setShare(true)} />}{ui && <FirstLook key={`${t.id}-look`} id={t.id} />}{share && <ShareTool t={t} close={() => setShare(false)} />}
    {menu && <Sheet label={t.name} close={() => setMenu(false)}><p>{t.what}</p><div className="row"><button type="button" className="b lime" onClick={() => { setMenu(false); setShare(true); }}><Share2 size={16} />Share</button><button type="button" className="b" aria-pressed={on} onClick={() => setStars((l) => (on ? l.filter((x) => x !== t.id) : [...l, t.id]))}><Star size={16} />{on ? "Remove from favourites" : "Add to favourites"}</button><a className="b" href={problem(t.name)}>Report a problem</a></div><Before id={t.id} close={() => setMenu(false)} /><After t={t} onShare={() => { setMenu(false); setShare(true); }} /><nav className="near" aria-label="More tools">{near.map((x) => <a key={x.id} href={`/t/${x.id}/`} onClick={() => setMenu(false)}><x.Icon size={16} />{x.name}</a>)}</nav><About t={t} near={false} /></Sheet>}{stands === t.id && <About key={`${t.id}-about`} t={t} hidden={framed} />}</main>;
}
