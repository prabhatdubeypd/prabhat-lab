import "@fontsource/caveat/400.css";
import "@fontsource/kalam/400.css";
import "@fontsource-variable/bricolage-grotesque";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, Brush, Check, Copy, Crop, Download, Eraser, FlipHorizontal2, FlipVertical2, Frame, Redo2, RotateCw, Share2, SlidersHorizontal, SplitSquareHorizontal, Sticker, Trash2, Type, Undo2, Wand2, X } from "lucide-react";
import { Area, Busy, Drop, Seg, Slide } from "./kit.jsx";
import { FILTERS, FONTS, LIGHT, auto, colour, frameBox, framed, lay, mix, natural, place, reach, top } from "./look.js";
import { hand } from "./inbox.js";
import { EXT, canShare, canvas, clamp, download, flat, picture, shrink, toBlob, useFonts, useTask } from "./use.js";

const FULL = { x: 0, y: 0, w: 1, h: 1 };
const START = { crop: FULL, turn: 0, flipX: false, flipY: false, tilt: 0, adj: {}, filter: "none", amount: 100, items: [], frame: { kind: "none", size: 6, color: "#ffffff" }, img: null };
const TABS = [["crop", "Crop", Crop], ["adjust", "Adjust", SlidersHorizontal], ["filter", "Filters", Wand2], ["text", "Text", Type], ["draw", "Draw", Brush], ["sticker", "Stickers", Sticker], ["erase", "Erase", Eraser], ["frame", "Frame", Frame]];
const RATIOS = [["free", "Free"], ["1", "1:1"], ["0.8", "4:5"], ["0.5625", "9:16"], ["1.7778", "16:9"], ["0.75", "3:4"], ["1.5", "3:2"]];
const EMOJI = [..."😀😂😍🥰😎🤩🥳😢😡🤔👍👏🙏💪👀🔥✨💯❤️💔🎉🎂🌟🌸🌈☀️🍕☕🏆🚀📍✅❌➡️🇮🇳🪔".matchAll(/\p{RI}\p{RI}|\p{Emoji}️?/gu)].map((m) => m[0]);
const SHAPES = [["arrow", "Arrow"], ["line", "Line"], ["circle", "Circle"], ["square", "Box"], ["block", "Block"], ["heart", "Heart"], ["star", "Star"], ["talk", "Bubble"]];
const COLOURS = ["#ffffff", "#14170f", "#e5392f", "#ff8a1f", "#ffd21f", "#2fae54", "#2f7bff", "#8a4bff", "#ff5fa2", "#dfff4f"];
const Dots = ({ label, value, onChange }) => <div className="f"><span>{label}</span><div className="pe-dots">{COLOURS.map((c) => <button key={c} type="button" aria-label={c} aria-pressed={c === value} style={{ background: c }} onClick={() => onChange(c)} />)}<input type="color" aria-label={`${label}, any`} value={value} onChange={(e) => onChange(e.target.value)} /></div></div>;
const useWide = () => { const [w, set] = useState(() => matchMedia("(min-width: 901px)").matches); useEffect(() => { const m = matchMedia("(min-width: 901px)"), f = () => set(m.matches); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []); return w; };

/** Undo and redo. Changes with the same key, one after another, count as one step. */
function useSteps(first) {
  const [h, set] = useState({ list: [first], i: 0, key: "" });
  const change = useCallback((patch, key = "") => set((s) => { const now = s.list[s.i], d = { ...now, ...(typeof patch === "function" ? patch(now) : patch) }, same = key && key === s.key && s.i === s.list.length - 1 && s.i > 0, list = [...s.list.slice(0, same ? s.i : s.i + 1), d].slice(-60); return { list, i: list.length - 1, key }; }), []);
  const go = useCallback((n) => set((s) => ({ ...s, i: clamp(s.i + n, 0, s.list.length - 1), key: "" })), []), seal = useCallback(() => set((s) => (s.key ? { ...s, key: "" } : s)), []);
  return { d: h.list[h.i], change, go, seal, canUndo: h.i > 0, canRedo: h.i < h.list.length - 1 };
}

export function PhotoEditor() {
  const [p, setP] = useState(null), task = useTask();
  const open = ([f]) => task.run(async () => { const x = await picture(f), c = canvas(x.w, x.h); c.getContext("2d").drawImage(x.img, 0, 0); x.img.close?.(); setP({ img: c, name: x.name, png: f.type === "image/png", id: crypto.randomUUID() }); });
  if (!p) return <div className="c pane"><Drop title="Drop a photo to edit" hint="Crop, light, filters, words, drawing, stickers, erase and frames. All on your device." camera={matchMedia("(pointer: coarse)").matches ? "Take a photo" : undefined} onFiles={open} /><Busy task={task} /></div>;
  return <Editor key={p.id} p={p} close={() => setP(null)} />;
}

function Editor({ p, close }) {
  const { d, change, go, seal, canUndo, canRedo } = useSteps({ ...START, img: p.img });
  const [tab, setTab] = useState("adjust"), [knob, setKnob] = useState("light"), [ratio, setRatio] = useState("free"), [on, setOn] = useState(null), [peek, setPeek] = useState(false), [saving, setSaving] = useState(false), [leave, setLeave] = useState(false), [pen, setPen] = useState({ size: 14, color: "#e5392f", soft: false }), [rub, setRub] = useState(26), [room, setRoom] = useState([0, 0]), [note, setNote] = useState("");
  const stage = useRef(null), view = useRef(null), act = useRef(null), marks = useRef([]), box = useRef(null), task = useTask(), wide = useWide(), fonts = useFonts('900 40px "Inter Tight Variable"', '700 40px "Fraunces Variable"', '800 40px "Bricolage Grotesque Variable"', "400 40px Kalam", "400 40px Caveat", '600 40px "JetBrains Mono Variable"');
  const sel = d.items.find((o) => o.id === on) || null, cropping = tab === "crop";
  useEffect(() => { const el = stage.current, r = new ResizeObserver(() => setRoom([el.clientWidth, el.clientHeight])); r.observe(el); return () => r.disconnect(); }, []);
  useEffect(() => { const was = document.documentElement.style.overflow; document.documentElement.style.overflow = "hidden"; box.current.focus(); return () => { document.documentElement.style.overflow = was; }; }, []);

  // each step is kept until something it depends on changes, so moving a word does not work out the colours again
  const geo = useMemo(() => ({ crop: cropping ? FULL : d.crop, turn: d.turn, flipX: d.flipX, flipY: d.flipY, tilt: d.tilt }), [cropping, d.crop, d.turn, d.flipX, d.flipY, d.tilt]);
  const size = useMemo(() => { const w = natural(d.img.width, d.img.height, geo), { W, H } = place(d.img.width, d.img.height, geo, w), f = cropping ? START.frame : d.frame, b = frameBox(W, H, f), pad = wide ? 48 : 20, k = Math.min((room[0] - pad) / b.w, (room[1] - pad) / b.h); return { css: [Math.max(1, b.w * k), Math.max(1, b.h * k)], width: Math.max(8, Math.round(Math.min(w, 1500, W * k * Math.min(2, devicePixelRatio || 1)))) }; }, [d.img, geo, d.frame, room, cropping, wide]);
  const laid = useMemo(() => (room[0] ? lay(d.img, geo, size.width) : null), [d.img, geo, size.width, room]);
  const look = useMemo(() => mix(d.adj, d.filter, d.amount), [d.adj, d.filter, d.amount]);
  const done = useMemo(() => laid && colour(laid, look), [laid, look]);
  const W = laid?.width || 1, H = laid?.height || 1, fb = frameBox(W, H, cropping ? START.frame : d.frame);

  const paint = () => {
    const c = view.current; if (!c || !done) return; const m = canvas(W, H), g = m.getContext("2d"); g.drawImage(peek ? laid : done, 0, 0);
    if (!peek && !cropping) { top(g, d.items, W, H); const a = act.current; if (a?.ink) top(g, [a.ink], W, H); if (marks.current.length) { g.globalAlpha = 0.5; const l = canvas(W, H), q = l.getContext("2d"); top(q, marks.current, W, H); g.drawImage(l, 0, 0); g.globalAlpha = 1; } }
    const out = peek || cropping ? m : framed(m, d.frame); if (c.width !== out.width) c.width = out.width; if (c.height !== out.height) c.height = out.height; const v = c.getContext("2d"); v.clearRect(0, 0, c.width, c.height); v.drawImage(out, 0, 0);
  };
  const latest = useRef(paint); useLayoutEffect(() => { latest.current = paint; }); useEffect(() => { const f = requestAnimationFrame(() => latest.current()); return () => cancelAnimationFrame(f); }, [done, laid, d.items, d.frame, peek, cropping, fonts, tab]);

  const setItem = (id, patch, key) => change((s) => ({ items: s.items.map((o) => (o.id === id ? { ...o, ...patch } : o)) }), key && `${id}${key}`);
  const add = (o) => { const id = crypto.randomUUID(); change((s) => ({ items: [...s.items, { id, x: 0.5, y: 0.5, turn: 0, size: 0.25, alpha: 100, ...o }] })); setOn(id); };
  const drop = () => { change((s) => ({ items: s.items.filter((o) => o.id !== on) })); setOn(null); };

  /* ---- fingers and mouse ---- */
  const at = (e) => { const r = view.current.getBoundingClientRect(), k = view.current.width / r.width; return [((e.clientX - r.left) * k - fb.x) / W, ((e.clientY - r.top) * k - fb.y) / H]; };
  const hit = ([x, y]) => { const g = view.current.getContext("2d"); for (const o of [...d.items].reverse()) { if (o.type === "ink") continue; const [w, h] = reach(g, o, W), a = (-o.turn * Math.PI) / 180, dx = (x - o.x) * W, dy = (y - o.y) * H, u = dx * Math.cos(a) - dy * Math.sin(a), v = dx * Math.sin(a) + dy * Math.cos(a), pad = W * 0.025; if (Math.abs(u) < w / 2 + pad && Math.abs(v) < h / 2 + pad) return o; } return null; };
  const down = (e) => {
    if (e.button > 0 || task.busy || cropping) return; const q = at(e); e.currentTarget.setPointerCapture(e.pointerId);
    if (tab === "draw") { act.current = { ink: { id: crypto.randomUUID(), type: "ink", color: pen.color, soft: pen.soft, size: (pen.size * (pen.soft ? 2.4 : 1)) / 1000, pts: [q] } }; latest.current(); return; }
    if (tab === "erase") { const m = { type: "ink", color: "#ff2d55", size: rub / 500, pts: [q] }; marks.current.push(m); act.current = { mark: m }; latest.current(); return; }
    const a = act.current; if (a?.item && a.ids.length === 1) { a.ids.push([e.pointerId, e.clientX, e.clientY]); a.two = { ...spread(a.ids), size: a.item.size, turn: a.item.turn }; return; }
    const o = hit(q); setOn(o?.id || null); if (o) { act.current = { item: o, q, ids: [[e.pointerId, e.clientX, e.clientY]] }; if (o.type === "text") setTab("text"); else setTab("sticker"); }
  };
  const spread = ([a, b]) => ({ far: Math.hypot(a[1] - b[1], a[2] - b[2]), way: (Math.atan2(b[2] - a[2], b[1] - a[1]) * 180) / Math.PI });
  const move = (e) => {
    const a = act.current; if (!a) return; const q = at(e);
    if (a.ink || a.mark) { const l = (a.ink || a.mark).pts, z = l.at(-1); if (Math.hypot((q[0] - z[0]) * W, (q[1] - z[1]) * H) > 2) { l.push(q); requestAnimationFrame(() => latest.current()); } return; }
    if (!a.item) return; const f = a.ids.find((i) => i[0] === e.pointerId); if (f) { f[1] = e.clientX; f[2] = e.clientY; }
    if (a.two) { const s = spread(a.ids); a.now = { size: clamp((a.two.size * s.far) / a.two.far, 0.02, 2), turn: Math.round(a.two.turn + s.way - a.two.way) }; setItem(a.item.id, a.now, "two"); return; }
    let x = a.item.x + q[0] - a.q[0], y = a.item.y + q[1] - a.q[1]; if (Math.abs(x - 0.5) < 0.012) x = 0.5; if (Math.abs(y - 0.5) < 0.012) y = 0.5; setItem(a.item.id, { x: clamp(x, -0.1, 1.1), y: clamp(y, -0.1, 1.1) }, "move");
  };
  const up = () => { const a = act.current; act.current = null; if (a?.ink) change((s) => ({ items: [...s.items, a.ink] })); else if (a?.mark) heal(); seal(); };
  /** The round handle at the corner: pull to make it bigger, go round to turn it. */
  const pull = (e) => { e.preventDefault(); e.stopPropagation(); const el = e.currentTarget, r = view.current.getBoundingClientRect(), k = r.width / view.current.width, cx = r.left + (fb.x + sel.x * W) * k, cy = r.top + (fb.y + sel.y * H) * k, f0 = Math.hypot(e.clientX - cx, e.clientY - cy), a0 = Math.atan2(e.clientY - cy, e.clientX - cx), o = sel; el.setPointerCapture(e.pointerId); const mv = (v) => { let turn = o.turn + ((Math.atan2(v.clientY - cy, v.clientX - cx) - a0) * 180) / Math.PI; turn = ((turn + 540) % 360) - 180; for (const s of [0, 90, -90, 180, -180]) if (Math.abs(turn - s) < 4) turn = s; setItem(o.id, { size: clamp((o.size * Math.hypot(v.clientX - cx, v.clientY - cy)) / Math.max(8, f0), 0.02, 2), turn: Math.round(turn) }, "pull"); }, end = () => { el.removeEventListener("pointermove", mv); seal(); }; el.addEventListener("pointermove", mv); el.addEventListener("pointerup", end, { once: true }); el.addEventListener("pointercancel", end, { once: true }); };

  /* ---- erase: only the piece around the paint is worked out, then laid on the photo ---- */
  const heal = () => { const l = marks.current; task.run(async ({ step, signal }) => {
    await step(null, "Filling it in…"); const iw = d.img.width, ih = d.img.height, { m } = place(iw, ih, geo, W), back = m.inverse(), mk = canvas(iw, ih), g = mk.getContext("2d", { willReadFrequently: true }), zoom = Math.hypot(back.a, back.b); g.strokeStyle = "#000"; g.lineCap = g.lineJoin = "round"; let x0 = iw, y0 = ih, x1 = 0, y1 = 0;
    for (const s of l) { const r = s.size * W * zoom; g.lineWidth = r; g.beginPath(); s.pts.forEach(([x, y], i) => { const q = back.transformPoint({ x: x * W, y: y * H }); if (i) g.lineTo(q.x, q.y); else { g.moveTo(q.x, q.y); g.lineTo(q.x + 0.01, q.y); } x0 = Math.min(x0, q.x - r); y0 = Math.min(y0, q.y - r); x1 = Math.max(x1, q.x + r); y1 = Math.max(y1, q.y + r); }); g.stroke(); }
    const pad = Math.max(48, Math.max(x1 - x0, y1 - y0) * 0.75); x0 = Math.floor(clamp(x0 - pad, 0, iw - 1)); y0 = Math.floor(clamp(y0 - pad, 0, ih - 1)); const w = Math.ceil(clamp(x1 + pad, 1, iw)) - x0, h = Math.ceil(clamp(y1 + pad, 1, ih)) - y0; if (w < 12 || h < 12) return;
    const k = Math.min(1, 460 / Math.max(w, h)), sw = Math.max(12, Math.round(w * k)), sh = Math.max(12, Math.round(h * k)), small = canvas(sw, sh), sg = small.getContext("2d", { willReadFrequently: true }); sg.imageSmoothingQuality = "high"; sg.drawImage(d.img, x0, y0, w, h, 0, 0, sw, sh); const px = sg.getImageData(0, 0, sw, sh); sg.clearRect(0, 0, sw, sh); sg.drawImage(mk, x0, y0, w, h, 0, 0, sw, sh); const md = sg.getImageData(0, 0, sw, sh).data, mask = new Uint8Array(sw * sh); let n = 0; for (let i = 0; i < mask.length; i++) if (md[i * 4 + 3] > 20) { mask[i] = 1; n++; } if (n > mask.length * 0.8) throw new Error("That is too much at once. Erase smaller parts, one after another.");
    const worker = new Worker(new URL("./heal.worker.js", import.meta.url), { type: "module" }), out = await new Promise((ok, no) => { signal.addEventListener("abort", () => no(new Error("stopped")), { once: true }); worker.onmessage = ({ data }) => (data.error ? no(new Error("That part could not be filled.")) : ok(data.out)); worker.onerror = () => no(new Error("That part could not be filled.")); worker.postMessage({ px: px.data, mask, w: sw, h: sh }); }).finally(() => worker.terminate());
    sg.putImageData(new ImageData(out, sw, sh), 0, 0); const patch = canvas(w, h), pg = patch.getContext("2d"); pg.imageSmoothingQuality = "high"; const soft = Math.max(1, 1.5 / k); pg.filter = `blur(${soft}px)`; pg.drawImage(mk, x0, y0, w, h, 0, 0, w, h); pg.filter = "none"; pg.drawImage(mk, x0, y0, w, h, 0, 0, w, h); pg.globalCompositeOperation = "source-in"; pg.drawImage(small, 0, 0, w, h); const next = canvas(iw, ih), ng = next.getContext("2d"); ng.drawImage(d.img, 0, 0); ng.drawImage(patch, x0, y0); change({ img: next });
  }).finally(() => { marks.current = []; requestAnimationFrame(() => latest.current()); }); };

  /* ---- crop ---- */
  const rw = d.turn % 2 ? d.img.height : d.img.width, rh = d.turn % 2 ? d.img.width : d.img.height;
  const shapeTo = (v) => { setRatio(v); if (v === "free") return; const r = (Number(v) * rh) / rw, w = r > 1 ? 1 : r, h = r > 1 ? 1 / r : 1; change({ crop: { x: (1 - w) / 2, y: (1 - h) / 2, w, h } }); };
  const grab = (e) => {
    e.preventDefault(); const what = e.target.dataset.k || "all", el = e.currentTarget, r = el.parentElement.getBoundingClientRect(), c = d.crop, x0 = e.clientX, y0 = e.clientY, lock = ratio === "free" ? 0 : (Number(ratio) * rh) / rw, min = 0.05; el.setPointerCapture(e.pointerId);
    const mv = (v) => { const dx = (v.clientX - x0) / r.width, dy = (v.clientY - y0) / r.height; if (what === "all") { change({ crop: { ...c, x: clamp(c.x + dx, 0, 1 - c.w), y: clamp(c.y + dy, 0, 1 - c.h) } }, "crop"); return; }
      const L = what.includes("l"), T = what.includes("t"), Rr = what.includes("r"), B = what.includes("b"), fx = L ? c.x + c.w : c.x, fy = T ? c.y + c.h : c.y; let w = L ? clamp(c.w - dx, min, fx) : Rr ? clamp(c.w + dx, min, 1 - fx) : c.w, h = T ? clamp(c.h - dy, min, fy) : B ? clamp(c.h + dy, min, 1 - fy) : c.h;
      if (lock) { const mw = L ? fx : 1 - fx, mh = T ? fy : 1 - fy; w = Math.min(Math.max(w, h * lock), mw, mh * lock); h = w / lock; } change({ crop: { x: L ? fx - w : fx, y: T ? fy - h : fy, w, h } }, "crop"); };
    const end = () => { el.removeEventListener("pointermove", mv); seal(); }; el.addEventListener("pointermove", mv); el.addEventListener("pointerup", end, { once: true }); el.addEventListener("pointercancel", end, { once: true });
  };
  const turn = () => { const c = d.crop; setRatio("free"); change({ turn: (d.turn + 1) % 4, crop: { x: 1 - c.y - c.h, y: c.x, w: c.h, h: c.w } }); };

  const keys = (e) => {
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== "range") return; const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (mod && k === "z") { e.preventDefault(); go(e.shiftKey ? 1 : -1); } else if (mod && k === "y") { e.preventDefault(); go(1); } else if (mod && k === "s") { e.preventDefault(); setSaving(true); } else if (sel && (k === "delete" || k === "backspace")) { e.preventDefault(); drop(); }
    else if (sel && k.startsWith("arrow") && e.target.type !== "range") { e.preventDefault(); const n = e.shiftKey ? 0.03 : 0.004; setItem(sel.id, { x: sel.x + (k === "arrowright" ? n : k === "arrowleft" ? -n : 0), y: sel.y + (k === "arrowdown" ? n : k === "arrowup" ? -n : 0) }, "keys"); }
  };
  const choose = (t) => { setTab(t); setNote(""); if (t !== "text" && t !== "sticker") setOn(null); };

  const file = async (type, q, most) => { const full = natural(d.img.width, d.img.height, d), c = colour(lay(d.img, d, Math.max(1, Math.round(Math.min(full, most ? full * Math.min(1, most / Math.max(full, place(d.img.width, d.img.height, d, full).H)) : full)))), look); top(c.getContext("2d"), d.items, c.width, c.height); const out = framed(c, d.frame); return toBlob(type === "image/jpeg" ? flat(out) : out, type, q); };

  const S = size.css, cs = S[0] / fb.w, dims = sel && view.current ? reach(canvas(1, 1).getContext("2d"), sel, W) : null; // eslint-disable-line react-hooks/refs
  const Knobs = wide ? <div className="stack">{LIGHT.map(([k, n, min = -100]) => <Slide key={k} label={n} min={min} max={100} value={d.adj[k] || 0} onChange={(v) => change((s) => ({ adj: { ...s.adj, [k]: v } }), k)} />)}</div>
    : <><Slide label={LIGHT.find((l) => l[0] === knob)[1]} min={LIGHT.find((l) => l[0] === knob)[2] ?? -100} max={100} value={d.adj[knob] || 0} onChange={(v) => change((s) => ({ adj: { ...s.adj, [knob]: v } }), knob)} /><div className="pe-grid">{LIGHT.map(([k, n]) => <button key={k} type="button" aria-pressed={k === knob} data-set={!!d.adj[k]} onClick={() => setKnob(k)}>{n}</button>)}</div></>;
  const Chosen = sel && <><div className="row"><button type="button" className="b deep" onClick={() => setOn(null)}><Check size={16} />Done</button><button type="button" className="b" onClick={() => add({ ...sel, id: undefined, x: sel.x + 0.05, y: sel.y + 0.05 })}><Copy size={16} />Copy</button><button type="button" className="b" onClick={() => change((s) => ({ items: [...s.items.filter((o) => o.id !== sel.id), sel] }))}><ArrowUpRight size={16} />Front</button><button type="button" className="b" onClick={drop}><Trash2 size={16} />Delete</button></div></>, Strong = sel && <Slide label="Strength" min={10} max={100} value={sel.alpha ?? 100} show={(v) => `${v}%`} onChange={(alpha) => setItem(sel.id, { alpha }, "alpha")} />;

  return <div className="pe lab" ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Photo editor" onKeyDown={keys}>
    <header><button type="button" className="ib round" aria-label="Close the editor" onClick={() => (canUndo && !leave ? setLeave(true) : close())}><X size={18} /></button>{leave ? <span className="row nowrap pe-leave"><b>Leave without saving?</b><button type="button" className="b bad" onClick={close}>Leave</button><button type="button" className="b" onClick={() => setLeave(false)}>Stay</button></span> : <>
      <button type="button" className="ib round" aria-label="Undo" title="Undo (Ctrl Z)" disabled={!canUndo} onClick={() => go(-1)}><Undo2 size={18} /></button><button type="button" className="ib round" aria-label="Redo" title="Redo (Ctrl Shift Z)" disabled={!canRedo} onClick={() => go(1)}><Redo2 size={18} /></button><span className="grow" />
      <button type="button" className="b" aria-pressed={peek} title="See the photo as it was" onClick={() => setPeek(!peek)}><SplitSquareHorizontal size={16} />Before</button><button type="button" className="b lime" onClick={() => setSaving(true)}><Download size={16} />Save</button></>}</header>
    <div className="pe-stage" ref={stage}><div className="pe-photo" style={{ width: S[0], height: S[1] }}><canvas ref={view} role="img" aria-label="Your photo" style={{ cursor: tab === "draw" || tab === "erase" ? "crosshair" : "default" }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      {cropping && !peek && <div className="pe-crop" style={{ left: `${d.crop.x * 100}%`, top: `${d.crop.y * 100}%`, width: `${d.crop.w * 100}%`, height: `${d.crop.h * 100}%` }} onPointerDown={grab}><i /><i />{["tl", "tr", "bl", "br", ...(ratio === "free" ? ["t", "b", "l", "r"] : [])].map((k) => <span key={k} data-k={k} />)}</div>}
      {sel && dims && !cropping && !peek && <div className="pe-sel" style={{ left: (fb.x + sel.x * W) * cs, top: (fb.y + sel.y * H) * cs, width: dims[0] * cs + 14, height: dims[1] * cs + 14, transform: `translate(-50%, -50%) rotate(${sel.turn}deg)` }}><button type="button" className="pe-x" aria-label="Delete it" onClick={drop}><X size={13} /></button><button type="button" className="pe-pull" aria-label="Pull to resize and turn" onPointerDown={pull}><RotateCw size={13} /></button></div>}</div>
      {task.busy && <div className="pe-busy"><Busy task={task} /></div>}</div>
    <section className="pe-panel" onPointerUp={seal} onKeyUp={seal} aria-label={TABS.find((t) => t[0] === tab)[1]}>
      {tab === "crop" && <><div className="pe-grid">{RATIOS.map(([v, n]) => <button key={v} type="button" aria-pressed={ratio === v} onClick={() => shapeTo(v)}>{n}</button>)}</div><Slide label="Straighten" min={-30} max={30} step={0.5} value={d.tilt} show={(v) => `${v}°`} onChange={(tilt) => change({ tilt }, "tilt")} /><div className="row"><button type="button" className="b" onClick={turn}><RotateCw size={16} />Turn</button><button type="button" className="b" onClick={() => change({ flipX: !d.flipX, tilt: -d.tilt })}><FlipHorizontal2 size={16} />Flip</button><button type="button" className="b" onClick={() => change({ flipY: !d.flipY, tilt: -d.tilt })}><FlipVertical2 size={16} />Upside down</button><button type="button" className="b deep" onClick={() => choose("adjust")}><Check size={16} />Done</button></div></>}
      {tab === "adjust" && <><div className="row"><button type="button" className="b lime" onClick={() => change({ adj: { ...d.adj, ...auto(laid) } })}><Wand2 size={16} />Make it better</button><button type="button" className="b" disabled={!Object.values(d.adj).some(Boolean)} onClick={() => change({ adj: {} })}>Reset</button></div>{Knobs}</>}
      {tab === "filter" && <><div className="pe-looks">{FILTERS.map(([k, n]) => <button key={k} type="button" aria-pressed={d.filter === k} onClick={() => change({ filter: k, amount: 100 })}><Mini img={d.img} geo={d} look={k} /><span>{n}</span></button>)}</div>{d.filter !== "none" && <Slide label="How much" value={d.amount} show={(v) => `${v}%`} onChange={(amount) => change({ amount }, "amount")} />}</>}
      {tab === "text" && (sel?.type === "text" ? <><Area label="Words" rows={wide ? 2 : 1} value={sel.text} onChange={(text) => setItem(sel.id, { text }, "text")} />{Chosen}<div className="pe-grid">{Object.entries(FONTS).map(([k, v]) => <button key={k} type="button" aria-pressed={sel.font === k} style={{ font: v[1].replace("{}", 14) }} onClick={() => setItem(sel.id, { font: k })}>{v[0]}</button>)}</div><Dots label="Colour" value={sel.color} onChange={(color) => setItem(sel.id, { color }, "color")} /><Seg label="Style" value={sel.back} onChange={(back) => setItem(sel.id, { back })} options={[["none", "None"], ["shadow", "Shadow"], ["line", "Outline"], ["box", "Box"]]} />{(sel.back === "box" || sel.back === "line") && <Dots label={sel.back === "box" ? "Box colour" : "Outline colour"} value={sel.color2} onChange={(color2) => setItem(sel.id, { color2 }, "color2")} />}{Strong}</> : <><button type="button" className="b lime" onClick={() => add({ type: "text", text: "Your words", font: "bold", color: "#ffffff", color2: "#14170f", back: "shadow", size: 0.11 })}><Type size={16} />Add words</button><p className="hush">Tap words on the photo to change them. Drag to move. Pull the corner to resize and turn.</p></>)}
      {tab === "draw" && <><Seg label="Pen" value={pen.soft} onChange={(soft) => setPen({ ...pen, soft })} options={[[false, "Pen"], [true, "Highlighter"]]} /><Dots label="Colour" value={pen.color} onChange={(color) => setPen({ ...pen, color })} /><Slide label="Thickness" min={2} max={60} value={pen.size} onChange={(v) => setPen({ ...pen, size: v })} /></>}
      {tab === "sticker" && <>{sel && sel.type !== "text" ? <>{Chosen}{sel.type === "shape" && <Dots label="Colour" value={sel.color} onChange={(color) => setItem(sel.id, { color }, "color")} />}{Strong}</> : <><div className="pe-emoji">{EMOJI.map((x) => <button key={x} type="button" aria-label={`Add ${x}`} onClick={() => add({ type: "emoji", text: x, size: 0.2 })}>{x}</button>)}</div><div className="pe-grid">{SHAPES.map(([k, n]) => <button key={k} type="button" onClick={() => add({ type: "shape", kind: k, color: k === "block" ? "#14170f" : "#e5392f", size: 0.3 })}>{n}</button>)}</div><Drop small title="Add a photo or logo" onFiles={([f]) => task.run(async () => { const x = await picture(f); add({ type: "pic", img: shrink(x.img, 1600), size: 0.4 }); })} /></>}</>}
      {tab === "erase" && <><p>Paint over a word, a spot or a thing. It is filled with what is around it.</p><Slide label="Brush" min={4} max={80} value={rub} onChange={setRub} />{task.error && <p role="alert" className="oops">{task.error}</p>}<p className="hush">Small things on calm backgrounds work best. Paint again to improve it.</p></>}
      {tab === "frame" && <><Seg label="" value={d.frame.kind} onChange={(kind) => change({ frame: { ...d.frame, kind } })} options={[["none", "None"], ["plain", "Border"], ["soft", "Soft"], ["polaroid", "Polaroid"], ["round", "Round"]]} />{d.frame.kind !== "none" && <><Slide label="Size" min={1} max={25} value={d.frame.size} onChange={(v) => change((s) => ({ frame: { ...s.frame, size: v } }), "fsize")} />{d.frame.kind !== "round" && <Dots label="Colour" value={d.frame.color} onChange={(color) => change((s) => ({ frame: { ...s.frame, color } }), "fcolor")} />}</>}</>}
      {note && <p role="status" className="ok">{note}</p>}
    </section>
    <nav className="pe-tabs" aria-label="Editing">{TABS.map(([k, n, Icon]) => <button key={k} type="button" aria-pressed={k === tab} onClick={() => choose(k)}><Icon size={20} /><span>{n}</span></button>)}</nav>
    {saving && <SaveBox p={p} d={d} make={file} close={() => setSaving(false)} onDone={() => setNote("Saved to your downloads.")} />}
  </div>;
}

function Mini({ img, geo, look }) {
  const ref = useRef(null);
  useEffect(() => { const c = colour(lay(img, geo, 120), mix({}, look, 100)), g = ref.current.getContext("2d"), k = Math.max(80 / c.width, 80 / c.height); g.clearRect(0, 0, 80, 80); g.drawImage(c, (80 - c.width * k) / 2, (80 - c.height * k) / 2, c.width * k, c.height * k); }, [img, geo.crop, geo.turn, geo.flipX, geo.flipY, geo.tilt, look]); // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} width={80} height={80} aria-hidden="true" />;
}

function SaveBox({ p, d, make, close, onDone }) {
  const [type, setType] = useState(p.png || d.frame.kind === "round" ? "image/png" : "image/jpeg"), [q, setQ] = useState(92), [most, setMost] = useState(0), task = useTask(), box = useRef(null), name = `${p.name}-edited.${EXT[type]}`;
  useEffect(() => { box.current.showModal(); }, []);
  const go = (then) => task.run(async ({ step }) => { await step(null, "Making the picture…"); await then(await make(type, q / 100, most)); });
  const send = (id) => go(async (b) => { hand([new File([b], name, { type })]); location.hash = `#/t/${id}`; });
  return <dialog ref={box} className="pop" aria-label="Save the photo" onClose={close} onClick={(e) => e.target === box.current && close()}><div className="lid"><h2>Save the photo</h2><button type="button" className="ib" aria-label="Close" onClick={close}><X size={18} /></button></div><div className="stack">
    <Seg label="Kind" value={type} onChange={setType} options={[["image/jpeg", "JPG"], ["image/png", "PNG"], ["image/webp", "WebP"]]} />{type !== "image/png" && <Slide label="Quality" min={40} max={100} value={q} show={(v) => `${v}%`} onChange={setQ} />}<Seg label="Longest side" value={most} onChange={setMost} options={[[0, "Full size"], [2048, "2048"], [1080, "1080"]]} /><Busy task={task} />
    <div className="row"><button type="button" className="b lime" disabled={task.busy} onClick={() => go(async (b) => { download(b, name); onDone(); close(); })}><Download size={16} />Download</button>{canShare(new Blob([""], { type }), name) && <button type="button" className="b" disabled={task.busy} onClick={() => go((b) => navigator.share({ files: [new File([b], name, { type })] }).catch(() => {}))}><Share2 size={16} />Share</button>}</div>
    <div className="f"><span>Or go on in another tool</span><div className="row">{[["background", "Remove background"], ["exact-size", "Exact size"], ["images-to-pdf", "Make a PDF"], ["compress-image", "Compress"]].map(([id, n]) => <button key={id} type="button" className="b" disabled={task.busy} onClick={() => send(id)}>{n}</button>)}</div></div></div></dialog>;
}
