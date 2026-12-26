import { useEffect, useState } from "react";
import { Coffee, FileCheck2, RotateCcw, Share2, X } from "lucide-react";
import { Cup } from "./Chai.jsx";
import { hand, toolsFor } from "./tools/inbox.js";
import { toolOf } from "./tools/list.js";
import { TIPS } from "./tips.js";
import { canShare, size } from "./tools/use.js";
import { Shot } from "./tools/kit.jsx";
import { useUi } from "./ui.js";
import { madeAll } from "./tools/data.js";
import { after } from "./rhythm.js";
import { card } from "./card.js";

let quiet = 0;
/** After something is saved: what it was, what can come next, and a chai for Pip. It never covers the work, and closing it keeps it away for ten minutes. */
export default function Done({ id }) {
  const ui = useUi(), [got, set] = useState(null), [cup, setCup] = useState(false);
  useEffect(() => { let t = 0; const on = (e) => { if (Date.now() < quiet) return; clearTimeout(t); t = setTimeout(() => set({ ...e.detail, n: Date.now() }), 500); }; addEventListener("lab-done", on); return () => { clearTimeout(t); removeEventListener("lab-done", on); }; }, []);
  if (cup) return <Cup close={() => { setCup(false); set(null); }} />;
  if (!got) return null;
  const { blob, name } = got, file = blob && new File([blob], name, { type: blob.type }), next = file ? [...new Set([...after(id).filter((x) => toolsFor([file]).includes(x)), ...toolsFor([file])])].filter((x) => x !== id && x !== "merge-pdf").slice(0, 3).map(toolOf).filter(Boolean) : [];
  const n = madeAll(), big = blob && [1, 5, 10, 15, 25, 30, 50, 60, 100, 200, 500, 1000].includes(n), news = big && ({ 5: "Pip has a cap now", 10: "The Notebook look is open", 15: "Pip has glasses now", 25: "The Retro look is open", 30: "Pip has a bow now", 50: "The Arcade look is open", 60: "Pip has headphones now", 100: "Pip has a crown now", 200: "Pip has a party hat now" }[n] || "Well done");
  const brag = async () => { const t = toolOf(id), b = await card({ top: "Done with Pip", big: big ? `${n} ${n === 1 ? "file" : "files"} made` : t.name, small: "Free, no login, and nothing was uploaded." }), f = new File([b], "done-with-pip.png", { type: "image/png" }); if (canShare(b, f.name)) navigator.share({ files: [f] }).catch(() => {}); else { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); } };
  const close = () => { quiet = Date.now() + 600000; set(null); };
  return <section className="done" key={got.n} role="status" aria-label="Finished"><button type="button" className="ib" aria-label="Close" onClick={close}><X size={18} /></button>
    {ui && blob && (/^image\/(png|jpe?g|webp|gif)/.test(blob.type) ? <Shot blob={blob} alt="What you saved" /> : <span className="done-file" aria-hidden="true"><FileCheck2 size={30} strokeWidth={1.6} /></span>)}
    {ui && file && canShare(blob, name) && <button type="button" className="b lime done-share" onClick={() => navigator.share({ files: [file] }).catch(() => {})}><Share2 size={17} />Share it</button>}
    <p className="ok-line"><i className="joy" aria-hidden="true" /><b>{blob ? "Saved" : "All done"}</b>{blob && <em>{name}, {size(blob.size)}</em>}</p>
    {(next.length > 0 || id) && <div className="row">{id && <button type="button" className="b" onClick={() => { set(null); dispatchEvent(new Event("lab-again")); }}><RotateCcw size={16} />Do another</button>}{!ui && file && canShare(blob, name) && <button type="button" className="b" onClick={() => navigator.share({ files: [file] }).catch(() => {})}><Share2 size={16} />Share it</button>}{next.map((t) => <a key={t.id} className="b" href={`/t/${t.id}/`} onClick={() => { hand([file]); set(null); }}><t.Icon size={16} />{t.name}</a>)}</div>}
    {big && <p className="mile"><i aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <u key={i} style={{ "--i": i }} />)}</i><b>Your {n === 1 ? "first file" : `file number ${n}`}</b><span>{news}</span></p>}{id && blob && <button type="button" className="as-link brag" onClick={brag}>Make a small card to share</button>}
    {TIPS[id] && <p className="done-tip">{TIPS[id]}</p>}{/social|media|design/.test(toolOf(id)?.group || "") && <p className="done-tip" data-nosnippet="">Need it done for you? Write to <a className="as-link" href="mailto:contact@prabhatdubey.com?subject=A%20project">contact@prabhatdubey.com</a></p>}
    <div className="thanks"><p><b>Did Pip help?</b> Pip Lab is free. A chai keeps it going.</p><button type="button" className="b lime" onClick={() => setCup(true)}><Coffee size={16} />Buy Pip a chai</button></div></section>;
}
