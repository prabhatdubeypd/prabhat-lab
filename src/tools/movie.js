// The video editor's engine: puts clips, photos, words and music together. Nothing leaves the device.
import { ALL_FORMATS, AudioBufferSource, BlobSource, BufferTarget, CanvasSink, CanvasSource, Input, Mp4OutputFormat, Output, WebMOutputFormat, canEncodeAudio, canEncodeVideo } from "mediabunny";
import { slice, stereo, stretch } from "./sound.js";
import { level, quiet, soften, source } from "./filmfix.js";
import { caption, captionFonts } from "./captions.js";
import { boxesAt, chroma, eyesAt, hideBoxes, look, hitTrack, mark } from "./filmplus.js";
import { canvas, cover, lines } from "./use.js";

export const GOALS = { reel: ["Reel, Short", 1080, 1920, 9e6], youtube: ["YouTube", 1920, 1080, 10e6], post: ["Post 4:5", 1080, 1350, 7e6], square: ["Square", 1080, 1080, 6e6], whatsapp: ["WhatsApp status", 720, 1280, 2.2e6] };
export const FPS = 30, secs = (c) => (c.b - c.a) / c.speed;
/** Where every clip starts and ends → [[from, to]] */
export const spots = (clips) => { let t = 0; return clips.map((c) => { const a = t; t += secs(c); return [a, t]; }); };
export const total = (clips) => clips.reduce((n, c) => n + secs(c), 0);

/** A photo kept in normal memory: phones empty the graphics memory when they are short of it. */
export function keep(img, max) { const k = Math.min(1, max / Math.max(img.width, img.height)), c = canvas(img.width * k, img.height * k), g = c.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, c.width, c.height); return c; }
let tiny;
/** Where a point of the screen is in the film itself, from 0 to 1. */
export function inside(W, H, w, h, c, fit, x, y) { const grow = c.push === "near" ? 1.17 : 1, s = (fit === "blur" ? Math.min(W / w, H / h) : Math.max(W / w, H / h)) * grow, a = w * s, b = h * s, cx = fit === "blur" ? 0.5 : c.x, cy = fit === "blur" ? 0.5 : c.y; return [(x * W - (W - a) * cx) / a, (y * H - (H - b) * cy) / b]; }
/** One picture of a clip. t: 0..1, how far the clip is. */
export function paint(g, W, H, img, w, h, c, fit, t) {
  if (img && w && h) { if (c.gaze) img = look(img, w, h, eyesAt(c.gaze, c.photo ? 0 : source(c, t)), c.up ?? 45, c.side ?? 0); if (c.key) img = chroma(img, w, h, c.key); if (c.marks && c.hide !== "off") img = hideBoxes(img, w, h, boxesAt(c.marks, c.photo ? 0 : source(c, t)), c.hide || "blur", c.mask); }
  g.globalAlpha = 1; g.fillStyle = "#000"; g.fillRect(0, 0, W, H); if (!img || !w || !h) return; const grow = (c.photo && c.zoom) || c.push === "slow" ? 1 + 0.1 * t : c.push === "near" ? 1.17 : 1, tone = [c.tone, c.grade].filter(Boolean).join(" "); g.filter = tone || "none"; const put = (k) => { const a = w * k, b = h * k; g.drawImage(img, (W - a) * c.x, (H - b) * c.y, a, b); g.filter = "none"; };
  g.imageSmoothingQuality = "medium"; if (fit === "fill") return put(Math.max(W / w, H / h) * grow);
  tiny ??= canvas(1, 1); const tw = Math.max(8, Math.round(W / 40)), th = Math.max(8, Math.round(H / 40)); if (tiny.width !== tw || tiny.height !== th) { tiny.width = tw; tiny.height = th; } const q = tiny.getContext("2d", { willReadFrequently: true }), k = Math.max(tw / w, th / h) * 1.15; q.drawImage(img, (tw - w * k) / 2, (th - h * k) / 2, w * k, h * k); g.imageSmoothingQuality = "high"; g.drawImage(tiny, 0, 0, W, H); g.filter = "none"; g.fillStyle = "rgba(0,0,0,.28)"; g.fillRect(0, 0, W, H); g.filter = tone || "none";
  const s = Math.min(W / w, H / h) * grow; g.drawImage(img, (W - w * s) / 2, (H - h * s) / 2, w * s, h * s); g.filter = "none";
}
export const STYLES = [["plain", "Plain"], ["lime", "Lime box"], ["dark", "Dark box"], ["hand", "Handwriting"]];
/** Words, subtitles and soft changes over the picture. */
export function dress(g, W, H, t, p, at, only) {
  if (p.soft && only !== true) { const i = at.findIndex(([a, b]) => t >= a && t < b); if (i >= 0) { const d = Math.min(i ? t - at[i][0] : 9, i < at.length - 1 ? at[i][1] - t : 9); if (d < 0.22) { g.fillStyle = `rgba(0,0,0,${1 - d / 0.22})`; g.fillRect(0, 0, W, H); } } }
  for (const x of p.texts) {
    if (t < x.a || t >= x.b || (only !== undefined && !!x.behind !== only)) continue; if (x.type) { mark(g, W, H, x, t, at.at(-1)[1]); continue; } if (!x.text.trim()) continue; const s = (Math.min(W, H) * x.size) / 100, near = Math.min(1, (t - x.a) / 0.25, (x.b - t) / 0.2), ease = 1 - (1 - near) ** 3; g.save(); g.globalAlpha = Math.max(0, Math.min(1, near * 1.4)); g.textAlign = "center"; g.textBaseline = "middle"; g.font = x.style === "hand" ? `700 ${s * 1.15}px Kalam, sans-serif` : `800 ${s}px "Inter Variable", "Kalam", sans-serif`;
    const l = lines(g, x.text, W * 0.86), gap = s * 1.3, y0 = (H * x.y) / 100 - ((l.length - 1) * gap) / 2 + (1 - ease) * s * 0.7;
    l.forEach((r, i) => { const y = y0 + i * gap, w = g.measureText(r).width; if (x.style === "lime" || x.style === "dark") { g.fillStyle = x.style === "lime" ? "#dfff4f" : "rgba(15,17,12,.86)"; g.beginPath(); g.roundRect(W / 2 - w / 2 - s * 0.4, y - s * 0.68, w + s * 0.8, s * 1.36, s * 0.28); g.fill(); } else { g.shadowColor = "rgba(0,0,0,.65)"; g.shadowBlur = s * 0.25; g.shadowOffsetY = s * 0.05; } g.fillStyle = x.style === "lime" ? "#1b2408" : x.color; g.fillText(r, W / 2, y); }); g.restore();
  }
  if (only !== true) caption(g, W, H, p.subs, t, p.look);
}

