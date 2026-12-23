import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, CalendarDays, Check, Clock, Plus, Search, Send, Star } from "lucide-react";
import Install from "./Install.jsx";
import { answer, greeting, today } from "./tools/ask.js";
import { dayOf, nice, plus, uid, useSaved } from "./tools/data.js";
import { GROUPS, findTools, toolOf } from "./tools/list.js";
import { useNow } from "./tools/use.js";
import { SETS } from "./sets.js";
const MANY = "75+"; // chosen by the owner, and still true

// Pip is drawn in 3D: it comes after the page can be used
const PipFigure = lazy(() => import("./Pip.jsx").then((m) => ({ default: m.PipFigure })));
const NONE = {}, EMPTY = [];

function useCount(target) {
  const [v, set] = useState(target), from = useRef(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { from.current = target; const f = requestAnimationFrame(() => set(target)); return () => cancelAnimationFrame(f); }
    const a = from.current, t0 = performance.now(); let f = 0;
    const tick = (t) => { const p = Math.min(1, (t - t0) / 900), e = p === 1 ? 1 : 1 - 2 ** (-10 * p); from.current = a + (target - a) * e; set(from.current); if (p < 1) f = requestAnimationFrame(tick); };
    f = requestAnimationFrame(tick); return () => cancelAnimationFrame(f);
  }, [target]);
  return Math.round(v);
}

function Hello({ now, name, onName }) {
  const [todo] = useSaved("todo", EMPTY), [q, setQ] = useState(""), [said, setSaid] = useState(null);
  const day = dayOf(now), mine = todo.filter((x) => (x.day && x.day <= day && !x.done) || x.done === day), done = mine.filter((x) => x.done).length, p = mine.length ? (done / mine.length) * 100 : 0, shown = useCount(p);
  const ask = (e) => { e.preventDefault(); const a = answer(q); if (!a) return; if (a.name) onName(a.name.slice(0, 40)); setSaid({ ...a, q }); setQ(""); };
  const tool = said?.go && toolOf(said.go);
  return <section className="c hello"><h1>{greeting(now, name)}</h1>
    <div className="talk" aria-live="polite">{said ? <p key={said.q}><em>{said.q}</em>{said.say} {tool && <a href={`#/t/${tool.id}`}>Open {tool.name}</a>}</p> : <p>{today(now)}</p>}</div>
    <div className="prog"><span className="track"><i style={{ width: `${p}%` }} /></span><span className="under">{mine.length ? `${done} of ${mine.length} done today` : "No tasks for today yet"}<b>{shown}%</b></span></div>
    <form className="ask" onSubmit={ask}><input aria-label="Ask me anything" placeholder="Ask me: 18% of 4500, time in Dubai…" value={q} onChange={(e) => setQ(e.target.value)} enterKeyHint="send" /><button className="go" aria-label="Ask"><Send size={19} /></button></form></section>;
}

function Week({ now }) {
  const day = dayOf(now), [on, setOn] = useState(null), [text, setText] = useState("");
  const [todo, setTodo] = useSaved("todo", EMPTY), [exams] = useSaved("exams", EMPTY), [posts] = useSaved("posts", EMPTY), [table] = useSaved("timetable", EMPTY);
  const at = on && on >= day ? on : day, days = Array.from({ length: 7 }, (_, i) => plus(day, i));
  const things = (d) => { const w = (new Date(`${d}T12:00`).getDay() + 6) % 7; return [
    ...exams.filter((x) => x.day === d).map((x) => ({ id: x.id, text: x.name, kind: "Exam", go: "exams" })),
    ...todo.filter((x) => (x.day === d || (d === day && x.day && x.day < d && !x.done))).map((x) => ({ id: x.id, text: x.text, kind: x.day < d ? "Late" : "Task", task: x })),
    ...posts.filter((x) => x.day === d).map((x) => ({ id: x.id, text: x.text || "Post", kind: x.where || "Post", go: "calendar" })),
    ...table.filter((x) => x.day === w).sort((a, b) => a.from.localeCompare(b.from)).map((x) => ({ id: x.id, text: x.name, kind: x.from, go: "timetable" }))]; };
  const list = things(at), left = list.filter((x) => !x.task?.done).length;
  const add = (e) => { e.preventDefault(); const t = text.trim(); if (!t) return; setTodo((l) => [...l, { id: uid(), text: t.slice(0, 200), day: at, done: "" }]); setText(""); };
  return <section className="c week"><header><h2>Your week</h2><a className="chip" href="#/t/todo"><CalendarDays size={14} />{nice(at, { month: "long" })}</a></header>
    <div className="dates" role="group" aria-label="Choose a day">{days.map((d, i) => { const n = things(d).filter((x) => !x.task?.done).length; return <button type="button" key={d} aria-pressed={d === at} aria-label={`${nice(d, { weekday: "long", day: "numeric", month: "long" })}, ${n} to do`} style={{ "--i": i }} onClick={() => setOn(d)}><b>{Number(d.slice(8))}</b><i>{nice(d, { weekday: "short" })}</i><u data-n={Math.min(n, 3)} /></button>; })}</div>
    <p className="sub"><b>{left ? `${left} ${left === 1 ? "thing" : "things"}` : "Nothing"}</b> {at === day ? "for today" : `for ${nice(at, { weekday: "long" })}`}</p>
    <ul className="things">{list.slice(0, 4).map((x) => <li key={x.kind + x.id} data-done={!!x.task?.done}>{x.task ? <button type="button" className="dot" aria-label={x.task.done ? `Mark ${x.text} as not done` : `Mark ${x.text} as done`} onClick={() => setTodo((l) => l.map((y) => (y.id === x.id ? { ...y, done: y.done ? "" : day } : y)))}>{x.task.done && <Check size={13} />}</button> : <a className="dot is-link" href={`#/t/${x.go}`} aria-label={`Open ${toolOf(x.go).name}`} />}<span>{x.text}</span><em>{x.kind}</em></li>)}
      {list.length > 4 && <li><a href="#/t/todo">{list.length - 4} more</a></li>}</ul>
    <form className="quick" onSubmit={add}><input aria-label={`Add a task for ${nice(at, { weekday: "long" })}`} placeholder={`Add something for ${at === day ? "today" : nice(at, { weekday: "long" })}`} value={text} onChange={(e) => setText(e.target.value)} /><button aria-label="Add"><Plus size={18} /></button></form></section>;
}

