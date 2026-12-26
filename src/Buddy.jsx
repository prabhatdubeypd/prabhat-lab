// Pip as a small helper on every page. It can be dragged to where it is not in the way, and stays there.
import { useRef, useState } from "react";
import { Pal } from "./Eyes.jsx";
import { useSaved } from "./tools/data.js";
import { askPip } from "./pipai/open.js";

const edge = (v, a, b) => Math.min(b, Math.max(a, v));
export default function Buddy() {
  const [on] = useSaved("set-buddy", false), [at, setAt] = useSaved("buddy-at", null), [drag, setDrag] = useState(null), from = useRef(null); if (!on) return null;
  const p = drag || at || { x: 0.96, y: 0.7 }, place = (e) => ({ x: edge((e.clientX - from.current.dx) / innerWidth, 0.02, 0.98), y: edge((e.clientY - from.current.dy) / innerHeight, 0.08, 0.92) });
  return <button type="button" className="buddy" aria-label="Ask Pip" data-drag={!!drag || undefined} style={{ left: `clamp(4px, calc(${p.x * 100}vw - 23px), calc(100vw - 50px))`, top: `calc(${p.y * 100}dvh - 23px)` }}
    onPointerDown={(e) => { const b = e.currentTarget.getBoundingClientRect(); from.current = { x: e.clientX, y: e.clientY, dx: e.clientX - b.left - 23, dy: e.clientY - b.top - 23, far: false }; e.currentTarget.setPointerCapture(e.pointerId); }}
    onPointerMove={(e) => { const f = from.current; if (!f) return; if (!f.far && Math.hypot(e.clientX - f.x, e.clientY - f.y) < 7) return; f.far = true; setDrag(place(e)); }}
    onPointerUp={(e) => { const f = from.current; if (f?.far) { setAt(place(e)); setDrag(null); } }} onPointerCancel={() => { from.current = null; setDrag(null); }}
    onClick={() => { if (!from.current?.far) askPip(); from.current = null; }}><Pal /></button>;
}
