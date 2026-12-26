// Magic eraser: take people, things and words off a photo.
import { useCallback, useEffect, useRef, useState } from "react";
import { Eraser, Redo2, SplitSquareHorizontal, Trash2, Undo2, UsersRound, X } from "lucide-react";
import { Busy, Drop, Save, Seg, Slide } from "./kit.jsx";
import { rest, still, thingAt } from "./brain.js";
import { around, folk, grown, wiped } from "./wipe.js";
import { hand } from "./inbox.js";
import { EXT, canvas, clamp, flat, picture, shrink, toBlob, useTask } from "./use.js";
import { weak } from "../weak.js";
import "./eraser.css";

const NONE = [], BIG = weak ? 2000 : 4000, STEPS = weak ? 4 : 8, WAYS = [["tap", "Tap a thing"], ["paint", "Paint"], ["ring", "Draw around it"]];
const SAY = { tap: "Tap a person or a thing. Tap more if you like, then press Erase.", paint: "Paint over what should go. Paint its shadow too.", ring: "Draw a line around it. Everything inside goes." };

export function MagicEraser() {
  const [p, setP] = useState(null), task = useTask();
  const open = ([f]) => task.run(async () => { const x = await picture(f), img = shrink(x.img, BIG); x.img.close?.(); setP({ img, name: x.name, png: f.type === "image/png", id: crypto.randomUUID() }); });
  return p ? <Rub key={p.id} p={p} close={() => setP(null)} /> : <div className="c pane"><Drop title="Drop a photo" hint="Take people, things, words and wires off it. It stays on your device." camera={matchMedia("(pointer: coarse)").matches ? "Take a photo" : undefined} onFiles={open} /><Busy task={task} /></div>;
}