const TRY = ["compress-pdf", "qr", "exact-size"];
function Road({ now }) {
  const [uses] = useSaved("uses", NONE), day = dayOf(now), axis = [-4, -3, -2, -1, 0].map((n) => plus(day, n));
  const seen = {}; axis.forEach((d, i) => { for (const [id, n] of Object.entries(uses[d] || {})) { const s = (seen[id] ??= { id, a: i, b: i, n: 0 }); s.b = i; s.n += n; } });
  const list = Object.values(seen).filter((s) => toolOf(s.id)).sort((x, y) => y.b - x.b || y.n - x.n).slice(0, 3), top = [...list].sort((x, y) => y.n - x.n)[0]?.id;
  const rows = [...list, ...TRY.filter((id) => !seen[id]).map((id, i) => ({ id, a: i, b: i + 1, n: 0 }))].slice(0, 3);
  return <section className="c road"><header><h2>Your week in tools</h2><a className="pill" href="#/tools">{`All ${MANY} tools`}</a></header>
    <div className="rows"><span className="hatch" aria-hidden="true" /><span className="nowline" aria-hidden="true"><i /></span>
      {rows.map((r, i) => { const t = toolOf(r.id), w = Math.max(46, (r.b - r.a + 1) * 20), s = Math.min(r.a * 20, 100 - w); return <div className="r" key={r.id}><a href={`#/t/${r.id}`} className={r.id === top || (!top && !i) ? "is-lime" : ""} style={{ "--s": `${s}%`, "--w": `${w}%`, "--i": i }} onPointerEnter={() => t.load().catch(() => {})}><b>{t.name}</b><em>{r.n ? `${r.n}×` : "Try it"}</em><u><t.Icon size={16} /></u></a></div>; })}</div>
    <div className="axis" aria-hidden="true">{axis.map((d, i) => <span key={d} data-on={i === 4}>{nice(d, { weekday: "short", day: "numeric" })}</span>)}</div></section>;
}

function Focus({ now }) {
  const [focus] = useSaved("focus", NONE), day = dayOf(now), total = Array.from({ length: 7 }, (_, i) => focus[plus(day, -i)] || 0).reduce((a, b) => a + b, 0), n = useCount(total);
  return <a className="c time" href="#/t/study-timer"><span className="ico"><Clock size={19} /></span><span className="cap">Focused time<br />in 7 days</span><p>{n >= 60 ? <>{Math.floor(n / 60)}<em>h</em> {n % 60 > 0 && <>{Math.round(n % 60)}<em>m</em></>}</> : <>{n}<em>m</em></>}</p></a>;
}

