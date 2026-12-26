// The window for proofing a document: what was found, and one tap that makes it tidy.
import { useState } from "react";
import { proof, tidy } from "./proof.js";

export function Proof({ view, choose, run, close }) {
  const [r, setR] = useState(() => proof(view().state.doc)), [said, setSaid] = useState(""), fix = (letters) => { const ok = run(tidy({ letters })); setSaid(ok ? "Done. Undo brings it back." : "It is tidy already."); setR(proof(view().state.doc)); };
  return <div className="stack of-proof"><p role="status">{r.all ? <><b>{Math.round(r.words / r.all)}</b> words in a sentence, about. {r.words / r.all > 20 ? "Under 20 is easier to read." : "That reads well."}</> : "Nothing is written yet."}</p>
    {r.out.length > 0 ? <ul>{r.out.map((x, i) => <li key={i}><button type="button" className="of-li" onClick={() => { choose(x.from, x.to); if (innerWidth < 768) close(); }}><span><b>{x.say}</b><small>{x.t.slice(0, 90)}{x.t.length > 90 ? "…" : ""}</small></span></button></li>)}</ul> : r.all > 0 && <p className="hush">No very long sentence and no word written twice.</p>}
    <div className="row"><button type="button" className="b lime" onClick={() => fix(false)}>Take out extra spaces and lines</button><button type="button" className="b" onClick={() => fix(true)}>Same letters everywhere</button></div>{said && <p role="status">{said}</p>}<p className="hush">This does not check spelling. Your browser underlines wrong words by itself.</p></div>;
}
