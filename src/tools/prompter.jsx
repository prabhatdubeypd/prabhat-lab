import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Circle, FlipHorizontal2, Mic, Pause, PictureInPicture2, Play, Plus, RotateCcw, Settings2, SwitchCamera, Trash2, Video, X } from "lucide-react";
import { Area, Busy, CopyBtn, Player, Save, Seg, Slide, Sure, Text, Tick } from "./kit.jsx";
import { put, uid, useSaved } from "./data.js";
import { stamp, useRecorder } from "./recorder.js";
import { clock, lines as wrap, phone, useNow, useTask, useUrl } from "./use.js";
import { drawn } from "./video.js";

const EMPTY = [], FIRST = { wpm: 130, size: 34, tall: 44, side: 6, mirror: false, shape: "reel", face: "user", follow: false, count: true, cam: "", mic: "" };
const SHAPES = { reel: ["Reel 9:16", 9 / 16], wide: ["YouTube 16:9", 16 / 9], square: ["Square", 1] };

/** The script as short lines, each with the time it takes to say. [pause 3] waits; any other [note] is shown in colour and not read. */
function parts(text, wpm) {
  return text.replace(/\s*(\[[^\]\n]{1,60}\])\s*/g, "\n$1\n").split("\n").flatMap((row) => {
    const t = row.trim(); if (!t) return [];
    const cue = /^\[(.+)\]$/.exec(t); if (cue) { const p = /^pause\s*(\d+(?:\.\d+)?)?/i.exec(cue[1]); return [{ text: cue[1], cue: true, secs: p ? Math.min(30, Number(p[1] || 1.5)) : 0.6 }]; }
    return (t.match(/[^.!?।]+[.!?।]*["”’)]*\s*/g) || [t]).map((s) => ({ text: s.trim(), cue: false, secs: Math.max(0.5, (s.trim().split(/\s+/).length / wpm) * 60) })).filter((s) => s.text);
  });
}
const sum = (l) => l.reduce((a, x) => a + x.secs, 0);

/** The words. They move by speaking time, not by pixels, so a big and a small screen take equally long. */
function Words({ list, o, run, onEnd, onLine, jump: jumpRef, at = 0.3 }) {
  const box = useRef(null), pos = useRef({ i: 0, p: 0 }), [cur, setCur] = useState(0), hear = useRef({});
  useEffect(() => { hear.current = { onEnd, onLine }; });
  const rows = () => box.current.querySelectorAll("[data-i]");
  const show = useCallback(() => { const el = box.current, r = el && rows()[pos.current.i]; if (r) el.scrollTop = r.offsetTop + r.offsetHeight * pos.current.p - el.clientHeight * at; }, [at]);
  const go = useCallback((i) => { pos.current = { i, p: 0 }; setCur(i); show(); }, [show]);
  useEffect(() => { if (jumpRef) jumpRef.current = go; }, [go, jumpRef]);
  useEffect(() => { show(); const r = new ResizeObserver(show); r.observe(box.current); return () => r.disconnect(); }, [show, o.size, o.side, o.tall]);
  useEffect(() => {
    if (!run || !list.length) return; let f, last = performance.now(); const w = box.current.ownerDocument.defaultView;
    if (pos.current.i >= list.length) pos.current = { i: 0, p: 0 };
    hear.current.onLine?.(pos.current.i);
    const tick = (n) => { const q = pos.current; let dt = Math.min(0.25, (n - last) / 1000); last = n;
      while (dt > 0 && q.i < list.length) { const left = list[q.i].secs * (1 - q.p); if (dt < left) { q.p += dt / list[q.i].secs; dt = 0; } else { dt -= left; q.i++; q.p = 0; if (q.i < list.length) { setCur(q.i); hear.current.onLine?.(q.i); } } }
      if (q.i >= list.length) { q.i = list.length - 1; q.p = 1; show(); q.i = list.length; hear.current.onEnd?.(); return; }
      show(); f = w.requestAnimationFrame(tick); };
    f = w.requestAnimationFrame(tick); return () => w.cancelAnimationFrame(f);
  }, [run, list, show]);
  // moved by hand: go on from the line that is at the mark now
  const byHand = () => { if (run) return; const y = box.current.scrollTop + box.current.clientHeight * at; let i = 0; for (const r of rows()) { if (r.offsetTop > y) break; i = Number(r.dataset.i); } if (i !== Math.min(pos.current.i, list.length - 1)) { pos.current = { i, p: 0 }; setCur(i); } };
  return <div ref={box} className="tp-words" onScroll={byHand} style={{ fontSize: o.size, paddingInline: `${o.side}%`, transform: o.mirror ? "scaleX(-1)" : undefined }}><div style={{ height: "60%" }} />{list.map((x, i) => <p key={i} data-i={i} data-on={i === cur} data-cue={x.cue} onClick={() => go(i)}>{x.text}</p>)}<div style={{ height: "90%" }} /></div>;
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

/** Cuts the camera picture to the chosen shape when the camera itself does not give it. */
function shaped(video, stream, ratio) {
  const vw = video.videoWidth, vh = video.videoHeight; if (!vw || Math.abs(vw / vh / ratio - 1) < 0.03) return [stream, () => {}];
  const w = Math.min(vw, vh * ratio), h = w / ratio, c = document.createElement("canvas"); c.width = Math.round(w / 2) * 2; c.height = Math.round(h / 2) * 2; const g = c.getContext("2d", { alpha: false }); let on = true;
  const paint = () => { if (!on) return; g.drawImage(video, (vw - w) / 2, (vh - h) / 2, w, h, 0, 0, c.width, c.height); if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(paint); else requestAnimationFrame(paint); }; paint();
  return [new MediaStream([...c.captureStream(30).getVideoTracks(), ...stream.getAudioTracks()]), () => { on = false; }];
}

function Stage({ list, o, set, camera, close, onTake }) {
  const [stream, setStream] = useState(null), [bad, setBad] = useState(""), [run, setRun] = useState(false), [n, setN] = useState(0), [menu, setMenu] = useState(false), [gone, setGone] = useState(false), [gear, setGear] = useState(EMPTY), full = useRef(null), vid = useRef(null), jump = useRef(null), log = useRef([]), stopShape = useRef(() => {});
  const rec = useRecorder(["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"]), [level, talks] = useVoice(stream), on = rec.state === "on", rolls = run && (!o.follow || !stream || talks);
  useNow(on ? 250 : 0);
  useEffect(() => {
    if (!camera) return; let s = null, off = false; const r = SHAPES[o.shape][1];
    (async () => {
      try {
        s = await navigator.mediaDevices.getUserMedia({ video: { ...(o.cam ? { deviceId: { ideal: o.cam } } : { facingMode: o.face }), width: { ideal: r >= 1 ? 1920 : 1080 }, height: { ideal: r > 1 ? 1080 : r === 1 ? 1080 : 1920 }, frameRate: { ideal: 30 } }, audio: { ...(o.mic && { deviceId: { ideal: o.mic } }), echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
        if (off) return s.getTracks().forEach((t) => t.stop()); setBad(""); setStream(s); vid.current.srcObject = s; vid.current.play().catch(() => {});
        const all = await navigator.mediaDevices.enumerateDevices(); if (!off) setGear(all.filter((d) => d.deviceId && d.label));
      } catch (e) { if (!off) setBad(e?.name === "NotAllowedError" ? "The camera is not allowed. Tap the lock next to the address, allow the camera and microphone, then open this again." : e?.name === "NotFoundError" ? "No camera was found on this device." : "The camera could not start. Close other apps that use it and try again."); }
    })();
    return () => { off = true; s?.getTracks().forEach((t) => t.stop()); setStream(null); };
  }, [camera, o.shape, o.face, o.cam, o.mic]);
  useEffect(() => { let lock, off = false; const ask = () => navigator.wakeLock?.request("screen").then((l) => { if (off) l.release(); else lock = l; }, () => {}); ask(); const back = () => !document.hidden && ask(); document.addEventListener("visibilitychange", back); return () => { off = true; lock?.release(); document.removeEventListener("visibilitychange", back); }; }, []);
  // a finished take is given to the page behind
  const given = useRef(null); useEffect(() => { if (rec.clip && given.current !== rec.clip) { given.current = rec.clip; onTake({ ...rec.clip, id: uid(), secs: rec.secs(), subs: log.current }); } if (gone && rec.state === "idle") close(); }, [rec, onTake, gone, close]);
  const line = (i) => { if (rec.state !== "on") return; const t = rec.secs(), l = log.current; if (l.length) l.at(-1).b = Math.max(l.at(-1).a + 0.2, t); if (!list[i].cue) l.push({ id: uid(), a: t, b: t + list[i].secs, text: list[i].text }); };
  const begin = () => { log.current = []; const [s, done] = shaped(vid.current, stream, SHAPES[o.shape][1]); stopShape.current = done; rec.start(s, () => stopShape.current()); setRun(true); };
  const latest = useRef(null); useEffect(() => { latest.current = begin; });
  useEffect(() => { if (!n) return; const t = setTimeout(() => { if (n === 1) latest.current(); setN(n - 1); }, 900); return () => clearTimeout(t); }, [n]);
  const press = () => { if (on || rec.state === "paused") { rec.stop(); setRun(false); return; } if (n) return setN(0); jump.current?.(0); if (o.count) setN(3); else begin(); };
  const leave = () => { if (rec.state !== "idle") { setRun(false); setGone(true); if (rec.state !== "saving") rec.stop(); } else close(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
  const keys = useRef(null); useEffect(() => { keys.current = { leave, press }; });
  useEffect(() => { full.current.focus(); const k = (e) => { if (e.target.matches?.("input, select")) return; const s = { ArrowUp: 5, ArrowDown: -5 }[e.key]; if (s) { e.preventDefault(); set({ wpm: Math.min(260, Math.max(50, o.wpm + s)) }); } else if ([" ", "PageDown", "ArrowRight", "Enter"].includes(e.key)) { if (e.key === "Enter" && e.target.matches?.("button")) return; e.preventDefault(); setRun((r) => !r); } else if (["PageUp", "ArrowLeft"].includes(e.key)) { e.preventDefault(); jump.current?.(0); } else if (e.key === "Escape") keys.current.leave(); }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [o.wpm, set]);
  const cams = gear.filter((d) => d.kind === "videoinput"), mics = gear.filter((d) => d.kind === "audioinput"), ratio = SHAPES[o.shape][1];
  return createPortal(<div ref={full} className="lab tp" tabIndex={-1} role="dialog" aria-modal="true" aria-label="Teleprompter" data-cam={camera}>
    {camera && <div className="tp-cam"><video ref={vid} muted playsInline style={{ aspectRatio: ratio, width: `min(100vw, ${100 * ratio}dvh)`, transform: o.face === "user" && !o.cam ? "scaleX(-1)" : undefined }} /></div>}
    <div className="tp-panel" style={camera ? { height: `${o.tall}%` } : undefined}><Words list={list} o={o} run={rolls} jump={jump} onLine={line} onEnd={() => setRun(false)} /><i className="tp-mark" aria-hidden="true" /></div>
    <button type="button" className="ib round tp-x" aria-label="Close" onClick={leave}><X size={20} /></button>
    {camera && (on || rec.state === "paused") && <b className="tp-clock" role="timer"><Circle size={11} fill="currentColor" />{clock(rec.secs())}</b>}
    {n > 0 && <b className="tp-count" role="status">{n}</b>}
    {bad && <p className="oops tp-bad" role="alert">{bad}</p>}
    <div className="tp-foot">{menu && <div className="tp-menu"><Slide label="Speed" min={50} max={260} step={5} value={o.wpm} show={(v) => `${v} words a minute`} onChange={(wpm) => set({ wpm })} /><Slide label="Letter size" min={18} max={120} value={o.size} onChange={(size) => set({ size })} />{camera && <Slide label="Height of the words" min={22} max={80} value={o.tall} show={(v) => `${v}%`} onChange={(tall) => set({ tall })} />}<Slide label="Side space" min={2} max={34} value={o.side} show={(v) => `${v}%`} onChange={(side) => set({ side })} />
      {camera && <Tick label="Wait when I stop talking" value={o.follow} onChange={(follow) => set({ follow })} />}{camera && <Tick label="Count 3, 2, 1 first" value={o.count} onChange={(count) => set({ count })} />}
      {cams.length > 1 && !on && <label className="f"><span>Camera</span><select value={o.cam} onChange={(e) => set({ cam: e.target.value })}><option value="">Automatic</option>{cams.map((d) => <option key={d.deviceId} value={d.deviceId}>{d.label}</option>)}</select></label>}{mics.length > 1 && !on && <label className="f"><span>Microphone</span><select value={o.mic} onChange={(e) => set({ mic: e.target.value })}><option value="">Automatic</option>{mics.map((d) => <option key={d.deviceId} value={d.deviceId}>{d.label}</option>)}</select></label>}</div>}
      {camera && stream && <div className="tp-level" role="img" aria-label="Sound level"><Mic size={14} /><span><i style={{ transform: `scaleX(${level})` }} /></span>{level < 0.02 && <em>No sound yet</em>}</div>}
      <div className="tp-keys"><button type="button" className="ib round" aria-label="Back to the start" onClick={() => jump.current?.(0)}><RotateCcw size={19} /></button><button type="button" className="ib round" aria-label={run ? "Stop the words" : "Roll the words"} onClick={() => setRun(!run)}>{run ? <Pause size={19} /> : <Play size={19} />}</button>
        {camera ? <button type="button" className="tp-rec" data-on={on || rec.state === "paused"} disabled={!stream || rec.state === "saving"} aria-label={on ? "Stop recording" : n ? "Cancel" : "Record"} onClick={press}><i /></button> : <button type="button" className="ib round" aria-label="Mirror" aria-pressed={o.mirror} onClick={() => set({ mirror: !o.mirror })}><FlipHorizontal2 size={19} /></button>}
        {camera && <button type="button" className="ib round" aria-label="Other camera" disabled={on} onClick={() => set({ cam: "", face: o.face === "user" ? "environment" : "user" })}><SwitchCamera size={19} /></button>}<button type="button" className="ib round" aria-label="Settings" aria-pressed={menu} onClick={() => setMenu(!menu)}><Settings2 size={19} /></button></div>
      {rec.state === "saving" && <p role="status" className="tp-note">Saving the take…</p>}</div></div>, document.body);
}

/** A small window that stays above Zoom, OBS and everything else. */
function Floating({ win, list, o, set, close }) {
  const [run, setRun] = useState(false), jump = useRef(null);
  return createPortal(<div className="lab tp is-float"><div className="tp-panel"><Words list={list} o={{ ...o, size: Math.min(o.size, 34) }} run={run} jump={jump} onEnd={() => setRun(false)} /><i className="tp-mark" aria-hidden="true" /></div><div className="tp-keys"><button type="button" className="ib round" aria-label="Back to the start" onClick={() => jump.current?.(0)}><RotateCcw size={17} /></button><button type="button" className="ib round" aria-label={run ? "Stop" : "Roll"} onClick={() => setRun(!run)}>{run ? <Pause size={17} /> : <Play size={17} />}</button><button type="button" className="b" onClick={() => set({ wpm: Math.max(50, o.wpm - 10) })}>Slower</button><button type="button" className="b" onClick={() => set({ wpm: Math.min(260, o.wpm + 10) })}>Faster</button><button type="button" className="ib round" aria-label="Close" onClick={close}><X size={17} /></button></div></div>, win.document.body);
}

/** The script as a small silent video. A phone can keep a playing video on top of other apps. */
function PhoneFloat({ list }) {
  const task = useTask(), [out, setOut] = useState(null), url = useUrl(out), v = useRef(null), [note, setNote] = useState("");
  const make = () => task.run(async (t) => {
    const W = 640, H = 360, S = 44, L = 58, probe = new OffscreenCanvas(8, 8).getContext("2d"); await document.fonts.load('600 44px "Inter Variable"'); probe.font = `600 ${S}px "Inter Variable", sans-serif`;
    let y = 0, at = 3; const rows = list.map((x) => { const l = wrap(probe, x.text, W - 60), r = { l, y, h: l.length * L + 14, at, secs: x.secs, cue: x.cue }; y += r.h; at += x.secs; return r; });
    const r = await drawn({ w: W, h: H, fps: 24, secs: at + 2, bitrate: 1.2e6, draw: (g, s) => { g.fillStyle = "#0b0d09"; g.fillRect(0, 0, W, H); const q = rows.findLast((x) => x.at <= s), top = q ? q.y + q.h * Math.min(1, (s - q.at) / q.secs) : 0; g.font = `600 ${S}px "Inter Variable", sans-serif`; g.textBaseline = "top"; for (const x of rows) { const ry = x.y - top + 90; if (ry > H || ry + x.h < 0) continue; g.fillStyle = x.cue ? "#dfff4f" : x === q ? "#fff" : "#9aa08f"; x.l.forEach((t2, i) => g.fillText(t2, 34, ry + i * L)); } g.fillStyle = "#dfff4f"; g.fillRect(0, 96, 10, 40); if (s < 3) { g.fillStyle = "#0b0d09cc"; g.fillRect(0, 0, W, H); g.fillStyle = "#dfff4f"; g.font = '700 150px "Inter Variable", sans-serif'; g.textAlign = "center"; g.fillText(String(3 - Math.floor(s)), W / 2, 100); g.textAlign = "left"; } } }, t);
    setOut(r.blob);
  });
  const float = async () => { try { v.current.currentTime = 0; await v.current.play(); if (document.pictureInPictureEnabled) await v.current.requestPictureInPicture(); else if (v.current.webkitSetPresentationMode) v.current.webkitSetPresentationMode("picture-in-picture"); else { await v.current.requestFullscreen(); return; } setNote("It is floating. Now open your camera app."); } catch { setNote("This phone did not float it. Press play, make it full screen, then go to your home screen."); } };
  return <div className="stack"><p className="hush">Turns your script into a small video that can stay on top while you use your phone’s own camera app. Phones differ: some close it when the camera starts, so try it once before you need it.</p>{!out && <div className="row"><button type="button" className="b" disabled={task.busy || !list.length} onClick={make}><PictureInPicture2 size={16} />Make the floating script</button></div>}<Busy task={task} />{out && <><video ref={v} className="player" src={url} controls playsInline muted /><div className="row"><button type="button" className="b lime" onClick={float}><PictureInPicture2 size={16} />Float it</button><button type="button" className="b" onClick={() => setOut(null)}>Make it again</button></div></>}{note && <p role="status" className="hush">{note}</p>}</div>;
}

export function Teleprompter() {
  const [t, setT] = useSaved("script", ""), [saved, setO] = useSaved("prompter2", FIRST), o = useMemo(() => ({ ...FIRST, ...saved }), [saved]), set = useCallback((x) => setO((p) => ({ ...FIRST, ...p, ...x })), [setO]), [store, setStore] = useSaved("scripts", EMPTY), [title, setTitle] = useState(""), [mode, setMode] = useState(""), [takes, setTakes] = useState(EMPTY), [win, setWin] = useState(null), [sent, setSent] = useState("");
  const list = useMemo(() => parts(t, o.wpm), [t, o.wpm]), words = list.filter((x) => !x.cue).reduce((a, x) => a + x.text.split(/\s+/).length, 0), can = !!navigator.mediaDevices?.getUserMedia && !!window.MediaRecorder, area = useRef(null);
  const take = useCallback((x) => setTakes((l) => [...l, x]), []), close = useCallback(() => setMode(""), []);
  useEffect(() => () => win?.close(), [win]);
  useEffect(() => { if (!takes.length) return; const k = (e) => e.preventDefault(); addEventListener("beforeunload", k); return () => removeEventListener("beforeunload", k); }, [takes.length]);
  const float = async () => { const w = await window.documentPictureInPicture.requestWindow({ width: 440, height: 280 }); for (const s of document.styleSheets) { try { const c = w.document.createElement("style"); c.textContent = [...s.cssRules].map((r) => r.cssText).join("\n"); w.document.head.append(c); } catch { /* a sheet from elsewhere */ } } w.addEventListener("pagehide", () => setWin(null)); setWin(w); };
  const cue = (c) => { const el = area.current?.querySelector("textarea"), i = el?.selectionStart ?? t.length; setT(`${t.slice(0, i)}${i && !/\s$/.test(t.slice(0, i)) ? " " : ""}[${c}] ${t.slice(i)}`); };
  const open = (m) => { setMode(m); if (m === "read") setTimeout(() => document.querySelector(".tp")?.requestFullscreen?.().catch(() => {})); };
  return <div className="split"><div className="c pane"><div ref={area}><Area label="Your script" rows={9} value={t} onChange={setT} placeholder="Hi, I’m Riya. Today I’ll show you three free tools. [smile] The first one is…" /></div>
    <div className="row chips"><button type="button" className="b" onClick={() => cue("pause 2")}><Plus size={15} />Pause</button><button type="button" className="b" onClick={() => cue("smile")}><Plus size={15} />Smile</button><button type="button" className="b" onClick={() => cue("show product")}><Plus size={15} />Show product</button></div>
    <Slide label="Speaking speed" min={50} max={260} step={5} value={o.wpm} show={(v) => `${v} words a minute`} onChange={(wpm) => set({ wpm })} /><p><b>{words} words, about {clock(sum(list))}</b></p>
    <details><summary>Saved scripts{store.length > 0 && ` (${store.length})`}</summary><div className="stack" style={{ paddingTop: 12 }}><form className="row nowrap" onSubmit={(e) => { e.preventDefault(); if (!t.trim()) return; setStore((l) => [{ id: uid(), name: title.trim() || t.trim().slice(0, 40), text: t }, ...l]); setTitle(""); }}><Text label="Name" value={title} onChange={setTitle} maxLength={60} /><button className="b deep" disabled={!t.trim()}>Save this one</button></form><ul className="rowsy">{store.map((s) => <li key={s.id}><button type="button" className="t as-link" onClick={() => setT(s.text)}>{s.name}</button><Sure ask="Delete?" onYes={() => setStore((l) => l.filter((x) => x.id !== s.id))}><Trash2 size={15} /></Sure></li>)}</ul></div></details></div>
    <div className="c pane live"><h2>Record with your script</h2><p>Your camera fills the screen and the words roll near the lens. Only you are recorded, never the words.</p><Seg label="Shape" value={o.shape} onChange={(shape) => set({ shape })} options={Object.entries(SHAPES).map(([k, x]) => [k, x[0]])} />
      <div className="row"><button type="button" className="b lime" disabled={!list.length || !can} onClick={() => open("cam")}><Video size={16} />Open the camera</button><button type="button" className="b" disabled={!list.length} onClick={() => open("read")}><Play size={16} />Only the words</button></div>{!list.length && <p className="hush">Write or paste your script first.</p>}{!can && <p className="oops">This browser cannot record. “Only the words” still works.</p>}
      {takes.length > 0 && <><h2>Your takes</h2><p className="hush">Download the good ones before you leave this page. They are not kept.</p>{takes.map((x, i) => <div key={x.id} className="stack take"><div className="row apart"><b>Take {i + 1}</b><Sure ask="Delete this take?" onYes={() => setTakes((l) => l.filter((y) => y.id !== x.id))}><Trash2 size={15} />Delete</Sure></div><Player blob={x.blob} /><Save blob={x.blob} name={`take-${i + 1}-${stamp(x.at)}.${x.ext}`} />{x.subs.length > 0 && <div className="row"><button type="button" className="b" onClick={() => { put("subtitles", x.subs); setSent(x.id); }}>Make subtitles from the script</button>{sent === x.id && <a className="b deep" href="#/t/subtitles">Ready. Open Subtitles</a>}</div>}</div>)}</>}
      <details><summary>Keep the words on top of another app</summary><div className="stack" style={{ paddingTop: 12 }}>{"documentPictureInPicture" in window && !phone() ? <><p className="hush">A small window stays above Zoom, Meet or OBS on this computer.</p><div className="row"><button type="button" className="b" disabled={!list.length} onClick={() => (win ? win.close() : float().catch(() => {}))}><PictureInPicture2 size={16} />{win ? "Close the small window" : "Open the small window"}</button></div></> : <PhoneFloat key={t.length + o.wpm} list={list} />}</div></details>
      <details><summary>Tips and keys</summary><p className="hush" style={{ paddingTop: 10 }}>Tap a line to start from it. Space rolls and stops, the up and down arrows change the speed. Most Bluetooth clickers work too. Write [pause 3] to wait three seconds. The voice setting only listens for sound on your device; it does not understand or send words.</p><CopyBtn text={t}>Copy the script</CopyBtn></details></div>
    {mode && <Stage list={list} o={o} set={set} camera={mode === "cam"} close={close} onTake={take} />}{win && <Floating win={win} list={list} o={o} set={set} close={() => win.close()} />}</div>;
}
