// Pip in the spreadsheet: say what should happen, and clean an untidy list.
import { useState } from "react";
import { Text, Tick } from "../tools/kit.jsx";
import { readSay, untidy } from "./sheetsay.js";

/** table() → the table around the chosen cell. act(what) does it. ask(text) → a formula */
export function SayBox({ table, act, ask, putIn, close, a1 }) {
  const [t, setT] = useState(""), [q] = useState(table), r = t.trim().length > 3 ? readSay(t, q) : null, f = !r && t.trim().length > 3 ? ask(t) : null, names = q ? q.v[0].map((c) => String(c?.v ?? "")).filter(Boolean) : [], nums = q ? q.v[0].map((c, x) => [String(c?.v ?? ""), q.v.slice(1).some((l) => typeof l[x]?.v === "number")]).filter(([n, k]) => n && k).map(([n]) => n) : [];
  const word = q && (() => { for (let x = 0; x < q.w; x++) { const l = q.v.slice(1).map((y) => y[x]).filter((c) => c && typeof c.v === "string" && c.v.trim()), u = new Set(l.map((c) => c.v)); if (l.length > 3 && u.size > 1 && u.size < l.length / 1.5 && u.size < 8) return [...u].at(-1); } return ""; })(), ideas = [word && `color every ${word.toLowerCase()} row red`, nums[0] && `sort by ${nums.at(-1)}, largest first`, nums[0] && `total of ${nums.at(-1)}`, "make a chart", "clean this list"].filter(Boolean);
  return <form className="stack of-fn" onSubmit={(e) => { e.preventDefault(); if (r && !r.oops) { close(); act(r, q); } else if (f?.f) { close(); putIn(f.f); } }}><Text label="Say what you want" value={t} onChange={setT} autoFocus placeholder={ideas[0]} />{q ? <div className="row chips">{ideas.map((x) => <button type="button" className="b" key={x} onClick={() => setT(x)}>{x}</button>)}</div> : <p className="oops">Tap on a cell inside your table first.</p>}{(r || f) && <p role="status" className={(r || f).oops ? "oops" : ""}>{(r || f).oops || (r || f).say}{f?.f && ` It goes in ${a1}.`}</p>}{names.length > 0 && !r && !f && <p className="hush">Your columns: {names.slice(0, 10).join(", ")}.</p>}<button type="submit" className="b lime" disabled={!(r && !r.oops) && !f?.f}>Do it</button></form>;
}
const WHAT = [["spaces", "cell", "with extra spaces"], ["nums", "number", "kept as words, so totals miss them"], ["dates", "date", "kept as words"], ["cases", "word", "with other capital letters than the rest"], ["empty", "empty row", ""], ["twice", "row", "there twice"]];
export function CleanBox({ table, go, close }) {
  const [q] = useState(table), [u] = useState(() => (q ? untidy(q) : null)), [off, setOff] = useState({}), l = u ? WHAT.filter(([k]) => u[k]) : [], on = l.filter(([k]) => !off[k]);
  if (!q) return <p className="hush of-fn">Tap on a cell inside your list first, then open this again.</p>;
  return <div className="stack of-fn">{l.length ? <><p>Pip looked at {q.h - (q.head ? 1 : 0)} rows and found:</p>{l.map(([k, one, say]) => <Tick key={k} label={`${u[k]} ${one}${u[k] === 1 ? "" : "s"} ${say}`} value={!off[k]} onChange={(v) => setOff({ ...off, [k]: !v })} />)}<button type="button" className="b lime" disabled={!on.length} onClick={() => { close(); go(q, u.fix(Object.fromEntries(on.map(([k]) => [k, true])))); }}>Clean it</button><p className="hush">Undo brings everything back.{u.dates > 0 && " Dates become like 05 Mar 2027. Look at them once: 03/04 can mean two days."}</p></> : <p role="status"><b>This list is tidy.</b> No doubles, extra spaces or odd dates.</p>}</div>;
}
