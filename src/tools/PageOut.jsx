import { useState } from "react";
import { Download, Link2, Monitor, Smartphone } from "lucide-react";
import { Busy } from "./kit.jsx";
import { download, useTask } from "./use.js";
import "./purse.css";

/** Shows a small web page and gives it as a file or a link. slim(): the same page without pictures, for a shorter link. */
export default function PageOut({ html, name, slim, look = true }) {
  const task = useTask(), [thin, setThin] = useState(false), [note, setNote] = useState(""), file = (name.replace(/[\\/:*?"<>|]+/g, " ").trim() || "page").slice(0, 60);
  const send = () => task.run(async () => { const { MAX_LINK, pack } = await import("../core/share.js"); let p = await pack(file, { "index.html": html }), less = false; if (p.length > 30000 && slim) { p = await pack(file, { "index.html": slim() }); less = true; } if (p.length > MAX_LINK) throw new Error("This page is too long for a link. Save it as a file and send that."); const l = `${location.origin}${location.pathname}#/view/${p}`; try { await navigator.clipboard.writeText(l); setNote(`Link copied.${less ? " The logo was left out, because it made the link too long." : ""}`); } catch { setNote(l); } });
  return <div className="stack pgo">{look && <div className="row pgo-top"><button type="button" className="ib" aria-label="As on a computer" aria-pressed={!thin} onClick={() => setThin(false)}><Monitor size={17} /></button><button type="button" className="ib" aria-label="As on a phone" aria-pressed={thin} onClick={() => setThin(true)}><Smartphone size={17} /></button></div>}<iframe className={`pgo-see${thin ? " is-thin" : ""}`} title={name} sandbox="" srcDoc={html} /><div className="row"><button type="button" className="b lime" onClick={() => download(new Blob([html], { type: "text/html" }), `${file}.html`)}><Download size={16} />Save web page</button><button type="button" className="b" disabled={task.busy} onClick={send}><Link2 size={16} />Copy a link</button></div><Busy task={task} />{note && <p role="status" style={{ overflowWrap: "anywhere" }}>{note}</p>}<p className="hush">The whole page is inside the link, so nothing is stored anywhere. Before it opens, people see a note that a visitor made it, and its buttons do not leave the page. The saved file opens in any browser, can go on your own website, and its buttons work.</p></div>;
}
