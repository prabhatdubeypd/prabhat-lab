import { american } from "../region.js";
import { useContext, useEffect, useId, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Check, Copy, Download, FolderOpen, Share2, X } from "lucide-react";
import { claim, fits, HANDED } from "./inbox.js";
import { again, remember, useRecent } from "./recent.js";
import { example, kindOf } from "./sample.js";
import Speak, { canHear } from "./Speak.jsx";
import { problem } from "../help.js";
import { useUi } from "../ui.js";
import { Kept, took } from "../kept.js";
import { inTray, useTray } from "../tray.js";
import Checked from "../Checked.jsx";
import { canShare, download, finished, size, toBlob, useUrl } from "./use.js";

/** Takes files by button, by dropping them anywhere on it, or by pasting. aside: a second place, such as a logo, that leaves pasted and shared files to the main one. */
/** sent: takes files that were sent to this tool from another app or tool. The page that only asks what to do leaves them for the tool. */
export function Drop({ onFiles, accept = "image/*", many, title, hint, small, camera, aside, sent = true }) {
  const input = useRef(null), cam = useRef(null), [over, setOver] = useState(false), [bad, setBad] = useState("");
  const latest = useRef(null), kept = useContext(Kept), tray = useTray();
  const take = (list) => {
    const ok = [...list].filter((f) => fits(accept, f));
    setBad(!ok.length && list.length ? "That kind of file does not work here." : "");
    if (ok.length) { onFiles(many ? ok : ok.slice(0, 1)); if (!aside) { remember(many ? ok : ok.slice(0, 1)); took(kept, ok, many); } }
  };
  const kind = small || aside ? "" : kindOf(accept, here()), [, , old] = useRecent(), before = small || aside ? [] : old.filter((x) => fits(accept, x)).slice(0, 4);
  const made = aside ? [] : inTray(tray, accept, here()).slice(0, small ? 2 : 4), show = async () => { try { onFiles(await example(kind, many)); } catch { setBad("The example could not be made."); } };
  useEffect(() => { latest.current = take; });
  useEffect(() => { if (aside || !sent) return; const go = () => { const l = claim((f) => fits(accept, f)); if (l.length) latest.current(l); }; go(); addEventListener(HANDED, go); return () => removeEventListener(HANDED, go); }, [accept, aside, sent]);
  useEffect(() => {
    if (aside) return;
    const paste = (e) => { const l = e.clipboardData?.files, half = input.current?.closest("[data-half]")?.dataset.half; if (half && half !== (document.querySelector("[data-half]:hover")?.dataset.half || "left")) return; if (l?.length) { e.preventDefault(); latest.current(l); } };
    addEventListener("paste", paste); return () => removeEventListener("paste", paste);
  }, [aside]);
  const pick = (e) => { const l = [...e.target.files]; e.target.value = ""; if (l.length) take(l); };
  // nobody drops a file on a phone: there the whole box is a button
  const ui = useUi(), app = (ui === "phone" || ui === "tablet") && !small, head = title || (many ? "Drop your files here" : "Drop a file here");
  return <div data-tap={app ? "" : undefined} onClick={app ? (e) => { if (!e.target.closest("button, a, input")) (camera ? cam : input).current.click(); } : undefined} className={`put ${small ? "is-small" : ""} ${over ? "is-over" : ""}`}
    onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(false); }}
    onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files); }}>
    {!small && <b>{over ? "Let go" : app ? head.replace(/^Drop (.+?)( here)?$/, "Add $1") : head}</b>}
    {!small && hint && <p>{hint}</p>}
    <div className="row">
      {camera && <button type="button" className="b lime" onClick={() => cam.current.click()}>{camera}</button>}
      <button type="button" className={`b ${small || camera ? "" : "deep"}`} onClick={() => input.current.click()}><FolderOpen size={16} />{small ? title || "Add more" : many ? "Choose files" : "Choose a file"}</button>
    </div>
    <input ref={input} hidden type="file" accept={accept} multiple={many} onChange={pick} />
    {camera && <input ref={cam} hidden type="file" accept="image/*" capture="environment" onChange={pick} />}
    {made.length > 0 && <div className="row before"><span className="hush">Just made</span>{made.map((x) => <button type="button" key={x.id} className="b" onClick={() => take([x.file])}>{x.name.length > 26 ? `${x.name.slice(0, 22)}…` : x.name}</button>)}</div>}
    {before.length > 0 && <div className="row before"><span className="hush">From before</span>{before.map((x) => <button type="button" key={x.id} className="b" onClick={() => take([again(x)])}>{x.name.length > 26 ? `${x.name.slice(0, 22)}…` : x.name}</button>)}</div>}
    {kind && <button type="button" className="as-link" onClick={show}>Try it with an example</button>}
    {bad && <p role="alert" className="oops">{bad}</p>}
  </div>;
}
const here = () => location.hash.split("/")[2] || "";

