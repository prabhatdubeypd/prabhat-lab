import { Component, lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, Ellipsis, Share2, ShieldCheck, Star } from "lucide-react";
import { Sheet } from "./Bar.jsx";
import { back, typeInto, useUi } from "./ui.js";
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

const shown = (b) => b.offsetParent && !b.disabled && !b.closest(".put, .busy, .rowsy, .order, .oops, .cues, dialog, .act-bar");
/** The one button this tool is about right now: save if there is something to save, else the green one, else the dark one. */
const main = (el) => { const of = (s) => [...el.querySelectorAll(s)].filter(shown); return of(".save .b.lime, .board .b.lime")[0] || of(".pane .b.lime").at(-1) || of(".pane .b.deep").at(-1); };
/** Is there a real picture in it? A list with thumbnails or a form is not one. */
const pictured = (live) => [...live.querySelectorAll("canvas, img, video")].some((x) => x.offsetWidth >= 120 && !x.closest(".sheet, .order"));

/** Phone and tablet: the picture stays on screen, its options sit in a panel that can be pulled up, and the main button never scrolls away. */
function useFits(box, id, ui) {
  const [more, setMore] = useState(false), [go, setGo] = useState(null);
  useEffect(() => {
    const el = box.current; if (!el || ui === "" || ui === "desk") return; let f = 0;
    const look = () => { f = 0; const H = innerHeight, small = innerWidth <= 900, splits = el.querySelectorAll(".split");
      const s = splits[0], live = s?.querySelector(":scope > .live"), panel = live && [...s.children].find((x) => x !== live);
      const stage = ui === "phone" && H > 520 && splits.length === 1 && s.parentElement === el && s.children.length === 2 && !!live && pictured(live) && ![...el.children].some((x) => x !== s && x.matches(".pane, .split, .stack, .c"));
      if (el.hasAttribute("data-stage") !== stage) { el.toggleAttribute("data-stage", stage); if (stage) scrollTo(0, 0); }
      if (stage) { size.observe(panel); el.style.setProperty("--ph", `${panel.offsetHeight}px`); }
      for (const l of el.querySelectorAll(".split > .live")) { const pin = !stage && small && H > 520 && l.offsetHeight <= H * 0.58 && l.parentElement.offsetHeight - l.offsetHeight > 120; if (("pin" in l.dataset) !== pin) l.toggleAttribute("data-pin", pin); }
      const last = [...el.querySelectorAll(".pane")].filter((p) => !p.matches(".live")).at(-1), end = !stage && last && last.querySelector("button, input, select, textarea") ? last.getBoundingClientRect().bottom : 0;
      setMore(small && end > H + 56);
      const b = main(el), r = b?.getBoundingClientRect(), hold = stage && b?.closest(".live, .pane")?.getBoundingClientRect(), low = hold ? Math.min(hold.bottom, H) : H, gone = !!b && (r.bottom > low - 4 || r.top < Math.max(50, hold ? hold.top : 0)), text = gone ? b.innerHTML : "";
      setGo((o) => (gone ? (o?.b === b && o.text === text ? o : { b, text }) : null)); };
    const soon = () => { f ||= requestAnimationFrame(look); }, size = new ResizeObserver(soon), kids = new MutationObserver((l) => { if (l.some((m) => !m.target.closest?.(".act-bar"))) soon(); });
    size.observe(el); kids.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled"] }); addEventListener("scroll", soon, { passive: true, capture: true }); addEventListener("resize", soon); soon();
    return () => { cancelAnimationFrame(f); size.disconnect(); kids.disconnect(); removeEventListener("scroll", soon, { capture: true }); removeEventListener("resize", soon); el.removeAttribute("data-stage"); };
  }, [box, id, ui]);
  return [more, go];
}

