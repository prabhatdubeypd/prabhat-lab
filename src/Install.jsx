import { useState } from "react";
import { Download, Share, X } from "lucide-react";
import { install, useInstall, wantsApk } from "./install.js";

/** Shown only where Pip Lab can be put on the device and is not there yet. */
export default function Install({ strip }) {
  const found = useInstall(), way = wantsApk ? "android" : found, KEY = wantsApk ? "lab_noapk" : "lab_noapp", [no, setNo] = useState(() => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } });
  if (!way || (strip && no)) return null;
  const hide = () => { try { localStorage.setItem(KEY, "1"); } catch { /* storage is off */ } setNo(true); };
  return <section className={`app ${strip ? "is-strip" : ""}`}><i aria-hidden="true" /><div><b>Get the app</b><p>{way === "apple" ? <>In Safari, press <Share size={14} aria-label="Share" /> and then “Add to Home Screen”.</> : way === "android" ? "Tap a file in WhatsApp and open it with Pip Lab." : "Works offline, and opens PDFs that you share to it from WhatsApp."}</p></div>
    {way === "android" && <a className="b deep" href="/app/pip-lab.apk" download="pip-lab.apk" onClick={() => setTimeout(() => { location.hash = "#/app"; }, 300)}><Download size={16} />Download</a>}
    {way === "ask" && <button type="button" className="b deep" onClick={install}><Download size={16} />Install</button>}{strip && <button type="button" className="ib" aria-label="Not now" onClick={hide}><X size={18} /></button>}</section>;
}
