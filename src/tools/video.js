// All video and audio work goes through here. It runs on the device: nothing is uploaded.
import { ALL_FORMATS, AudioBufferSource, AudioSample, BlobSource, BufferTarget, CanvasSink, CanvasSource, Conversion, Input, Mp3OutputFormat, Mp4OutputFormat, Output, WavOutputFormat, WebMOutputFormat, canEncodeAudio, canEncodeVideo } from "mediabunny";
import { clock, phone } from "./use.js";
export const MOST = () => (phone() ? 500e6 : 2e9);
export async function look(file) {
  if (file.size > MOST()) throw new Error(`This file is ${(file.size / 1e9).toFixed(1)} GB. Files up to ${phone() ? "500 MB on a phone" : "2 GB"} work here, because everything happens in your device's memory.`);
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  let v, a, dur; try { v = await input.getPrimaryVideoTrack(); a = await input.getPrimaryAudioTrack(); dur = await input.computeDuration(); } catch { throw new Error("This file is not a video or sound this browser can read. MP4, MOV, WebM, MKV, MP3 and WAV work."); }
  if (!v && !a) throw new Error("There is no video or sound in this file.");
  const m = { file, dur, audio: !!a, video: !!v, w: 0, h: 0, open: true, name: file.name.replace(/\.[^.]+$/, "").slice(0, 80) || "video" };
  if (v) { m.w = await v.getDisplayWidth(); m.h = await v.getDisplayHeight(); m.open = typeof VideoDecoder !== "undefined" && (await v.canDecode().catch(() => false)); }
  input.dispose?.(); return m;
}
const TYPE = { mp4: "video/mp4", webm: "video/webm", mp3: "audio/mpeg", wav: "audio/wav" };
export async function convert(m, { to = "mp4", video, audio, trim, copy, note = "Working…" }, { step, signal }) {
  if (video && !video.discard && (video.width || video.process || video.forceTranscode || video.bitrate) && !m.open) throw new Error("This browser cannot open the kind of video in this file. Chrome or Edge open the most. iPhone videos work best when saved as “Most Compatible”.");
  if (to === "mp3" && !(await canEncodeAudio("mp3"))) (await import("@mediabunny/mp3-encoder")).registerMp3Encoder();
  const input = new Input({ source: new BlobSource(m.file), formats: ALL_FORMATS }), format = { mp4: () => new Mp4OutputFormat({ fastStart: "in-memory" }), webm: () => new WebMOutputFormat(), mp3: () => new Mp3OutputFormat(), wav: () => new WavOutputFormat() }[to](), output = new Output({ format, target: new BufferTarget() });
  const c = await Conversion.init({ input, output, tracks: "primary", showWarnings: false, ...(video && { video }), ...(audio && { audio }), ...(trim && { trim }), ...(copy !== undefined && { copy }) });
  const lost = c.discardedTracks.filter((t) => t.reason !== "discarded_by_user"), need = lost.find((t) => t.track.type === (to === "mp4" || to === "webm" ? "video" : "audio"));
  if (!c.isValid || need) throw new Error("This browser cannot make that file. Use a new version of Chrome or Edge.");
  const stop = () => c.cancel().catch(() => {}); signal.addEventListener("abort", stop, { once: true });
  const t0 = performance.now(); let last = 0; c.onProgress = (p) => { const n = performance.now(); if (n - last < 150) return; last = n; const left = p > 0.03 ? ((n - t0) / p) * (1 - p) / 1000 : 0; step(Math.min(1, p), left > 4 ? `${note} About ${clock(left)} left` : note).catch(() => {}); };
  try { await step(0, note); await c.execute(); } finally { signal.removeEventListener("abort", stop); input.dispose?.(); }
  return { blob: new Blob([output.target.buffer], { type: TYPE[to] }), silent: lost.some((t) => t.track.type === "audio") };
}
/** Still pictures from a video, one after another. */
export async function* frames(m, times, width) { const input = new Input({ source: new BlobSource(m.file), formats: ALL_FORMATS }); try { const v = await input.getPrimaryVideoTrack(); for await (const f of new CanvasSink(v, { width, poolSize: 2 }).canvasesAtTimestamps(times)) if (f) yield f.canvas; } finally { input.dispose?.(); } }
/** The sound of a part, with soft ends. */
export function fading(len, inn, outt) { return (s) => { const n = s.numberOfFrames, c = s.numberOfChannels, d = new Float32Array(n * c); s.copyTo(d, { planeIndex: 0, format: "f32" }); for (let i = 0; i < n; i++) { const t = s.timestamp + i / s.sampleRate, g = Math.max(0, Math.min(1, inn ? t / inn : 1, outt ? (len - t) / outt : 1)); for (let k = 0; k < c; k++) d[i * c + k] *= g; } return new AudioSample({ data: d, format: "f32", numberOfChannels: c, sampleRate: s.sampleRate, timestamp: s.timestamp }); }; }
/** Browser recordings have no length inside, so players cannot jump. Writing them again without changing quality adds it. */
export async function mend(blob, ext) { try { const m = await look(new File([blob], `r.${ext}`, { type: blob.type })); return (await convert(m, { to: ext }, { step: async () => {}, signal: new AbortController().signal })).blob; } catch { return blob; } }
/** Makes a video from drawings: draw(g, seconds) is called for every picture. */
export async function drawn({ w, h, secs, fps = 30, bitrate = 4e6, draw, sound }, { step, signal }) {
  const mp4 = await canEncodeVideo("avc", { width: w, height: h, bitrate }), c = new OffscreenCanvas(w, h), g = c.getContext("2d"), output = new Output({ format: mp4 ? new Mp4OutputFormat({ fastStart: "in-memory" }) : new WebMOutputFormat(), target: new BufferTarget() }), src = new CanvasSource(c, { codec: mp4 ? "avc" : "vp9", bitrate }), n = Math.ceil(secs * fps);
  output.addVideoTrack(src, { frameRate: fps }); const voice = sound && (mp4 && (await canEncodeAudio("aac")) ? "aac" : (await canEncodeAudio("opus")) ? "opus" : null), snd = voice && new AudioBufferSource({ codec: voice, bitrate: 128e3 }); if (sound && !voice) throw new Error("This browser cannot put sound in a video. Use a new version of Chrome or Edge."); if (snd) output.addAudioTrack(snd); await output.start();
  const cut = (a, n) => { const len = Math.min(n, sound.length - a), o = new AudioBuffer({ length: len, numberOfChannels: sound.numberOfChannels, sampleRate: sound.sampleRate }); for (let k = 0; k < o.numberOfChannels; k++) o.copyToChannel(sound.getChannelData(k).subarray(a, a + len), k); return o; }, sing = async () => { if (!snd) return; for (let j = 0; j < sound.length; j += sound.sampleRate) { if (signal.aborted) return; await snd.add(cut(j, sound.sampleRate)); } snd.close(); };
  const show = async () => { for (let i = 0; i < n; i++) { if (signal.aborted) throw new Error("stopped"); await draw(g, i / fps); await src.add(i / fps, 1 / fps); if (i % 15 === 0) await step(i / n, "Making the video…"); } src.close(); };
  try { await Promise.all([show(), sing()]); await output.finalize(); } catch (e) { await output.cancel().catch(() => {}); throw e; }
  return { blob: new Blob([output.target.buffer], { type: mp4 ? "video/mp4" : "video/webm" }), ext: mp4 ? "mp4" : "webm" };
}
