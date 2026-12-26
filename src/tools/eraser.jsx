// Magic eraser: take people, things and words off a photo.
import { useCallback, useEffect, useRef, useState } from "react";
import { Eraser, Redo2, RefreshCw, SplitSquareHorizontal, Trash2, Undo2, UsersRound, X } from "lucide-react";
import { Busy, Drop, Save, Seg, Slide } from "./kit.jsx";
import { rest, still } from "./brain.js";
import { crowd, person, sameOne, stillThere, THING, tapped as under } from "./exact.js";
import { around, wiped } from "./wipe.js";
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
  const [h, setH] = useState({ list: [p.img], i: 0 }), [picks, setPicks] = useState(NONE), [how, setHow] = useState("tap"), [size, setSize] = useState(8), [out, setOut] = useState(null), [peek, setPeek] = useState(false), [zoom, setZoom] = useState(1), [move, setMove] = useState(false), [people, setPeople] = useState(null), [note, setNote] = useState(""), [need, setNeed] = useState(0), [un, setUn] = useState(false), [last, setLast] = useState(null), task = useTask(), view = useRef(null), pen = useRef(null);
  const img = h.list[h.i], W = img.width, H = img.height;
  useEffect(() => { let on = true; still("wipe", ...(how === "tap" ? ["see", "point", "folk"] : [])).then((n) => on && setNeed(n)); return () => { on = false; }; }, [how, task.busy]);
  useEffect(() => () => rest("wipe", "see", "point", "folk"), []);
  const paint = useCallback(() => {
    const c = view.current; if (!c) return; const k = Math.min(1, 1500 / Math.max(W, H)), w = Math.round(W * k), hh = Math.round(H * k); if (c.width !== w) c.width = w; if (c.height !== hh) c.height = hh; const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(peek ? h.list[0] : img, 0, 0, w, hh); if (peek) return;
    const l = canvas(w, hh), q = l.getContext("2d"); for (const x of picks) q.drawImage(x.m, 0, 0, w, hh); const s = pen.current; if (s) { q.globalCompositeOperation = s.un ? "destination-out" : "source-over"; trace(q, s, w, hh); } q.globalCompositeOperation = "source-in"; q.fillStyle = "#ff2d55"; q.fillRect(0, 0, w, hh); g.globalAlpha = 0.5; g.drawImage(l, 0, 0); g.globalAlpha = 1;
  }, [W, H, h.list, img, peek, picks]);
  useEffect(() => { paint(); }, [paint]);

  const add = (m, box, who, keep) => setPicks((l) => [...l, { id: crypto.randomUUID(), m, box, who, keep }]);
  const at = (e) => { const r = view.current.getBoundingClientRect(); return [clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1)]; };
  const inside = ([x, y]) => [...picks].reverse().find((o) => o.m.getContext("2d").getImageData(Math.floor(x * (o.m.width - 1)), Math.floor(y * (o.m.height - 1)), 1, 1).data[3] > 100);
  const tapped = (q) => { const was = inside(q); if (was) return setPicks(picks.filter((o) => o !== was)); return task.run(async ({ step, signal }) => { setNote(""); const r = await under(img, q, step, signal); if (!r || (r.box[2] - r.box[0]) * (r.box[3] - r.box[1]) > W * H * 0.8) { setNote("That looks like the background. Tap the middle of a thing, or paint over it."); return; } add(r.m, r.box, r.who, r.keep); }); };
  const down = (e) => { if (e.button > 0 || task.busy || move || peek) return; const q = at(e); if (how === "tap") { tapped(q); return; } e.currentTarget.setPointerCapture(e.pointerId); pen.current = { un: how === "paint" && un, ring: how === "ring", size: size / 100, pts: [q] }; paint(); };
  const go = (e) => { const s = pen.current; if (!s) return; const q = at(e), z = s.pts.at(-1); if (Math.hypot(q[0] - z[0], q[1] - z[1]) > 0.002) { s.pts.push(q); requestAnimationFrame(paint); } };
  const up = () => { const s = pen.current; pen.current = null; if (!s) return; if (s.ring && s.pts.length < 8) { paint(); return; } if (s.un) { setPicks((l) => l.map((o) => { const c = canvas(o.m.width, o.m.height), g = c.getContext("2d"); g.drawImage(o.m, 0, 0); g.globalCompositeOperation = "destination-out"; trace(g, s, c.width, c.height, true); return { ...o, m: c, box: around(c)?.map((v) => (v * W) / c.width) }; }).filter((o) => o.box)); return; } const k = Math.min(1, 1500 / Math.max(W, H)), m = canvas(W * k, H * k); trace(m.getContext("2d"), s, m.width, m.height, true); const b = around(m); if (b) add(m, b.map((v) => v / k)); else paint(); };

  const look = () => task.run(async ({ step, signal }) => { setNote(""); const l = await crowd(img, step, signal); setPicks((o) => o.filter((x) => !x.who)); setPeople(l); setNote(l.length ? "" : "Nobody was found. Tap or paint instead."); });
  const area = (b) => (b[2] - b[0]) * (b[3] - b[1]);
  const take = (l) => task.run(async ({ step, signal }) => { setNote(""); for (const [i, b] of l.entries()) { const say = l.length > 1 ? `Person ${i + 1} of ${l.length}…` : "Finding the edges…", tell = (v, t) => step(v, t.startsWith("Getting") || t.startsWith("Checking") ? t : say), r = await person(img, b, [...l, ...picks.map((o) => o.who)], people, tell, signal); add(r.m, r.box, b, r.keep); } });
  const press = (b) => { const l = picks.filter((o) => o.who === b); if (l.length) setPicks(picks.filter((o) => o.who !== b)); else take([b]); };
  // the ones to keep are the big ones: everybody at least half as big as the biggest
  const small = (people || NONE).filter((b) => area(b) < area(people[0]) * 0.5 && !picks.some((o) => o.who === b));

  const fill = (from, l, turn) => task.run(async ({ step, signal }) => {
    setNote(""); await step(null, "Filling its place…"); const mk = canvas(W, H), g = mk.getContext("2d"); g.imageSmoothingQuality = "high"; for (const x of l) g.drawImage(x.m, 0, 0, W, H);
    // whoever is erased too, or was painted over by hand, is not kept
    const keep = l.flatMap((x) => (x.keep || NONE).map((o) => ({ ...o, from: x }))).filter((o) => !l.some((x) => x.who && sameOne(x.who, o.who))).map((o) => { const c = canvas(o.c.width, o.c.height), q = c.getContext("2d"); q.drawImage(o.c, 0, 0); q.globalCompositeOperation = "destination-out"; for (const x of l) if (!x.keep || (o.who === THING && x !== o.from)) q.drawImage(x.m, -o.x, -o.y, W, H); return { ...o, c }; });
    const r = await wiped(from, mk, l.map((x) => x.box), step, signal, keep, turn), again = turn > 0; stillThere(from, r.img, l.map((x) => x.who));
    setH((s) => { const list = [...s.list.slice(0, s.i + (again ? 0 : 1)), r.img]; if (list.length > STEPS) list.splice(1, 1); return { list, i: list.length - 1 }; }); setLast(r.plain ? null : { from, l, turn }); setPeople((o) => o && o.filter((b) => !l.some((x) => x.who && sameOne(x.who, b)))); setPicks(NONE); setUn(false); setOut(null); setNote(r.plain ? "The helper could not be used, so the place was filled the simple way. With internet it gets better." : "");
  });
  const erase = () => fill(img, picks, 0);
  const step = (n) => { setH((s) => ({ ...s, i: clamp(s.i + n, 0, s.list.length - 1) })); setPicks(NONE); setPeople(null); setOut(null); setLast(null); setNote(""); };
  const save = (type) => task.run(async ({ step: s }) => { await s(null, "Making the picture…"); setOut({ blob: await toBlob(type === "image/jpeg" ? flat(img) : img, type, 0.94), name: `${p.name}-erased.${EXT[type]}` }); });
  const on = (id) => task.run(async () => { hand([new File([await toBlob(img, "image/png")], `${p.name}.png`, { type: "image/png" })]); location.hash = `#/t/${id}`; });
  const kind = p.png ? "image/png" : "image/jpeg", other = p.png ? "image/jpeg" : "image/png";

  return <div className="split"><div className="c pane"><div className="stack">
    <Seg label="Choose what goes" value={how} onChange={(v) => { setHow(v); setMove(false); }} options={WAYS} /><p className="hush">{SAY[how]}</p>{how === "paint" && picks.length > 0 && <Seg label="Brush" value={un} onChange={setUn} options={[[false, "Mark"], [true, "Unmark"]]} />}{how === "paint" && <Slide label="Brush size" min={1} max={20} value={size} onChange={setSize} />}
    <div className="row"><button type="button" className="b" disabled={task.busy} onClick={look}><UsersRound size={16} />Find the people</button>{small.length > 0 && <button type="button" className="b" disabled={task.busy} onClick={() => take(small)}>Everyone behind ({small.length})</button>}{picks.length > 0 && <button type="button" className="b" disabled={task.busy} onClick={() => setPicks(NONE)}><X size={16} />Choose nothing</button>}</div>
    {people?.length > 0 && <p className="hush">Tap a number to choose that person. Took too much? Choose Paint, then Unmark.</p>}
    {need > 0 && <p className="hush">The first time downloads a {need} MB helper. Then it works without internet. Your photo stays here.</p>}
    {picks.length > 0 && <button type="button" className="b lime" data-go="" disabled={task.busy} onClick={erase}><Eraser size={16} />Erase</button>}
    {last && !picks.length && <div><button type="button" className="b" disabled={task.busy} onClick={() => fill(last.from, last.l, last.turn + 1)}><RefreshCw size={16} />Another try</button><p className="hush">Not quite right? It draws the place behind in another way.</p></div>}
    {h.i > 0 && !picks.length && (out ? <Save blob={out.blob} name={out.name} /> : <div className="row"><button type="button" className="b lime" data-go="" disabled={task.busy} onClick={() => save(kind)}>Save photo</button><button type="button" className="b" disabled={task.busy} onClick={() => save(other)}>As {EXT[other].toUpperCase()}</button><button type="button" className="b" disabled={task.busy} onClick={() => on("edit-photo")}>Photo editor</button></div>)}
  </div></div><div className="c pane live">
    <div className="er-bar"><button type="button" className="ib" aria-label="Undo" disabled={!h.i || task.busy} onClick={() => step(-1)}><Undo2 size={17} /></button><button type="button" className="ib" aria-label="Redo" disabled={h.i === h.list.length - 1 || task.busy} onClick={() => step(1)}><Redo2 size={17} /></button><button type="button" className="b" aria-pressed={peek} disabled={!h.i} onClick={() => setPeek(!peek)}><SplitSquareHorizontal size={15} />Before</button><button type="button" className="b" aria-label="Zoom" onClick={() => { const z = zoom >= 4 ? 1 : zoom * 2; setZoom(z); setMove(z > 1 && move); }}>{zoom}×</button>{zoom > 1 && <button type="button" className="b" aria-pressed={move} onClick={() => setMove(!move)}>Move</button>}<button type="button" className="ib" aria-label="Another photo" disabled={task.busy} onClick={close}><Trash2 size={16} /></button></div>
    <div className="er-room" data-zoom={zoom > 1 || undefined}><div className="er-photo" style={{ "--r": W / H, "--z": zoom }}><canvas ref={view} role="img" aria-label="Your photo. Marked parts will be erased." data-move={move || undefined} onPointerDown={down} onPointerMove={go} onPointerUp={up} onPointerCancel={up} />{!peek && people?.map((b, i) => <button key={b.join()} type="button" className="er-who" data-far={b[3] - b[1] < 0.14 || undefined} aria-label={`Person ${i + 1}`} aria-pressed={picks.some((o) => o.who === b)} disabled={task.busy} style={{ left: `${((b[0] + b[2]) / 2) * 100}%`, top: `${(b[1] + (b[3] - b[1]) * 0.42) * 100}%` }} onClick={() => press(b)}>{i + 1}</button>)}</div></div>
    <Busy task={task} />{note && <p role="status">{note}</p>}
  </div></div>;
}
/** A brush line, or everything inside a line drawn around a thing. */
function trace(g, s, w, h, done) { g.lineCap = g.lineJoin = "round"; g.strokeStyle = g.fillStyle = "#000"; g.beginPath(); s.pts.forEach(([x, y], i) => (i ? g.lineTo(x * w, y * h) : (g.moveTo(x * w, y * h), g.lineTo(x * w + 0.01, y * h)))); if (s.ring) { g.lineWidth = Math.max(2, w * 0.006); if (done || s.pts.length > 7) { g.closePath(); g.fill(); } g.stroke(); return; } g.lineWidth = s.size * Math.max(w, h); g.stroke(); }
