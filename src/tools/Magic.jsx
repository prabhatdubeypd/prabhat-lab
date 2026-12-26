import { useRef, useState } from "react";
import { Expand, Hand, ScanText } from "lucide-react";
import { Seg, Tint } from "./kit.jsx";
import { SCENES } from "./cut.js";

const ROOM = [["0", "All sides"], ["1", "1:1"], ["0.8", "4:5"], ["0.5625", "9:16"], ["1.7778", "16:9"]];
/** The big one-tap jobs. back: puts the thing in front on something new. */
export function Magic({ busy, error, which, cut, back, lift, words, wide }) {
  const [room, setRoom] = useState("0"), [lang, setLang] = useState("eng"), [now, setNow] = useState({ back: "none", color: "#ffffff" }), slow = useRef(0), go = (o, late) => { setNow(o); clearTimeout(slow.current); if (late) slow.current = setTimeout(() => back(o), 200); else back(o); }, mb = which === "best" ? "44 to 123" : 7;
  return <>
    <div className="f"><span>Background</span><div className="pe-grid"><button type="button" disabled={busy} aria-pressed={cut && now.back === "none"} onClick={() => go({ ...now, back: "none" })}>Remove</button><button type="button" disabled={busy} aria-pressed={cut && now.back === "color"} onClick={() => go({ ...now, back: "color" })}>One color</button>{["studio", "office", "cream", "sky", "dusk", "dark"].map((k) => <button key={k} type="button" disabled={busy} aria-pressed={cut && now.scene === k && now.back === "scene"} onClick={() => go({ ...now, back: "scene", scene: k })}>{SCENES[k][0]}</button>)}</div>{!cut && <em>The first time downloads a {mb} MB helper. Your photo stays here.</em>}</div>
    {cut && now.back === "color" && <Tint label="Color" value={now.color} onChange={(color) => go({ ...now, color }, true)} />}
    <div className="f"><span>Move a person or thing</span><button type="button" className="b" disabled={busy} onClick={lift}><Hand size={16} />Lift it off the photo</button><em>Its old place is filled. Then drag it, or make it bigger.</em></div>
    <Seg label="Grab the words" value={lang} onChange={setLang} options={[["eng", "English"], ["hin", "Hindi"], ["eng+hin", "Both"]]} /><button type="button" className="b" disabled={busy} onClick={() => words(lang)}><ScanText size={16} />Make the words editable</button>
    <Seg label="Make the photo wider" value={room} onChange={setRoom} options={ROOM} /><button type="button" className="b" disabled={busy} onClick={() => wide(Number(room))}><Expand size={16} />Fill in more around it</button>
    <p className="hush">Words and the new room use a 28 MB helper, downloaded once. Sky, grass and walls look best.</p>{error && <p role="alert" className="oops">{error}</p>}</>;
}
