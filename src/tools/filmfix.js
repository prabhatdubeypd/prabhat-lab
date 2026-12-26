// The quick helpers of the video editor: noise, loudness, beats, pauses, short clips, colours and covers. All sums, nothing is sent.
import { shortWords } from "./topics.js";

/** The speed of a clip along its time. slowAt: where it is slow, 0 to 1. much: how slow, 0 to 90. */
const curves = new Map(), curve = (c) => { const p = c.slowAt ?? 0.5, m = (c.much ?? 80) / 100, k = `${p}|${m}`; let l = curves.get(k); if (!l) { const n = 240, f = (u) => 1 - m * Math.exp(-(((u - p) / 0.17) ** 2)); l = [0]; for (let i = 0; i < n; i++) l.push(l[i] + f((i + 0.5) / n) / n); l.f = f; curves.set(k, l); if (curves.size > 60) curves.delete(curves.keys().next().value); } return l; };
/** How far a clip is in its own film, when u of its time has passed. */
export const run = (c, u) => { if (!c.ramp) return u; const l = curve(c), x = u * 240, i = Math.min(239, x | 0); return (l[i] + (l[i + 1] - l[i]) * (x - i)) / l[240]; };
export const pace = (c, u) => { if (!c.ramp) return c.speed; const l = curve(c); return (c.speed * l.f(u)) / l[240]; };
export const source = (c, u) => c.a + (c.b - c.a) * run(c, Math.min(1, Math.max(0, u)));

/* ---- sound ---- */
function fft(re, im, back) {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) { const a = ((back ? 2 : -2) * Math.PI) / len, cr = Math.cos(a), ci = Math.sin(a), h = len >> 1; for (let i = 0; i < n; i += len) { let wr = 1, wi = 0; for (let k = i; k < i + h; k++) { const x = re[k + h] * wr - im[k + h] * wi, y = re[k + h] * wi + im[k + h] * wr; re[k + h] = re[k] - x; im[k + h] = im[k] - y; re[k] += x; im[k] += y; const t = wr * cr - wi * ci; wi = wr * ci + wi * cr; wr = t; } } }
  if (back) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
