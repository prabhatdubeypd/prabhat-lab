import { Component, Fragment, lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpenCheck, Camera, Check, ChevronRight, ClipboardPaste, Coffee, CloudOff, Database, FileText, FolderHeart, Globe, House, Image, Keyboard, Languages, LayoutGrid, LifeBuoy, ListPlus, Mail, Mic, Moon, NotebookPen, Palette, Pencil, Plus, Scale, Search, ShieldCheck, Smartphone, Smile, Sparkle, Star, UserRound, WandSparkles, X } from "lucide-react";
import { Finder, Sheet, Tongue, YourData } from "./Bar.jsx";
import { Active, Focus, Week } from "./Desk.jsx";
import Install from "./Install.jsx";
import { askPip } from "./pipai/open.js";
import { apple } from "./install.js";
import { Cup } from "./Chai.jsx";
import { Pal } from "./Eyes.jsx";
import PipEdit from "./PipEdit.jsx";
import { useDark } from "./dark.js";
import { Keys, Looks, Month } from "./More.jsx";
import { near, sets } from "./region.js";
import { grant, wish } from "./wish.js";
import { mail, problem } from "./help.js";
import { LANGS, lang } from "./lang.js";
import { SETS } from "./sets.js";
import { ago } from "./core/ago.js";
import { greeting, today } from "./tools/ask.js";
import { dayOf, uid, useSaved, useTrouble } from "./tools/data.js";
import { hand, receive } from "./tools/inbox.js";
import { GROUPS, findTools, TOOLS, toolOf } from "./tools/list.js";
import { again, forget, useRecent } from "./tools/recent.js";
import { size, useNow } from "./tools/use.js";
import { Tick } from "./tools/kit.jsx";
import { back, handText, preview, sheet, useUi } from "./ui.js";
import { Beside, Tray } from "./Tabs.jsx";
import Folders from "./Folders.jsx";
import Calendar from "./Month2.jsx";
import { HomeEdit, Live, Role, OneTool, Word } from "./Homey.jsx";
import { cardsOf, toolsOf } from "./homecards.js";
import { fitNow, habit } from "./rhythm.js";
import { useOpen, useJobs } from "./kept.js";
import { safe } from "./look.js";
import { bigJob } from "./saying.js";

/* Pip Lab as an app: one menu at the thumb (or at the side of a tablet) and four short pages. A computer keeps its own page. */
const NONE = {}, EMPTY = [];
const Chat = lazy(() => import("./pipai/Chat.jsx"));
/** When the talk breaks, only the talk closes, never the page. */
class Calm extends Component { state = { bad: false }; static getDerivedStateFromError() { return { bad: true }; } render() { return this.state.bad ? <Sheet label="Pip stopped" close={this.props.close}><p>Pip stopped. Close this and ask again. Your work is still here.</p></Sheet> : this.props.children; } }
const PipFigure = lazy(() => import("./Pip.jsx").then((m) => ({ default: m.PipFigure })));
const FIRST = ["scanner", "compress-pdf", "edit-photo", "sign-pdf", "background", "images-to-pdf", "pdf-to-word"];
const warm = (t) => () => t.load().catch(() => {});

const Icon = ({ t }) => <span className="gi" data-g={t.group}><t.Icon size={21} strokeWidth={1.9} /></span>;
const Tile = ({ t }) => <a className="tl" href={`/t/${t.id}/`} onPointerDown={warm(t)}><Icon t={t} /><b>{t.name}</b></a>;
const Line = ({ t }) => <li><a className="ln-t" href={`/t/${t.id}/`} onPointerDown={warm(t)}><Icon t={t} /><span><b>{t.name}</b><small>{t.what}</small></span><ChevronRight size={17} aria-hidden="true" /></a></li>;
/** A row of the Me and Saved pages. */
function Item({ Icon: I, name, note, href, onClick, side, out }) {
  const inner = <><I size={19} strokeWidth={1.9} aria-hidden="true" /><span><b>{name}</b>{note && <small>{note}</small>}</span>{side || <ChevronRight size={17} aria-hidden="true" />}</>;
  return <li>{href ? <a className="it" href={href} {...(out && { target: "_blank", rel: "noopener noreferrer" })}>{inner}</a> : <button type="button" className="it" onClick={onClick}>{inner}</button>}</li>;
}

