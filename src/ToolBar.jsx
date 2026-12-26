import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Ellipsis } from "lucide-react";
import { Sheet } from "./Bar.jsx";
import { useUi } from "./ui.js";

/** The bar of a tool. When there are more buttons than fit well, the last one is “More” with three dots, and the rest are behind it. list: [[key, name, Icon]] */
export default function Tabs({ list, value, onPick, className = "st-tabs", label = "Options" }) {
  const bar = useRef(null), ui = useUi(), [room, setRoom] = useState(innerWidth <= 900 ? Math.min(7, Math.max(4, Math.floor(innerWidth / 70))) : 99), [open, setOpen] = useState(false);
  useLayoutEffect(() => { const el = bar.current, look = () => { const { clientWidth: w, clientHeight: h } = el; if (w) setRoom(w > h ? Math.min(7, Math.max(4, Math.floor(w / 70))) : ui === "desk" ? 99 : Math.max(4, Math.floor((h - 16) / 64))); }, r = new ResizeObserver(look); r.observe(el); return () => r.disconnect(); }, [ui]);
  // the chosen one is always in sight: it takes the last place before “More”
  const few = list.length <= room, first = few ? list : list.slice(0, room - 1), now = list.find(([k]) => k === value), shown = few || !now || first.includes(now) ? first : [...first.slice(0, -1), now], rest = list.filter((x) => !shown.includes(x));
  const pick = (k) => { setOpen(false); if (k !== value) onPick(k, bar.current); };
  return <nav ref={bar} className={className} aria-label={label}>{shown.map(([k, n, I]) => <button key={k} type="button" aria-pressed={k === value} onClick={() => onPick(k, bar.current)}><I size={20} /><span>{n}</span></button>)}{rest.length > 0 && <button type="button" className="tabs-more" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}><Ellipsis size={20} /><span>More</span></button>}
    {open && createPortal(<Sheet label="More" close={() => setOpen(false)} className="more-tabs"><div className="acts can">{rest.map(([k, n, I]) => <button type="button" key={k} onClick={() => pick(k)}><I size={19} aria-hidden="true" />{n}</button>)}</div></Sheet>, document.body)}</nav>;
}
