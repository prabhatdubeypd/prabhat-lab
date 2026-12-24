// "Use without internet": what is on this device already, and what can still be brought here.
import { useEffect } from "react";
import { Check, CloudOff, Download, Trash2 } from "lucide-react";
import Install from "./Install.jsx";
import { Sure } from "./tools/kit.jsx";
import { size } from "./tools/use.js";
import { drop, everything, get, halt, look, useReady } from "./ready.js";

export default function Ready() {
  const s = useReady(), left = s.parts ? [...new Map(s.parts.flatMap((p) => p.miss).map((f) => [f[0], f[1]])).values()].reduce((a, b) => a + b, 0) : 0, tight = s.room > 0 && left * 3 > s.room;
  useEffect(() => { document.title = "Use without internet | Pip Lab"; scrollTo(0, 0); look(); }, []);
  return <main className="tool off"><header><span className="ic"><CloudOff size={24} /></span><div><h1>Use without internet</h1><p>Keep Pip Lab on this device. Then it opens on a train, in a village, or when your data is finished.</p></div></header>
    <div className="c pane">{!s.parts && !s.bad && <p>Looking at what is here already…</p>}{s.bad && <p role="alert">{s.bad}</p>}
      {s.parts && (s.busy ? <div className="off-go"><p role="status"><b>{size(s.done)}</b> of {size(s.all)}</p><progress max={s.all || 1} value={s.done} /><button type="button" className="b" onClick={halt}>Stop</button><p className="hush">You can go on using the tools. Keep this page open until it is ready.</p></div> : left ? <><button type="button" className="b lime off-all" onClick={() => get(everything)}><Download size={18} />Get everything, {size(left)}</button><p className="hush">{tight ? "This device has little free space. Get only what you need below." : "Better on Wi-Fi. If it stops in between, it goes on from there next time."}</p></> : <p className="off-done"><Check size={20} />Everything is on this device. You can turn the internet off.</p>)}
      {s.parts && <ul className="off-list">{s.parts.map((p) => <li key={p.id}><span className="off-i" data-ok={!p.miss.length || undefined} aria-hidden="true">{p.miss.length ? null : <Check size={16} />}</span><div><b>{p.name}</b><small>{p.what}</small></div>{p.miss.length ? <button type="button" className="b" disabled={!!s.busy} onClick={() => get([p.id])}>{p.left < p.size ? "Finish" : "Get"}, {size(p.left)}</button> : p.id === "tools" ? <em>Ready</em> : <Sure ask="Remove it?" onYes={() => drop(p.id)}><Trash2 size={15} />{size(p.size)}</Sure>}</li>)}</ul>}</div>
    <div className="c pane"><h2>Good to know</h2><ul className="points"><li>Your notes, lists and documents are on this device already, with or without internet.</li><li>These still need the internet: publishing a website, opening a GitHub project, finding a book by ISBN, the API tester, and sending to other people.</li><li>When Pip Lab gets a new version, the parts you keep are renewed by themselves on good internet.</li>{s.used > 0 && <li>Pip Lab uses {size(s.used)} here. {s.safe ? "This browser will not clear it by itself." : "If the device runs very low on space, the browser may clear it. Installing the app makes that less likely."}</li>}</ul></div><Install /></main>;
}