/** Phones and tablets get the frame: the work above, the options in the sheet below. A computer gets one page. */
export function Two({ options, children }) { const ui = useUi(); return ui === "phone" || ui === "tablet" ? <div className="split"><div className="c pane">{options}</div><div className="c pane live">{children}</div></div> : <div className="c pane">{options}{children}</div>; }
export function Field({ label, hint, children }) { return <label className="f"><span>{label}</span>{children}{hint && <em>{hint}</em>}</label>; }
export function Text({ label, hint, value, onChange, ...rest }) { return <Field label={label} hint={hint}><input value={value ?? ""} onChange={(e) => onChange(e.target.value)} autoComplete="off" {...rest} /></Field>; }
export function Num({ label, hint, value, onChange, unit, ...rest }) { return <Field label={label} hint={hint}><span className="unit"><input type="text" inputMode="decimal" value={value ?? ""} onChange={(e) => onChange(e.target.value.replace(/[^\d.,-]/g, ""))} autoComplete="off" {...rest} />{unit && <i>{unit}</i>}</span></Field>; }
export function Area({ label, hint, value, onChange, rows = 5, ...rest }) { const box = <Field label={label} hint={hint}><textarea rows={rows} value={value ?? ""} onChange={(e) => onChange(e.target.value)} {...rest} /></Field>; return canHear && !rest.readOnly && String(rest.spellCheck) !== "false" ? <div className="talks">{box}<Speak value={value} onChange={onChange} /></div> : box; }
export function Pick({ label, hint, value, onChange, options }) { return <Field label={label} hint={hint}><select value={value} onChange={(e) => onChange(e.target.value)}>{options.map((o) => { const [v, n] = Array.isArray(o) ? o : [o, o]; return <option key={v} value={v}>{n}</option>; })}</select></Field>; }
/** How wide one choice must be: short words stay on one line, long ones may take two. */
const wide = (l) => Math.max(...l.map((o) => { const n = String(Array.isArray(o) ? o[1] : o), most = Math.max(...n.split(" ").map((w) => w.length)); return (n.length <= 12 ? n.length : Math.max(most, Math.ceil(n.length * 0.58))) * 7.2 + 16; }));
export function Seg({ label, value, onChange, options }) { return <div className="f seg-f" role="group" aria-label={label} style={{ "--o": `${Math.round(Math.max(options.length === 5 ? 58 : 72, wide(options)))}px`, "--n": options.length }}>{label && <span>{label}</span>}<div className="opts">{options.map((o) => { const [v, n] = Array.isArray(o) ? o : [o, o]; return <button type="button" key={v} aria-pressed={v === value} onClick={() => onChange(v)}>{n}</button>; })}</div></div>; }
export function Slide({ label, value, onChange, min = 0, max = 100, step = 1, show }) { return <label className="f slide"><span>{label}<b>{show ? show(value) : value}</b></span><input type="range" min={min} max={max} step={step} value={value} style={{ "--p": `${((value - min) / (max - min)) * 100}%` }} onChange={(e) => onChange(Number(e.target.value))} /></label>; }
export function Tick({ label, value, onChange }) { return <label className="ticks"><input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} /><span>{label}</span></label>; }
export function Tint({ label, value, onChange }) {
  const [typed, setTyped] = useState(null);
  return <div className="f"><span>{label}</span><span className="tint"><input type="color" aria-label={label} value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#000000"} onChange={(e) => onChange(e.target.value)} /><input aria-label={`${label}, as a code`} value={typed ?? value} maxLength={7} spellCheck="false" onChange={(e) => { setTyped(e.target.value); if (/^#[0-9a-f]{6}$/i.test(e.target.value)) onChange(e.target.value.toLowerCase()); }} onBlur={() => setTyped(null)} /></span></div>;
}