/* ---------- the menu, and the panels it opens ---------- */
const TABS = [["", "Home", House], ["tools", "Tools", LayoutGrid], null, ["saved", "Saved", FolderHeart], ["me", "Me", UserRound]];
export function Dock({ page, name, onName, hidden, tool }) {
  const [open, setOpen] = useState(""), trouble = useTrouble(), [dark, setDark] = useDark(), flip = useRef(null), close = () => setOpen("");
  useEffect(() => { flip.current = () => setDark(!dark); });
  useEffect(() => {
    const on = (e) => setOpen(e.detail), k = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); return setOpen("find"); }
      if (e.defaultPrevented || document.querySelector("dialog[open]")) return; const key = e.key.toLowerCase(), cmd = e.ctrlKey || e.metaKey, menu = !location.hash.startsWith("#/t/") && !location.hash.startsWith("#/edit");
      if (cmd && key === "s" && !e.shiftKey) { const b = document.querySelector(".tool .st-go, .tool .act-bar .lime"); if (b) { e.preventDefault(); if (!b.disabled) b.click(); } return; } if (cmd && key === "j") { e.preventDefault(); return setOpen("ask"); }
      if (cmd || e.altKey || e.target.closest?.("input, textarea, select, [contenteditable]")) return; if (e.key === "?") return setOpen("keys"); if (!menu) return;
      if (key === "/") { e.preventDefault(); setOpen("find"); } else if (key === "h") location.hash = "#/"; else if (key === "t") location.hash = "#/tools"; else if (key === "s") location.hash = "#/saved"; else if (key === "d") flip.current(); };
    // the small tap that apps give; iPhones do not offer it to websites
    const tap = (e) => { if (e.pointerType === "touch" && !preview && e.target.closest?.("button, a, [role=button]")) navigator.vibrate?.(7); };
    addEventListener("lab-sheet", on); addEventListener("keydown", k); addEventListener("click", tap);
    return () => { removeEventListener("lab-sheet", on); removeEventListener("keydown", k); removeEventListener("click", tap); };
  }, []);
  return <>{!hidden && <nav className="dock" aria-label="Main"><a className="dock-pip" href="#/" aria-label="Pip Lab, home" tabIndex={-1}><Pal /></a>{TABS.map((x) => { if (!x) return <button type="button" key="+" className="dock-plus" aria-label="Start something" onClick={() => setOpen("plus")}><Plus size={24} /></button>; const [id, n, I] = x; return <a key={id} href={`#/${id}`} aria-current={page === id ? "page" : undefined} onClick={() => { if (page === id) scrollTo({ top: 0, behavior: "smooth" }); }}><I size={21} strokeWidth={page === id ? 2.4 : 1.9} /><span>{n}</span></a>; })}</nav>}
    {trouble && <p role="alert" className="oops wide">{trouble}</p>}
    {open === "keys" && <Keys close={close} />}{open === "looks" && <Looks close={close} />}{open === "find" && <Finder close={close} ask />}{open === "tongue" && <Tongue close={close} />}{open === "data" && <YourData close={close} name={name} onName={onName} />}{open === "cup" && <Cup close={close} />}{open === "home" && <HomeEdit close={close} />}{open === "tray" && <Tray close={close} />}{open === "beside" && <Beside id={tool} close={close} />}{open === "pip" && <PipEdit close={close} name={name} onName={onName} />}{open === "plus" && <Begin close={close} />}{open === "ask" && <Calm close={close}><Suspense fallback={null}><Chat close={close} id={tool} onName={onName} /></Suspense></Calm>}</>;
}

