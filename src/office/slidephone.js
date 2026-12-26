import { useEffect, useRef, useState } from "react";
import { join, newCode } from "../tools/remote.js";

/** look(): what the phone shows. act: { next, prev, first, dark } */
export function useSlidePhone(look, act) {
  const [code, setCode] = useState(""), [link, setLink] = useState("off"), [near, setNear] = useState(false), last = useRef(null), tell = useRef(null), now = JSON.stringify(look); useEffect(() => { last.current = { look, act }; });
  useEffect(() => { if (!code) return; let met = 0, pressed = 0; const line = join(code, "screen", { state: setLink, hear: (m) => { met = Date.now(); setNear(true); if (["next", "prev", "first", "dark"].includes(m.do) && Date.now() - pressed > 180) { pressed = Date.now(); last.current.act[m.do](); } setTimeout(say, 60); } }), say = () => { if (met) line.say({ at: { show: true, ...last.current.look } }); }; tell.current = say;
    const t = setInterval(say, 2500), bye = () => line.say({ bye: true }); addEventListener("pagehide", bye); return () => { bye(); tell.current = null; clearInterval(t); removeEventListener("pagehide", bye); setTimeout(line.close, 150); setNear(false); }; }, [code]);
  useEffect(() => { tell.current?.(); }, [now]);
  return { code, link, near, on: () => setCode((c) => c || newCode()), off: () => setCode("") };
}