export function CopyBtn({ text, children = "Copy", className = "b", small }) {
  const [done, setDone] = useState(false), t = useRef(0);
  useEffect(() => () => clearTimeout(t.current), []);
  const go = async () => { try { await navigator.clipboard.writeText(text); } catch { const a = document.createElement("textarea"); a.value = text; document.body.append(a); a.select(); document.execCommand("copy"); a.remove(); } setDone(true); clearTimeout(t.current); t.current = setTimeout(() => setDone(false), 1600); };
  return <button type="button" className={className} disabled={!text} onClick={go} aria-label={small ? "Copy" : undefined}>{done ? <Check size={16} /> : <Copy size={16} />}{!small && (done ? "Copied" : children)}</button>;
}

/** What usually helps. */
const tip = (e) => (/password/i.test(e) ? "Unlock PDF is with the other document tools. You need to know the password." : /internet|network|fetch|did not answer|download/i.test(e) ? "Check your internet, then try again." : /memory|too big|too large|space/i.test(e) ? "Close other tabs, or try a smaller file. A computer can take bigger files than a phone." : /damaged|cannot be opened|could not open|not a picture/i.test(e) ? "Try to open the file in another app first. If it fails there too, the file itself is broken." : "");
/** Faults that another tool can put right. */
const CURE = [[/locked with a password|password/i, "unlock-pdf", "Open Unlock PDF"], [/PDF is damaged/i, "repair-pdf", "Try Repair PDF"], [/HEIC/i, "convert-image", "Open Convert images"], [/too big for/i, "compress-image", "Make it smaller first"]];
export function Busy({ task, children = "Working…" }) {
  if (task.error) return <div role="alert" className="oops sad"><i aria-hidden="true" /><p>{task.error}{tip(task.error) && <span>{tip(task.error)}</span>}{CURE.filter(([re, id]) => re.test(task.error) && !location.hash.includes(id)).slice(0, 1).map(([, id, n]) => <a key={id} className="b" href={`/t/${id}/`}>{n}</a>)}<a className="as-link" href={problem(document.title.replace(/ \| Pip Lab$/, ""), task.error)}>Tell us about it</a></p></div>;
  if (!task.busy) return null;
  return <div className="busy" role="status"><span>{task.note || children}</span>{task.p !== null && <b>{Math.round(task.p * 100)}%{task.left > 2 && <small> about {task.left < 60 ? `${Math.ceil(task.left / 5) * 5} s` : `${Math.ceil(task.left / 60)} min`} left</small>}</b>}<button type="button" className="b" onClick={task.cancel}>Stop</button><i className={task.p === null ? "is-wait" : ""} style={{ width: task.p === null ? undefined : `${task.p * 100}%` }} /></div>;
}