const TEXTS = ["caption", "handwriting", "qr", "quote", "text-video", "teleprompter", "json", "compare"];
/** The + button: start with what you have, and the fitting tools come by themselves. */
function Begin({ close }) {
  const cam = useRef(null), pic = useRef(null), doc = useRef(null), [text, setText] = useState(null);
  const take = (e) => { const l = [...e.target.files]; e.target.value = ""; if (!l.length) return; receive(l); close(); location.hash = "#/open"; };
  const paste = async () => { setText(""); try { setText(await navigator.clipboard.readText()); } catch { /* not allowed: it can be pasted by hand */ } };
  const go = (to) => { close(); location.hash = to; };
  if (text !== null) return <Sheet label="Paste text" close={close}><label className="f"><span>Your text</span><textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste or type here" /></label>
    <div className="tls" data-off={!text.trim()}>{TEXTS.map(toolOf).filter(Boolean).map((t) => <a className="tl" key={t.id} href={`/t/${t.id}/`} onClick={() => { if (text.trim()) handText(text); close(); }}><Icon t={t} /><b>{t.name}</b></a>)}</div></Sheet>;
  return <Sheet label="Start with" close={close}><ul className="its is-start">
    <Item Icon={Camera} name="Camera" note="Take a photo of a paper or anything" onClick={() => cam.current.click()} /><Item Icon={Image} name="Photo or video" note="Edit, make smaller, change" onClick={() => pic.current.click()} /><Item Icon={FileText} name="PDF or file" note="Read, sign, join, make smaller" onClick={() => doc.current.click()} />
    <Item Icon={ClipboardPaste} name="Paste text" note="QR code, quote, handwriting" onClick={paste} /><Item Icon={ListPlus} name="New task" onClick={() => go("#/t/todo")} /><Item Icon={NotebookPen} name="New note" onClick={() => go("#/t/notes")} /></ul>
    <p className="hush safe-line"><ShieldCheck size={15} aria-hidden="true" /><span>Stays on your device</span></p>
    <input ref={cam} hidden type="file" accept="image/*" capture="environment" onChange={take} /><input ref={pic} hidden type="file" accept="image/*,video/*" multiple onChange={take} /><input ref={doc} hidden type="file" accept="application/pdf,.pdf,image/*,video/*,audio/*,application/json,.json" multiple onChange={take} /></Sheet>;
}

/** Pages that are not in the menu get a way back. */
export const Up = ({ title }) => <div className="up" data-title={title ? "" : undefined}><button type="button" className="ib round" aria-label="Back" onClick={() => back("#/")}><ArrowLeft size={18} /></button>{title && <b>{title}</b>}</div>;

