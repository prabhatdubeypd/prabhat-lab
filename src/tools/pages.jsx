import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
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