/** The handle on the options panel: pull it, or tap it to switch between small and big. */
function Grab() {
  const at = useRef(null), home = (e) => e.currentTarget.parentElement, now = (el) => parseFloat(el.style.getPropertyValue("--ph")) || 300, set = (el, px) => el.style.setProperty("--panel", `${Math.round(Math.min(innerHeight * 0.74, Math.max(150, px)))}px`);
  const down = (e) => { at.current = { y: e.clientY, h: now(home(e)), far: 0 }; home(e).setAttribute("data-pull", ""); e.currentTarget.setPointerCapture(e.pointerId); };
  const drag = (e) => { const a = at.current; if (!a || Number.isNaN(a.y)) return; const d = a.y - e.clientY; a.far = Math.max(a.far, Math.abs(d)); if (a.far > 4) set(home(e), a.h + d); };
  const up = (e) => { home(e).removeAttribute("data-pull"); if (e.type === "pointercancel") at.current = null; else if (at.current) at.current.y = NaN; };
  const tap = (e) => { const pulled = at.current?.far > 4; at.current = null; if (!pulled) set(home(e), now(home(e)) > innerHeight * 0.55 ? innerHeight * 0.36 : innerHeight * 0.7); };
  return <button type="button" className="grab" aria-label="Make the options bigger or smaller" onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up} onClick={tap}><i aria-hidden="true" /></button>;
}

export default function Tool({ id }) {
  const ui = useUi(), box = useRef(null), [more, go] = useFits(box, id, ui), [menu, setMenu] = useState(false);
  const t = toolOf(id), [stars, setStars] = useSaved("stars", EMPTY), [share, setShare] = useState(false), [turn, setTurn] = useState(0);
  // “Do another”: the tool starts empty again, and its settings are still there
  useEffect(() => { const on = () => { setTurn((n) => n + 1); scrollTo({ top: 0, behavior: "smooth" }); }; addEventListener("lab-again", on); return () => removeEventListener("lab-again", on); }, []);
  useEffect(() => { if (!t) return; document.title = `${t.name} | Pip Lab`; used(t.id); scrollTo(0, 0); const el = box.current; el.style.removeProperty("--panel"); return typeInto(el); }, [t]);
  const near = useMemo(() => (t ? TOOLS.filter((x) => x.group === t.group && x.id !== t.id).slice(0, 6) : []), [t]);
  if (!t) return <main className="tool"><div className="c pane"><h1>There is no tool here</h1><p>The link may be old.</p><div className="row"><a className="b deep" href="#/tools">See all tools</a></div></div></main>;
  const on = stars.includes(t.id);
  return <main className="tool" ref={box}><header>{ui ? <button type="button" className="ib round" aria-label="Back" onClick={() => back()}><ArrowLeft size={18} /></button> : <a className="ib round" href="#/tools" aria-label="All tools"><ArrowLeft size={18} /></a>}<span className="ic"><t.Icon size={24} /></span><div><h1>{t.name}</h1><p>{t.what}</p></div>
    <span className="grow" /><span className="safe"><ShieldCheck size={15} />Stays on your device</span><button type="button" className="star is-share" aria-label="Share this tool" onClick={() => setShare(true)}><Share2 size={18} /></button><button type="button" className="star" aria-pressed={on} aria-label={on ? "Remove from favourites" : "Add to favourites"} onClick={() => setStars((l) => (on ? l.filter((x) => x !== t.id) : [...l, t.id]))}><Star size={18} /></button>{ui && <button type="button" className="star" aria-label="More" onClick={() => setMenu(true)}><Ellipsis size={19} /></button>}</header>
    <Net key={`${t.id}${turn}`} name={t.name}><Suspense fallback={<Slow />}><Open t={t} /></Suspense></Net>
    {(ui === "phone" || ui === "tablet") && <><Grab key={`${t.id}-grab`} /><div className="act-bar" data-on={!!(more || go)} aria-hidden={!(more || go)}>{more && <button type="button" className="b down" aria-label="More options" onClick={() => scrollBy({ top: innerHeight * 0.45, behavior: "smooth" })}><ArrowDown size={18} />{!go && "More options"}</button>}{go && <button type="button" className="b lime" dangerouslySetInnerHTML={{ __html: go.text }} onClick={() => go.b.click()} />}</div></>}
    {!ui && <After key={`${t.id}-after`} t={t} onShare={() => setShare(true)} />}{share && <ShareTool t={t} close={() => setShare(false)} />}
    {menu && <Sheet label={t.name} close={() => setMenu(false)}><p>{t.what}</p><div className="row"><button type="button" className="b lime" onClick={() => { setMenu(false); setShare(true); }}><Share2 size={16} />Share</button><a className="b" href={problem(t.name)}>Report a problem</a></div><After t={t} onShare={() => { setMenu(false); setShare(true); }} /><nav className="near" aria-label="More tools">{near.map((x) => <a key={x.id} href={`#/t/${x.id}`} onClick={() => setMenu(false)}><x.Icon size={16} />{x.name}</a>)}</nav></Sheet>}</main>;
}
