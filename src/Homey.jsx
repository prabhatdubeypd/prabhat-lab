// Pieces of the home page that change with the person: what is on today, what they do, and which cards they want.
import { useState } from "react";
import { Cake, CalendarClock, Check, Hourglass, Sprout, X } from "lucide-react";
import { Sheet } from "./Bar.jsx";
import { due, full, next } from "./more/dates.js";
import { SETS } from "./sets.js";
import { sets } from "./region.js";
import Demo from "./Demo.jsx";
import { DEMOS } from "./about/demos.js";
import { toolOf } from "./tools/list.js";
import { cardsOf, names } from "./homecards.js";
import { Order, Tick } from "./tools/kit.jsx";
import { between, dayOf, nice, useSaved } from "./tools/data.js";
import { clock, useNow } from "./tools/use.js";

const NONE = [], ZERO = {};
/* ---------- one card that is about today ---------- */
export function Live({ day }) {
  const [exams] = useSaved("exams", NONE), [days] = useSaved("birthdays", NONE), [habits] = useSaved("habits", NONE), [timer] = useSaved("timer", null), [trip] = useSaved("trip", null), [work] = useSaved("working", null), ms = useNow(1000);
  const l = [], hs = Array.isArray(habits) ? habits : [];
  if (timer?.end > ms) l.push(["study-timer", Hourglass, clock((timer.end - ms) / 1000), timer.kind === "work" ? "Focus is running" : "Break is running"]);
  if (work?.from || work?.start) l.push(["work-timer", Hourglass, "Counting", "Your work timer is on"]);
  for (const x of exams) { const n = between(day, x.day); if (n >= 0 && n <= 21) l.push(["exams", CalendarClock, n ? `${n} ${n === 1 ? "day" : "days"}` : "Today", x.name, n]); }
  for (const p of days) { const n = p.md ? between(day, next(p.md, day)) : 99; if (n <= 7) l.push(["birthdays", Cake, n ? (n === 1 ? "Tomorrow" : `In ${n} days`) : "Today", p.name, n]); }
  if (trip?.name && trip.from >= day && between(day, trip.from) <= 30) l.push(["trip", CalendarClock, `${between(day, trip.from)} days`, trip.name]);
  const open = hs.filter((h) => { try { return due(h, day) && !full(h, day); } catch { return false; } }); if (hs.length) l.push(["habits", Sprout, open.length ? `${open.length} left` : "All done", open[0]?.name || "Habits today"]);
  if (!l.length) return null;
  return <section className="c livec"><header><h2>Coming up</h2></header><div>{l.slice(0, 4).map(([id, I, big, small], i) => <a key={id + i} href={`/t/${id}/`}><I size={16} aria-hidden="true" /><b>{big}</b><small data-as-is>{small}</small></a>)}</div></section>;
}

/* ---------- what do you do? ---------- */
export function Role({ children }) {
  const [role, setRole] = useSaved("role", ""), [uses] = useSaved("uses", ZERO); if (role || Object.keys(uses).length > 4) return children;
  return <><section className="c rolec"><header><h2>What do you do?</h2><button type="button" className="ib" aria-label="Skip" onClick={() => setRole("none")}><X size={15} /></button></header><p className="hush">Your home page then starts with the right tools.</p><div className="chips">{sets(SETS).map(([v, n]) => <button type="button" key={v} onClick={() => setRole(v)}>{n}</button>)}</div></section>{children}</>;
}

/* ---------- build your own home ---------- */
export function HomeEdit({ close }) {
  const [saved, set] = useSaved("home", null), { order, off } = cardsOf(saved);
  return <Sheet label="Your home page" close={close}><p className="hush">Move the cards, and take away the ones you do not need.</p><Order items={order.map((id) => ({ id }))} label={(x) => names[x.id]} onRemove={false} onChange={(l) => set({ order: l.map((x) => x.id), off })} render={(x) => <Tick label={names[x.id]} value={!off.includes(x.id)} onChange={(v) => set({ order, off: v ? off.filter((k) => k !== x.id) : [...off, x.id] })} />} /><div className="row"><button type="button" className="b lime" onClick={close}><Check size={16} />Done</button>{saved && <button type="button" className="b" onClick={() => set(undefined)}>As it was</button>}</div></Sheet>;
}

/* ---------- another tool every day ---------- */
const DAILY = Object.keys(DEMOS).filter((id) => toolOf(id));
export function OneTool({ day }) {
  const t = DAILY.length ? toolOf(DAILY[(Math.abs(between("2026-01-01", day)) * 37) % DAILY.length]) : null; if (!t) return null;
  return <a className="c onec" href={`/t/${t.id}/`}><Demo id={t.id} small /><span><small>Tool of the day</small><b>{t.name}</b><i>{t.what}</i></span></a>;
}