/** Takes away what is always there: fans, hiss, traffic. Changes the sound itself. */
export async function quiet(buf, step = async () => {}) {
  const N = 1024, H = 512, B = N / 2 + 1, L = buf.getChannelData(0), R = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L, frames = Math.ceil((L.length + N) / H), win = Float32Array.from({ length: N }, (_, i) => Math.sin((Math.PI * (i + 0.5)) / N)), re = new Float32Array(N), im = new Float32Array(N); if (frames < 20) return buf;
  const load = (f) => { const o = f * H - H; for (let i = 0; i < N; i++) { re[i] = (L[o + i] || 0) * win[i]; im[i] = (R[o + i] || 0) * win[i]; } fft(re, im); }, power = (k) => { const q = (N - k) % N; return re[k] * re[k] + im[k] * im[k] + re[q] * re[q] + im[q] * im[q]; };
  const raw = new Float32Array(B), P = new Float32Array(B), wide = () => { for (let k = 0; k < B; k++) raw[k] = power(k); for (let k = 0; k < B; k++) { let s = 0, n = 0; for (let j = Math.max(0, k - 2); j <= Math.min(B - 1, k + 2); j++) { s += raw[j]; n++; } P[k] = s / n; } };
  // what is there in the quietest tenth of the time is the noise
  const pick = Math.max(1, Math.floor(frames / 600)), seen = Array.from({ length: B }, () => []); for (let f = 0; f < frames; f += pick) { load(f); wide(); for (let k = 0; k < B; k++) seen[k].push(P[k]); } const noise = seen.map((l) => (l.sort((a, b) => a - b)[Math.floor(l.length * 0.12)] || 0) * 3.2);
  const outL = new Float32Array(L.length), outR = new Float32Array(L.length), was = new Float32Array(B).fill(0.1), gain = new Float32Array(B);
  for (let f = 0; f < frames; f++) {
    load(f); wide(); for (let k = 0; k < B; k++) { const p = P[k], g = Math.max(0.09, Math.sqrt(Math.max(0, 1 - noise[k] / (p + 1e-12)))); gain[k] = g > was[k] ? was[k] + (g - was[k]) * 0.7 : was[k] + (g - was[k]) * 0.3; was[k] = gain[k]; }
    for (let k = 0; k < B; k++) { const g = (gain[Math.max(0, k - 1)] + 2 * gain[k] + gain[Math.min(B - 1, k + 1)]) / 4; re[k] *= g; im[k] *= g; if (k && k < N / 2) { re[N - k] *= g; im[N - k] *= g; } }
    fft(re, im, true); const o = f * H - H; for (let i = 0; i < N; i++) { const j = o + i; if (j >= 0 && j < outL.length) { outL[j] += re[i] * win[i]; outR[j] += im[i] * win[i]; } } if (f % 700 === 0) await step(null, "Taking the noise away…");
  }
  L.set(outL); if (R !== L) R.set(outR); return buf;
}
/** How loud the speaking parts are, and what makes them as loud as they should be. */
export function level(buf, want = 0.11) { const d = buf.getChannelData(0), n = Math.round(buf.sampleRate / 10), l = []; for (let i = 0; i + n < d.length; i += n) { let s = 0; for (let j = i; j < i + n; j += 4) s += d[j] * d[j]; l.push(Math.sqrt(s / (n / 4))); } l.sort((a, b) => b - a); const loud = l[Math.floor(l.length * 0.25)] || 0; return loud < 0.0015 ? 1 : Math.min(5, Math.max(0.25, want / loud)); }
/** Keeps loud moments under the top without a click. */
export function soften(buf) { for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) { const x = Math.abs(d[i]); if (x > 0.7) d[i] = Math.sign(d[i]) * (0.7 + 0.28 * Math.tanh((x - 0.7) / 0.28)); } } return buf; }
/** The beats of a song, in seconds. */
export function beats(pcm, rate) {
  const n = Math.round(rate / 100), e = []; for (let i = 0; i + n < pcm.length; i += n) { let s = 0, was = pcm[i]; for (let j = i; j < i + n; j++) { s += pcm[j] * pcm[j] + (pcm[j] - was) ** 2 * 2; was = pcm[j]; } e.push(Math.log(1e-6 + s / n)); }
  const f = e.map((v, i) => Math.max(0, v - (e[i - 1] ?? v)) + Math.max(0, v - (e[i - 3] ?? v)) * 0.5), mean = f.reduce((a, b) => a + b, 0) / (f.length || 1), g = f.map((v) => Math.max(0, v - mean)); if (g.length < 300) return [];
  let gap = 50, top = 0; for (let p = 30; p <= 85; p++) { let s = 0; for (let i = 0; i + 2 * p < g.length; i++) s += g[i] * (g[i + p] + 0.5 * g[i + 2 * p]); s *= 1 - Math.abs(Math.log2(p / 50)) * 0.18; if (s > top) { top = s; gap = p; } } if (!top) return [];
  let at = 0, best = -1; for (let o = 0; o < gap; o++) { let s = 0; for (let i = o; i < g.length; i += gap) s += g[i]; if (s > best) { best = s; at = o; } }
  const out = []; for (let t = at; t < g.length;) { let k = t; for (let q = Math.max(0, t - 5); q <= Math.min(g.length - 1, t + 5); q++) if (g[q] > g[k] * 1.05) k = q; if (g[k] < mean * 0.6) k = t; out.push(k / 100); t = Math.round(k * 0.6 + t * 0.4) + gap; } return out;
}
/** Moves every cut to a beat. Films can only use what they have. */
export function toBeat(clips, song, long) {
  const all = []; for (let o = 0; o < 1800 && song.length; o += long) for (const b of song) all.push(o + b); let t = 0;
  return clips.map((c, i) => { const len = (c.b - c.a) / c.speed, end = t + len, most = t + (c.photo ? 15 : (c.m.dur - c.a) / c.speed), fits = all.filter((b) => b > t + 0.45 && b <= most + 0.001 && (i < clips.length - 1 || b <= end + 0.5)); const b = fits.reduce((a, x) => (a === null || Math.abs(x - end) < Math.abs(a - end) ? x : a), null); const z = b ?? end; const r = { ...c, b: c.a + (z - t) * c.speed }; t = z; return r; });
}

