// The moving phone: seen here as it will be, then saved as a video.
import { useEffect, useRef, useState } from "react";
import { Film } from "lucide-react";
import { Busy, Player, Save, Seg } from "./kit.jsx";
import { canvas, useTask } from "./use.js";
import { MOVES, phone3d, scrolled } from "./phone3d.js";
import { drawn } from "./video.js";

const blank = () => { const c = canvas(400, 877), g = c.getContext("2d"), f = g.createLinearGradient(0, 0, 400, 877); f.addColorStop(0, "#f7f9ef"); f.addColorStop(1, "#cfd8bf"); g.fillStyle = f; g.fillRect(0, 0, 400, 877); g.fillStyle = "#14170f"; g.textAlign = "center"; g.font = '700 30px "Inter Tight Variable", sans-serif'; g.fillText("Your screenshot", 200, 440); return c; };
const even = (n) => Math.round(n / 2) * 2;
export default function Phone3D({ img, look, ratio }) {
  const [move, setMove] = useState("sway"), [secs, setSecs] = useState(6), [made, setMade] = useState(null), task = useTask(), box = useRef(null), now = useRef(null), [bad, setBad] = useState("");
  useEffect(() => { now.current = { look, move, secs }; });
  useEffect(() => {
    let id = 0, p = null; const el = box.current, W = 720, H = even(W / ratio); el.width = W; el.height = H; const g = el.getContext("2d"), t0 = performance.now(), slow = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const go = (t) => { try { p ??= phone3d(img || blank(), W, H); const n = now.current, u = slow ? 0.12 : (((t - t0) / 1000) % n.secs) / n.secs; if (!document.hidden) { p.draw({ pose: MOVES[n.move][1](u), scroll: p.long ? scrolled(u) : 0 }, n.look); g.drawImage(p.canvas, 0, 0); } id = slow ? 0 : requestAnimationFrame(go); } catch (e) { setBad(e.message); } }; id = requestAnimationFrame(go);
    return () => { cancelAnimationFrame(id); p?.drop(); };
  }, [img, ratio]);
  const save = () => task.run(async (t) => { const W = ratio < 1 ? 1080 : even(1080 * Math.min(ratio, 1.7778)), H = even(W / ratio), p = phone3d(img || blank(), W, H); try { const v = await drawn({ w: W, h: H, secs, fps: 30, bitrate: 9e6, draw: (g, s) => { const u = s / secs; p.draw({ pose: MOVES[move][1](u), scroll: p.long ? scrolled(u) : 0 }, look); g.drawImage(p.canvas, 0, 0); } }, t); setMade(v); } finally { p.drop(); } });
  return <><div className="board"><canvas ref={box} role="img" aria-label="The moving phone" style={{ aspectRatio: String(ratio) }} /></div>{bad && <p className="oops" role="alert">{bad}</p>}<Seg label="Move" value={move} onChange={(m) => { setMove(m); setMade(null); }} options={Object.entries(MOVES).map(([k, [n]]) => [k, n])} /><Seg label="Length" value={secs} onChange={(s) => { setSecs(s); setMade(null); }} options={[[4, "4 s"], [6, "6 s"], [10, "10 s"]]} /><div className="row"><button type="button" className="b lime" disabled={task.busy} onClick={save}><Film size={16} />Make the video</button></div><Busy task={task} />{made && <><Player blob={made.blob} /><Save blob={made.blob} name={`phone-3d.${made.ext}`} /></>}<p className="hush">A long screenshot of a whole page scrolls inside the phone.</p></>;
}
