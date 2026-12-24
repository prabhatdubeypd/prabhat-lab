import { useEffect, useRef, useState } from "react";
import { CalendarDays, Check, Clock, Plus } from "lucide-react";
import { dayOf, nice, plus, uid, useSaved } from "./tools/data.js";
import { toolOf } from "./tools/list.js";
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


export function Week({ now }) {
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


export function Focus({ now }) {
  const [focus] = useSaved("focus", NONE), day = dayOf(now), total = Array.from({ length: 7 }, (_, i) => focus[plus(day, -i)] || 0).reduce((a, b) => a + b, 0), n = useCount(total);
  return <a className="c time" href="#/t/study-timer"><span className="ico"><Clock size={19} /></span><span className="cap">Focused time<br />in 7 days</span><p>{n >= 60 ? <>{Math.floor(n / 60)}<em>h</em> {n % 60 > 0 && <>{Math.round(n % 60)}<em>m</em></>}</> : <>{n}<em>m</em></>}</p></a>;
}

export function Active({ now }) {
  const [uses] = useSaved("uses", NONE), [todo] = useSaved("todo", EMPTY), day = dayOf(now);
  const v = Array.from({ length: 7 }, (_, i) => { const d = plus(day, i - 6); return Object.values(uses[d] || {}).reduce((a, b) => a + b, 0) + todo.filter((x) => x.done === d).length; }), top = Math.max(4, ...v);
  const pts = v.map((n, i) => [(i / 6) * 260, 88 - (n / top) * 78]), d = pts.map(([x, y], i) => { if (!i) return `M${x} ${y}`; const [a, b] = pts[i - 1], c = a + (x - a) / 2; return `C${c} ${b} ${c} ${y} ${x} ${y}`; }).join(" ");
  return <section className="c act"><header><h2>Activity</h2><span>Last 7 days</span></header><b className="gain">{v[6]} today</b>
    <svg viewBox="0 0 260 96" preserveAspectRatio="none" role="img" aria-label={`Tools opened and tasks done each day: ${v.join(", ")}`}><defs><linearGradient id="wave" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#dfff4f" stopOpacity=".32" /><stop offset="100%" stopColor="#dfff4f" stopOpacity="0" /></linearGradient></defs><path d={`${d} L260 96 L0 96 Z`} fill="url(#wave)" /><path className="ln" pathLength="1" d={d} /></svg></section>;
}

