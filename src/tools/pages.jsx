import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { drawPage } from "./pdf.js";
import { said } from "./usepdf.js";
import { size } from "./use.js";

export const Name = ({ pdf, clear }) => <div className="row apart"><span><b>{pdf.name}</b> <span className="hush">{said(pdf.n)}, {size(pdf.size)}</span></span><button type="button" className="b" onClick={clear}><X size={16} />Another file</button></div>;

/** A page that is drawn when it comes into view. */
export function Page({ doc, n, width = 240, turn = 0, onView, style }) {
  const box = useRef(null), [ratio, setRatio] = useState(1.414), tell = useRef(onView);
  useEffect(() => { tell.current = onView; });
  useEffect(() => {
    const stop = new AbortController(), el = box.current;
    const io = new IntersectionObserver(async ([e]) => { if (!e.isIntersecting) return; io.disconnect(); try { const { canvas: c, view } = await drawPage(doc, n, width, { turn, signal: stop.signal }); if (stop.signal.aborted) return; setRatio(view.height / view.width); c.style.cssText = "width:100%;display:block"; el.replaceChildren(c); tell.current?.(view); } catch { /* it was replaced before it was ready */ } }, { rootMargin: "300px" });
    io.observe(el); return () => { stop.abort(); io.disconnect(); };
  }, [doc, n, width, turn]);
  return <div style={{ background: "#fff", borderRadius: 10, overflow: "hidden", aspectRatio: `1 / ${ratio}`, boxShadow: "0 0 0 1px var(--rule)", ...style }}><div ref={box} role="img" aria-label={`Page ${n}`} style={{ height: "100%" }}><span className="page-wait" /></div></div>;
}


/** One big page with buttons to turn the leaves. What is put inside lies on top of the page, in parts of 0 to 1. */
export function Leaf({ pdf, n, setN, onView, children, box, wide = 720, ...rest }) {
  return <>{pdf.n > 1 && <div className="row" style={{ justifyContent: "center" }}><button type="button" className="ib" aria-label="Page before" disabled={n < 2} onClick={() => setN(n - 1)}><ArrowLeft size={18} /></button><span>Page {n} of {pdf.n}</span><button type="button" className="ib" aria-label="Next page" disabled={n === pdf.n} onClick={() => setN(n + 1)}><ArrowRight size={18} /></button></div>}<div ref={box} style={{ position: "relative", width: "100%", maxWidth: wide, margin: "auto", overflow: "hidden" }} {...rest}><Page key={`${pdf.id}${n}`} doc={pdf.doc} n={n} width={1100} onView={onView} />{children}</div></>;
}
/** A box that can be moved, and pulled at its corners. at: { x, y, w, h } in parts of the page. */
export function Frame({ at, onChange, onPick, on = true, color = "#5b6e0b", fill = "transparent", label, children, least = 0.01 }) {
  const drag = useRef(null), clip = (v, a, b) => Math.min(b, Math.max(a, v)), start = (e) => { const k = e.currentTarget.dataset.k || ""; e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); onPick?.(); const r = e.currentTarget.closest("[data-frame-box]").parentElement.getBoundingClientRect(); drag.current = { k, at, x: e.clientX, y: e.clientY, r }; };
  const move = (e) => { const d = drag.current; if (!d) return; e.stopPropagation(); const dx = (e.clientX - d.x) / d.r.width, dy = (e.clientY - d.y) / d.r.height, a = d.at; if (!d.k) return onChange({ ...a, x: clip(a.x + dx, 0, 1 - a.w), y: clip(a.y + dy, 0, 1 - a.h) }); let x0 = a.x, y0 = a.y, x1 = a.x + a.w, y1 = a.y + a.h; if (d.k.includes("l")) x0 = clip(x0 + dx, 0, x1 - least); if (d.k.includes("r")) x1 = clip(x1 + dx, x0 + least, 1); if (d.k.includes("t")) y0 = clip(y0 + dy, 0, y1 - least); if (d.k.includes("b")) y1 = clip(y1 + dy, y0 + least, 1); onChange({ ...a, x: x0, y: y0, w: x1 - x0, h: y1 - y0 }); }, stop = () => { drag.current = null; };
  const keys = (e) => { const k = { ArrowLeft: [-0.005, 0], ArrowRight: [0.005, 0], ArrowUp: [0, -0.005], ArrowDown: [0, 0.005] }[e.key]; if (!k) return; e.preventDefault(); onChange(e.shiftKey ? { ...at, w: clip(at.w + k[0], least, 1 - at.x), h: clip(at.h + k[1], least, 1 - at.y) } : { ...at, x: clip(at.x + k[0], 0, 1 - at.w), y: clip(at.y + k[1], 0, 1 - at.h) }); };
  return <div data-frame-box="" role="button" tabIndex={0} aria-label={`${label}. Arrow keys move it, with Shift they change its size.`} onFocus={onPick} onKeyDown={keys} onPointerDown={start} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} style={{ position: "absolute", left: `${at.x * 100}%`, top: `${at.y * 100}%`, width: `${at.w * 100}%`, height: `${at.h * 100}%`, border: `2px solid ${color}`, background: fill, cursor: "move", touchAction: "none", boxSizing: "border-box" }}>{children}{on && ["tl", "tr", "bl", "br"].map((k) => <span key={k} data-k={k} aria-hidden="true" onPointerDown={start} onPointerMove={move} onPointerUp={stop} style={{ position: "absolute", width: 22, height: 22, borderRadius: 11, background: "#dfff4f", border: "3px solid #171b12", [k[0] === "t" ? "top" : "bottom"]: -11, [k[1] === "l" ? "left" : "right"]: -11, cursor: k === "tl" || k === "br" ? "nwse-resize" : "nesw-resize", touchAction: "none" }} />)}</div>;
}