/** The name can be changed before saving. was: the size it had, to say what was gained. */
export function Save({ blob, name: given, children = "Download", note, was }) {
  const ext = given.match(/\.[^.]+$/)?.[0] || "", first = given.slice(0, given.length - ext.length), [typed, setTyped] = useState(null);
  const [seen, setSeen] = useState(given); if (seen !== given) { setSeen(given); setTyped(null); }
  const name = ((typed ?? first).replace(/[\\/:*?"<>|]/g, "-").trim() || first) + ext;
  return <div className="stack save">{was > blob.size && <p className="gained"><b>{size(was)}</b> became <b>{size(blob.size)}</b></p>}<label className="nameit"><span>File name</span><input value={typed ?? first} maxLength={80} spellCheck="false" onChange={(e) => setTyped(e.target.value)} /><i>{ext}</i></label><div className="row"><button type="button" className="b lime" onClick={() => download(blob, name)}><Download size={16} />{children}</button>
    {canShare(blob, name) && <button type="button" className="b" onClick={() => navigator.share({ files: [new File([blob], name, { type: blob.type })] }).catch(() => {})}><Share2 size={16} />Share</button>}
    <span className="hush">{size(blob.size)}{note ? `, ${note}` : ""}</span></div><Checked blob={blob} name={name} /></div>;
}
/** was: the picture before. Then a handle slides between the two. */
export function Shot({ blob, was, alt = "Result", className = "" }) { const url = useUrl(blob), old = useUrl(was), [at, setAt] = useState(50), [same, setSame] = useState(false); if (!url) return null; if (!old) return <img className={`shot ${className}`} src={url} alt={alt} />;
  const seen = (e) => { const a = e.currentTarget, b = a.parentElement.querySelector("img"); setSame(Math.abs(a.naturalWidth / a.naturalHeight - b.naturalWidth / b.naturalHeight) < 0.02); };
  return <div className="wipe" data-same={same || undefined}><img className={`shot ${className}`} src={url} alt={alt} /><img className="shot" src={old} alt="" onLoad={seen} style={{ clipPath: `inset(0 ${100 - at}% 0 0)` }} /><i aria-hidden="true" style={{ left: `${at}%` }} /><b aria-hidden="true">Before</b><b aria-hidden="true">After</b><input type="range" aria-label="Slide between before and after" value={at} onChange={(e) => setAt(Number(e.target.value))} /></div>; }
export function Player({ blob, audio }) { const url = useUrl(blob); return !url ? null : audio ? <audio className="player" controls src={url} /> : <video className="player" controls playsInline src={url} />; }

/** A live drawing that can be saved. draw(g, w, h) runs after every change. */
export function Board({ w, h, draw, name = "picture", jpg, className = "", children, scale = 1 }) {
  const c = useRef(null), last = useRef(draw), [error, setError] = useState("");
  useEffect(() => {
    last.current = draw;
    const f = requestAnimationFrame(() => { const el = c.current; if (!el) return; if (el.width !== Math.round(w * scale)) el.width = Math.round(w * scale); if (el.height !== Math.round(h * scale)) el.height = Math.round(h * scale); const g = el.getContext("2d"); g.setTransform(scale, 0, 0, scale, 0, 0); g.clearRect(0, 0, w, h); g.save(); draw(g, w, h); g.restore(); });
    return () => cancelAnimationFrame(f);
  });
  const make = async (type) => { const el = document.createElement("canvas"); el.width = w * scale; el.height = h * scale; const g = el.getContext("2d"); g.scale(scale, scale); if (type === "image/jpeg") { g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); } last.current(g, w, h); return toBlob(el, type, 0.93); };
  const save = async (type, ext) => { try { setError(""); download(await make(type), `${name}.${ext}`); } catch (e) { setError(e.message); } };
  const copy = async () => { try { setError(""); await navigator.clipboard.write([new ClipboardItem({ "image/png": make("image/png") })]); setError("Copied. Paste it anywhere."); } catch { setError("This browser cannot copy pictures. Download it instead."); } };
  return <div className={`board ${className}`}><canvas ref={c} role="img" aria-label="Preview" style={{ aspectRatio: `${w} / ${h}` }} />
    <div className="row"><button type="button" className="b lime" onClick={() => save("image/png", "png")}><Download size={16} />Download PNG</button>{jpg && <button type="button" className="b" onClick={() => save("image/jpeg", "jpg")}>JPG</button>}{!!window.ClipboardItem && <button type="button" className="b" onClick={copy}><Copy size={16} />Copy</button>}{children}</div>
    {error && <p role="status" className="hush">{error}</p>}</div>;
}

/** A list whose order matters: arrows, and dragging with a mouse. */
export function Order({ items, onChange, render, label = (x) => x.name, onRemove = true }) {
  const [from, setFrom] = useState(null), [over, setOver] = useState(null);
  const move = (a, b) => { if (b < 0 || b >= items.length || a === b) return; const l = [...items]; l.splice(b, 0, ...l.splice(a, 1)); onChange(l); };
  return <ol className="order">{items.map((x, i) => <li key={x.id} draggable className={over === i && from !== i ? "is-over" : ""} onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", ""); setFrom(i); }} onDragOver={(e) => { if (from !== null) { e.preventDefault(); setOver(i); } }} onDrop={(e) => { if (from !== null) { e.preventDefault(); e.stopPropagation(); move(from, i); setFrom(null); setOver(null); } }} onDragEnd={() => { setFrom(null); setOver(null); }}>
    <span className="n">{i + 1}</span><span className="what">{render(x, i)}</span>
    <button type="button" className="ib" aria-label={`Move ${label(x)} up`} disabled={!i} onClick={() => move(i, i - 1)}><ArrowUp size={16} /></button><button type="button" className="ib" aria-label={`Move ${label(x)} down`} disabled={i === items.length - 1} onClick={() => move(i, i + 1)}><ArrowDown size={16} /></button>
    {onRemove && <button type="button" className="ib" aria-label={`Remove ${label(x)}`} onClick={() => onChange(items.filter((_, j) => j !== i))}><X size={16} /></button>}</li>)}</ol>;
}

export function Fig({ label, children, unit, tone = "" }) { return <div className={`fig ${tone}`}><span>{label}</span><b key={["string", "number"].includes(typeof children) ? children : "x"}>{children}{unit && <i>{unit}</i>}</b></div>; }

/** Asks once before something is lost. */
export function Sure({ children, ask = "Really delete?", onYes, className = "b" }) {
  const [on, set] = useState(false);
  useEffect(() => { if (!on) return; const t = setTimeout(() => set(false), 5000); return () => clearTimeout(t); }, [on]);
  return on ? <button type="button" className="b bad" onClick={() => { set(false); onYes(); }}>{ask}</button> : <button type="button" className={className} onClick={() => set(true)}>{children}</button>;
}

/** Drag to choose which part of a picture shows. at: {x,y,zoom} */
export function Framer({ img, ratio, at, onChange, round, guide }) {
  const c = useRef(null), drag = useRef(null), id = useId(), W = 640, H = Math.round(W / ratio);
  useEffect(() => { const g = c.current.getContext("2d"), k = Math.max(W / img.width, H / img.height) * at.zoom, sw = W / k, sh = H / k; g.imageSmoothingQuality = "high"; g.clearRect(0, 0, W, H); g.drawImage(img, (img.width - sw) * at.x, (img.height - sh) * at.y, sw, sh, 0, 0, W, H); if (guide) guide(g, W, H); });
  const move = (e) => {
    const d = drag.current; if (!d) return; const box = c.current.getBoundingClientRect(), k = Math.max(W / img.width, H / img.height) * at.zoom, free = [img.width * k - W, img.height * k - H], s = W / box.width;
    onChange({ ...at, x: free[0] > 1 ? Math.min(1, Math.max(0, d.x - ((e.clientX - d.cx) * s) / free[0])) : 0.5, y: free[1] > 1 ? Math.min(1, Math.max(0, d.y - ((e.clientY - d.cy) * s) / free[1])) : 0.5 });
  };
  return <div className="framer"><canvas ref={c} width={W} height={H} className={round ? "is-round" : ""} tabIndex={0} role="application" aria-label="Drag the picture to move it. Arrow keys work too." aria-describedby={id}
    onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: at.x, y: at.y, cx: e.clientX, cy: e.clientY }; }} onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
    onKeyDown={(e) => { const d = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[e.key]; if (d) { e.preventDefault(); onChange({ ...at, x: Math.min(1, Math.max(0, at.x + d[0])), y: Math.min(1, Math.max(0, at.y + d[1])) }); } }} />
    <p id={id} className="hush">Drag the picture to move it.</p><Slide label="Zoom" min={1} max={Math.max(4, Math.ceil(at.zoom))} step={0.02} value={at.zoom} show={(v) => `${v.toFixed(1)}×`} onChange={(zoom) => onChange({ ...at, zoom })} /></div>;
}
/** Shrinks the paper so the whole width shows. */
function fitPaper(el) {
  if (!el) return undefined;
  const o = new ResizeObserver(() => { const c = getComputedStyle(el), w = el.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight), p = el.firstElementChild; if (w > 0 && p) p.style.setProperty("--fit", Math.min(1, w / 760).toFixed(3)); });
  o.observe(el); return () => o.disconnect();
}

/** Prints only what is inside, which is also how to save a PDF with real text. */
export function Print({ children, title, page = american ? "letter" : "A4" }) {
  const go = () => { const was = document.title; document.title = title || was; document.documentElement.dataset.print = "1"; const back = () => { delete document.documentElement.dataset.print; document.title = was; removeEventListener("afterprint", back); finished(); }; addEventListener("afterprint", back); setTimeout(() => window.print(), 60); };
  return <div className="printer"><style>{`@page { size: ${page}; margin: 12mm; }`}</style><div className="row no-print"><button type="button" className="b lime" onClick={go}><Download size={16} />Save as PDF or print</button><span className="hush">Choose “Save as PDF” in the window that opens.</span></div><div className="sheet-wrap" ref={fitPaper}><div className="sheet">{children}</div></div></div>;
}
