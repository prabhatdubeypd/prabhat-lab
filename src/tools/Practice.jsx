import { useState } from "react";
import { Busy } from "./kit.jsx";
import Hear from "./Hear.jsx";
import { listen } from "./listen.js";
import { heard, speaking } from "./sound.js";
import { coach, fillers } from "./studio.js";
import { look } from "./video.js";
import { useTask } from "./use.js";

/** How a take was spoken: speed, pauses, tone and loudness, and the words nobody needs. Worked out here. */
export default function Practice({ take }) {
  const [r, setR] = useState(null), [um, setUm] = useState(null), task = useTask(), sound = async (t) => { const m = await look(new File([take.blob], `take.${take.ext}`)); if (!m.audio) throw new Error("There is no sound in this take."); return heard(m, 0, m.dur, 16000, t.step); };
  const go = () => task.run(async (t) => { const p = await sound(t), talk = speaking(p, 16000, { gap: 0.3, edge: 0.05 }); if (!talk.length) throw new Error("No voice was heard in this take."); setR(coach(p, take.subs.reduce((n, x) => n + x.text.split(/\s+/).length, 0), talk)); }), count = (how) => task.run(async (t) => { const l = await listen(await sound(t), how, t); setUm(fillers(l.map((x) => x.text).join(" "))); });
  return <div className="stack">{!r ? <div className="row"><button type="button" className="b" disabled={task.busy} onClick={go}>How did I do?</button></div> : <><p><b>{r.score} of 100</b></p><ul className="points">{r.list.map(([ok, x]) => <li key={x} style={ok ? undefined : { fontWeight: 600 }}>{x}</li>)}</ul>{um ? <p>{um.length ? `Words you can leave out: ${um.map(([w, n]) => `${w} ${n}×`).join(", ")}.` : "No “um” or “you know” was heard. The helper can miss some."}</p> : <details><summary>Count my “um” and “you know”</summary><div style={{ paddingTop: 8 }}><Hear busy={task.busy} onGo={count} name="Listen and count" /></div></details>}</>}<Busy task={task} /></div>;
}
