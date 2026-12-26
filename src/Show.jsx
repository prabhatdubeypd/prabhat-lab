// “Show me”: Pip walks through a tool and points at the real buttons, one after the other.
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { Pal } from "./Eyes.jsx";

const FIND = { file: ".put:not(.is-small), .put", panel: "[data-panel]:not([data-off]), .split > .pane:not(.live), .pane", tabs: ".st-tabs", live: "[data-live], .live, .board", go: ".st-go, .act-bar .lime, .save .b.lime, .b.lime, .b.deep" };
const seen = (box, s) => [...box.querySelectorAll(s)].find((x) => x.offsetParent && x.getBoundingClientRect().height > 8);
/** Which part of the page a sentence talks about. */
function spot(box, text, i, n) {
  const t = text.toLowerCase(), try_ = (...l) => { for (const k of l) { const e = seen(box, FIND[k]); if (e) return e; } return null; };
  if (/\b(drop|add|open|choose (?:a|your|one|the) (?:file|photo|pdf|video|picture)|upload|scan|take a photo)\b/.test(t) && seen(box, FIND.file)) return try_("file");
  if (/\b(save|download|copy|print|share|press|start|record|send)\b/.test(t) || i === n - 1) return try_("go", "live", "panel");
  if (/\b(see|look|check|preview|watch)\b/.test(t)) return try_("live", "panel"); return i === 0 ? try_("file", "panel") : try_("panel", "tabs", "live");
}
export default function ShowMe({ box, id, close }) {
  const [steps, setSteps] = useState(null), [at, setAt] = useState(0), [r, setR] = useState(null);
  useEffect(() => { let on = true; import("./about/words.js").then((m) => { if (on) setSteps(m.ABOUT[id]?.steps || []); }); return () => { on = false; }; }, [id]);
  useEffect(() => { if (!steps?.length) return; const el = spot(box.current, steps[at], at, steps.length); el?.scrollIntoView({ block: "nearest", behavior: "smooth" }); const put = () => { const b = el?.getBoundingClientRect(); setR(b ? { left: Math.max(4, b.left - 6), top: Math.max(4, b.top - 6), width: Math.min(innerWidth - 8, b.width + 12), height: Math.min(innerHeight - 8, b.height + 12) } : null); }, t = setTimeout(put, 60), t2 = setTimeout(put, 420); addEventListener("resize", put); return () => { clearTimeout(t); clearTimeout(t2); removeEventListener("resize", put); }; }, [steps, at, box]);
  useEffect(() => { const k = (e) => { if (e.key === "Escape") close(); }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [close]);
  if (!steps) return null; const low = r && r.top + r.height / 2 > innerHeight / 2, last = at + 1 >= steps.length;
  return <div className="showme" role="dialog" aria-label="How this tool works">{r && <i className="ring-s" style={r} aria-hidden="true" />}<section data-top={low || undefined}><span className="look1-pip"><Pal /></span><div><small>{steps.length ? `Step ${at + 1} of ${steps.length}` : "Pip"}</small><p key={at}>{steps[at] || "This tool explains itself. Just try it."}</p><div className="row">{at > 0 && <button type="button" className="b" onClick={() => setAt(at - 1)}>Back</button>}<button type="button" className="b lime" onClick={() => (last ? close() : setAt(at + 1))}>{last ? "Got it" : "Next"}</button></div></div><button type="button" className="ib" aria-label="Close" onClick={close}><X size={16} /></button></section></div>;
}
