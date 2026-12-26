// Everything saved with a day on it, on one calendar.
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { next } from "./more/dates.js";
import { dayOf, nice, plus, useSaved } from "./tools/data.js";
import { place } from "./region.js";
import { toolOf } from "./tools/list.js";
import { size } from "./tools/use.js";

const NONE = [], ZERO = {};
export default function Calendar() {
  const [todo] = useSaved("todo", NONE), [exams] = useSaved("exams", NONE), [posts] = useSaved("posts", NONE), [bdays] = useSaved("birthdays", NONE), [bills] = useSaved("bills", NONE), [folders] = useSaved("folders", NONE), [made] = useSaved("made", ZERO), [work] = useSaved("worklog", NONE), today = dayOf(), [m, setM] = useState(today.slice(0, 7)), [on, setOn] = useState(today);
  const first = `${m}-01`, start = plus(first, -((new Date(`${first}T12:00`).getDay() + 6) % 7)), days = Array.from({ length: 42 }, (_, i) => plus(start, i)).filter((d, i, l) => i < 35 || l[35].startsWith(m)), all = {}, put = (d, id, text, kind) => { if (typeof d === "string" && /^\d{4}-\d\d-\d\d/.test(d)) (all[d.slice(0, 10)] ??= []).push({ id, text: String(text || kind).slice(0, 80), kind }); };
  todo.forEach((x) => put(x.done || x.day, "todo", x.text, x.done ? "Done" : "Task")); exams.forEach((x) => put(x.day, "exams", x.name, "Exam")); posts.forEach((x) => put(x.day, "calendar", x.text, "Post")); bdays.forEach((x) => { if (x.md) put(next(x.md, first), "birthdays", x.name, "Birthday"); });
  (Array.isArray(bills) ? bills : []).forEach((x) => { put(x.day || x.date, "invoice", x.to || x.client || x.no, "Bill"); if (x.due) put(x.due, "invoice", x.to || x.client || x.no, "Due"); }); folders.forEach((x) => x.due && put(x.due, "", x.name, "Project")); (Array.isArray(work) ? work : []).forEach((x) => put(x.day, "work-timer", x.what || x.client, "Work"));
  const go = (n) => { const [y, k] = m.split("-").map(Number), d = new Date(y, k - 1 + n, 1); setM(dayOf(d).slice(0, 7)); }, l = all[on] || [], f = made[on];
  return <section className="c calc"><header><h2>{nice(first, { month: "long", year: "numeric" })}</h2><span><button type="button" className="ib" aria-label="Month before" onClick={() => go(-1)}><ChevronLeft size={17} /></button><button type="button" className="ib" aria-label="Next month" onClick={() => go(1)}><ChevronRight size={17} /></button></span></header>
    <div className="cal-g">{days.slice(0, 7).map((d) => <i key={d} aria-hidden="true">{new Date(`${d}T12:00`).toLocaleDateString(place, { weekday: "narrow" })}</i>)}{days.map((d) => { const n = (all[d] || []).length; return <button type="button" key={d} aria-pressed={d === on} data-out={!d.startsWith(m) || undefined} data-now={d === today || undefined} aria-label={`${nice(d, { day: "numeric", month: "long" })}, ${n} saved`} onClick={() => setOn(d)}>{Number(d.slice(8))}<u data-n={Math.min(3, n)} data-made={!!made[d] || undefined} /></button>; })}</div>
    <h3>{nice(on, { weekday: "long", day: "numeric", month: "long" })}</h3>{l.length > 0 && <ul className="things">{l.map((x, i) => <li key={i} data-done={x.kind === "Done"}><a className="dot is-link" href={x.id ? `/t/${x.id}/` : "#/saved"} aria-label={`Open ${toolOf(x.id)?.name || "the project"}`} /><span data-as-is>{x.text}</span><em>{x.kind}</em></li>)}</ul>}{f && <p className="hush">{f.n} {f.n === 1 ? "file" : "files"} made, {size(f.b)}.</p>}{!l.length && !f && <p className="hush">Nothing on this day.</p>}</section>;
}
