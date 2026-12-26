import { Area, CopyBtn } from "../tools/kit.jsx";
import { useSaved } from "../tools/data.js";
import { solveSteps } from "./steps.js";

const TRY = ["3x + 5 = 20", "x² − 5x + 6 = 0", "2x + y = 7\nx − y = 2", "12 + 3 × (8 − 2)² ÷ 4", "(x + 2)(x − 3)", "1/2 + 1/3"];
/** Every line of the working, with the reason beside it. */
export default function StepsTab() {
  const [q, setQ] = useSaved("calc-steps", "3x + 5 = 20"); let r = null, bad = ""; if (q.trim()) try { r = solveSteps(q); } catch (e) { bad = /^[A-Z“√(]/.test(e.message) && !/BigInt|undefined|null/.test(e.message) ? e.message : "This is not understood. Look at the examples below."; }
  return <><Area label="Your sum or equation" rows={2} value={q} onChange={setQ} spellCheck={false} hint="Two equations go on two lines." /><div className="ca-try">{TRY.map((t) => <button type="button" key={t} onClick={() => setQ(t)}>{t.replace("\n", ", ")}</button>)}</div>{bad && <p className="oops">{bad}</p>}{r && <><div className="ca-ans" role="status"><span>{r.kind}</span><b>{r.answer}</b></div><ol className="ca-work">{r.steps.map((s, i) => <li key={i} data-ok={s.ok || undefined}><b>{s.line}</b><span>{s.why}</span></li>)}</ol><CopyBtn text={`${r.steps.map((s) => `${s.line}    (${s.why})`).join("\n")}\n${r.answer}`} /></>}</>;
}