/** All the sound in one piece: the clips, and music that steps back when somebody speaks. */
async function mix(p, at, { step, signal }) {
  const R = 48000, len = Math.ceil(total(p.clips) * R), talk = p.clips.some((c) => c.m?.audio && c.vol > 0 && !c.ramp); if (!talk && !p.music && !p.hits?.length) return null;
  let voice = null; if (talk) { const o = new OfflineAudioContext(2, len, R); for (const [i, c] of p.clips.entries()) { if (!c.m?.audio || !c.vol || c.ramp) continue; if (signal.aborted) throw new Error("stopped"); await step(null, "Getting the sound ready…"); let raw = await stereo(c.m, c.a, c.b); if (p.clean) raw = await quiet(raw, step); const b = stretch(raw, c.speed), s = o.createBufferSource(), v = o.createGain(), [a, z] = at[i], g = (c.vol / 100) * (p.even ? level(raw) : 1); s.buffer = b; v.gain.setValueAtTime(0, a); v.gain.linearRampToValueAtTime(g, a + 0.012); v.gain.setValueAtTime(g, Math.max(a + 0.012, z - 0.012)); v.gain.linearRampToValueAtTime(0, z); s.connect(v).connect(o.destination); s.start(a, 0, z - a); } voice = await o.startRendering(); if (p.even) soften(voice); }
  if (p.hits?.length) { const h = hitTrack(p.hits, len / R, R); if (voice) for (let c = 0; c < 2; c++) { const d = voice.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] += h[i]; } else if (!p.music) { voice = new AudioBuffer({ length: len, numberOfChannels: 2, sampleRate: R }); voice.copyToChannel(h, 0); voice.copyToChannel(h, 1); } else p = { ...p, spots: h }; }
  let out = voice; if (p.music) {
    const o = new OfflineAudioContext(2, len, R), s = o.createBufferSource(), v = o.createGain(), full = p.music.vol / 100, end = len / R; s.buffer = await o.decodeAudioData(await p.music.file.arrayBuffer()).catch(() => { throw new Error("The music file could not be opened. Try an MP3."); }); s.loop = true; v.gain.setValueAtTime(full, 0);
    if (voice && p.music.duck) { const d = voice.getChannelData(0), n = R / 10; let low = false, hold = 0; for (let i = 0; i * n < d.length; i++) { let q = 0; const z = Math.min(d.length, (i + 1) * n); for (let j = i * n; j < z; j += 4) q += d[j] * d[j]; const loud = Math.sqrt(q / ((z - i * n) / 4)) > 0.015; hold = loud ? 7 : hold - 1; const want = hold > 0; if (want !== low) { low = want; v.gain.setTargetAtTime(low ? full * 0.22 : full, Math.max(0, i / 10 - 0.1), 0.15); } } }
    const f = o.createGain(), fade = Math.min(2, end / 3); f.gain.setValueAtTime(1, Math.max(0, end - fade)); f.gain.linearRampToValueAtTime(0, end); s.connect(v).connect(f).connect(o.destination); if (voice) { const q = o.createBufferSource(); q.buffer = voice; q.connect(o.destination); q.start(); } s.start(); out = await o.startRendering();
  }
  if (p.spots) for (let c = 0; c < 2; c++) { const d = out.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] += p.spots[i] || 0; }
  let top = 0; for (let c = 0; c < 2; c++) for (const x of out.getChannelData(c)) if (Math.abs(x) > top) top = Math.abs(x); if (top > 0.99) for (let c = 0; c < 2; c++) { const d = out.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] *= 0.98 / top; }
  return out;
}
/** The end of the sound goes over into its start, so it can play round and round. */
function looped(b, k) { const n = b.length - k, o = new AudioBuffer({ length: n, numberOfChannels: b.numberOfChannels, sampleRate: b.sampleRate }); for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c), e = d.slice(k); for (let i = 0; i < k; i++) { const u = i / k; e[n - k + i] = e[n - k + i] * Math.cos((u * Math.PI) / 2) + d[i] * Math.sin((u * Math.PI) / 2); } o.copyToChannel(e, c); } return o; }
let over;
let far, front;
/** The person sharp, the rest soft. */
export function apart(img, w, h, mask) {
  far ??= canvas(1, 1); front ??= canvas(1, 1); for (const c of [far, front]) if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const f = front.getContext("2d"), g = far.getContext("2d");
  f.globalCompositeOperation = "source-over"; f.clearRect(0, 0, w, h); f.drawImage(mask, 0, 0, w, h); f.globalCompositeOperation = "source-in"; f.drawImage(img, 0, 0, w, h); g.filter = `blur(${Math.round(Math.max(w, h) / 90)}px)`; g.drawImage(img, 0, 0, w, h); g.filter = "none"; g.drawImage(front, 0, 0); return far;
}
/** Makes the finished video. */
export async function make(p, tools) {
  const { step, signal } = tools, [, W, H, most] = GOALS[p.goal], at = spots(p.clips), all = total(p.clips), n = Math.round(all * FPS), bitrate = p.goal === "whatsapp" ? Math.min(most, (15e6 * 8) / all - 1e5) : most;
  if (bitrate < 2.5e5) throw new Error("This is too long for WhatsApp at a good quality. Make it shorter, or choose another size."); await captionFonts(); let sound = await mix(p, at, tools); const turn = p.loop && all > 2 ? Math.min(15, Math.round(all * FPS * 0.2)) : 0, firsts = []; if (turn && sound) sound = looped(sound, Math.round((turn / FPS) * sound.sampleRate)); const mp4 = await canEncodeVideo("avc", { width: W, height: H, bitrate }), voice = sound && (mp4 && (await canEncodeAudio("aac")) ? "aac" : (await canEncodeAudio("opus")) ? "opus" : null);
  if (!mp4 && !(await canEncodeVideo("vp9", { width: W, height: H, bitrate }))) throw new Error("This browser cannot make a video of this size. Use a new version of Chrome or Edge.");
  const c = new OffscreenCanvas(W, H), g = c.getContext("2d"), out = new Output({ format: mp4 ? new Mp4OutputFormat({ fastStart: "in-memory" }) : new WebMOutputFormat(), target: new BufferTarget() }), src = new CanvasSource(c, { codec: mp4 ? "avc" : "vp9", bitrate }), snd = voice && new AudioBufferSource({ codec: voice, bitrate: 128e3 });
  out.addVideoTrack(src, { frameRate: FPS }); if (snd) out.addAudioTrack(snd); await out.start(); const t0 = performance.now(); let i = 0;
  // words behind the person: the words are drawn on the picture, and the person is put on top again
  const words = async (t) => { if (!p.texts.some((x) => x.behind && t >= x.a && t < x.b)) return dress(g, W, H, t, p, at); const m = await tools.person(c); if (!m) return dress(g, W, H, t, p, at); over ??= canvas(W, H); const o = over.getContext("2d"); o.globalCompositeOperation = "source-over"; o.clearRect(0, 0, W, H); o.imageSmoothingQuality = "high"; o.drawImage(m, 0, 0, W, H); o.globalCompositeOperation = "source-in"; o.drawImage(c, 0, 0); dress(g, W, H, t, p, at, true); g.drawImage(over, 0, 0); dress(g, W, H, t, p, at, false); return undefined; };
  const pictures = async () => {
    for (const [k, x] of p.clips.entries()) {
      const [a, b] = at[k], last = k === p.clips.length - 1 ? n : Math.round(b * FPS), times = []; for (let j = i; j < last; j++) times.push(Math.min(x.b - 0.001, source(x, (j / FPS - a) / (b - a)))); let mask = null; const look = { ...x, grade: p.grade };
      const put = async (img, w, h) => { if (signal.aborted) throw new Error("stopped"); if (g.isContextLost?.()) throw new Error("The device ran out of graphics memory. Close other tabs and apps, and try again."); const t = i / FPS; if (x.blur && img) { mask = await tools.person(img); if (mask) img = apart(img, w, h, mask); } paint(g, W, H, img, w, h, look, p.fit, (t - a) / (b - a)); await words(t);
        if (turn && i < turn) { const k = canvas(W, H); k.getContext("2d").drawImage(c, 0, 0); firsts.push(k); } else { if (turn && i >= n - turn) { const j = i - (n - turn); g.globalAlpha = (j + 1) / (turn + 1); g.drawImage(firsts[j], 0, 0); g.globalAlpha = 1; } await src.add(t - turn / FPS, 1 / FPS); } if (++i % 10 === 0) await step(i / n, "Making your video…"); };
      if (x.photo) { while (i < last) await put(x.photo, x.photo.width, x.photo.height); continue; }
      const input = new Input({ source: new BlobSource(x.m.file), formats: ALL_FORMATS }); let had = null;
      try { const s = Math.min(1, Math.max(W / x.m.w, H / x.m.h) * 1.05); for await (const f of new CanvasSink(await input.getPrimaryVideoTrack(), { width: Math.round((x.m.w * s) / 2) * 2, height: Math.round((x.m.h * s) / 2) * 2, fit: "fill", poolSize: 3 }).canvasesAtTimestamps(times)) { had = f?.canvas || had; await put(had, had?.width, had?.height); } } finally { input.dispose?.(); }
      while (i < last) await put(had, had?.width, had?.height);
    }
    src.close();
  }, sounds = async () => { if (!snd) return; for (let j = 0; j < sound.length; j += sound.sampleRate) { if (signal.aborted) throw new Error("stopped"); await snd.add(slice(sound, j, sound.sampleRate)); } snd.close(); };
  try { await Promise.all([pictures(), sounds()]); await step(1, "Almost ready…"); await out.finalize(); } catch (e) { await out.cancel().catch(() => {}); throw e; }
  return { blob: new Blob([out.target.buffer], { type: mp4 ? "video/mp4" : "video/webm" }), ext: mp4 ? "mp4" : "webm", silent: !!sound && !voice, took: (performance.now() - t0) / 1000 };
}
export function thumb(img, w = 160, h = 100) { const c = canvas(w, h); cover(c.getContext("2d"), img, 0, 0, w, h); return c.toDataURL("image/jpeg", 0.7); }
