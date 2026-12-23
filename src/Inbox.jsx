import { useEffect } from "react";
import { FolderOpen } from "lucide-react";
import { Drop } from "./tools/kit.jsx";
import { receive, toolsFor, useInbox } from "./tools/inbox.js";
import { size } from "./tools/use.js";
import Ways from "./tools/Ways.jsx";

/** Where a file lands that was shared from WhatsApp, Files or any other app. */
export default function Inbox() {
  const files = useInbox(), n = files.length;
  useEffect(() => { document.title = "Open a file | Pip Lab"; }, []);
  return <main className="tool"><header><span className="ic"><FolderOpen size={24} /></span><div><h1>{n ? "What should happen with it?" : "Open a file"}</h1><p>{n ? "Choose one. The file stays on your device." : "Choose a file and see what you can do with it."}</p></div></header>
    <div className="c pane">{n > 0 && <ul className="rowsy">{files.slice(0, 6).map((f, i) => <li key={i}><span className="t">{f.name}</span><span className="hush">{size(f.size)}</span></li>)}{n > 6 && <li className="hush">and {n - 6} more</li>}</ul>}
      {n > 0 && !toolsFor(files).length && <p className="oops">No tool can open {n > 1 ? "these files together" : "this kind of file"} yet.</p>}
      <Ways files={files} />
      <Drop many small={n > 0} accept="application/pdf,.pdf,image/*,video/*,audio/*,application/json,.json" title={n ? "Another file" : "PDF, photo or video"} onFiles={receive} /></div></main>;
}
