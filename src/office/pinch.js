import { useEffect, useRef } from "react";
const far = (e) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
/** Two fingers make what is in the box bigger or smaller. It is stretched while they move, and drawn sharp when they are lifted. */
export function usePinch(box, zoom, set) {
  const last = useRef({ zoom, set }); useEffect(() => { last.current = { zoom, set }; });
  useEffect(() => {
    const e = box.current; if (!e) return; let at = null;
    const down = (v) => { if (v.touches.length === 2) at = { d: far(v), z: last.current.zoom, k: 1 }; }, move = (v) => { if (v.touches.length !== 2 || !at) return; v.preventDefault(); at.k = far(v) / at.d; e.style.transform = `scale(${at.k})`; }, up = () => { if (!at) return; const a = at; at = null; e.style.transform = ""; if (Math.abs(a.k - 1) > 0.04) last.current.set(a.z * a.k); };
    e.addEventListener("touchstart", down, { passive: true }); e.addEventListener("touchmove", move, { passive: false }); e.addEventListener("touchend", up); e.addEventListener("touchcancel", up);
    return () => { e.removeEventListener("touchstart", down); e.removeEventListener("touchmove", move); e.removeEventListener("touchend", up); e.removeEventListener("touchcancel", up); };
  }, [box]);
}
