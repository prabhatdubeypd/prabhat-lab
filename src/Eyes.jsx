// Pip as a small drawing whose eyes follow the mouse or the finger. It costs almost nothing, so it also moves on weak phones.
import { useEffect, useId, useRef } from "react";
import { COLOURS, EYES } from "./components/pip/content.ts";
import { FIRST, safe } from "./look.js";
import { useSaved } from "./tools/data.js";

const all = new Set(); let x = 0, y = 0, frame = 0, calm = 0;
const put = (el, a, b) => { el.style.setProperty("--gx", a.toFixed(2)); el.style.setProperty("--gy", b.toFixed(2)); };
const draw = () => { frame = 0; const l = [...all].map((el) => [el, el.getBoundingClientRect()]); for (const [el, r] of l) { if (!r.width) continue; const dx = x - r.left - r.width / 2, dy = y - r.top - r.height / 2, far = Math.hypot(dx, dy) || 1, k = Math.min(1, far / Math.max(90, r.width * 1.6)); put(el, (dx / far) * k, (dy / far) * k); } };
const move = (e) => { x = e.clientX; y = e.clientY; if (!frame) frame = requestAnimationFrame(draw); clearTimeout(calm); calm = setTimeout(() => all.forEach((el) => put(el, 0, 0)), 6000); };
function watch(el) {
  if (!all.size) for (const n of ["pointermove", "pointerdown"]) addEventListener(n, move, { passive: true }); all.add(el);
  return () => { all.delete(el); if (!all.size) for (const n of ["pointermove", "pointerdown"]) removeEventListener(n, move); };
}

const BODY = ["M32 11C46 11 56 21 56 34C56 46 48 51.500 32 51.500S8 46 8 34C8 21 18 11 32 11Z", "M32 19C48 19 58 26 58 37C58 47 48 51.500 32 51.500S6 47 6 37C6 26 16 19 32 19Z", "M20 12H44C52 12 55 16 55 23V41C55 48 52 51.500 44 51.500H20C12 51.500 9 48 9 41V23C9 16 12 12 20 12Z", "M32 7C37 7 41 16 48 25C56 36 53 51.500 32 51.500S8 36 16 25C23 16 27 7 32 7Z"];
const INK = "#1b2408", TOP = [11, 19, 12, 8];
/** What Pip wears. 0, 0 is the top of the head. */
const Wear = ({ n, top, eye }) => (n === 2 ? <g fill="none" stroke={INK} strokeWidth="1.7"><circle cx="23.500" cy={eye} r="6.600" fill="#ffffff55" /><circle cx="40.500" cy={eye} r="6.600" fill="#ffffff55" /><path d={`M30.100 ${eye - 0.6}q1.900-1.600 3.800 0`} /></g> : n ? <g transform={`translate(32 ${top})`}>{n === 1 ? <><path d="M-13 3C-13-7-6-10 0-10S13-7 13 3Z" fill="#e5533c" /><path d="M-2 3H22C22 0 17-1.500 12-1.500H-2Z" fill="#b93a26" /><circle cy="-10" r="1.600" fill="#b93a26" /></> : n === 3 ? <g transform="translate(11 0) rotate(18)"><path d="M0 0L-9-5V6ZM0 0L9-5V6Z" fill="#ee6fa0" /><circle r="2.600" fill="#b93a6c" /></g> : n === 4 ? <><path d="M-22 18C-24-9 24-9 22 18" fill="none" stroke={INK} strokeWidth="3" /><rect x="-26" y="13" width="7" height="13" rx="3.500" fill="#5b7bff" /><rect x="19" y="13" width="7" height="13" rx="3.500" fill="#5b7bff" /></> : n === 5 ? <path d="M-12 3L-14-9L-6-3L0-12L6-3L14-9L12 3Z" fill="#ffc93c" stroke="#b98500" strokeWidth="1" strokeLinejoin="round" /> : <><path d="M-9 3L0-17L9 3Z" fill="#7a5cff" /><path d="M-6-3.500L5-6M-3-10L3-11" stroke="#ffd75e" strokeWidth="1.800" /><circle cy="-17" r="2.600" fill="#ff7eb0" /></>}</g> : null);
/** Pip as a plain drawing: there at once, on every phone. */
export function Drawn({ look }) {
  const id = useId(), box = useRef(null), hex = COLOURS[look.colour].hex, e = EYES[look.eyes], at = [31, 37, 31, 36][look.shape], wear = <Wear n={look.wear} top={TOP[look.shape]} eye={at} />, eye = look.colour === 4 ? "#f5f0e6" : "#171b12"; useEffect(() => watch(box.current), []);
  return <svg viewBox="0 0 64 60" className="pal-svg" ref={box}><defs><linearGradient id={id} x1=".35" y1="0" x2=".6" y2="1"><stop offset=".4" stopColor={`color-mix(in srgb, ${hex}, #fff 45%)`} /><stop offset=".8" stopColor={hex} /><stop offset="1" stopColor={`color-mix(in srgb, ${hex}, #5a4a44 30%)`} /></linearGradient></defs><ellipse cx="32" cy="51.500" rx="23" ry="3.400" fill="#1b2408" opacity=".2" /><g className="lean"><path d={BODY[look.shape]} fill={`url(#${id})`} /><g className="gaze"><g className="lids">{[-1, 1].map((s) => <g key={s}><ellipse cx={32 + s * e.sep * 31} cy={at} rx={e.rx * 36 + 0.6} ry={e.ry * 36 + 0.6} fill={eye} /><circle cx={32 + s * e.sep * 31 - 1.2} cy={at - 1.5} r="1.1" fill="#fff" /></g>)}</g>{look.wear === 2 && wear}</g>{look.wear !== 2 && wear}</g></svg>;
}
/** The small Pip, in the look that was chosen. */
export function Pal({ className = "" }) { const [saved] = useSaved("pip", FIRST), look = safe(saved); return <span className={`pal ${className}`} aria-hidden="true"><Drawn look={look} /></span>; }
