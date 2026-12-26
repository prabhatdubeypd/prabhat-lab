import { useState } from "react";
import { Text } from "./kit.jsx";
import { fixWord, noUm } from "./captions.js";
/** Corrects all subtitle lines at once. */
export default function SubsFix({ list, set }) {
  const [a, setA] = useState(""), [b, setB] = useState(""), [said, setSaid] = useState(""), many = (n) => (n === 1 ? "1 place" : `${n} places`);
  return <details><summary>Correct all lines at once</summary><div className="stack" style={{ paddingTop: 8 }}><div className="row"><button type="button" className="b" onClick={() => { const [l, n] = noUm(list); set(l); setSaid(n ? `Taken out in ${many(n)}.` : "There was no “um” or “uh”."); }}>Take out “um” and “uh”</button></div><form className="stack" onSubmit={(e) => { e.preventDefault(); const [l, n] = fixWord(list, a, b); set(l); setSaid(n ? `Changed in ${many(n)}.` : `“${a}” is not in the subtitles.`); }}><div className="cols tight"><Text label="Wrong word" value={a} onChange={setA} /><Text label="Right word" value={b} onChange={setB} /></div><button className="b" style={{ justifySelf: "start" }} disabled={!a.trim()}>Change it everywhere</button></form>{said && <p role="status">{said}</p>}</div></details>;
}
