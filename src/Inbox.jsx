import { useEffect, useMemo, useState } from "react";
import { FolderOpen } from "lucide-react";
import { Drop, Tick } from "./tools/kit.jsx";
import { receive, toolsFor, useInbox } from "./tools/inbox.js";
import { size } from "./tools/use.js";
import { again, forget, useRecent } from "./tools/recent.js";
import { ago } from "./core/ago.js";
import Ways from "./tools/Ways.jsx";
import DoIt, { Six } from "./DoIt.jsx";
import { taking } from "./saying.js";
import { callApp, canTake, firstFile } from "./install.js";

/** One photo, video or sound is shown at once, before anything is chosen. */
function See({ f }) {
  const url = useMemo(() => URL.createObjectURL(f), [f]), [no, setNo] = useState(false); useEffect(() => () => URL.revokeObjectURL(url), [url]);
  if (no) return null; const p = { src: url, onError: () => setNo(true) };
  return f.type.startsWith("video/") ? <video className="player" controls playsInline {...p} /> : f.type.startsWith("audio/") ? <audio className="player" controls {...p} /> : <img className="shot" alt={f.name} {...p} />;
}
/** Only the very first time a file is opened with the Android app. */
function First() {
  const [ok, setOk] = useState(false); useEffect(() => { let on = true; canTake().then(() => { if (!on) return; setOk(true); history.replaceState(null, "", "./#/open"); callApp(); }); return () => { on = false; }; }, []);
  return <div className="c pane"><h2>{ok ? "Pip Lab is ready" : "Getting ready for your file…"}</h2><p>This happens only the first time.</p>{ok && <button type="button" className="b lime" onClick={callApp}><FolderOpen size={16} />Open my file</button>}</div>;
}

/** Where a file lands that was shared from WhatsApp, Files or any other app. */
export default function Inbox() {
  const files = useInbox(), n = files.length, [on, setOn, old] = useRecent(), [first] = useState(firstFile), [say] = useState(taking);
  useEffect(() => { document.title = "Open a file | Pip Lab"; }, []);
  return <main className="tool"><header><span className="ic"><FolderOpen size={24} /></span><div><h1>{n ? "What should happen with it?" : "Open a file"}</h1><p>{n ? "Choose one. The file stays on your device." : "Choose a file and see what you can do with it."}</p></div></header>
    {first && !n && <First />}<div className="c pane">{n === 1 && /^(image|video|audio)\//.test(files[0].type) && <See key={files[0].name + files[0].size} f={files[0]} />}{n > 0 && <ul className="rowsy">{files.slice(0, 6).map((f, i) => <li key={i}><span className="t">{f.name}</span><span className="hush">{size(f.size)}</span></li>)}{n > 6 && <li className="hush">and {n - 6} more</li>}</ul>}
      {n > 0 && !toolsFor(files).length && <p className="oops">No tool can open {n > 1 ? "these files together" : "this kind of file"} yet.</p>}
      <Drop many sent={false} small={n > 0} accept="*/*" title={n ? "Other files" : "PDF, photo, video, Office or text file"} onFiles={receive} /></div>
    {n === 1 && <Six key={`${files[0].name}${files[0].size}`} file={files[0]} />}<DoIt key={files.map((f) => f.name + f.size).join()} files={files} say={say} />
    {n > 0 && toolsFor(files).length > 0 && <div className="c pane"><h2>Or open it in a tool</h2><Ways files={files} /></div>}
    <div className="c pane"><h2>Files from before</h2>{on && old.length > 0 && <ul className="rowsy">{old.map((x) => <li key={x.id}><span className="t">{x.name}<small>{size(x.size)}, {ago(x.at)}</small></span><button type="button" className="b" onClick={() => { receive([again(x)]); scrollTo({ top: 0, behavior: "smooth" }); }}>Open</button><button type="button" className="b" onClick={() => forget(x.id)}>Remove</button></li>)}</ul>}<Tick label="Keep the last files I open" value={on} onChange={setOn} /><p className="hush">{on ? "They are kept in this browser only, up to 12 files of 30 MB. Turning this off deletes them." : "Off. If you turn it on, the last files stay in this browser, so you can open them again. Leave it off on a computer that others use too."}</p></div></main>;
}