/* ---------- Home ---------- */
/** Websites made here. The code for it is only fetched when this is on screen. */
function useProjects() {
  const [l, set] = useState(EMPTY);
  useEffect(() => { let on = true; import("./core/store.js").then((m) => m.listProjects()).then((x) => on && set(x), () => {}); return () => { on = false; }; }, []);
  return l;
}
function Today({ day }) {
  const [todo, setTodo] = useSaved("todo", EMPTY), [text, setText] = useState(""), list = todo.filter((x) => (x.day && x.day <= day && !x.done) || x.done === day).sort((a, b) => !!a.done - !!b.done);
  const add = (e) => { e.preventDefault(); const t = text.trim(); if (!t) return; setTodo((l) => [...l, { id: uid(), text: t.slice(0, 200), day, done: "" }]); setText(""); };
  return <section className="c todayc"><header><h2>Today</h2><a href="/t/todo/">See all</a></header>
    {list.length > 0 && <ul className="things">{list.slice(0, 4).map((x) => <li key={x.id} data-done={!!x.done}><button type="button" className="dot" aria-label={x.done ? `Mark ${x.text} as not done` : `Mark ${x.text} as done`} onClick={() => setTodo((l) => l.map((y) => (y.id === x.id ? { ...y, done: y.done ? "" : day } : y)))}>{x.done && <Check size={13} />}</button><span>{x.text}</span>{x.day < day && !x.done && <em>Late</em>}</li>)}</ul>}
    <form className="quick" onSubmit={add}><input aria-label="Add something for today" placeholder="Add something for today" value={text} onChange={(e) => setText(e.target.value)} enterKeyHint="done" /><button aria-label="Add"><Plus size={18} /></button></form></section>;
}
const TRY = ["Make a PDF smaller", "18% of 4500", "Time in New York", "What is due today?"];
/** Pip answers at once about every tool, sums, times and lists. The talk itself opens in its own panel, by typing or by voice. */
function AskPip() {
  const [q, setQ] = useState(""), [saved] = useSaved("pip", null);
  return <section className="c askc" aria-label="Ask Pip">{safe(saved).wear ? <Pal className="pip" /> : <Suspense fallback={<Pal className="pip" />}><PipFigure /></Suspense>}<button type="button" className="ib pf-open" aria-label="Edit Pip" title="Edit Pip" onClick={() => sheet("pip")}><Pencil size={16} /></button><div><h2>Ask Pip</h2><p>Type it or say it. Pip finds the tool, does sums and writes for you.</p></div>
    <form className="quick" onSubmit={(e) => { e.preventDefault(); askPip(q.trim()); setQ(""); }}><input aria-label="Ask Pip" placeholder="Ask me anything…" value={q} maxLength={300} onChange={(e) => setQ(e.target.value)} enterKeyHint="send" />{q.trim() ? <button aria-label="Ask"><ArrowRight size={18} /></button> : <button type="button" aria-label="Talk with Pip" title="Talk with Pip" onClick={() => askPip("", true)}><Mic size={18} /></button>}</form>
    <div className="chips" role="group" aria-label="Examples">{TRY.map((t) => <button type="button" key={t} onClick={() => askPip(t)}>{t}</button>)}</div></section>;
}
export function Start({ name }) {
  const ui = useUi(), ms = useNow(60000), now = new Date(ms), day = dayOf(now), [uses] = useSaved("uses", NONE), [, setGroup] = useSaved("group", ""), [, , old] = useRecent(), sites = useProjects(), [role] = useSaved("role", ""), [beats] = useSaved("rhythm", NONE), [home] = useSaved("home", null), { order, off } = cardsOf(home), kept = useOpen(), jobs = useJobs(), often = toolOf(habit(beats, now)), [again1] = useSaved("lastjob", null), redo = again1 && toolOf(again1.id);
  useEffect(() => { document.title = "Pip Lab"; }, []);
  const mine = useMemo(() => { const n = {}; for (const d of Object.values(uses)) for (const [id, k] of Object.entries(d || {})) n[id] = (n[id] || 0) + k; const at = new Date(ms), score = Object.fromEntries(Object.keys(n).map((id) => [id, fitNow(beats, id, n[id], at)])); return [...new Set([...Object.keys(n).sort((a, b) => score[b] - score[a]), ...toolsOf(role), ...FIRST])].map(toolOf).filter(Boolean).slice(0, 7); }, [uses, beats, role, ms]);
  const waiting = kept.map((k) => ({ at: Infinity, name: toolOf(k.id)?.name, note: jobs[k.id] ? (jobs[k.id].p ? `${Math.round(jobs[k.id].p * 100)}% done` : "Working…") : "Still open, as you left it", Icon: toolOf(k.id)?.Icon, href: `#/t/${k.id}` })).filter((x) => x.name).slice(-3).reverse();
  const goOn = [...waiting, ...(redo && !kept.some((k) => k.id === redo.id) ? [{ at: 9e15, name: `${redo.name} again`, note: "With the same settings", Icon: redo.Icon, href: `#/t/${redo.id}` }] : []), ...old.slice(0, 3).map((x) => ({ at: x.at, name: x.name, note: `${size(x.size)}, ${ago(x.at)}`, Icon: /pdf/.test(x.type) ? FileText : Image, go: () => { receive([again(x)]); location.hash = "#/open"; } })), ...sites.slice(0, 2).map((p) => ({ at: p.changed, name: p.name, note: `Changed ${ago(p.changed)}`, Icon: Globe, href: `#/edit/${p.id}` }))].sort((a, b) => (b.at === a.at ? 0 : b.at - a.at)).slice(0, 4);
  const cards = {
    ask: <AskPip />,
    find: <button type="button" className="find-b" onClick={() => sheet("find")}><Search size={18} aria-hidden="true" /><span>What do you need to do?</span></button>,
    quick: <Role><section className="c quickc">{often && <p className="hush often">You often use <a className="as-link" href={`/t/${often.id}/`}>{often.name}</a> on this day.</p>}<div className="tls">{mine.map((t) => <Tile key={t.id} t={t} />)}<a className="tl" href="/tools/" onClick={() => setGroup("")}><span className="gi is-all"><LayoutGrid size={21} strokeWidth={1.9} /></span><b>All tools</b></a></div></section></Role>,
    live: <Live day={day} />,
    goon: goOn.length > 0 && <section className="c goon"><header><h2>Continue</h2></header><ul className="its">{goOn.map((x) => <Item key={x.name + x.at} Icon={x.Icon} name={x.name} note={x.note} href={x.href} onClick={x.go} />)}</ul></section>,
    today: ui === "desk" ? <Week now={now} /> : <Today day={day} />,
    word: <Word day={day} />,
    one: <OneTool day={day} />,
    sets: <section className="forc"><h2>Made for</h2><div className="fors">{sets(SETS).map(([v, n, ids]) => <a key={v} href="/tools/" onClick={() => setGroup(`set-${v}`)}><span aria-hidden="true">{ids.slice(0, 3).map(toolOf).map((t) => <Icon key={t.id} t={t} />)}</span><b>{n}</b></a>)}</div></section>,
    site: <a className="c sitec" href="#/build"><Pal /><span><b>Build a website</b><small>With templates and a live preview</small></span><ArrowRight size={18} aria-hidden="true" /></a>,
  };
  return <main className="ap ap-home"><header className="hey"><div><h1>{greeting(now, name)}</h1><p>{today(now)}</p></div><a className="me-dot" href="#/me" aria-label="Me"><Pal /></a></header>
    {order.filter((k) => !off.includes(k)).map((k) => <Fragment key={k}>{cards[k]}</Fragment>)}
    <button type="button" className="as-link home-ed" onClick={() => sheet("home")}>Change this page</button>
    <Install strip /></main>;
}

