// A few seconds of the tool at work: two or three real pictures of it, one after the other. Nothing is fetched before it is on screen.
import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { DEMOS } from "./about/demos.js";

const EACH = 1700;
export default function Demo({ id, name, steps, small }) {
  const n = DEMOS[id] || 0, box = useRef(null), [seen, setSeen] = useState(false), [at, setAt] = useState(0), [on, setOn] = useState(() => !matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => { const el = box.current; if (!el) return; const w = new IntersectionObserver((l) => setSeen(l.at(-1).isIntersecting), { rootMargin: "80px" }); w.observe(el); return () => w.disconnect(); }, [id]);
  useEffect(() => { if (!seen || !on || n < 2) return; const t = setInterval(() => { if (!document.hidden) setAt((k) => (k + 1) % n); }, EACH); return () => clearInterval(t); }, [seen, on, n]);
  if (!n) return null;
  const pics = <span className="demo-s">{(seen || at > 0) && Array.from({ length: n }, (_, i) => <img key={i} src={`/demo/${id}-${i + 1}.webp`} width={720} height={461} alt="" data-on={i === at} decoding="async" />)}</span>;
  if (small) return <span className="demo is-small" ref={box} aria-hidden="true">{pics}</span>;
  return <figure className="demo" ref={box} aria-label={`${name} at work, in pictures`}>{pics}{n > 1 && <button type="button" aria-label={on ? "Stop the pictures" : "Play the pictures"} onClick={() => setOn(!on)}>{on ? <Pause size={13} /> : <Play size={13} />}</button>}{steps?.[at] && <figcaption key={at}>{steps[at]}</figcaption>}</figure>;
}
