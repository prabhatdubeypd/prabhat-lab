// Your own colours, name and logo, typed once in the invoice tool and used by every picture maker. And one design in every size.
import { useEffect, useState } from "react";
import { Layers, Stamp } from "lucide-react";
import { get } from "./data.js";
import { hexRgb, inkOn, oklchRgb, rgbHex, rgbOklch } from "./color.js";
import { canvas, download, flat, toBlob, useTask, zipAll } from "./use.js";
import { Busy, Drop, Text } from "./kit.jsx";

const shade = (hex) => { const [L, C, H] = rgbOklch(hexRgb(hex)); return rgbHex(oklchRgb([L > 0.5 ? L - 0.18 : L + 0.16, C, H])); };
/** What is saved about the business, ready for a picture. null when nothing is saved. */
const brand = () => { const b = get("business", null); return b && (b.name || b.logo) ? { name: b.name || "", logo: b.logo || "", color: b.color || "#5b6e0b", color2: shade(b.color || "#5b6e0b"), ink: inkOn(b.color || "#5b6e0b") } : null; };
export function UseBrand({ onUse }) {
  const b = brand(); return <div className="f"><span>My brand colours</span>{b ? <button type="button" className="b" style={{ justifySelf: "start" }} onClick={() => onUse(b)}><Stamp size={16} />Use my brand</button> : <p className="hush">Fill in your business once in the <a className="as-link" href="/t/invoice/">Invoice maker</a>. Then its colour, name and logo work here in one tap.</p>}</div>;
}
const ALL = [["post", 1080, 1350], ["square", 1080, 1080], ["story", 1080, 1920], ["wide", 1600, 900], ["pinterest", 1000, 1500], ["link", 1200, 630]];
/** One design, every size, in one zip. draw(g, w, h) must work for any shape. */
export function EverySize({ draw, name }) {
  const task = useTask(), go = () => task.run(async ({ step }) => { const out = []; for (const [n, w, h] of ALL) { await step(out.length / ALL.length, n); const c = canvas(w, h), g = c.getContext("2d"); g.save(); draw(g, w, h); g.restore(); out.push([`${name}-${n}-${w}x${h}.jpg`, await toBlob(flat(c), "image/jpeg", 0.94)]); c.width = 0; } download(await zipAll(out), `${name}-every-size.zip`); });
  return <div className="row"><button type="button" className="b" disabled={task.busy} onClick={go}><Layers size={16} />Every size, 6 pictures</button><Busy task={task} /></div>;
}

const UNDER = new Set(["Instagram", "TikTok"]);
/** A post the way an app shows it: who, words, picture. */
export function PostCard({ where, children }) {
  const [pic, setPic] = useState(""), [who, setWho] = useState(""), dark = where === "TikTok"; useEffect(() => () => pic && URL.revokeObjectURL(pic), [pic]);
  const top = <span key="t" style={{ display: "flex", alignItems: "center", gap: 10, padding: "14px 16px 10px" }}><span aria-hidden="true" style={{ width: 38, height: 38, borderRadius: 19, flex: "none", background: "linear-gradient(135deg, #ffd21f, #ff5fa2)" }} /><span style={{ lineHeight: 1.25, minWidth: 0, overflowWrap: "anywhere" }}><b>{who || "your.name"}</b><small style={{ display: "block", color: dark ? "#bbb" : "#666" }}>{{ LinkedIn: "What you do · 1h", X: "@yourname · 1h", Facebook: "1h · Public", Threads: "1h" }[where] || "Your town"}</small></span></span>;
  const shape = { Instagram: "4 / 5", TikTok: "9 / 16", X: "16 / 9" }[where] || "1.91 / 1", photo = <span key="p" style={{ display: "block", margin: where === "X" ? "0 16px" : 0, borderRadius: where === "X" ? 14 : 0, overflow: "hidden", aspectRatio: shape, maxHeight: 420, width: where === "X" ? "auto" : "100%", background: "#e9ece2" }}>{pic ? <img src={pic} alt="Your post" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} /> : <span style={{ display: "grid", placeItems: "center", height: "100%", color: "#666", padding: 12, textAlign: "center" }}>Your photo goes here</span>}</span>;
  const words = <span key="w" style={{ display: "block", padding: "10px 16px 14px", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{children}</span>;
  return <><div className="row nowrap" style={{ alignItems: "end" }}><div className="grow"><Text label="Name on the post" placeholder="your.name" value={who} onChange={setWho} maxLength={40} /></div><Drop small title={pic ? "Change photo" : "Add the photo"} onFiles={([f]) => setPic(URL.createObjectURL(f))} /></div><div style={{ background: dark ? "#111" : "#fff", color: dark ? "#fff" : "#111", borderRadius: 22, overflow: "hidden", maxWidth: 420, boxShadow: "inset 0 0 0 1px var(--rule)", fontSize: 15, lineHeight: 1.4 }}>{UNDER.has(where) ? [top, photo, words] : [top, words, photo, <span key="e" style={{ display: "block", height: 14 }} />]}</div></>;
}