/* ---- words ---- */
/** The best short pieces of a long talk: whole sentences, much said, a strong start. list: [{ a, b, text }] */
export function pieces(list, { least = 15, most = 45, count = 3 } = {}) {
  const all = []; for (let i = 0; i < list.length; i++) for (let j = i; j < list.length; j++) {
    const a = list[i].a, b = list[j].b, len = b - a; if (len > most) break; if (len < least) continue; const text = list.slice(i, j + 1).map((x) => x.text).join(" "), first = list[i].text, n = text.split(/\s+/).length, talk = list.slice(i, j + 1).reduce((s, x) => s + x.b - x.a, 0) / len;
    all.push({ a, b, text, first, score: Math.min(1.2, n / len / 2.6) + talk * 0.8 + (/\?|^\W*(how|why|what|stop|never|the (biggest|best|worst|secret)|most people|imagine|here'?s|if you|you)\b/i.test(first) ? 0.7 : 0) + (/\d/.test(first) ? 0.25 : 0) + (/[.!?।]\W*$/.test(list[j].text) ? 0.3 : 0) - (/^(and|but|so|or|because|then|that|it|he|she|they)\b/i.test(first) ? 0.5 : 0) + (len > 20 && len < 38 ? 0.15 : 0) });
  }
  const out = []; for (const x of all.sort((p, q) => q.score - p.score)) { if (out.every((o) => x.b <= o.a + 0.1 || x.a >= o.b - 0.1)) out.push(x); if (out.length >= count) break; } return out.map((x) => ({ ...x, name: shortWords(x.text, 3) || x.first.slice(0, 30) }));
}

/* ---- pictures ---- */
/** What a picture is like: how bright, how strong, how colourful, how warm, how sharp. */
export function gauge(img) {
  const w = 120, h = Math.max(8, Math.round((120 * img.height) / img.width)), c = new OffscreenCanvas(w, h), g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data, l = new Float32Array(w * h); let s = 0, s2 = 0, sat = 0, r = 0, b = 0; for (let i = 0, j = 0; i < l.length; i++, j += 4) { const v = 0.3 * d[j] + 0.59 * d[j + 1] + 0.11 * d[j + 2]; l[i] = v; s += v; s2 += v * v; sat += Math.max(d[j], d[j + 1], d[j + 2]) - Math.min(d[j], d[j + 1], d[j + 2]); r += d[j]; b += d[j + 2]; }
  const n = l.length, mean = s / n; let sharp = 0; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, q = 4 * l[i] - l[i - 1] - l[i + 1] - l[i - w] - l[i + w]; sharp += q * q; }
  return { mean, dev: Math.sqrt(Math.max(1, s2 / n - mean * mean)), sat: sat / n, warm: (r + 20) / (b + 20), sharp: sharp / n };
}
/** The filter that brings one picture near another. */
export function near(me, to) { const k = (v, a, b) => Math.min(b, Math.max(a, v)).toFixed(2), warm = Math.min(0.28, Math.max(0, (to.warm / me.warm - 1) * 0.6)), cool = Math.min(14, Math.max(0, (me.warm / to.warm - 1) * 30)); return `brightness(${k(to.mean / me.mean, 0.7, 1.5)}) contrast(${k(to.dev / me.dev, 0.8, 1.3)}) saturate(${k(to.sat / Math.max(4, me.sat), 0.6, 1.6)})${warm > 0.03 ? ` sepia(${warm.toFixed(2)})` : ""}${cool > 2 ? ` hue-rotate(${cool.toFixed(0)}deg)` : ""}`; }
export const nice = (q) => Math.log(1 + q.sharp) + q.dev / 40 + q.sat / 60 - Math.abs(q.mean - 125) / 60;
