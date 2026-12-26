// The first time a tool is opened, Pip shows in ten seconds how it works. Once for each tool, and it can be switched off.
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { get, put } from "./tools/data.js";
import { Pal } from "./Eyes.jsx";

const EACH = 3300, fresh = (id) => { if (get("set-look", "on") === "off" || document.querySelector("dialog[open]")) return false; return !Object.values(get("uses", {})).some((d) => d[id]); };
export default function FirstLook({ id }) {
  const [on, setOn] = useState(() => fresh(id)), [steps, setSteps] = useState(null), [at, setAt] = useState(0);
  useEffect(() => { if (!on) return; let live = true; const t = setTimeout(() => import("./about/words.js").then((m) => { const s = m.ABOUT[id]?.steps; if (live) { if (s?.length) setSteps(s); else setOn(false); } }).catch(() => {}), 900); return () => { live = false; clearTimeout(t); }; }, [on, id]);
  useEffect(() => { if (!steps || !on) return; const t = setTimeout(() => (at + 1 < steps.length ? setAt(at + 1) : setOn(false)), EACH); return () => clearTimeout(t); }, [steps, at, on]);
  // work has begun: the help steps out of the way
  useEffect(() => { if (!steps || !on) return; const go = (e) => { if (!e.target.closest?.(".look1")) setOn(false); }; addEventListener("pointerdown", go); addEventListener("keydown", go); return () => { removeEventListener("pointerdown", go); removeEventListener("keydown", go); }; }, [steps, on]);
  if (!on || !steps) return null;
  return <aside className="look1" role="status"><span className="look1-pip"><Pal /></span><p key={at}><small aria-label={`How it works, ${at + 1} of ${steps.length}`}>{at + 1}/{steps.length}</small> {steps[at]} <button type="button" className="as-link" aria-label="Do not show these tips again" onClick={() => { put("set-look", "off"); setOn(false); }}>No tips</button></p><button type="button" className="ib" aria-label="Close" onClick={() => setOn(false)}><X size={13} /></button><i key={`l${at}`} aria-hidden="true" style={{ animationDuration: `${EACH}ms` }} /></aside>;
}
