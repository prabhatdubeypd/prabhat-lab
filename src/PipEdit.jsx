// Change Pip at any time: the same choices as on the first visit. Every Pip on the page changes at once.
import { lazy, Suspense, useState } from "react";
import { Sheet } from "./Bar.jsx";
import { COLOURS, EYES, FINISHES, SHAPES } from "./components/pip/content.ts";
import { Drawn, Pal } from "./Eyes.jsx";
import { FIRST, safe, WEAR } from "./look.js";
import { madeAll } from "./tools/data.js";
import { useSaved } from "./tools/data.js";

const PipFigure = lazy(() => import("./Pip.jsx").then((m) => ({ default: m.PipFigure })));
const any = (n) => Math.floor(Math.random() * n);
const Pick = ({ label, k, items, look, set, face }) => <fieldset className="pf-row"><legend>{label}</legend><div style={{ "--n": items.length }}>{items.map((x, i) => <button type="button" key={x.label} aria-pressed={look[k] === i} onClick={() => set({ [k]: i })}>{face(i, x)}<small>{x.label}</small></button>)}</div></fieldset>;

export default function PipEdit({ close, name, onName }) {
  const [saved, save] = useSaved("pip", FIRST), look = safe(saved), was = name === "friend" ? "" : name || "", [typed, setTyped] = useState(was), [before] = useState(look), n = madeAll(), set = (d) => save((l) => ({ ...safe(l), ...d })), changed = Object.keys(before).some((k) => before[k] !== look[k]);
  const draw = (k) => (i) => <Drawn look={{ ...look, [k]: i }} />;
  const done = () => { if (typed.trim() !== was) onName(typed.trim().slice(0, 40)); close(); };
  return <Sheet label="Edit Pip" close={done} className="pipfix"><form className="stack" onSubmit={(e) => { e.preventDefault(); done(); }}>
    <div className="pf-stage">{look.wear ? <Pal className="pip" /> : <Suspense fallback={<Pal className="pip" />}><PipFigure /></Suspense>}</div>
    <label className="f"><span>What should Pip call you?</span><input value={typed} maxLength={40} placeholder="Your name" autoComplete="given-name" enterKeyHint="done" onChange={(e) => setTyped(e.target.value)} /></label>
    <Pick label="Shape" k="shape" items={SHAPES} look={look} set={set} face={draw("shape")} /><Pick label="Eyes" k="eyes" items={EYES} look={look} set={set} face={draw("eyes")} /><Pick label="Color" k="colour" items={COLOURS} look={look} set={set} face={draw("colour")} /><Pick label="Finish" k="finish" items={FINISHES} look={look} set={set} face={(i) => <i className={`pf-fin f-${i}`} style={{ "--c": COLOURS[look.colour].hex }} aria-hidden="true" />} />
    <fieldset className="pf-row"><legend>Wears</legend><div style={{ "--n": 4 }}>{WEAR.map((x, i) => <button type="button" key={x.label} aria-pressed={look.wear === i} disabled={n < x.from} onClick={() => set({ wear: i })}><Drawn look={{ ...look, wear: i }} /><small>{n < x.from ? `After ${x.from} files` : x.label}</small></button>)}</div></fieldset>
    <div className="row"><button type="submit" className="b lime">Done</button><button type="button" className="b" onClick={() => set({ shape: any(SHAPES.length), eyes: any(EYES.length), colour: any(COLOURS.length), finish: any(FINISHES.length) })}>Surprise me</button>{changed && <button type="button" className="b" onClick={() => set(before)}>Put it back</button>}</div></form></Sheet>;
}