/* ---------- Tools ---------- */
/** Every tool: small icons to look around, and lines with a short explanation as soon as somebody searches or picks a group. at: the tool that is open beside it. */
export function Shelf({ at }) {
  const [q, setQ] = useState(""), [group, setGroup] = useSaved("group", ""), [stars] = useSaved("stars", EMPTY), row = useRef(null), side = at !== undefined;
  useEffect(() => { if (!side) document.title = "All 75+ free online tools | Pip Lab"; }, [side]);
  const set = SETS.find((s) => `set-${s[0]}` === group), tabs = [["", "All"], ...(set ? [[group, set[1]]] : []), ...(stars.length || group === "stars" ? [["stars", "Favorites"]] : []), ...GROUPS], find = q.trim();
  const list = useMemo(() => (find ? findTools(find) : set ? set[2].map(toolOf).filter(Boolean) : group === "stars" ? TOOLS.filter((t) => stars.includes(t.id)) : near(findTools("", group))), [find, group, set, stars]);
  useEffect(() => { const b = row.current?.querySelector('[aria-pressed="true"]'); if (b) row.current.scrollTo({ left: b.offsetLeft - 60, behavior: "smooth" }); }, [group]);
  const seen = useRef(null); useEffect(() => { if (side) seen.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest" }); }, [side, at]);
  const body = side ? (find || group ? [["", list]] : GROUPS.map(([g, n]) => [n, list.filter((t) => t.group === g)])).map(([n, l]) => l.length > 0 && <div key={n || "x"}>{n && <h2>{n}</h2>}<ul>{l.map((t) => <li key={t.id}><a href={`/t/${t.id}/`} aria-current={t.id === at || undefined} onPointerDown={warm(t)}><Icon t={t} /><b>{t.name}</b></a></li>)}</ul></div>)
    : find || group ? <ul className="c lns">{list.map((t) => <Line key={t.id} t={t} />)}</ul>
      : GROUPS.map(([g, n]) => <section key={g} className="c shelf"><h2>{n}</h2><div className="tls">{list.filter((t) => t.group === g).map((t) => <Tile key={t.id} t={t} />)}{g === "dev" && <a className="tl" href="#/build"><span className="gi" data-g="dev"><Globe size={21} strokeWidth={1.9} /></span><b>Build a website</b></a>}</div></section>);
  const big = find && !side ? bigJob(find) : null, does = big || (find && !side ? wish(find) : null), doIt = () => { if (big) { big.go(); location.hash = "#/open"; return; } grant(does); location.hash = `#/t/${does.id}`; };
  const [uses] = useSaved("uses", NONE), last = useMemo(() => (side || find || group ? [] : [...new Set(Object.keys(uses).sort().reverse().flatMap((d) => Object.keys(uses[d] || {}).reverse()))].map(toolOf).filter(Boolean).slice(0, 4)), [uses, side, find, group]);
  const Box = side ? "aside" : "main";
  return <Box className={side ? "sidel" : "ap ap-tools"} ref={seen} aria-label={side ? "Tools" : undefined}><div className="ap-top">{!side && <h1>75+ free tools</h1>}
    <div className="find-b"><Search size={18} aria-hidden="true" /><input aria-label="Search the tools" placeholder={side ? "Find a tool" : "Search: pdf, resume, gst, reels…"} value={q} spellCheck="false" enterKeyHint="search" onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && does) doIt(); else if (e.key === "Enter" && list[0]) location.hash = `#/t/${list[0].id}`; }} />{q && <button type="button" className="ib" aria-label="Clear" onClick={() => setQ("")}><X size={16} /></button>}</div>
    <div className="chips" role="group" aria-label="Show tools for" ref={row}>{tabs.map(([v, n]) => <button type="button" key={v} aria-pressed={!find && group === v} onClick={() => { setQ(""); setGroup(v); if (!side) scrollTo(0, 0); }}>{n}</button>)}</div></div>
    {does && <button type="button" className="c wish" onClick={doIt}><WandSparkles size={19} aria-hidden="true" /><b>{does.say}</b><ArrowRight size={17} aria-hidden="true" /></button>}{last.length > 1 && <section className="c shelf"><h2>Used last</h2><div className="tls">{last.map((t) => <Tile key={t.id} t={t} />)}</div></section>}
    {body}{!list.length && <p className="c">{group === "stars" && !find ? "No favorites yet. Press the star on a tool." : `Nothing matches “${q}”. Try one word, like “pdf” or “photo”.`}</p>}</Box>;
}

