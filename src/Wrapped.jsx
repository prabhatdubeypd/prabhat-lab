// The month with Pip: a few figures, one after the other, and a picture to share. Everything is counted on this device.
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Download, Share2 } from "lucide-react";
import { Sheet } from "./Bar.jsx";
import { card } from "./card.js";
import { Pal } from "./Eyes.jsx";
import { place } from "./region.js";
import { useSaved } from "./tools/data.js";
import { sum } from "./monthsum.js";
import { canShare, download, size, useUrl } from "./tools/use.js";

const ZERO = {}, NONE = [];
const day = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export default function Wrapped({ close, now }) {
  const [uses] = useSaved("uses", ZERO), [made] = useSaved("made", ZERO), [focus] = useSaved("focus", ZERO), [todo] = useSaved("todo", NONE), [at, setAt] = useState(0), [pic, setPic] = useState(null), url = useUrl(pic);
  // the first days of a month still tell about the month before
  const { s, name } = useMemo(() => { const d = new Date(now), m = new Date(d.getFullYear(), d.getMonth() - (d.getDate() < 6 ? 1 : 0), 1), end = new Date(m.getFullYear(), m.getMonth() + 1, 0); return { name: m.toLocaleDateString(place, { month: "long" }), s: sum({ uses, made, focus, todo }, day(m), day(end)) }; }, [uses, made, focus, todo, now]);
  const wd = new Date(2026, 0, 4 + s.week).toLocaleDateString(place, { weekday: "long" }), plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const pages = [[s.files, s.files === 1 ? "file made" : "files made", s.bytes ? `${size(s.bytes)} in all, and none of it was uploaded.` : "Next month there will be more."], ...(s.top[0] ? [[s.top[0][0].name, "was your favorite", `You opened it ${s.top[0][1] === 1 ? "once" : `${s.top[0][1]} times`}.${s.top[1] ? ` Then came ${s.top.slice(1).map(([t]) => t.name).join(" and ")}.` : ""}`]] : []), [wd, "was your day", `You were here on ${plural(s.days, "day")} and used ${plural(s.kinds, "tool")}.`], ...(s.mins || s.done ? [[s.mins ? `${Math.round(s.mins)} min` : s.done, s.mins ? "of focus" : "tasks done", s.mins && s.done ? `And ${plural(s.done, "task")} done.` : "Well done."]] : []), null];
  const list = useMemo(() => [[s.files, s.files === 1 ? "file made" : "files made"], ...(s.top[0] ? [[s.top[0][0].name, "favorite tool"]] : []), [s.days, s.days === 1 ? "day" : "days with Pip"], ...(s.mins ? [[`${Math.round(s.mins)} min`, "of focus"]] : [[s.kinds, "different tools"]])], [s]);
  const last = at === pages.length - 1; useEffect(() => { if (!last) return; let on = true; card({ top: "My month with Pip", big: name, list }).then((b) => on && setPic(b), () => {}); return () => { on = false; }; }, [last, name, list]);
  const file = `my-${name.toLowerCase()}-with-pip.png`, p = pages[at];
  return <Sheet label={`Your ${name} with Pip`} close={close} className="wrapd"><div className="bars" aria-hidden="true">{pages.map((_, i) => <i key={i} data-on={i <= at || undefined} />)}</div>
    {p ? <button type="button" className="wrap-p" key={at} onClick={() => setAt(at + 1)}><Pal /><b>{p[0]}</b><span>{p[1]}</span><small>{p[2]}</small></button> : <div className="wrap-pic">{url ? <img src={url} alt={`${name} with Pip, as a picture`} /> : <Pal />}</div>}
    <div className="row">{!last ? <button type="button" className="b lime" onClick={() => setAt(at + 1)}>Next<ArrowRight size={16} /></button> : <><button type="button" className="b lime" disabled={!pic} onClick={() => download(pic, file)}><Download size={16} />Save the picture</button>{pic && canShare(pic, file) && <button type="button" className="b" onClick={() => navigator.share({ files: [new File([pic], file, { type: "image/png" })] }).catch(() => {})}><Share2 size={16} />Share</button>}</>}{at > 0 && <button type="button" className="b" onClick={() => setAt(at - 1)}>Back</button>}</div><p className="hush">Counted on this device only. Nobody sees it unless you share the picture.</p></Sheet>;
}
