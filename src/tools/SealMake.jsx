import { useEffect, useRef } from "react";
import { Seg, Slide, Text, Tick, Tint } from "./kit.jsx";
import { FIRST, READY, seal } from "./seal.js";

export function SealView({ o }) { const c = useRef(null); useEffect(() => { const s = seal(o), e = c.current; e.width = s.width; e.height = s.height; e.getContext("2d").drawImage(s, 0, 0); }, [o]); return <canvas ref={c} className="seal" role="img" aria-label={`Stamp ${o.mid}`} />; }
/** The options of a rubber stamp. */
export default function SealMake({ o, set, small }) {
  const put = (k) => (v) => set({ ...FIRST, ...o, [k]: v });
  return <><div className="row chips" data-tab="Style">{READY.map(([n, x]) => <button type="button" className="b" key={n} aria-pressed={o.mid === x.mid} onClick={() => set({ ...FIRST, ...o, ...x })}>{n}</button>)}</div><Seg label="Shape" value={o.shape} onChange={put("shape")} options={[["round", "Round"], ["oval", "Oval"], ["box", "Box"]]} /><div className="cols tight"><Text label="In the middle" value={o.mid} maxLength={24} onChange={put("mid")} /><Text label="On top" value={o.top} maxLength={40} onChange={put("top")} /></div><Text label="Below" value={o.low} maxLength={40} onChange={put("low")} /><Tick label="Today’s date" value={o.day} onChange={put("day")} /><Tint label="Ink" value={o.color} onChange={put("color")} />{!small && <><Slide label="Worn ink" min={0} max={100} value={o.worn} show={(v) => `${v}%`} onChange={put("worn")} /><Slide label="Slant" min={-40} max={40} value={o.turn} show={(v) => `${v}°`} onChange={put("turn")} /></>}</>;
}