/* ---------- Saved ---------- */
const LISTS = [["notes", "notes"], ["todo", "todo"], ["bills", "invoice"], ["khata", "khata"], ["exams", "exams"], ["attendance", "attendance"], ["decks", "flashcards"], ["timetable", "timetable"], ["posts", "calendar"], ["scripts", "teleprompter"], ["hashtags", "hashtags"], ["quotes", "quote"]];
function Kept({ k, id }) { const [v] = useSaved(k, EMPTY), t = toolOf(id), n = Array.isArray(v) ? v.length : 0; return n && t ? <Item Icon={t.Icon} name={t.name} href={`/t/${id}/`} side={<em>{n}</em>} /> : null; }
export function Saved() {
  const [stars] = useSaved("stars", EMPTY), [on, setOn, old] = useRecent(), sites = useProjects(), fav = stars.map(toolOf).filter(Boolean);
  useEffect(() => { document.title = "Saved | Pip Lab"; }, []);
  return <main className="ap"><h1>Saved</h1>
    <section className="c"><header><h2>Favorites</h2></header>{fav.length ? <div className="tls">{fav.map((t) => <Tile key={t.id} t={t} />)}</div> : <p className="hush none-yet"><Star size={16} aria-hidden="true" /><span>Press the star on a tool, and it waits for you here.</span></p>}</section>
    <Folders /><Calendar />
    <section className="c"><header><h2>Your lists</h2></header><ul className="its is-kept">{LISTS.map(([k, id]) => <Kept key={k} k={k} id={id} />)}<li className="nothing hush">Notes, tasks, invoices and more show up here when you save them.</li></ul></section>
    {sites.length > 0 && <section className="c"><header><h2>Websites</h2></header><ul className="its">{sites.slice(0, 8).map((p) => <Item key={p.id} Icon={Globe} name={p.name} note={`Changed ${ago(p.changed)}`} href={`#/edit/${p.id}`} />)}</ul></section>}
    <section className="c"><header><h2>Files from before</h2></header>{on && old.length > 0 && <ul className="its">{old.map((x) => <Item key={x.id} Icon={/pdf/.test(x.type) ? FileText : Image} name={x.name} note={`${size(x.size)}, ${ago(x.at)}`} onClick={() => { receive([again(x)]); hand([]); location.hash = "#/open"; }} />)}</ul>}
      <Tick label="Keep the last files I open" value={on} onChange={setOn} /><p className="hush">{on ? "Kept on this device only, at most 12. Turning it off deletes them." : "Off. Turn it on to open them again later."}</p>{on && old.length > 0 && <button type="button" className="b" onClick={() => forget()}>Remove all</button>}</section></main>;
}