function Active({ now }) {
  const [uses] = useSaved("uses", NONE), [todo] = useSaved("todo", EMPTY), day = dayOf(now);
  const v = Array.from({ length: 7 }, (_, i) => { const d = plus(day, i - 6); return Object.values(uses[d] || {}).reduce((a, b) => a + b, 0) + todo.filter((x) => x.done === d).length; }), top = Math.max(4, ...v);
  const pts = v.map((n, i) => [(i / 6) * 260, 88 - (n / top) * 78]), d = pts.map(([x, y], i) => { if (!i) return `M${x} ${y}`; const [a, b] = pts[i - 1], c = a + (x - a) / 2; return `C${c} ${b} ${c} ${y} ${x} ${y}`; }).join(" ");
  return <section className="c act"><header><h2>Activity</h2><span>Last 7 days</span></header><b className="gain">{v[6]} today</b>
    <svg viewBox="0 0 260 96" preserveAspectRatio="none" role="img" aria-label={`Tools opened and tasks done each day: ${v.join(", ")}`}><defs><linearGradient id="wave" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#dfff4f" stopOpacity=".32" /><stop offset="100%" stopColor="#dfff4f" stopOpacity="0" /></linearGradient></defs><path d={`${d} L260 96 L0 96 Z`} fill="url(#wave)" /><path className="ln" pathLength="1" d={d} /></svg></section>;
}

export function Directory({ full }) {
  const [q, setQ] = useState(""), [group, setGroup] = useSaved("group", ""), [stars, setStars] = useSaved("stars", EMPTY);
  const list = useMemo(() => { const l = findTools(q, q.trim() || group === "stars" || group.startsWith("set-") ? "" : group), set = !q.trim() && SETS.find((s) => `set-${s[0]}` === group); if (set) return set[2].map(toolOf).filter(Boolean); return group === "stars" && !q.trim() ? l.filter((t) => stars.includes(t.id)) : l; }, [q, group, stars]);
  const flip = (id) => setStars((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  const tabs = [["", "All"], ...(stars.length || group === "stars" ? [["stars", "Favourites"]] : []), ...GROUPS];
  const sections = !q.trim() && !group ? GROUPS.map(([g, n]) => [n, list.filter((t) => t.group === g)]) : [["", list]];
  return <section className={`dir ${full ? "is-full" : ""}`}>{full ? <h1>{`${MANY} free tools`}</h1> : <h2 className="big">{`${MANY} free tools`}</h2>}
    <p className="lead">Your files are never uploaded, and what you save stays on your own device.</p>
    <div className="seek"><Search size={19} aria-hidden="true" /><input aria-label="Search the tools" placeholder="Search: pdf, resume, gst, reels…" value={q} spellCheck="false" onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && list[0]) location.hash = `#/t/${list[0].id}`; }} /></div>
    <div className="tabs2" role="group" aria-label="Show tools for">{tabs.map(([v, n]) => <button type="button" key={v} aria-pressed={!q.trim() && group === v} onClick={() => { setQ(""); setGroup(v); }}>{n}</button>)}</div>
    <div className="tabs2 is-sets" role="group" aria-label="Tools for one job"><span>For</span>{SETS.map(([v, n]) => <button type="button" key={v} aria-pressed={!q.trim() && group === `set-${v}`} onClick={() => { setQ(""); setGroup((g) => (g === `set-${v}` ? "" : `set-${v}`)); }}>{n}</button>)}</div>
    {sections.map(([n, l]) => l.length > 0 && <div key={n || "all"} className="grp">{n && <h3>{n}</h3>}<ul className="cards">{l.map((t) => <li key={t.id}><a href={`#/t/${t.id}`} onPointerEnter={() => t.load().catch(() => {})} onFocus={() => t.load().catch(() => {})}><span className="ic"><t.Icon size={20} /></span><b>{t.name}</b><span className="w">{t.what}</span></a><button type="button" className="star" aria-pressed={stars.includes(t.id)} aria-label={`${stars.includes(t.id) ? "Remove" : "Add"} ${t.name} ${stars.includes(t.id) ? "from" : "to"} favourites`} onClick={() => flip(t.id)}><Star size={16} /></button></li>)}</ul></div>)}
    {!list.length && <p className="none">{group === "stars" && !q.trim() ? "No favourites yet. Press the star on a tool." : `Nothing matches “${q}”. Try one word, like “pdf” or “photo”.`}</p>}</section>;
}

export default function Desk({ name, onName }) {
  const ms = useNow(20000), now = new Date(ms), day = dayOf(now);
  useEffect(() => { document.title = "Pip Lab"; }, []);
  // names first: the date tile reads "Tue, January"
  return <main className="desk"><div className="bento"><Hello now={now} name={name} onName={onName} /><Week now={now} /><Road now={now} />
    <section className="c date"><b>{Number(day.slice(8))}</b><span><i>{nice(day, { weekday: "long" })},</i> {nice(day, { month: "long" })}</span><time>{now.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}</time></section>
    <Focus now={now} /><Active now={now} />
    <a className="c code" href="#/build"><Suspense fallback={<span className="pip is-coming" />}><PipFigure className="in-tile" /></Suspense><span className="arrow"><ArrowUpRight size={18} /></span><b>Build a<br /><strong>website</strong><br />here</b></a></div>
    <Install strip />
    <Directory /></main>;
}
