// Sound as numbers: reading it, changing its speed without changing the voice, finding silence, and writing it.
import { ALL_FORMATS, AudioBufferSink, AudioBufferSource, BlobSource, BufferTarget, Input, Mp3OutputFormat, Mp4OutputFormat, Output, WavOutputFormat, canEncodeAudio } from "mediabunny";

async function* buffers(m, a, b) { const input = new Input({ source: new BlobSource(m.file), formats: ALL_FORMATS }); try { const t = await input.getPrimaryAudioTrack(); if (t) for await (const x of new AudioBufferSink(t).buffers(a, b)) yield x; } finally { input.dispose?.(); } }
/** One channel at a low rate, for listening and measuring. Long files do not fill the memory this way. */
export async function heard(m, a = 0, b = m.dur, rate = 16000, step) {
  const out = new Float32Array(Math.max(1, Math.ceil((b - a) * rate))); let n = 0;
  for await (const { buffer: q, timestamp } of buffers(m, a, b)) {
    const ch = Array.from({ length: q.numberOfChannels }, (_, i) => q.getChannelData(i)), k = q.sampleRate / rate, from = Math.round((timestamp - a) * rate), len = Math.floor(q.length / k);
    for (let i = 0; i < len; i++) { const j = from + i; if (j < 0 || j >= out.length) continue; const s = Math.floor(i * k), e = Math.max(s + 1, Math.floor((i + 1) * k)); let v = 0; for (const c of ch) for (let p = s; p < e; p++) v += c[p]; out[j] = v / ((e - s) * ch.length); }
    if (step && n++ % 40 === 0) await step(Math.min(1, (timestamp - a) / (b - a)), "Opening the sound…");
  }
  return out;
}
/** The sound of a part as two channels at 48000. */
export async function stereo(m, a, b) {
  const R = 48000, out = new AudioBuffer({ length: Math.max(1, Math.ceil((b - a) * R)), numberOfChannels: 2, sampleRate: R }), L = [out.getChannelData(0), out.getChannelData(1)];
  for await (const { buffer: q, timestamp } of buffers(m, a, b)) { const k = q.sampleRate / R, from = Math.round((timestamp - a) * R), len = Math.floor(q.length / k); for (let c = 0; c < 2; c++) { const s = q.getChannelData(Math.min(c, q.numberOfChannels - 1)), d = L[c]; for (let i = Math.max(0, -from); i < len && from + i < d.length; i++) { const p = i * k, u = p | 0, f = p - u; d[from + i] = s[u] + ((s[u + 1] ?? s[u]) - s[u]) * f; } } }
  return out;
}
/** Faster or slower with the same voice (WSOLA). */
export function stretch(buf, speed) {
  if (Math.abs(speed - 1) < 0.01) return buf; const R = buf.sampleRate, W = Math.round(R * 0.04) & ~1, H = W / 2, S = Math.round(R * 0.01), len = Math.max(W, Math.floor(buf.length / speed)), out = new AudioBuffer({ length: len, numberOfChannels: buf.numberOfChannels, sampleRate: R }), I = Array.from({ length: buf.numberOfChannels }, (_, c) => buf.getChannelData(c)), O = I.map((_, c) => out.getChannelData(c)), win = Float32Array.from({ length: W }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / W)), x = I[0]; let prev = 0;
  for (let o = 0; o + W <= len; o += H) {
    const want = Math.min(buf.length - W, Math.round(o * speed)); let at = Math.max(0, want);
    if (o) { const go = prev + H; let best = -Infinity; for (let d = -S; d <= S; d += 4) { const p = want + d; if (p < 0 || p + W > buf.length) continue; let c = 0; for (let i = 0; i < H; i += 8) c += x[p + i] * (x[go + i] || 0); if (c > best) { best = c; at = p; } } let near = -Infinity; const mid = at; for (let p = mid - 3; p <= mid + 3; p++) { if (p < 0 || p + W > buf.length) continue; let c = 0; for (let i = 0; i < H; i += 4) c += x[p + i] * (x[go + i] || 0); if (c > near) { near = c; at = p; } } }
    for (let c = 0; c < I.length; c++) for (let i = 0; i < W; i++) O[c][o + i] += (I[c][at + i] || 0) * (o || i >= H ? win[i] : 1); prev = at;
  }
  return out;
}
/** The parts with someone speaking → [[from, to]] in seconds. gap: the longest pause to keep. */
export function speaking(pcm, rate, { gap = 0.6, edge = 0.12 } = {}) {
  const n = Math.round(rate * 0.02), l = []; for (let i = 0; i + n <= pcm.length; i += n) { let s = 0; for (let j = i; j < i + n; j++) s += pcm[j] * pcm[j]; l.push(Math.sqrt(s / n)); }
  const sort = [...l].sort((a, b) => a - b), floor = sort[Math.floor(sort.length * 0.1)] || 0, loud = sort[Math.floor(sort.length * 0.95)] || 0, line = Math.max(0.003, Math.min(floor * 3, loud * 0.25), loud * 0.06), out = [];
  l.forEach((v, i) => { if (v < line) return; const a = Math.max(0, i * 0.02 - edge), b = Math.min(pcm.length / rate, i * 0.02 + 0.02 + edge), p = out.at(-1); if (p && a - p[1] < gap - edge * 2) p[1] = Math.max(p[1], b); else out.push([a, b]); });
  return out;
}
/** Keeps only these parts, with tiny fades so that nothing clicks. */
export function joinParts(buf, parts) {
  const R = buf.sampleRate, cut = parts.map(([a, b]) => [Math.floor(a * R), Math.min(buf.length, Math.floor(b * R))]), out = new AudioBuffer({ length: Math.max(1, cut.reduce((n, [a, b]) => n + b - a, 0)), numberOfChannels: buf.numberOfChannels, sampleRate: R }), f = R * 0.008;
  for (let c = 0; c < buf.numberOfChannels; c++) { const s = buf.getChannelData(c), d = out.getChannelData(c); let o = 0; for (const [a, b] of cut) { for (let i = a; i < b; i++) d[o++] = s[i] * Math.min(1, (i - a) / f, (b - i) / f); } } return out;
}
export const slice = (buf, a, n) => { const len = Math.min(n, buf.length - a), o = new AudioBuffer({ length: len, numberOfChannels: buf.numberOfChannels, sampleRate: buf.sampleRate }); for (let c = 0; c < buf.numberOfChannels; c++) o.copyToChannel(buf.getChannelData(c).subarray(a, a + len), c); return o; };
export async function writeSound(buf, to, bitrate, { step, signal }) {
  if (to === "mp3" && !(await canEncodeAudio("mp3"))) (await import("@mediabunny/mp3-encoder")).registerMp3Encoder(); if (to === "m4a" && !(await canEncodeAudio("aac"))) throw new Error("This browser cannot make an iPhone ringtone. Use Chrome or Edge.");
  const format = { mp3: () => new Mp3OutputFormat(), wav: () => new WavOutputFormat(), m4a: () => new Mp4OutputFormat({ fastStart: "in-memory" }) }[to](), out = new Output({ format, target: new BufferTarget() }), src = new AudioBufferSource(to === "wav" ? { codec: "pcm-s16" } : { codec: to === "mp3" ? "mp3" : "aac", bitrate });
  out.addAudioTrack(src); await out.start(); try { for (let i = 0; i < buf.length; i += buf.sampleRate) { if (signal.aborted) throw new Error("stopped"); await src.add(slice(buf, i, buf.sampleRate)); if ((i / buf.sampleRate) % 5 === 0) await step(i / buf.length, "Writing the sound…"); } await out.finalize(); } catch (e) { await out.cancel().catch(() => {}); throw e; }
  return new Blob([out.target.buffer], { type: { mp3: "audio/mpeg", wav: "audio/wav", m4a: "audio/mp4" }[to] });
}