/* ---------- Me ---------- */
export function Me({ name, onName }) {
  const ui = useUi(), [dark, setDark] = useDark(), [typed, setTyped] = useState(name === "friend" ? "" : name), ms = useNow(60000), now = new Date(ms), was = name === "friend" ? "" : name;
  useEffect(() => { document.title = "Me | Pip Lab"; }, []);
  return <main className="ap"><section className="c who"><button type="button" className="who-pip" aria-label="Edit Pip" onClick={() => sheet("pip")}><Pal /></button><form onSubmit={(e) => { e.preventDefault(); onName(typed.trim().slice(0, 40)); document.activeElement?.blur(); }}><label><span>Your name</span><input value={typed} maxLength={40} placeholder="What should I call you?" autoComplete="given-name" enterKeyHint="done" onChange={(e) => setTyped(e.target.value)} /></label>{typed.trim() !== was && <button className="b lime">Save</button>}</form></section>
    <div className="two"><Focus now={now} /><Active now={now} /></div>
    <Month /><Install />
    <section className="c"><ul className="its"><Item Icon={Smile} name="Edit Pip" note="Its shape, eyes, color and your name" onClick={() => sheet("pip")} /><Item Icon={LayoutGrid} name="Your home page" note="Choose and move the cards" onClick={() => sheet("home")} /><Item Icon={Languages} name="Language" onClick={() => sheet("tongue")} side={<em data-as-is>{LANGS.find((x) => x[0] === lang)[1]}</em>} /><li><label className="it"><Moon size={19} strokeWidth={1.9} aria-hidden="true" /><span><b>Dark colors</b></span><span className="ticks"><input type="checkbox" checked={dark} onChange={(e) => setDark(e.target.checked)} /></span></label></li><Item Icon={Palette} name="Look and sound" note="Color, secret looks, one hand, sound" onClick={() => sheet("looks")} /><Item Icon={CloudOff} name="Use without internet" note="Keep all tools on this device" href="#/offline" />{!apple && <Item Icon={Smartphone} name="Android app" note="Open files from WhatsApp with Pip Lab" href="#/app" />}<Item Icon={Database} name="Backup and saved data" note="Download it, or move to another device" onClick={() => sheet("data")} /></ul></section>
    <section className="c"><ul className="its"><Item Icon={BookOpenCheck} name="Guides" note="Short steps for common jobs" href="/how/" /><Item Icon={Sparkle} name="What’s new" href="#/new" />{ui === "desk" && <Item Icon={Keyboard} name="Keyboard shortcuts" note="Or press ? on any page" onClick={() => sheet("keys")} />}<Item Icon={Scale} name="Pip Lab and paid tools" note="An honest look" href="#/compare" /><Item Icon={ShieldCheck} name="Your files stay with you" note="They are never uploaded" href="#/privacy" /></ul></section>
    <section className="c"><ul className="its"><Item Icon={LifeBuoy} name="Report a problem" href={problem("Me")} /><Item Icon={Mail} name="Send a message" href={mail("Hello from Pip Lab")} /><Item Icon={Coffee} name="Buy Pip a chai" note="Every tool stays free either way" onClick={() => sheet("cup")} /></ul></section>
    <p className="by-line">Made by <a href="https://www.instagram.com/prabhatcreatives/" target="_blank" rel="noopener noreferrer">Prabhatcreatives</a><br />Version {__VERSION__}</p></main>;
}
