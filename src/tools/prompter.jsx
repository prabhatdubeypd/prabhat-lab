import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AArrowDown, AArrowUp, ChevronsLeft, ChevronsRight, Circle, CirclePause, CirclePlay, FlipHorizontal2, Mic, Pause, PictureInPicture2, Play, Plus, RotateCcw, Settings2, Smartphone, Star, SwitchCamera, Trash2, Video, X } from "lucide-react";
import { Area, Busy, CopyBtn, Player, Save, Seg, Slide, Sure, Text, Tick } from "./kit.jsx";
import { put, uid, useSaved } from "./data.js";
import { hand } from "./inbox.js";
import { QrMark } from "./qrs.jsx";
import { join, newCode } from "./remote.js";
import { FILM, stamp, useRecorder, warm } from "./recorder.js";
import { clock, useNow, useTask } from "./use.js";
import { apple } from "../install.js";
import { canFloat } from "./canfloat.js";
import { canFollow, checkScript, mayRecordToo, useFollow } from "./follow.js";
import { firstTalk, TALKS } from "../pipai/voice.js";

const INKS = [["#ffffff", "White"], ["#dfff4f", "Lime"], ["#ffd84a", "Yellow"], ["#7fe3ff", "Sky blue"], ["#111111", "Black"]];
let KEPT = []; // the takes stay while another tool is open, until the page is closed
const EMPTY = [], FIRST = { wpm: 130, size: 34, tall: 44, side: 6, mirror: false, shape: "reel", face: "user", follow: false, count: true, cam: "", mic: "", place: "top", shade: 0, color: "#ffffff", align: "left", sharp: "hd", grid: false, lit: true, lens: false, goal: 0, hears: false, tongue: "" };
const SHAPES = { reel: ["Reel 9:16", 9 / 16], full: ["Widest 3:4", 3 / 4], wide: ["YouTube 16:9", 16 / 9], square: ["Square", 1] };

