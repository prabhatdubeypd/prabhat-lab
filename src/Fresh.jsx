import { useState } from "react";
import { RefreshCw, Smartphone, X } from "lucide-react";
import { haveApp, later, renew, useFresh } from "./fresh.js";

/** One small note when a newer Pip Lab is out. It never loads the page again by itself: somebody may be in the middle of something. */
export default function Fresh({ busy }) {
  const v = useFresh(), [going, setGoing] = useState(false); if (!v) return null;
  const site = v.kind === "site";
  return <section className="fresh" role="status" aria-label="A newer version">{site ? <RefreshCw size={17} aria-hidden="true" className={going ? "is-going" : ""} /> : <Smartphone size={17} aria-hidden="true" />}
    <p><b>{site ? `Pip Lab ${v.name || "update"} is ready` : `Android app ${v.id} is out`}</b><span>{site ? (busy ? "Save your work first." : v.what ? `New: ${v.what}` : "It takes a second.") : "Install it over the old one."}</span></p>
    {site ? <button type="button" className="b lime" disabled={going} onClick={() => { setGoing(true); renew(); }}>{going ? "Updating…" : "Update"}</button> : <a className="b lime" href="#/app" onClick={haveApp}>Get it</a>}
    <button type="button" className="ib" aria-label="Later" title="Later" onClick={later}><X size={16} /></button></section>;
}
