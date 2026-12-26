import { useState } from "react";
import { Captions } from "lucide-react";
import { Pick, Seg } from "./kit.jsx";
import { HEARS, TONGUES } from "./listen.js";
import { useSaved } from "./data.js";

/** The button that writes the subtitles by itself. onGo gets { which, lang }. */
export default function Hear({ busy, onGo, name = "Write subtitles for me" }) {
  const [which, setWhich] = useSaved("hearwith", "tiny"), [lang, setLang] = useState("0");
  return <div className="stack"><Pick label="Language spoken" value={lang} onChange={setLang} options={TONGUES} /><Seg label="Speech helper" value={which} onChange={setWhich} options={Object.entries(HEARS).map(([k, v]) => [k, v[0]])} /><button type="button" className="b deep" disabled={busy} onClick={() => onGo({ which, lang })}><Captions size={16} />{name}</button><p className="hush">It listens on this device, so nothing is sent. The helper is downloaded once. It makes mistakes, more so in Hindi and other Indian languages, so check every line.</p></div>;
}