/* ---------- a word a day ---------- */
const WORDS = "serene|calm and peaceful|The lake was serene at dawn.;brisk|quick and full of energy|We took a brisk walk.;candid|honest and direct|Thank you for your candid answer.;mend|to repair|She will mend the torn sleeve.;keen|very interested|He is keen to learn chess.;vivid|bright and clear|I have a vivid memory of that day.;humble|not proud|She stayed humble after winning.;thrive|to grow very well|Plants thrive in this light.;grasp|to understand fully|It took a day to grasp the idea.;subtle|small and hard to notice|There is a subtle change in color.;hasty|too quick|A hasty choice can cost you later.;sturdy|strong and solid|Buy a sturdy bag for travel.;linger|to stay a little longer|The smell of coffee lingers.;frugal|careful with money|A frugal week helped us save.;astute|quick to see what matters|That was an astute question.;tidy|neat and in order|Keep a tidy desk.;resolve|to find an answer to a problem|They resolved it over tea.;gist|the main point|I got the gist of the talk.;ample|more than enough|There is ample time.;novel|new and different|What a novel idea!;prudent|careful about the future|It is prudent to keep a copy.;swift|very fast|We got a swift reply.;blunt|direct, sometimes too direct|Sorry to be blunt.;mellow|soft and relaxed|The music was mellow.;yearn|to want something very much|He yearned to go home.;abundant|there is a lot of it|Mangoes are abundant in May.;crisp|fresh and firm|The air was crisp.;dwell|to keep thinking about|Do not dwell on mistakes.;eager|wanting to start|The kids were eager to help.;fickle|changing often|The weather is fickle here.;genial|friendly and cheerful|Our host was genial.;hinder|to make something harder|Noise hinders my work.;immense|extremely big|It was an immense help.;jovial|happy and full of jokes|He was in a jovial mood.;knack|a natural skill|She has a knack for numbers.;lucid|easy to understand|The book is lucid.;mundane|ordinary and dull|Turn mundane jobs into a game.;nimble|quick and light|Her fingers are nimble.;opt|to choose|I opted for the train.;plausible|likely to be true|That sounds plausible.;quaint|old and charming|We stayed in a quaint village.;robust|strong and healthy|We need a robust plan.;savor|to enjoy slowly|Savor every bite.;tedious|long and boring|Copying data is tedious.;uplift|to make happier|Good news uplifts everyone.;vast|very wide|The desert is vast.;wary|careful of danger|Be wary of odd links.;zeal|great energy for something|She works with zeal.;adept|very good at something|He is adept at repairs.;bolster|to support|Facts bolster your case.;concise|short and clear|Keep the email concise.;diligent|hard-working and careful|A diligent student reads ahead.;endure|to last through something hard|Good friendships endure.;feasible|possible to do|Is it feasible by Friday?;gratitude|the feeling of being thankful|She wrote a note of gratitude.;hone|to make a skill better|Practice hones your craft.;inquisitive|always asking questions|The cat is inquisitive.;jot|to write quickly|Jot down the number.;keepsake|a small thing kept to remember|This coin is a keepsake.;leisure|free time|Read it at your leisure.".split(";").map((x) => x.split("|"));
export function Word({ day = dayOf() }) {
  const w = WORDS[Math.abs(between("2026-01-01", day)) % WORDS.length], [kept, setKept] = useSaved("wordbook", NONE), [learnt] = useSaved("wordquiz", ""), [quiz, setQuiz] = useSaved("wordtry", ZERO), has = kept.some((x) => x.w === w[0]);
  const old = kept.find((x) => between(x.day, day) >= 3 && quiz[x.w] !== day), others = WORDS.filter((x) => x[0] !== old?.w), pick = old ? [old.m, others[(old.w.length * 7) % others.length][1], others[(old.w.length * 13 + 5) % others.length][1]].sort() : [];
  const [said, say] = useState("");
  return <section className="c wordc" data-learnt={learnt || undefined}><header><h2>Word of the day</h2><small>{nice(day, { day: "numeric", month: "short" })}</small></header><p data-as-is><b>{w[0]}</b> {w[1]}</p><p className="hush" data-as-is>{w[2]}</p>
    {old ? <div className="stack"><p className="hush">You kept <b>{old.w}</b>. What does it mean?</p><div className="chips">{pick.map((m) => <button type="button" key={m} onClick={() => { const ok = m === old.m; say(ok ? `Right. “${old.w}” stays with you.` : `Not quite: ${old.m}.`); setQuiz({ ...quiz, [old.w]: day }); }}>{m}</button>)}</div></div> : <button type="button" className="as-link" disabled={has} onClick={() => setKept([{ w: w[0], m: w[1], day }, ...kept].slice(0, 300))}>{has ? "Kept. Pip will ask you in a few days." : "Keep this word"}</button>}{said && <p role="status" className="hush">{said}</p>}</section>;
}
