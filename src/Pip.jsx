import { useEffect, useMemo, useRef, useState } from "react";
import { Send } from "lucide-react";
import { COLOURS, EYES, FINISHES, SHAPES } from "./components/pip/content.ts";
import { PipEngine } from "./components/pip/engine.ts";
import { Drawn } from "./Eyes.jsx";
import { FIRST, safe } from "./look.js";
import { get, useSaved } from "./tools/data.js";
import { rest, weak } from "./weak.js";
import "./components/pip/pip.css";

/** still: only the drawing, for places where Pip is a small extra. */
function usePip(look, still) {
  const root = useRef(null), canvas = useRef(null), engine = useRef(null), [asleep, setAsleep] = useState(false);
  useEffect(() => {
    if (weak || still) return; // the drawn Pip is enough there
    const el = canvas.current; let e = null, off = false;
    const t = setTimeout(() => rest(() => { if (off) return; e = new PipEngine(root.current, el, safe(get("pip", FIRST))); e.onSleep = setAsleep; engine.current = e; }), 500);
    return () => { off = true; clearTimeout(t); if (!e) return; e.destroy(); engine.current = null; el.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext(); };
  }, [still]);
  useEffect(() => { engine.current?.setLook(look); }, [look]);
  return { root, canvas, engine, asleep };
}
function Stage({ canvas, look }) {
  return <div className="pp-stage"><canvas ref={canvas} className="pp-gl" role="img" aria-label="Pip, a small round character whose eyes follow your pointer" /><div className="pp-flat" aria-hidden="true"><Drawn look={look} /></div><span className="pp-z" aria-hidden="true"><b>z</b><b>z</b><b>z</b></span></div>;
}

/** Pip on its own, in the look that was chosen. Its eyes follow the pointer over the whole page. */
export function PipFigure({ className = "" }) {
  const [saved] = useSaved("pip", FIRST), look = useMemo(() => safe(saved), [saved]), { root, canvas, asleep } = usePip(look, matchMedia("(pointer: coarse)").matches || innerWidth < 700);
  useEffect(() => {
    const el = root.current, pass = (e) => { if (!el.contains(e.target)) el.dispatchEvent(new PointerEvent("pointermove", { clientX: e.clientX, clientY: e.clientY })); };
    addEventListener("pointermove", pass, { passive: true }); return () => removeEventListener("pointermove", pass);
  }, [root]);
  return <span ref={root} className={`pip ${className}`} data-asleep={asleep}><Stage canvas={canvas} look={look} /></span>;
}

function Row({ label, items, value, set }) {
  return <div className="pp-row"><span className="pp-row-label">{label}</span>{items.map((x, i) => <button key={x.label} type="button" className="pp-chip" aria-pressed={value === i} aria-label={x.hex ? x.label : undefined} title={x.hex ? x.label : undefined} onClick={() => set(i)}>{x.hex ? <i style={{ background: x.hex }} /> : x.label}</button>)}</div>;
}

/** While someone types, Pip reads along. */
const read = (p, n) => { if (!p) return; p.gx.target = Math.min(0.5, n / 22 - 0.45); p.gy.target = -0.75; p.input(); };

/** The only question the Lab ever asks. */
export default function Welcome({ onName }) {
  const [saved, setLook] = useSaved("pip", FIRST), [name, setName] = useState(""), { root, canvas, engine, asleep } = usePip(saved);
  const type = (e) => { setName(e.target.value); read(engine.current, e.target.value.length); };
  const set = (k) => (i) => setLook((l) => ({ ...l, [k]: i }));
  return <main ref={root} className="pp hi" data-asleep={asleep}><h1 className="pp-title">Hi, I’m Pip.</h1><Stage canvas={canvas} look={safe(saved)} />
    <form onSubmit={(e) => { e.preventDefault(); onName(name.trim().slice(0, 40) || "friend"); }}><label htmlFor="who">What should I call you?</label>
      <div className="hi-line"><input id="who" autoFocus autoComplete="given-name" maxLength={40} placeholder="Your name" value={name} onChange={type} /><button className="go" aria-label="Go in"><Send size={20} /></button></div>
      <p aria-live="polite">{asleep ? "Shh. Pip is napping. Move to wake it." : <>No account needed. Your name stays on this device. <button type="button" className="as-link" onClick={() => onName("friend")}>Skip</button></>}</p></form>
    <div className="pp-ui" role="group" aria-label="Make your own Pip"><Row label="Shape" items={SHAPES} value={saved.shape} set={set("shape")} /><Row label="Eyes" items={EYES} value={saved.eyes} set={set("eyes")} /><Row label="Finish" items={FINISHES} value={saved.finish} set={set("finish")} /><Row label="Colour" items={COLOURS} value={saved.colour} set={set("colour")} /></div></main>;
}