function Rub({ p, close }) {
  const [h, setH] = useState({ list: [p.img], i: 0 }), [picks, setPicks] = useState(NONE), [how, setHow] = useState("tap"), [size, setSize] = useState(8), [out, setOut] = useState(null), [peek, setPeek] = useState(false), [zoom, setZoom] = useState(1), [move, setMove] = useState(false), [people, setPeople] = useState(null), [note, setNote] = useState(""), [need, setNeed] = useState(0), [un, setUn] = useState(false), safe = useRef(new Map()), task = useTask(), view = useRef(null), pen = useRef(null);
  const img = h.list[h.i], W = img.width, H = img.height;
  useEffect(() => { let on = true; still("wipe", ...(how === "tap" ? ["see", "point"] : [])).then((n) => on && setNeed(n)); return () => { on = false; }; }, [how, task.busy]);
  useEffect(() => () => rest("wipe", "see", "point", "folk"), []);
  const paint = useCallback(() => {
    const c = view.current; if (!c) return; const k = Math.min(1, 1500 / Math.max(W, H)), w = Math.round(W * k), hh = Math.round(H * k); if (c.width !== w) c.width = w; if (c.height !== hh) c.height = hh; const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(peek ? h.list[0] : img, 0, 0, w, hh); if (peek) return;
    const l = canvas(w, hh), q = l.getContext("2d"); for (const x of picks) q.drawImage(x.m, 0, 0, w, hh); const s = pen.current; if (s) { q.globalCompositeOperation = s.un ? "destination-out" : "source-over"; trace(q, s, w, hh); } q.globalCompositeOperation = "source-in"; q.fillStyle = "#ff2d55"; q.fillRect(0, 0, w, hh); g.globalAlpha = 0.5; g.drawImage(l, 0, 0); g.globalAlpha = 1;
  }, [W, H, h.list, img, peek, picks]);
  useEffect(() => { paint(); }, [paint]);

  const add = (m, box, who) => setPicks((l) => [...l, { id: crypto.randomUUID(), m, box, who }]);
  const at = (e) => { const r = view.current.getBoundingClientRect(); return [clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1)]; };
  const inside = ([x, y]) => [...picks].reverse().find((o) => o.m.getContext("2d").getImageData(Math.floor(x * (o.m.width - 1)), Math.floor(y * (o.m.height - 1)), 1, 1).data[3] > 100);
  /** The whole thing under one tap, or in one frame. */
  const found = async (q, step, signal) => { const tight = await thingAt(img, Array.isArray(q) ? { yes: q, tap: true } : q, step, signal), { m, box } = grown(tight, W, H); return box && { m: shrink(m, 1500), box, tight }; };
  const tapped = (q) => { const was = inside(q); if (was) return setPicks(picks.filter((o) => o !== was)); return task.run(async ({ step, signal }) => { setNote(""); const r = await found(q, step, signal); if (!r || (r.box[2] - r.box[0]) * (r.box[3] - r.box[1]) > W * H * 0.8) { setNote("That looks like the background. Tap the middle of a thing, or paint over it."); return; } add(r.m, r.box); }); };
  const down = (e) => { if (e.button > 0 || task.busy || move || peek) return; const q = at(e); if (how === "tap") { tapped(q); return; } e.currentTarget.setPointerCapture(e.pointerId); pen.current = { un: how === "paint" && un, ring: how === "ring", size: size / 100, pts: [q] }; paint(); };
  const go = (e) => { const s = pen.current; if (!s) return; const q = at(e), z = s.pts.at(-1); if (Math.hypot(q[0] - z[0], q[1] - z[1]) > 0.002) { s.pts.push(q); requestAnimationFrame(paint); } };
  const up = () => { const s = pen.current; pen.current = null; if (!s) return; if (s.ring && s.pts.length < 8) { paint(); return; } if (s.un) { setPicks((l) => l.map((o) => { const c = canvas(o.m.width, o.m.height), g = c.getContext("2d"); g.drawImage(o.m, 0, 0); g.globalCompositeOperation = "destination-out"; trace(g, s, c.width, c.height, true); return { ...o, m: c, box: around(c)?.map((v) => (v * W) / c.width) }; }).filter((o) => o.box)); return; } const k = Math.min(1, 1500 / Math.max(W, H)), m = canvas(W * k, H * k); trace(m.getContext("2d"), s, m.width, m.height, true); const b = around(m); if (b) add(m, b.map((v) => v / k)); else paint(); };

  const look = () => task.run(async ({ step, signal }) => { setNote(""); const l = await folk(img, step, signal); safe.current = new Map(); setPeople(l); setNote(l.length ? "" : "Nobody was found. Tap or paint instead."); });
  const area = (b) => (b[2] - b[0]) * (b[3] - b[1]);
  const mid = (b) => [(b[0] + b[2]) / 2, b[1] + (b[3] - b[1]) * 0.42], meet = (a, b) => Math.min(a[2], b[2]) > Math.max(a[0], b[0]) && Math.min(a[3], b[3]) > Math.max(a[1], b[1]), point = (b) => ({ box: b, yes: mid(b), no: people.filter((c) => c !== b && area(c) > area(b) * 0.15 && meet(b, c)).slice(0, 4).map(mid) });
  const person = async (b, step, signal) => { let r = null; if ((b[3] - b[1]) * H > 70 && b[3] - b[1] > 0.05) r = await found(point(b), step, signal); if (!r || area(r.box) > area(b) * W * H * 2.2) { const k = Math.min(1, 1500 / Math.max(W, H)), m = canvas(W * k, H * k), g = m.getContext("2d"), x = b[0] * m.width, y = b[1] * m.height, w = (b[2] - b[0]) * m.width, hh = (b[3] - b[1]) * m.height; g.beginPath(); g.roundRect(x - 2, y - 2, w + 4, hh + 4, Math.min(w, hh) * 0.3); g.fill(); r = { m, box: [b[0] * W - 3, b[1] * H - 3, b[2] * W + 3, b[3] * H + 3] }; } return r; };
  /** Around the one who goes a thin edge goes too, but never from somebody who stays. */
  const spared = async (r, b, going, step, signal) => { if (!r.tight) return r; const w = r.m.width, h = r.m.height, k = canvas(w, h), g = k.getContext("2d"); g.imageSmoothingQuality = "high"; const stay = people.filter((c) => c !== b && !going.includes(c) && !picks.some((o) => o.who === c) && area(c) > area(b) * 0.2 && meet(b, c)).slice(0, 4); for (const c of stay) { let m = safe.current.get(c); if (!m) { m = await thingAt(img, { yes: mid(c) }, step, signal); safe.current.set(c, m); } const one = canvas(w, h), o = one.getContext("2d"); o.imageSmoothingQuality = "high"; o.drawImage(m, 0, 0, w, h); if (shared(m, r.tight) > 0.25) { o.globalCompositeOperation = "destination-out"; o.drawImage(r.tight, 0, 0, w, h); o.drawImage(r.tight, 0, 0, w, h); } g.drawImage(one, 0, 0); } if (!stay.length) return r; const q = r.m.getContext("2d"); q.globalCompositeOperation = "destination-out"; q.drawImage(k, 0, 0); q.globalCompositeOperation = "source-over"; return r; };
  const take = (l) => task.run(async ({ step, signal }) => { setNote(""); for (const [i, b] of l.entries()) { const say = l.length > 1 ? `Person ${i + 1} of ${l.length}…` : "Finding the edges…", tell = (v, t) => step(v, t.startsWith("Getting") || t.startsWith("Checking") ? t : say), r = await spared(await person(b, tell, signal), b, l, tell, signal); add(r.m, r.box, b); } });
  const press = (b) => { const l = picks.filter((o) => o.who === b); if (l.length) setPicks(picks.filter((o) => o.who !== b)); else take([b]); };
  // the ones to keep are the big ones: everybody at least half as big as the biggest
  const small = (people || NONE).filter((b) => area(b) < area(people[0]) * 0.5 && !picks.some((o) => o.who === b));

  const erase = () => task.run(async ({ step, signal }) => {
    setNote(""); await step(null, "Filling its place…"); const mk = canvas(W, H), g = mk.getContext("2d"); g.imageSmoothingQuality = "high"; for (const x of picks) g.drawImage(x.m, 0, 0, W, H); const r = await wiped(img, mk, picks.map((x) => x.box), step, signal);
    setH((s) => { const list = [...s.list.slice(0, s.i + 1), r.img]; if (list.length > STEPS) list.splice(1, 1); return { list, i: list.length - 1 }; }); setPeople((l) => l && l.filter((b) => !picks.some((o) => o.who === b))); safe.current = new Map(); setPicks(NONE); setUn(false); setOut(null); setNote(r.plain ? "The helper could not be used, so the place was filled the simple way. With internet it gets better." : "");
  });
  const step = (n) => { setH((s) => ({ ...s, i: clamp(s.i + n, 0, s.list.length - 1) })); setPicks(NONE); setPeople(null); setOut(null); setNote(""); };
  const save = (type) => task.run(async ({ step: s }) => { await s(null, "Making the picture…"); setOut({ blob: await toBlob(type === "image/jpeg" ? flat(img) : img, type, 0.94), name: `${p.name}-erased.${EXT[type]}` }); });
  const on = (id) => task.run(async () => { hand([new File([await toBlob(img, "image/png")], `${p.name}.png`, { type: "image/png" })]); location.hash = `#/t/${id}`; });
  const kind = p.png ? "image/png" : "image/jpeg", other = p.png ? "image/jpeg" : "image/png";

  return <div className="split"><div className="c pane"><div className="stack">
    <Seg label="Choose what goes" value={how} onChange={(v) => { setHow(v); setMove(false); }} options={WAYS} /><p className="hush">{SAY[how]}</p>{how === "paint" && picks.length > 0 && <Seg label="Brush" value={un} onChange={setUn} options={[[false, "Mark"], [true, "Unmark"]]} />}{how === "paint" && <Slide label="Brush size" min={1} max={20} value={size} onChange={setSize} />}
    <div className="row"><button type="button" className="b" disabled={task.busy} onClick={look}><UsersRound size={16} />Find the people</button>{small.length > 0 && <button type="button" className="b" disabled={task.busy} onClick={() => take(small)}>Everyone behind ({small.length})</button>}{picks.length > 0 && <button type="button" className="b" disabled={task.busy} onClick={() => setPicks(NONE)}><X size={16} />Choose nothing</button>}</div>
    {people?.length > 0 && <p className="hush">Tap a number to choose that person. Took too much? Choose Paint, then Unmark.</p>}
    {need > 0 && <p className="hush">The first time downloads a {need} MB helper. Then it works without internet. Your photo stays here.</p>}
    {picks.length > 0 && <button type="button" className="b lime" data-go="" disabled={task.busy} onClick={erase}><Eraser size={16} />Erase</button>}
    {h.i > 0 && !picks.length && (out ? <Save blob={out.blob} name={out.name} /> : <div className="row"><button type="button" className="b lime" data-go="" disabled={task.busy} onClick={() => save(kind)}>Save photo</button><button type="button" className="b" disabled={task.busy} onClick={() => save(other)}>As {EXT[other].toUpperCase()}</button><button type="button" className="b" disabled={task.busy} onClick={() => on("edit-photo")}>Photo editor</button></div>)}
  </div></div><div className="c pane live">
    <div className="er-bar"><button type="button" className="ib" aria-label="Undo" disabled={!h.i || task.busy} onClick={() => step(-1)}><Undo2 size={17} /></button><button type="button" className="ib" aria-label="Redo" disabled={h.i === h.list.length - 1 || task.busy} onClick={() => step(1)}><Redo2 size={17} /></button><button type="button" className="b" aria-pressed={peek} disabled={!h.i} onClick={() => setPeek(!peek)}><SplitSquareHorizontal size={15} />Before</button><button type="button" className="b" aria-label="Zoom" onClick={() => { const z = zoom >= 4 ? 1 : zoom * 2; setZoom(z); setMove(z > 1 && move); }}>{zoom}×</button>{zoom > 1 && <button type="button" className="b" aria-pressed={move} onClick={() => setMove(!move)}>Move</button>}<button type="button" className="ib" aria-label="Another photo" disabled={task.busy} onClick={close}><Trash2 size={16} /></button></div>
    <div className="er-room" data-zoom={zoom > 1 || undefined}><div className="er-photo" style={{ "--r": W / H, "--z": zoom }}><canvas ref={view} role="img" aria-label="Your photo. Marked parts will be erased." data-move={move || undefined} onPointerDown={down} onPointerMove={go} onPointerUp={up} onPointerCancel={up} />{!peek && people?.map((b, i) => <button key={b.join()} type="button" className="er-who" data-far={b[3] - b[1] < 0.14 || undefined} aria-label={`Person ${i + 1}`} aria-pressed={picks.some((o) => o.who === b)} disabled={task.busy} style={{ left: `${((b[0] + b[2]) / 2) * 100}%`, top: `${(b[1] + (b[3] - b[1]) * 0.42) * 100}%` }} onClick={() => press(b)}>{i + 1}</button>)}</div></div>
    <Busy task={task} />{note && <p role="status">{note}</p>}
  </div></div>;
}
/** How much of the second outline the first one covers. More than a hand or a sleeve means the outlines got mixed up. */
function shared(a, b) { const px = (c) => { const s = canvas(120, 120), g = s.getContext("2d"); g.drawImage(c, 0, 0, 120, 120); return g.getImageData(0, 0, 120, 120).data; }, p = px(a), q = px(b); let n = 0, all = 0; for (let i = 3; i < q.length; i += 4) if (q[i] > 128) { all++; if (p[i] > 128) n++; } return all ? n / all : 0; }
/** A brush line, or everything inside a line drawn around a thing. */
function trace(g, s, w, h, done) { g.lineCap = g.lineJoin = "round"; g.strokeStyle = g.fillStyle = "#000"; g.beginPath(); s.pts.forEach(([x, y], i) => (i ? g.lineTo(x * w, y * h) : (g.moveTo(x * w, y * h), g.lineTo(x * w + 0.01, y * h)))); if (s.ring) { g.lineWidth = Math.max(2, w * 0.006); if (done || s.pts.length > 7) { g.closePath(); g.fill(); } g.stroke(); return; } g.lineWidth = s.size * Math.max(w, h); g.stroke(); }
