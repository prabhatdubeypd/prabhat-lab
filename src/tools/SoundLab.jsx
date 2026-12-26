import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { Busy, Player, Save, Seg, Slide, Tick } from "./kit.jsx";
import { BEATS, PADS, VOICES, at44, beatSound, keyed, pad, split, studio, voiced } from "./studio.js";
import { stereo, writeSound } from "./sound.js";
import { useSaved } from "./data.js";
import { clock, useTask } from "./use.js";

const DO = { studio: "Make it sound like a studio", voice: "Change the voice", key: "Change it", split: "Take the voice and music apart" }, MOST = { studio: 1800, voice: 900, key: 900, split: 480 };
/** A recording gets better, different, faster or taken apart. m: an opened file. from, to: the part to use. */
export default function SoundLab({ m, kinds = ["studio", "voice", "key", "split"], from = 0, to = m.dur, children, close }) {
  const [what, setWhat] = useState(kinds[0]), [o, setO] = useState({ room: true, warm: 50, kind: "deep", much: 60, speed: 100, semis: 0 }), [out, setOut] = useState(null), [need, setNeed] = useState(39), task = useTask(), set = (k) => (v) => { setO({ ...o, [k]: v }); setOut(null); }, secs = to - from;
  useEffect(() => { let on = true; if (what === "split") import("./brain.js").then((b) => b.still("voice", "music")).then((n) => on && setNeed(n)); return () => { on = false; }; }, [what]);
  const go = () => task.run(async (t) => {
    if (secs > MOST[what]) throw new Error(`This works for up to ${MOST[what] / 60} minutes. Choose a shorter part.`); await t.step(null, "Opening the sound…"); const b = await stereo(m, from, to), mp3 = (x) => writeSound(x, "mp3", 192e3, t);
    if (what === "split") { const s = await split(await at44(b), t.step, t.signal); setOut([["Only the music, for singing along", await mp3(s.music), "music"], ["Only the voice", await mp3(s.voice), "voice"]]); return; }
    await t.step(null, "Working…"); const r = what === "studio" ? await studio(b, o, t.step) : what === "voice" ? await voiced(b, o.kind, o.much) : await keyed(b, o.speed / 100, o.semis); setOut([["", await mp3(r), what]]);
  });
  const show = <>{out ? <>{out.map(([n, blob, k]) => <div key={k} className="stack">{n && <b>{n}</b>}<Player blob={blob} audio /><Save blob={blob} name={`${m.name || "sound"}-${k}.mp3`} /></div>)}<button type="button" className="b" onClick={() => setOut(null)}>Change something</button></> : <button type="button" className="b lime" disabled={task.busy} onClick={go}>{DO[what]}</button>}<Busy task={task} /></>;
  const opts = <><Seg label="What to do" value={what} onChange={(v) => { setWhat(v); setOut(null); }} options={[["studio", "Studio voice"], ["voice", "Voice changer"], ["key", "Speed and key"], ["split", "Split a song"]].filter(([k]) => kinds.includes(k))} />
    {what === "studio" && <><p className="hush">Takes away noise, softens the room, makes the voice full and equally loud.</p><Tick label="Soften the echo of the room" value={o.room} onChange={set("room")} /><Slide label="Warmth" value={o.warm} onChange={set("warm")} /></>}
    {what === "voice" && <><div className="f"><span>Voice</span><div className="row chips">{VOICES.map(([k, n]) => <button key={k} type="button" className="b" aria-pressed={o.kind === k} onClick={() => set("kind")(k)}>{n}</button>)}</div></div><Slide label="How much" min={20} max={100} value={o.much} onChange={set("much")} /></>}
    {what === "key" && <><Slide label="Speed" min={50} max={200} step={5} value={o.speed} show={(v) => `${v}%`} onChange={set("speed")} /><Slide label="Key, in half tones" min={-12} max={12} value={o.semis} show={(v) => (v > 0 ? `+${v}` : v)} onChange={set("semis")} /><p className="hush">The speed changes without changing the key, and the key without the speed. Good for practicing a song.</p></>}
    {what === "split" && <p className="hush">{need > 0 && `The first time downloads a ${need} MB helper. `}Best with songs that have a clear singer. A little of one can be heard in the other. A 4 minute song can take some minutes. Use songs you are allowed to change.</p>}</>;
  if (!children) return <div className="stack">{opts}{show}</div>;
  return <div className="split"><div className="c pane">{opts}<button type="button" className="b" onClick={close}>Another file</button></div><div className="c pane live">{show}{children}</div></div>;
}

