import { useEffect, useRef, useState } from "react";
import { FX, START_OF } from "./fx.js";
import { picture, shrink } from "./use.js";

/** Works from the photo as it was before the effect, so every change starts clean. */
export function useEffects({ img, task, cut, put, setNote }) {
  const [o, setO] = useState(null), [other, setOther] = useState(null), [others, setOthers] = useState([]), was = useRef(null), made = useRef(null), masks = useRef(new WeakMap()), wait = useRef(0), busy = useRef(false), next = useRef(null), now = useRef(img);
  useEffect(() => { now.current = img; }, [img]); useEffect(() => () => clearTimeout(wait.current), []);
  const go = (p, with_ = {}) => {
    const f = FX[p.id]; if (made.current !== now.current) was.current = now.current; const from = was.current; if ((f.need === "tap" && !p.at) || (f.photo && !(with_.other || other)) || (f.photos && !(with_.others || others).length)) return; if (busy.current) { next.current = [p, with_]; return; } busy.current = true;
    task.run(async ({ step, signal }) => { try { setNote(""); await step(null, "Making it…"); let mask = null; if (f.need === "person") { mask = masks.current.get(from); if (!mask) { const { cutOut } = await import("./cut.js"), r = await cutOut(from, cut, step, signal); if (r.share < 0.01) throw new Error("Nothing clear was found in front. This effect needs a person or a thing."); mask = r.mask; masks.current.set(from, mask); } await step(null, "Making it…"); } if (f.words) await Promise.all(['700 40px "Fraunces Variable"', '800 40px "Inter Tight Variable"', '600 40px "Inter Variable"'].map((x) => document.fonts.load(x).catch(() => {}))); const c = await f.run(from, p, { mask, other: with_.other || other, others: with_.others || others, step, signal }); made.current = c; now.current = c; put(c); } finally { busy.current = false; const n = next.current; next.current = null; if (n && !signal.aborted) setTimeout(() => again.current(...n), 0); } });
  };
  const again = useRef(go); useEffect(() => { again.current = go; });
  const pick = (id) => { if (o?.id === id) return; const p = START_OF(id); setNote(""); setO(p); go(p); };
  const set = (k, v, slow) => { const p = { ...o, [k]: v }; setO(p); clearTimeout(wait.current); if (FX[o.id].heavy) return; wait.current = setTimeout(() => again.current(p), slow ? 350 : 0); };
  return { o, pick, set, taps: FX[o?.id]?.need === "tap", off: () => { if (made.current === now.current && was.current) put(was.current); setO(null); made.current = null; }, on: made.current === img, tap: (at) => { if (FX[o?.id]?.need !== "tap") return; const p = { ...o, at }; if (made.current) { was.current = now.current; made.current = null; } setO(p); go(p); }, one: (f) => task.run(async () => { const x = shrink((await picture(f)).img, 2200); setOther(x); setTimeout(() => again.current(o, { other: x }), 0); }), many: (l) => task.run(async ({ step }) => { const got = [...others]; for (const f of l.slice(0, 300)) { await step(got.length / l.length, "Opening the photos…"); try { const x = await picture(f); got.push(shrink(x.img, 160)); x.img.close?.(); } catch { /* not a picture */ } } setOthers(got); setTimeout(() => again.current(o, { others: got }), 0); }), others, other }; // eslint-disable-line react-hooks/refs
}