/** The script as short lines, each with the time it takes to say. [pause 3] waits; any other [note] is shown in colour and not read. */
function parts(text, wpm) {
  return text.replace(/\s*(\[[^\]\n]{1,60}\])\s*/g, "\n$1\n").split("\n").flatMap((row) => {
    const t = row.trim(); if (!t) return [];
    const cue = /^\[(.+)\]$/.exec(t); if (cue) { const p = /^pause\s*(\d+(?:\.\d+)?)?/i.exec(cue[1]); return [{ text: cue[1], cue: true, secs: p ? Math.min(30, Number(p[1] || 1.5)) : 0.6 }]; }
    return (t.match(/[^.!?।]+[.!?।]*["”’)]*\s*/g) || [t]).map((s) => ({ text: s.trim(), cue: false, secs: Math.max(0.5, (s.trim().split(/\s+/).length / wpm) * 60) })).filter((s) => s.text);
  });
}
/** What to ask the camera for. Phones turn the picture themselves, so it is always asked lying down: a standing size makes Chrome cut a narrow strip out of the middle, which looks like a big zoom. 4:3 is the whole sensor. */
const asked = (o) => { const k = o.sharp === "4k" ? 2 : 1, four = o.shape === "full" || o.shape === "square"; return { ...(o.cam ? { deviceId: { ideal: o.cam } } : { facingMode: o.face }), width: { ideal: 1920 * k }, height: { ideal: (four ? 1440 : 1080) * k }, frameRate: { ideal: 30 }, resizeMode: { ideal: "none" } }; };
const TOUCH = matchMedia("(pointer: coarse)").matches, near = (v, a, b) => Math.min(b, Math.max(a, v));
/** Phones name their cameras "camera2 2, facing back". */
const lens = (d, l) => { const side = /front|user/i.test(d.label) ? "Front" : /back|rear|environment/i.test(d.label) ? "Back" : ""; if (!side) return d.label; const same = l.filter((x) => (side === "Front" ? /front|user/i : /back|rear|environment/i).test(x.label)); return same.length > 1 ? `${side} camera ${same.indexOf(d) + 1}` : `${side} camera`; };
const sum = (l) => l.reduce((a, x) => a + x.secs, 0);

/** The words. They move by speaking time, not by pixels, so a big and a small screen take equally long. */
function Words({ list, o, run, onEnd, onLine, onPick, jump: jumpRef, chase, at = 0.3 }) {
  const box = useRef(null), pos = useRef({ i: 0, p: 0 }), [cur, setCur] = useState(0), hear = useRef({});
  useEffect(() => { hear.current = { onEnd, onLine }; });
  const rows = () => box.current.querySelectorAll("[data-i]");
  const lit = useRef(null), light = useCallback((r, p) => { const w = r.children; if (!w.length) return; let n = r.textContent.length * p, k = 0; while (k < w.length - 1 && n > w[k].textContent.length + 1) { n -= w[k].textContent.length + 1; k++; } if (lit.current !== w[k]) { lit.current?.removeAttribute("data-lit"); w[k].setAttribute("data-lit", ""); lit.current = w[k]; } }, []);
  const show = useCallback((soft) => { const el = box.current, r = el && rows()[pos.current.i]; if (!r) return; const y = r.offsetTop + r.offsetHeight * pos.current.p - el.clientHeight * at, d = y - el.scrollTop; el.scrollTop = soft === true && Math.abs(d) > 1 ? el.scrollTop + d * 0.09 + Math.sign(d) : y; light(r, pos.current.p); }, [at, light]);
  const go = useCallback((x, by) => { const i = by ? Math.max(0, Math.min(pos.current.i, rows().length - 1) + x) : x; pos.current = { i, p: 0 }; setCur(i); show(); }, [show]);
  useEffect(() => { if (jumpRef) jumpRef.current = go; }, [go, jumpRef]);
  useEffect(() => { show(); const r = new ResizeObserver(show); r.observe(box.current); return () => r.disconnect(); }, [show, o.size, o.side, o.tall]);
  useEffect(() => {
    if (!run || !list.length) return; let f, last = performance.now(); const w = box.current.ownerDocument.defaultView;
    if (pos.current.i >= list.length) pos.current = { i: 0, p: 0 };
    hear.current.onLine?.(pos.current.i);
    if (chase) { // the voice says where; the words glide there
      const glide = () => { const c = chase.current, q = pos.current; if (c && (c.i !== q.i || c.p !== q.p)) { const turn = c.i !== q.i; pos.current = { i: c.i, p: c.p }; if (turn) { setCur(c.i); hear.current.onLine?.(c.i); } } show(true); if (c && c.i >= list.length - 1 && c.p > 0.97) { hear.current.onEnd?.(); return; } f = w.requestAnimationFrame(glide); }; f = w.requestAnimationFrame(glide); return () => w.cancelAnimationFrame(f);
    }
    const tick = (n) => { const q = pos.current; let dt = Math.min(0.25, (n - last) / 1000); last = n;
      while (dt > 0 && q.i < list.length) { const left = list[q.i].secs * (1 - q.p); if (dt < left) { q.p += dt / list[q.i].secs; dt = 0; } else { dt -= left; q.i++; q.p = 0; if (q.i < list.length) { setCur(q.i); hear.current.onLine?.(q.i); } } }
      if (q.i >= list.length) { q.i = list.length - 1; q.p = 1; show(); q.i = list.length; hear.current.onEnd?.(); return; }
      show(); f = w.requestAnimationFrame(tick); };
    f = w.requestAnimationFrame(tick); return () => w.cancelAnimationFrame(f);
  }, [run, list, show, chase]);
  // moved by hand: go on from the line that is at the mark now
  const byHand = () => { if (run) return; const y = box.current.scrollTop + box.current.clientHeight * at; let i = 0; for (const r of rows()) { if (r.offsetTop > y) break; i = Number(r.dataset.i); } if (i !== Math.min(pos.current.i, list.length - 1)) { pos.current = { i, p: 0 }; setCur(i); } };
  return <div ref={box} className="tp-words" onScroll={byHand} style={{ "--tp-ink": o.color, "--tp-glow": o.color === "#111111" ? "255 255 255" : "0 0 0", textAlign: o.align, fontSize: o.size, paddingInline: `${o.side}%`, transform: o.mirror ? "scaleX(-1)" : undefined }}><div style={{ height: "60%" }} />{list.map((x, i) => <p key={i} data-i={i} data-on={i === cur} data-cue={x.cue} onClick={() => { go(i); onPick?.(i); }}>{x.cue || !o.lit ? x.text : x.text.split(/\s+/).map((w, k) => <Fragment key={k}>{k > 0 && " "}<span>{w}</span></Fragment>)}</p>)}<div style={{ height: "90%" }} /></div>;
}

/** How loud it is now, 0 to 1, and whether somebody is speaking. Listened to here and kept nowhere. */
function useVoice(stream) {
  const [level, setLevel] = useState(0), [talks, setTalks] = useState(false);
  useEffect(() => {
    if (!stream?.getAudioTracks().length) return;
    const ctx = new AudioContext(), an = ctx.createAnalyser(), d = new Uint8Array(1024); an.fftSize = 1024; ctx.createMediaStreamSource(new MediaStream(stream.getAudioTracks())).connect(an); ctx.resume().catch(() => {});
    let floor = 4, heard = 0;
    const t = setInterval(() => { an.getByteTimeDomainData(d); let e = 0; for (const v of d) e += (v - 128) ** 2; const m = Math.sqrt(e / d.length), n = performance.now(); floor = m < floor ? m : Math.min(12, floor + 0.01); if (m > Math.max(2.2, floor * 2.4)) heard = n; setLevel(Math.min(1, m / 24)); setTalks(n - heard < 900 && heard > 0); }, 90);
    return () => { clearInterval(t); setLevel(0); setTalks(false); ctx.close().catch(() => {}); };
  }, [stream]);
  return [level, talks];
}

/** Cuts the camera picture to the chosen shape, and zooms, when the camera itself does not do it. close() is the zoom now, or 0 when the camera zooms itself. */
function shaped(video, stream, ratio, close) {
  const vw = video.videoWidth, vh = video.videoHeight; if (!vw || (!close() && Math.abs(vw / vh / ratio - 1) < 0.03)) return [stream, () => {}];
  const w = Math.min(vw, vh * ratio), h = w / ratio, c = document.createElement("canvas"), low = Math.min(w, h), side = [2160, 1440, 1080, 720, 540].find((x) => x <= low * 1.2) || low, k = side / low; c.width = Math.round((w * k) / 2) * 2; c.height = Math.round((h * k) / 2) * 2; /* only usual sizes: many phones refuse to record an odd one */ const g = c.getContext("2d", { alpha: false }); let on = true;
  const paint = () => { if (!on) return; const z = close() || 1, a = w / z, b = h / z; g.drawImage(video, (vw - a) / 2, (vh - b) / 2, a, b, 0, 0, c.width, c.height); if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(paint); else requestAnimationFrame(paint); }; paint();
  return [new MediaStream([...c.captureStream(30).getVideoTracks(), ...stream.getAudioTracks()]), () => { on = false; }];
}

function Stage({ list, o, set, camera, close, onTake, far: farRef }) {
  const [stream, setStream] = useState(null), [bad, setBad] = useState(""), [run, setRun] = useState(false), [n, setN] = useState(0), [menu, setMenu] = useState(false), [gone, setGone] = useState(false), [gear, setGear] = useState(EMPTY), [caps, setCaps] = useState(EMPTY), [zoom, setZoom] = useState(1), [light, setLight] = useState(0), [aim, setAim] = useState(null), [self, setSelf] = useState(true), [flat, setFlat] = useState(false), [lamp, setLamp] = useState(false), [fit, setFit] = useState(false), [quiet, setQuiet] = useState(false), [left, setLeft] = useState(0), full = useRef(null), touch = useRef(0), vid = useRef(null), jump = useRef(null), log = useRef([]), stopShape = useRef(() => {}), cut = useRef(false);
  const rec = useRecorder(FILM), [level, talks] = useVoice(stream), on = rec.state === "on", hears = o.hears && canFollow && (!camera || mayRecordToo), rolls = run && (hears || !o.follow || !stream || talks), chase = useRef(null), [from, setFrom] = useState(0), [pace, setPace] = useState(0), [deaf, setDeaf] = useState("");
  useFollow({ on: hears && run && !deaf, list, lang: o.tongue || firstTalk, start: () => chase.current?.i || 0, to: (i, p) => { chase.current = { i, p }; }, pace: setPace, bad: setDeaf });
  useNow(on ? 250 : 0);
  useEffect(() => {
    if (!camera) return; let s = null, off = false; 
    (async () => {
      try {
        s = await navigator.mediaDevices.getUserMedia({ video: asked({ shape: o.shape, face: o.face, cam: o.cam, sharp: o.sharp }), audio: { ...(o.mic && { deviceId: { ideal: o.mic } }), echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
        if (off) return s.getTracks().forEach((t) => t.stop()); setBad(""); setStream(s); const v = s.getVideoTracks()[0], c = v.getCapabilities?.() || {}, now = v.getSettings?.() || {}; setCaps(c); setZoom(1); if (c.zoom && now.zoom !== 1) v.applyConstraints({ advanced: [{ zoom: near(1, c.zoom.min, c.zoom.max) }] }).catch(() => {}); setLight(now.exposureCompensation || 0); setSelf(now.facingMode ? now.facingMode === "user" : !o.cam && o.face === "user"); setLamp(false); vid.current.srcObject = s; vid.current.play().catch(() => {}); warm(s).then(() => !off && setFit(true));
        const all = await navigator.mediaDevices.enumerateDevices(); if (!off) setGear(all.filter((d) => d.deviceId && d.label));
      } catch (e) { if (!off) setBad(e?.name === "NotAllowedError" ? "The camera is not allowed. Tap the lock next to the address, allow the camera and microphone, then open this again." : e?.name === "NotFoundError" ? "No camera was found on this device." : "The camera could not start. Close other apps that use it and try again."); }
    })();
    return () => { off = true; s?.getTracks().forEach((t) => t.stop()); setStream(null); };
  }, [camera, o.shape, o.face, o.cam, o.mic, o.sharp]);
  const tune = (x) => stream?.getVideoTracks()[0].applyConstraints({ advanced: [x] }).catch(() => {});
  // zoom: by the camera itself, or else by cutting the picture. A slow camera gets only the newest step.
  const own = caps.zoom?.max > caps.zoom?.min, low = own ? caps.zoom.min : 1, high = own ? Math.min(caps.zoom.max, 10) : 5, digital = own ? 1 : zoom, zooms = useRef({}), next = useRef(null);
  useEffect(() => { zooms.current = { zoom, own, low, high }; });
  const zoomTo = useCallback((v) => { const q = zooms.current, z = Math.round(near(v, q.low, q.high) * 100) / 100; q.zoom = z; setZoom(z); if (!q.own) return; const busy = next.current !== null; next.current = z; if (busy) return; (async () => { while (next.current !== null) { const x = next.current; await stream?.getVideoTracks()[0]?.applyConstraints({ advanced: [{ zoom: x }] }).catch(() => {}); if (next.current === x) next.current = null; } })(); }, [stream]);
  const locked = !own && flat && rec.state !== "idle"; // this recording takes the camera as it is
  useEffect(() => {
    const el = full.current; if (!camera || locked) return; let from = null; const far = (e) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    const down = (e) => { from = e.touches.length === 2 ? { d: far(e), z: zooms.current.zoom } : null; }, move = (e) => { if (!from || e.touches.length !== 2) return; e.preventDefault(); zoomTo(from.z * far(e) / from.d); };
    el.addEventListener("touchstart", down, { passive: true }); el.addEventListener("touchmove", move, { passive: false }); return () => { el.removeEventListener("touchstart", down); el.removeEventListener("touchmove", move); };
  }, [camera, locked, zoomTo]);
  const steps = [...(low < 0.95 ? [low] : []), 1, 2, ...(high >= 5 ? [5] : [])].filter((x) => x <= high), nowAt = steps.findLastIndex((x) => zoom >= x - 0.01);
  // a tap on the picture makes that place sharp, on cameras that can
  const focus = (e) => {
    if (!caps.focusMode?.includes("single-shot") || !vid.current?.videoWidth) return; const b = e.currentTarget.getBoundingClientRect(), v = vid.current, ratio = b.width / b.height, w = Math.min(v.videoWidth, v.videoHeight * ratio), h = w / ratio, x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
    tune({ pointsOfInterest: [{ x: 0.5 + ((self ? 1 - x : x) - 0.5) * (w / v.videoWidth) / digital, y: 0.5 + (y - 0.5) * (h / v.videoHeight) / digital }], focusMode: "single-shot" }); setAim({ x: e.clientX - b.left, y: e.clientY - b.top, id: uid() });
  };
  useEffect(() => { if (!aim) return; const t = setTimeout(() => { setAim(null); if (caps.focusMode?.includes("continuous")) stream?.getVideoTracks()[0]?.applyConstraints({ advanced: [{ focusMode: "continuous" }] }).catch(() => {}); }, 5000); return () => clearTimeout(t); }, [aim, caps, stream]);
  // while recording only the words stay; a touch brings the buttons back
  const stir = () => { touch.current = performance.now(); setQuiet(false); };
  useEffect(() => { if (!on || menu) return; touch.current = performance.now(); const t = setInterval(() => performance.now() - touch.current > 2600 && setQuiet(true), 400); return () => { clearInterval(t); setQuiet(false); }; }, [on, menu]);
  useEffect(() => { let lock, off = false; const ask = () => navigator.wakeLock?.request("screen").then((l) => { if (off) l.release(); else lock = l; }, () => {}); ask(); const back = () => !document.hidden && ask(); document.addEventListener("visibilitychange", back); return () => { off = true; lock?.release(); document.removeEventListener("visibilitychange", back); }; }, []);
  // a finished take is given to the page behind
  const given = useRef(null); useEffect(() => { if (rec.clip && given.current !== rec.clip) { given.current = rec.clip; onTake({ ...rec.clip, id: uid(), secs: rec.secs(), subs: log.current }); } if (gone && rec.state === "idle") close(); }, [rec, onTake, gone, close]);
  const line = (i) => { setLeft(sum(list.slice(i))); if (rec.state !== "on") return; const t = rec.secs(), l = log.current; if (l.length) l.at(-1).b = Math.max(l.at(-1).a + 0.2, t); if (!list[i].cue) l.push({ id: uid(), a: t, b: t + list[i].secs, text: list[i].text }); };
  const begin = () => { log.current = []; cut.current = false; const [s, done] = shaped(vid.current, stream, SHAPES[o.shape][1], () => (own || (!TOUCH && zooms.current.zoom === 1 && !cut.current) ? 0 : zooms.current.zoom)); cut.current = s !== stream; setFlat(s === stream); stopShape.current = done; rec.start(s, () => stopShape.current()); setRun(true); };
  const latest = useRef(null); useEffect(() => { latest.current = begin; });
  useEffect(() => { if (!n) return; const t = setTimeout(() => { if (n === 1) latest.current(); setN(n - 1); }, 900); return () => clearTimeout(t); }, [n]);
  const press = () => { if (on || rec.state === "paused") { rec.stop(); setRun(false); return; } if (n) return setN(0); chase.current = { i: from, p: 0 }; jump.current?.(from); if (o.count) setN(3); else begin(); }, top = () => { setFrom(0); chase.current = { i: 0, p: 0 }; jump.current?.(0); };
  const hold = () => { rec.pause(); setRun(on ? false : true); };
  const leave = () => { if (rec.state !== "idle") { setRun(false); setGone(true); if (rec.state !== "saving") rec.stop(); } else close(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
  const keys = useRef(null); useEffect(() => { keys.current = { leave, press }; });
  useEffect(() => { full.current.focus(); const k = (e) => { if (e.target.matches?.("input, select")) return; const s = { ArrowUp: 5, ArrowDown: -5 }[e.key]; if (s) { e.preventDefault(); set({ wpm: Math.min(260, Math.max(50, o.wpm + s)) }); } else if ([" ", "PageDown", "ArrowRight", "Enter"].includes(e.key)) { if (e.key === "Enter" && e.target.matches?.("button")) return; e.preventDefault(); setRun((r) => !r); } else if (["PageUp", "ArrowLeft"].includes(e.key)) { e.preventDefault(); jump.current?.(0); } else if (e.key === "Escape") keys.current.leave(); }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [o.wpm, set]);
  // the phone in the hand: it can press what is here, and nothing else
  useEffect(() => {
    farRef.current = { look: () => ({ cam: camera, run, n, rec: rec.state, secs: Math.round(rec.secs()), wpm: o.wpm, fit: !!stream && fit }),
      act: (d) => { if (d === "roll") setRun((r) => !r); else if (d === "top") jump.current?.(0); else if (d === "back") jump.current?.(-1, true); else if (d === "slower" || d === "faster") set({ wpm: Math.min(260, Math.max(50, o.wpm + (d === "faster" ? 10 : -10))) }); else if (d === "record" && camera && stream && fit && rec.state !== "saving") press(); } };
    return () => { farRef.current = null; };
  });
  const live = on || rec.state === "paused", cams = gear.filter((d) => d.kind === "videoinput"), mics = gear.filter((d) => d.kind === "audioinput"), ratio = SHAPES[o.shape][1];
  return createPortal(<div ref={full} className="lab tp" tabIndex={-1} role="dialog" aria-modal="true" aria-label="Teleprompter" data-cam={camera} data-place={o.place} data-quiet={quiet || undefined} style={{ "--tp-shade": o.shade / 100 }} onPointerMove={stir} onPointerDown={stir} onClickCapture={(e) => { if (quiet && !e.target.closest(".tp-rec")) { e.stopPropagation(); stir(); } }}>
    {camera && <div className="tp-cam" data-shape={o.shape}><div className="tp-shot" style={{ aspectRatio: ratio, width: `min(100vw, ${100 * ratio}dvh)` }} onClick={focus}><video ref={vid} muted playsInline disablePictureInPicture style={{ transform: `scale(${self ? -digital : digital}, ${digital})` }} />{o.grid && <i className="tp-grid" aria-hidden="true" />}{aim && <i key={aim.id} className="tp-aim" aria-hidden="true" style={{ left: aim.x, top: aim.y }} />}</div></div>}
    <div className="tp-panel" style={camera && o.place !== "full" ? { height: `${o.tall}%` } : undefined}><Words list={list} o={o} at={camera && o.place === "top" ? 0.16 : 0.3} run={rolls} jump={jump} chase={hears && !deaf ? chase : undefined} onPick={(i) => { chase.current = { i, p: 0 }; setFrom(i); }} onLine={line} onEnd={() => { setRun(false); setLeft(0); setFrom(0); }} />{!camera && <i className="tp-mark" aria-hidden="true" />}</div>
    <button type="button" className="ib round tp-x" aria-label="Close" onClick={leave}><X size={20} /></button>
    {camera && (on || rec.state === "paused") && <b className="tp-clock" role="timer"><Circle size={11} fill="currentColor" />{clock(rec.secs())}{o.goal > 0 && <em data-late={rec.secs() > o.goal || undefined}>of {clock(o.goal)}</em>}{left > 0 && <em>{clock(left)} of words left</em>}</b>}
    {camera && !live && !n && from > 0 && list[from] && <p className="tp-from">Starts at “{list[from].text.slice(0, 34)}{list[from].text.length > 34 && "…"}”</p>}
    {on && o.lens && Math.floor(rec.secs()) % 20 > 16 && <b className="tp-lens" role="status">Look at the lens</b>}{run && pace > 175 && <b className="tp-lens" role="status">A little slower</b>}
    {n > 0 && <b className="tp-count" role="status">{n}</b>}
    {bad && <p className="oops tp-bad" role="alert">{bad}</p>}
    <div className="tp-foot">{menu && <div className="tp-menu">{camera && !locked && <Slide label="Zoom" min={low} max={high} step={0.1} value={zoom} show={(v) => `${v.toFixed(1)}×`} onChange={zoomTo} />}{camera && caps.exposureCompensation?.max > caps.exposureCompensation?.min && <Slide label="Brightness" min={caps.exposureCompensation.min} max={caps.exposureCompensation.max} step={caps.exposureCompensation.step || 0.1} value={light} show={(v) => (v > 0 ? `+${v.toFixed(1)}` : v.toFixed(1))} onChange={(v) => { setLight(v); tune({ exposureCompensation: v }); }} />}{camera && caps.torch && <Tick label="Light on the back" value={lamp} onChange={(v) => { setLamp(v); tune({ torch: v }); }} />}<Slide label="Speed" min={50} max={260} step={5} value={o.wpm} show={(v) => `${v} words a minute`} onChange={(wpm) => set({ wpm })} /><Slide label="Letter size" min={18} max={120} value={o.size} onChange={(size) => set({ size })} />{camera && <Slide label="Height of the words" min={22} max={80} value={o.tall} show={(v) => `${v}%`} onChange={(tall) => set({ tall })} />}<Slide label="Side space" min={2} max={34} value={o.side} show={(v) => `${v}%`} onChange={(side) => set({ side })} />{camera && <Slide label="Shade behind the words" max={80} step={5} value={o.shade} show={(v) => (v ? `${v}%` : "None, see-through")} onChange={(shade) => set({ shade })} />}
      {camera && <Seg label="Where the words are" value={o.place} onChange={(place) => set({ place })} options={[["top", "Top"], ["middle", "Middle"], ["full", "Whole screen"]]} />}<Seg label="Words" value={o.align} onChange={(align) => set({ align })} options={[["left", "Left"], ["center", "Centre"]]} /><div className="f"><span>Colour of the words</span><div className="row tp-inks">{INKS.map(([c, n]) => <button key={c} type="button" aria-label={n} aria-pressed={o.color === c} style={{ background: c }} onClick={() => set({ color: c })} />)}</div></div>
      {camera && !live && <Seg label="Video quality" value={o.sharp} onChange={(sharp) => set({ sharp })} options={[["hd", "Full HD"], ["4k", "4K, if the camera has it"]]} />}{camera && <Tick label="Lines to sit straight" value={o.grid} onChange={(grid) => set({ grid })} />}
      {canFollow && (!camera || mayRecordToo) && <><Tick label="Follow my voice" value={o.hears} onChange={(v) => { setDeaf(""); set({ hears: v }); }} />{o.hears && <><label className="f"><span>I speak</span><select value={o.tongue || firstTalk} onChange={(e) => set({ tongue: e.target.value })}>{TALKS.map(([v, x]) => <option key={v} value={v}>{x}</option>)}</select></label><p className="hush">Your browser listens for the words. In Chrome, Google hears what you say. Pip Lab does not.</p>{deaf && <p className="oops">{deaf}</p>}</>}</>}<Tick label="Light the word to say" value={o.lit} onChange={(lit) => set({ lit })} />{camera && <Tick label="Remind me to look at the lens" value={o.lens} onChange={(lens) => set({ lens })} />}{camera && <Seg label="The video should be" value={o.goal} onChange={(goal) => set({ goal })} options={[[0, "Any length"], [15, "15 s"], [30, "30 s"], [60, "60 s"], [90, "90 s"]]} />}{camera && !o.hears && <Tick label="Wait when I stop talking" value={o.follow} onChange={(follow) => set({ follow })} />}{camera && <Tick label="Count 3, 2, 1 first" value={o.count} onChange={(count) => set({ count })} />}
      {cams.length > 1 && !live && <label className="f"><span>Camera</span><select value={o.cam} onChange={(e) => set({ cam: e.target.value })}><option value="">Automatic</option>{cams.map((d) => <option key={d.deviceId} value={d.deviceId}>{lens(d, cams)}</option>)}</select></label>}{mics.length > 1 && !live && <label className="f"><span>Microphone</span><select value={o.mic} onChange={(e) => set({ mic: e.target.value })}><option value="">Automatic</option>{mics.map((d) => <option key={d.deviceId} value={d.deviceId}>{d.label}</option>)}</select></label>}</div>}
      {camera && stream && level < 0.02 && <div className="tp-level" role="img" aria-label="Sound level"><Mic size={14} /><span><i style={{ transform: `scaleX(${level})` }} /></span><em>No sound yet</em></div>}
      {camera && stream && !locked && !menu && <div className="tp-zoom" role="group" aria-label="Zoom">{steps.map((x, i) => <button key={x} type="button" aria-pressed={i === nowAt} aria-label={`Zoom ${x.toFixed(1)}`} onClick={() => zoomTo(x)}>{i === nowAt ? `${Number(zoom.toFixed(1))}×` : Number(x.toFixed(1))}</button>)}</div>}
      <div className="tp-keys"><button type="button" className="ib round" aria-label="Back to the start" onClick={top}><RotateCcw size={19} /></button><button type="button" className="ib round" aria-label={run ? "Stop the words" : "Roll the words"} onClick={() => setRun(!run)}>{run ? <Pause size={19} /> : <Play size={19} />}</button>
        {camera ? <button type="button" className="tp-rec" data-on={on || rec.state === "paused"} disabled={!stream || !fit || rec.state === "saving"} aria-label={on ? "Stop recording" : n ? "Cancel" : "Record"} onClick={press}><i /></button> : <button type="button" className="ib round" aria-label="Mirror" aria-pressed={o.mirror} onClick={() => set({ mirror: !o.mirror })}><FlipHorizontal2 size={19} /></button>}
        {camera && live && <button type="button" className="ib round" aria-label={on ? "Pause the recording" : "Go on recording"} onClick={hold}>{on ? <CirclePause size={21} /> : <CirclePlay size={21} />}</button>}{camera && !live && <button type="button" className="ib round" aria-label="Other camera" disabled={rec.state !== "idle"} onClick={() => set({ cam: "", face: o.face === "user" ? "environment" : "user" })}><SwitchCamera size={19} /></button>}<button type="button" className="ib round" aria-label="Settings" aria-pressed={menu} onClick={() => setMenu(!menu)}><Settings2 size={19} /></button></div>
      {rec.state === "saving" ? <p role="status" className="tp-note">Saving the take…</p> : stream && !fit && <p role="status" className="tp-note">Getting ready to record…</p>}</div></div>, document.body);
}

/** Shows the code for the phone, and passes on what the phone presses while this page is open. */
function Remote({ far: farRef }) {
  const [code, setCode] = useState(""), [link, setLink] = useState("off"), [near, setNear] = useState(false);
  useEffect(() => {
    if (!code) return; let last = 0, pressed = 0; const tell = () => line.say({ at: farRef.current?.look() || null });
    const line = join(code, "screen", { state: setLink, hear: (m) => { last = Date.now(); setNear(true); if (m.do !== "hello" && Date.now() - pressed > 180) { pressed = Date.now(); farRef.current?.act(m.do); } setTimeout(tell, 60); } });
    const t = setInterval(() => { if (last) tell(); }, 1000), bye = () => line.say({ bye: true }); addEventListener("pagehide", bye); return () => { bye(); clearInterval(t); removeEventListener("pagehide", bye); setTimeout(line.close, 150); setNear(false); };
  }, [code, farRef]);
  return <details><summary>Use your phone as the remote</summary><div className="stack" style={{ paddingTop: 12 }}>{!code ? <><p className="hush">Start, stop and change the speed from your hand while the camera stands far away. Only the button presses go through a small server, never your script or video.</p><div className="row"><button type="button" className="b" onClick={() => setCode(newCode())}><Smartphone size={16} />Connect a phone</button></div></>
    : <><p role="status"><b>{near ? "Your phone is connected." : link === "on" ? "Scan this with your phone’s camera." : "Connecting…"}</b></p>{!near && <div className="far-qr"><QrMark text={`${location.origin}/#/remote/${code}`} size={190} label="Code for your phone" /></div>}<p className="hush">{near ? "Open the camera or the words here. The phone does the rest." : "It opens a page with big buttons. Both need internet."}</p><div className="row"><button type="button" className="b" onClick={() => setCode("")}>{near ? "Disconnect" : "Cancel"}</button></div></>}</div></details>;
}

/** A small window that stays above every other program. Only the words are in it; a click on them brings the buttons. */
function Floating({ win, list, o, set, close }) {
  const [run, setRun] = useState(false), [keys, setKeys] = useState(true), [n, stir] = useState(0), jump = useRef(null);
  useEffect(() => { if (!keys) return; const t = setTimeout(() => setKeys(false), run ? 2500 : 8000); return () => clearTimeout(t); }, [keys, run, n]);
  return createPortal(<div className="lab tp is-float"><div className="tp-panel" onClickCapture={(e) => { e.stopPropagation(); setKeys(!keys); }}><Words list={list} o={{ ...o, mirror: false }} run={run} jump={jump} onEnd={() => { setRun(false); setKeys(true); }} /></div>
    {keys && <div className="tp-keys" role="toolbar" aria-label="Words" onClick={() => stir(n + 1)}><button type="button" className="ib round" aria-label="Back to the start" onClick={() => jump.current?.(0)}><RotateCcw size={17} /></button><button type="button" className="ib round" aria-label="Slower" onClick={() => set({ wpm: Math.max(50, o.wpm - 10) })}><ChevronsLeft size={18} /></button><button type="button" className="ib round" aria-label={run ? "Stop" : "Roll"} onClick={() => setRun(!run)}>{run ? <Pause size={17} /> : <Play size={17} />}</button><button type="button" className="ib round" aria-label="Faster" onClick={() => set({ wpm: Math.min(260, o.wpm + 10) })}><ChevronsRight size={18} /></button><button type="button" className="ib round" aria-label="Smaller letters" onClick={() => set({ size: Math.max(18, o.size - 3) })}><AArrowDown size={18} /></button><button type="button" className="ib round" aria-label="Bigger letters" onClick={() => set({ size: Math.min(120, o.size + 3) })}><AArrowUp size={18} /></button><button type="button" className="ib round" aria-label="Close" onClick={close}><X size={17} /></button></div>}</div>, win.document.body);
}

/** Android: the Pip Lab app puts the words over any camera app. Without the app, or with an old one, Chrome opens the page to get it. */
const overCamera = (text, wpm) => { location.href = `intent://words#Intent;scheme=piplab;package=com.prabhatdubey.piplab;S.text=${encodeURIComponent([...text].slice(0, 30000).join(""))};i.wpm=${Math.round(wpm)};S.browser_fallback_url=${encodeURIComponent(`${location.origin}/#/app/words`)};end`; };
const ANDROID = /Android/.test(navigator.userAgent), FREE = "documentPictureInPicture" in window;

/** iPhone, iPad and browsers without a free window: the words as a small video that floats. */
function FilmFloat({ list, o }) {
  const task = useTask(), [film, setFilm] = useState(null), [bad, setBad] = useState(""), vid = useRef(null), old = film && (film.list !== list || film.o !== o);
  useEffect(() => () => { if (film) URL.revokeObjectURL(film.url); }, [film]);
  const make = () => task.run(async (x) => { setBad(""); const { wordsFilm } = await import("./floatfilm.js"); setFilm({ url: URL.createObjectURL(await wordsFilm(list, o, x)), list, o }); });
  const float = async () => { const v = vid.current; try { const p = v.play(); if (v.requestPictureInPicture) await v.requestPictureInPicture(); else v.webkitSetPresentationMode("picture-in-picture"); await p; setBad(""); } catch { setBad("The small window did not open. Press play on the video, then use its own small-window button."); } };
  return <><p>{apple ? "Apple does not let any app put see-through words over the camera. The nearest thing is a small window with only your words: make it, float it, then open your camera." : "A small window with only your words stays above other programs."}</p><Busy task={task} />{film && !old && <video ref={vid} className="tp-film" src={film.url} playsInline controls muted />}<div className="row">{film && !old ? <button type="button" className="b lime" onClick={float}><PictureInPicture2 size={16} />Float the words</button> : <button type="button" className="b lime" disabled={!list.length || task.busy} onClick={make}><PictureInPicture2 size={16} />Make the small window</button>}</div>{bad && <p className="oops" role="alert">{bad}</p>}{apple && <p className="hush">If it closes when you start to film, use “Open the camera” above. There the words are see-through.</p>}</>;
}

export function Teleprompter() {
  const [t, setT] = useSaved("script", ""), [saved, setO] = useSaved("prompter2", FIRST), o = useMemo(() => ({ ...FIRST, ...saved }), [saved]), set = useCallback((x) => setO((p) => ({ ...FIRST, ...p, ...x })), [setO]), [store, setStore] = useSaved("scripts", EMPTY), [title, setTitle] = useState(""), [mode, setMode] = useState(""), [takes, setTakes] = useState(KEPT), far = useRef(null), [win, setWin] = useState(null), [sent, setSent] = useState("");
  const list = useMemo(() => parts(t, o.wpm), [t, o.wpm]), words = list.filter((x) => !x.cue).reduce((a, x) => a + x.text.split(/\s+/).length, 0), quietSecs = list.filter((x) => x.cue).reduce((a, x) => a + x.secs, 0), over = sum(list) - o.goal, fits = o.goal > quietSecs + 1 ? (words / (o.goal - quietSecs)) * 60 : 999, can = !!navigator.mediaDevices?.getUserMedia && !!window.MediaRecorder, area = useRef(null);
  const take = useCallback((x) => setTakes((l) => [...l, x]), []), close = useCallback(() => setMode(""), []);
  useEffect(() => { KEPT = takes; }, [takes]);
  const best = takes.filter((x) => x.star), together = () => { hand((best.length ? best : takes).map((x, i) => new File([x.blob], `take-${i + 1}.${x.ext}`, { type: x.blob.type }))); location.hash = "#/t/video-editor"; };
  useEffect(() => () => win?.close(), [win]);
  useEffect(() => { if (!takes.length) return; const k = (e) => e.preventDefault(); addEventListener("beforeunload", k); return () => removeEventListener("beforeunload", k); }, [takes.length]);
  const float = async () => { const w = await window.documentPictureInPicture.requestWindow({ width: 440, height: 280 }); for (const s of document.styleSheets) { try { const c = w.document.createElement("style"); c.textContent = [...s.cssRules].map((r) => r.cssText).join("\n"); w.document.head.append(c); } catch { /* a sheet from elsewhere */ } } w.addEventListener("pagehide", () => setWin(null)); setWin(w); };
  const cue = (c) => { const el = area.current?.querySelector("textarea"), i = el?.selectionStart ?? t.length; setT(`${t.slice(0, i)}${i && !/\s$/.test(t.slice(0, i)) ? " " : ""}[${c}] ${t.slice(i)}`); };
  const open = (m) => { setMode(m); if (m === "read") setTimeout(() => document.querySelector(".tp")?.requestFullscreen?.().catch(() => {})); };
  return <div className="split"><div className="c pane"><div ref={area}><Area label="Your script" rows={9} value={t} onChange={setT} placeholder="Hi, I’m Riya. Today I’ll show you three free tools. [smile] The first one is…" /></div>
    <div className="row chips"><button type="button" className="b" onClick={() => cue("pause 2")}><Plus size={15} />Pause</button><button type="button" className="b" onClick={() => cue("smile")}><Plus size={15} />Smile</button><button type="button" className="b" onClick={() => cue("show product")}><Plus size={15} />Show product</button></div>
    <Slide label="Speaking speed" min={50} max={260} step={5} value={o.wpm} show={(v) => `${v} words a minute`} onChange={(wpm) => set({ wpm })} /><p><b>{words} words, about {clock(sum(list))}</b>{o.wpm > 175 && <span className="hush"> That is fast. Most people follow 130 to 160 words a minute.</span>}</p>
    <Seg label="The video should be" value={o.goal} onChange={(goal) => set({ goal })} options={[[0, "Any length"], [15, "15 s"], [30, "30 s"], [60, "60 s"], [90, "90 s"]]} />{o.goal > 0 && words > 0 && (over > 1 ? <p role="status"><b>{Math.ceil(over)} seconds too long.</b> Cut about {Math.ceil((over / 60) * o.wpm)} words{fits <= 185 && <>, or <button type="button" className="as-link" onClick={() => set({ wpm: Math.ceil(fits / 5) * 5 })}>speak at {Math.ceil(fits / 5) * 5} words a minute</button></>}.</p> : <p role="status"><b>It fits in {o.goal} seconds.</b></p>)}
    {words > 5 && <details><summary>Check my script</summary><ul className="points" style={{ paddingTop: 10 }}>{checkScript(list).map(([ok, x]) => <li key={x} style={ok ? undefined : { fontWeight: 600 }}>{x}</li>)}</ul></details>}
    <details><summary>Saved scripts{store.length > 0 && ` (${store.length})`}</summary><div className="stack" style={{ paddingTop: 12 }}><form className="row nowrap" onSubmit={(e) => { e.preventDefault(); if (!t.trim()) return; setStore((l) => [{ id: uid(), name: title.trim() || t.trim().slice(0, 40), text: t }, ...l]); setTitle(""); }}><Text label="Name" value={title} onChange={setTitle} maxLength={60} /><button className="b deep" disabled={!t.trim()}>Save this one</button></form><ul className="rowsy">{store.map((s) => <li key={s.id}><button type="button" className="t as-link" onClick={() => setT(s.text)}>{s.name}</button><Sure ask="Delete?" onYes={() => setStore((l) => l.filter((x) => x.id !== s.id))}><Trash2 size={15} /></Sure></li>)}</ul></div></details></div>
    <div className="c pane live"><h2>Record with your script</h2><p>What you see is what is recorded. Only the words are over it, see-through and near the lens. They are never in the video.</p><Seg label="Shape" value={o.shape} onChange={(shape) => set({ shape })} options={Object.entries(SHAPES).map(([k, x]) => [k, x[0]])} />
      <div className="row"><button type="button" className="b lime" disabled={!list.length || !can} onClick={() => open("cam")}><Video size={16} />Open the camera</button><button type="button" className="b" disabled={!list.length} onClick={() => open("read")}><Play size={16} />Only the words</button></div>{!list.length && <p className="hush">Write or paste your script first.</p>}{!can && <p className="oops">This browser cannot record. “Only the words” still works.</p>}
      {takes.length > 0 && <><h2>Your takes</h2><p className="hush">Download the good ones before you close Pip Lab. They are not kept after that.</p>{(takes.length > 1 || best.length > 0) && <div className="row"><button type="button" className="b deep" onClick={together}><Video size={16} />{best.length ? `Open the best ${best.length > 1 ? `${best.length} takes` : "take"} in the video editor` : "Join the takes in the video editor"}</button></div>}{takes.map((x, i) => <div key={x.id} className="stack take"><div className="row apart"><b>{x.star ? "Best take, " : "Take "}{i + 1}</b><button type="button" className="b" aria-pressed={!!x.star} onClick={() => setTakes((l) => l.map((y) => (y.id === x.id ? { ...y, star: !y.star } : y)))}><Star size={15} fill={x.star ? "currentColor" : "none"} />Best</button><Sure ask="Delete this take?" onYes={() => setTakes((l) => l.filter((y) => y.id !== x.id))}><Trash2 size={15} />Delete</Sure></div><Player blob={x.blob} /><Save blob={x.blob} name={`${x.star ? "best-" : ""}take-${i + 1}-${stamp(x.at)}.${x.ext}`} />{x.subs.length > 0 && <div className="row"><button type="button" className="b" onClick={() => { put("subtitles", x.subs); setSent(x.id); }}>Make subtitles from the script</button>{sent === x.id && <a className="b deep" href="/t/subtitles/">Ready. Open Subtitles</a>}</div>}</div>)}</>}
      {(ANDROID || FREE || canFloat()) && <section className="stack tp-over"><h2>Words over your own camera app</h2>{ANDROID ? <><p>Use your phone’s own camera, Snapchat, Instagram or any other app, and your words float over it. A small window works at once. See-through words need one permission.</p><div className="row"><button type="button" className="b lime" disabled={!list.length} onClick={() => overCamera(t, o.wpm)}><PictureInPicture2 size={16} />Float the words</button></div><p className="hush">This needs the Pip Lab app for Android, version 1.2. If it is not on this phone, the page to get it opens. If you have an older one, <a href="#/app/words">get the new one</a>. Your script stays on your phone.</p></>
        : FREE ? <><p>The words stay above the camera app, Zoom, Meet or OBS. Click the words for the buttons.</p><div className="row"><button type="button" className="b lime" disabled={!list.length} onClick={() => (win ? win.close() : float().catch(() => {}))}><PictureInPicture2 size={16} />{win ? "Close the words" : "Float the words"}</button></div><p className="hush">The browser itself puts a thin bar and a dark back behind them. No website can take that away.</p></> : <FilmFloat list={list} o={o} />}</section>}
      <Remote far={far} />
      <details><summary>Tips and keys</summary><p className="hush" style={{ paddingTop: 10 }}>Tap a line, then record: the take starts from that line, so one mistake does not cost the whole video. While you record, the buttons go away; touch the screen to see them. Pinch with two fingers to zoom, and tap the picture to make that place sharp if your camera can. Reel 9:16 shows less at the sides than Widest 3:4. Space rolls and stops, the up and down arrows change the speed. Most Bluetooth clickers work too. Write [pause 3] to wait three seconds. The voice setting only listens for sound on your device; it does not understand or send words.</p><CopyBtn text={t}>Copy the script</CopyBtn></details></div>
    {mode && <Stage list={list} o={o} set={set} camera={mode === "cam"} close={close} onTake={take} far={far} />}{win && <Floating win={win} list={list} o={o} set={set} close={() => win.close()} />}</div>;
}
