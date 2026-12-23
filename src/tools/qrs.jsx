import { qrPath } from "./pay.js";
/** A QR code that stays sharp in print. */
export function QrMark({ text, size = 120, label = "QR code" }) { if (!text) return null; const [d, n] = qrPath(text); return <svg viewBox={`0 0 ${n} ${n}`} width={size} height={size} role="img" aria-label={label} shapeRendering="crispEdges"><rect width={n} height={n} fill="#fff" /><path d={d} fill="#111" /></svg>; }
