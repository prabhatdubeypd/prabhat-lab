// Half-done work goes on at another device: the settings, the words and the files of one tool, straight across over the same Wi-Fi.
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { Sheet } from "./Bar.jsx";
import { bring, get } from "./tools/data.js";
import { hand } from "./tools/inbox.js";
import { toolOf } from "./tools/list.js";
import { Line } from "./tools/Beam.jsx";
import { newCode } from "./tools/remote.js";

/** Everything one tool remembers, as a small file. */
const pack = (k) => new File([JSON.stringify({ lab: "work", id: k.id, files: k.files.map((f) => f.name), data: Object.fromEntries([...k.keys].filter((x) => !/^(uses|made|stars|rhythm|recent-on|pip)$|^old-/.test(x) && get(x) !== undefined).map((x) => [x, get(x)])) })], `${k.id}.piplab`, { type: "application/json" });
export default function Carry({ kept, close }) {
  const [code] = useState(newCode), [first] = useState(() => [...kept.files.slice(0, 5), pack(kept)]);
  return <Sheet label="Go on at another device" close={close}><p className="hush">Scan this with the other device. What you typed, your settings{kept.files.length > 0 && ` and ${kept.files.length === 1 ? "your file" : "your files"}`} go straight across. Nothing is uploaded.</p><Line code={code} side="screen" first={first} /></Sheet>;
}
/** The other end: work came in. */
export function GoOn({ file, others }) {
  const [bad, setBad] = useState(""), t = toolOf(file.name.replace(/\.piplab$/, "")); if (!t) return null;
  const go = async () => { try { const w = JSON.parse(await file.text()); if (w.lab !== "work" || w.id !== t.id || !w.data || typeof w.data !== "object") throw new Error("no"); await bring(w.data); const l = (w.files || []).map((n) => others.find((f) => f.name === n)).filter(Boolean); if (l.length) hand(l); location.hash = `#/t/${t.id}`; } catch { setBad("This work did not arrive whole. Send it again."); } };
  return <div className="stack"><button type="button" className="b lime" style={{ justifySelf: "start" }} onClick={go}>Go on with {t.name}<ArrowRight size={16} /></button><p className="hush">What you saved in this tool on this device is replaced.</p>{bad && <p className="oops" role="alert">{bad}</p>}</div>;
}