/** Sixteen pads to play, and sixteen steps for each of them. */
export function BeatPads() {
  const [b, setB] = useSaved("beat", BEATS["Hip hop"]), [at, setAt] = useState(0), [on, setOn] = useState(false), [bars, setBars] = useState(8), [out, setOut] = useState(null), task = useTask(), ctx = useRef(null), src = useRef(null), [step, setStep] = useState(-1), t0 = useRef(0);
  const change = (x) => { setB({ ...b, ...x }); setOut(null); }, sound = () => { ctx.current ??= new AudioContext(); ctx.current.resume(); return ctx.current; }, hit = (n) => { setAt(n); const c = sound(), d = pad(n), q = c.createBuffer(1, d.length, 48000), s = c.createBufferSource(); q.copyToChannel(d, 0); s.buffer = q; s.connect(c.destination); s.start(); };
  useEffect(() => { if (!on) return undefined; const c = ctx.current, s = c.createBufferSource(), long = (60 / b.tempo) * 4, now = c.currentTime + 0.03, into = t0.current ? (((now - t0.current) % long) + long) % long : 0; s.buffer = beatSound(b); s.loop = true; s.connect(c.destination); s.start(now, into); t0.current = now - into; src.current = s; let f; const go = () => { setStep(Math.floor(((((c.currentTime - t0.current) % long) + long) % long) / long * 16)); f = requestAnimationFrame(go); }; f = requestAnimationFrame(go); return () => { cancelAnimationFrame(f); s.stop(now > c.currentTime ? now : c.currentTime + 0.03); }; }, [on, b]);
  useEffect(() => () => { ctx.current?.close(); }, []);
  const play = () => { sound(); if (on) { setOn(false); setStep(-1); t0.current = 0; } else setOn(true); }, flip = (i) => change({ grid: b.grid.map((r, n) => (n === at ? r.map((v, k) => (k === i ? 1 - v : v)) : r)) });
  const make = () => task.run(async (t) => setOut(await writeSound(beatSound(b, bars), "mp3", 192e3, t)));
  return <div className="split"><div className="c pane"><div className="f"><span>Start from</span><div className="row chips">{Object.keys(BEATS).map((k) => <button key={k} type="button" className="b" onClick={() => change(BEATS[k])}>{k}</button>)}</div></div><Slide label="Tempo" min={60} max={180} value={b.tempo} show={(v) => `${v} beats a minute`} onChange={(tempo) => change({ tempo })} /><Slide label="Swing" max={60} value={b.swing} show={(v) => `${v}%`} onChange={(swing) => change({ swing })} /><Seg label="Length" value={bars} onChange={(v) => { setBars(v); setOut(null); }} options={[4, 8, 16, 32].map((n) => [n, `${n} bars, ${clock((240 / b.tempo) * n)}`])} /></div>
    <div className="c pane live beats"><div className="padsq">{PADS.map((n, i) => <button key={n} type="button" aria-pressed={at === i} data-hit={(step >= 0 && b.grid[i][step] > 0) || undefined} onPointerDown={() => hit(i)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); hit(i); } }}>{n}{b.grid[i].some(Boolean) && <i />}</button>)}</div>
      <b>{PADS[at]}, its 16 steps</b><div className="steps16">{b.grid[at].map((v, i) => <button key={i} type="button" aria-label={`Step ${i + 1}`} aria-pressed={!!v} data-now={step === i || undefined} data-q={Math.floor(i / 4) % 2 || undefined} onClick={() => flip(i)} />)}</div>
      <div className="row"><button type="button" className="b" onClick={play}>{on ? <Pause size={16} /> : <Play size={16} />}{on ? "Stop" : "Play the beat"}</button><button type="button" className="b" onClick={() => change({ grid: b.grid.map((r, n) => (n === at ? r.map(() => 0) : r)) })}>Clear this pad</button>{!out && <button type="button" className="b lime" disabled={task.busy || !b.grid.some((r) => r.some(Boolean))} onClick={make}>Save as MP3</button>}</div>{out && <><Player blob={out} audio /><Save blob={out} name="beat.mp3" /></>}<Busy task={task} /><p className="hush">Every sound is made here, so the beat is yours to use anywhere.</p></div></div>;
}
