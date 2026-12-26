// The phone beside the slide show: it turns the slides and shows the notes only the speaker should see.
import { X } from "lucide-react";
import { QrMark } from "../tools/qrs.jsx";

export default function PhoneBox({ p, close }) {
  return <div className="ps-phone" role="dialog" aria-label="Phone as remote" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}><header><b>{p.near ? "Your phone is connected" : p.link === "on" ? "Scan this with your phone" : "Connecting…"}</b><button type="button" aria-label="Close" onClick={close}><X size={17} /></button></header>{!p.near && <div className="far-qr"><QrMark text={`${location.origin}/#/remote/${p.code}`} size={170} label="Code for your phone" /></div>}<p>{p.near ? "Your notes are on the phone, the slides stay here." : "The phone then shows your notes and turns the slides."} Your button presses and the notes of the open slide pass through a small server and are not kept there.</p><button type="button" className="b" onClick={() => { p.off(); close(); }}>{p.near ? "Disconnect" : "Cancel"}</button></div>;
}
