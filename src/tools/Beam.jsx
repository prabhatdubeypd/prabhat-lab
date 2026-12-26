// Send files between a phone and a computer, without a cable and without an upload.
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Download, Smartphone, X } from "lucide-react";
import { beam } from "./beam.js";
import { CopyBtn, Drop } from "./kit.jsx";
import { QrMark } from "./qrs.jsx";
import { isCode, newCode } from "./remote.js";
import { download, size, useTask } from "./use.js";

const GoOn = lazy(() => import("../Carry.jsx").then((m) => ({ default: m.GoOn })));
const SAY = { wait: ["Scan this with your phone’s camera.", "Looking for the other device…"], found: ["Found it. Connecting…", "Found it. Connecting…"], on: ["Connected. Files can go both ways.", "Connected. Files can go both ways."], off: ["The other device went away. Scan again to go on.", "The other device went away. Trying again…"], far: ["The two cannot reach each other.", "The two cannot reach each other."] };
/** Both ends look the same: a place to put files, and the files that came in. */
/** first: files that go across by themselves as soon as the two are connected. */
export function Line({ code, side, onEnd, first }) {
  const [at, setAt] = useState("wait"), [move, setMove] = useState(null), [got, setGot] = useState([]), [sent, setSent] = useState(0), [bad, setBad] = useState(""), line = useRef(null), task = useTask(), n = side === "screen" ? 0 : 1;
  useEffect(() => { let last = 0; line.current = beam(code, side, { state: setAt, got: (f) => setGot((l) => [{ id: crypto.randomUUID(), f }, ...l]), move: (m) => { const t = performance.now(); if (m && m.done < m.size && t - last < 120) return; last = t; setMove(m); }, bad: setBad }); return () => line.current.close(); }, [code, side]);
  const send = (l) => { setBad(""); task.run(async ({ signal }) => { await line.current.send(l, signal); setSent((x) => x + l.length); }); }, link = `${location.origin}/#/send/${code}`;
  const gone = useRef(false), start = useRef(null); useEffect(() => { start.current = () => { if (first && !gone.current) { gone.current = true; send(first); } }; }); useEffect(() => { if (at === "on") start.current(); }, [at]);
  return <div className="stack"><p role="status"><b>{SAY[at][n]}</b></p>
    {at === "far" && <p>Put both on the same Wi-Fi and try again. Some office, hotel and guest networks do not let two devices talk to each other. A phone’s own hotspot works then.</p>}
    {side === "screen" && at !== "on" && at !== "found" && <><div className="far-qr"><QrMark text={link} size={190} label="Code for the other device" /></div><div className="row"><CopyBtn text={link}>Copy the link instead</CopyBtn></div></>}
    {at === "on" && !task.busy && <Drop many accept="*/*" sent={false} small title="Choose files to send" onFiles={send} />}
    {move && <div role="progressbar" aria-label={move.name} aria-valuenow={Math.round((move.done / (move.size || 1)) * 100)}><small style={{ overflowWrap: "anywhere" }}>{move.out ? "Sending" : "Coming in"}: {move.name}, {size(move.done)} of {size(move.size)}</small><i style={{ display: "block", height: 8, borderRadius: 4, marginTop: 6, background: `linear-gradient(90deg, var(--moss) ${(move.done / (move.size || 1)) * 100}%, var(--card-2) 0)` }} /></div>}
    {task.busy && <button type="button" className="b" style={{ justifySelf: "start" }} onClick={task.cancel}>Stop</button>}{(bad || task.error) && <p className="oops" role="alert">{bad || task.error}</p>}{sent > 0 && !move && <p role="status">{sent} {sent === 1 ? "file" : "files"} sent.</p>}
    {got.filter((x) => /\.piplab$/.test(x.f.name)).slice(0, 1).map((x) => <Suspense key={x.id} fallback={null}><GoOn file={x.f} others={got.map((y) => y.f)} /></Suspense>)}
    {got.some((x) => !/\.piplab$/.test(x.f.name)) && <><h3>Came in</h3><ul className="rowsy">{got.filter((x) => !/\.piplab$/.test(x.f.name)).map(({ id, f }) => <li key={id}><span className="t" style={{ overflowWrap: "anywhere" }}>{f.name}<small>{size(f.size)}</small></span><button type="button" className="b lime" onClick={() => download(f, f.name)}><Download size={16} />Save</button></li>)}</ul></>}
    {onEnd && <button type="button" className="b" style={{ justifySelf: "start" }} onClick={onEnd}><X size={16} />Close</button>}</div>;
}
export function Beam() {
  const [code, setCode] = useState("");
  if (!window.RTCPeerConnection) return null;
  return <div className="c pane"><h2>Phone and computer</h2>{code ? <Line code={code} side="screen" onEnd={() => setCode("")} /> : <><p>Send files from one to the other over your Wi-Fi. They go straight across and are not uploaded.</p><button type="button" className="b deep" style={{ justifySelf: "start" }} onClick={() => setCode(newCode())}><Smartphone size={16} />Connect a device</button></>}</div>;
}
/** The page the code opens. */
export default function SendPage({ code }) {
  return <main className="tool" style={{ maxWidth: 560, margin: "auto", padding: 16 }}><header><div><h1>Send files</h1><p>Keep this page open on both.</p></div></header><div className="c pane">{isCode(code) ? <Line code={code} side="phone" /> : <p>This link is not complete. Scan the code on the other device again.</p>}</div><p style={{ textAlign: "center", marginTop: 16 }}><a href="/">Open Pip Lab</a></p></main>;
}
