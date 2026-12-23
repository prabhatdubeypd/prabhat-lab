// Speech to text on this device. Whisper by OpenAI, Apache 2.0.
import * as ort from "onnxruntime-web/wasm";
let enc, dec, vocab, quiet, kind = "";
const RATE = 16000, FRAMES = 3000, N = 400, HOP = 160, MELS = 80, SOT = 50258, EOT = 50257, SAY = 50359, T0 = 50364;

/* sound -> the picture of it that the model reads */
const HANN = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)), COS = Float32Array.from({ length: N }, (_, i) => Math.cos((2 * Math.PI * i) / N)), SIN = Float32Array.from({ length: N }, (_, i) => Math.sin((2 * Math.PI * i) / N));
const FILTERS = (() => { // slaney mel scale, the same as the model was trained with
  const toHz = (m) => (m < 15 ? (m * 200) / 3 : 1000 * Math.exp((Math.log(6.4) / 27) * (m - 15))), top = 15 + Math.log(8) / (Math.log(6.4) / 27), f = Array.from({ length: MELS + 2 }, (_, i) => toHz((top * i) / (MELS + 1)));
  return Array.from({ length: MELS }, (_, m) => { const out = []; for (let k = 0; k <= N / 2; k++) { const hz = (k * RATE) / N, w = Math.max(0, Math.min((hz - f[m]) / (f[m + 1] - f[m]), (f[m + 2] - hz) / (f[m + 2] - f[m + 1]))) * (2 / (f[m + 2] - f[m])); if (w > 0) out.push([k, w]); } return out; });
})();
function picture(pcm) {
  const x = new Float32Array(RATE * 30 + N); x.set(pcm.subarray(0, RATE * 30), N / 2); for (let i = 0; i < N / 2; i++) x[i] = pcm[N / 2 - i] || 0;
  const out = new Float32Array(MELS * FRAMES), p = new Float32Array(N / 2 + 1), w = new Float32Array(N), last = Math.min(FRAMES, Math.ceil(pcm.length / HOP) + 2); out.fill(-10); let max = -10;
  for (let t = 0; t < last; t++) {
    for (let i = 0; i < N; i++) w[i] = x[t * HOP + i] * HANN[i];
    for (let k = 0; k <= N / 2; k++) { let a = 0, b = 0, j = 0; for (let i = 0; i < N; i++) { a += w[i] * COS[j]; b += w[i] * SIN[j]; j += k; if (j >= N) j -= N; } p[k] = a * a + b * b; }
    for (let m = 0; m < MELS; m++) { let s = 0; for (const [k, v] of FILTERS[m]) s += p[k] * v; const l = Math.log10(Math.max(1e-10, s)); out[m * FRAMES + t] = l; if (l > max) max = l; }
  }
  for (let i = 0; i < out.length; i++) out[i] = (Math.max(out[i], max - 8) + 4) / 4; return new ort.Tensor("float32", out, [1, MELS, FRAMES]);
}

/* tokens -> words */
const BYTES = (() => { const keep = [], map = {}; for (let i = 33; i < 127; i++) keep.push(i); for (let i = 161; i < 173; i++) keep.push(i); for (let i = 174; i < 256; i++) keep.push(i); let n = 0; for (let b = 0; b < 256; b++) map[String.fromCharCode(keep.includes(b) ? b : 256 + n++)] = b; return map; })();
const spell = (ids) => new TextDecoder().decode(Uint8Array.from(ids.flatMap((i) => [...(vocab[i] || "")].map((c) => BYTES[c] ?? 32))));

const long = (l) => new ort.Tensor("int64", BigInt64Array.from(l.map(BigInt)), [1, l.length]);
function memory(old, r) { // the listening part is only worked out once
  const o = {}; for (const n of dec.inputNames) if (n.startsWith("past_key_values")) { const now = r[n.replace("past_key_values", "present")]; o[n] = old && n.includes(".encoder.") ? old[n] : now; } return o;
}
const none = (heads) => Object.fromEntries(dec.inputNames.filter((n) => n.startsWith("past_key_values")).map((n) => [n, new ort.Tensor("float32", new Float32Array(0), [1, heads, 0, 64])]));
async function ask(ids, sound, past, first, heads) { const r = await dec.run({ input_ids: long(ids), encoder_hidden_states: sound, use_cache_branch: new ort.Tensor("bool", [!first], [1]), ...(past || none(heads)) }), V = r.logits.dims[2]; return { l: r.logits.data.slice((r.logits.dims[1] - 1) * V), past: memory(past, r) }; }

async function chunk(pcm, lang) {
  const s = await enc.run({ [enc.inputNames[0]]: picture(pcm) }), sound = s[enc.outputNames[0]], heads = sound.dims[2] / 64;
  if (!lang) { const { l } = await ask([SOT], sound, null, true, heads); let b = SOT + 1; for (let i = SOT + 1; i < SOT + 100; i++) if (l[i] > l[b]) b = i; lang = b; }
  let { l, past } = await ask([SOT, lang, SAY], sound, null, true, heads); const out = [];
  for (let n = 0; n < 220; n++) {
    for (const i of quiet) l[i] = -Infinity; for (let i = SOT; i < T0; i++) l[i] = -Infinity;
    const a = out.at(-1) >= T0, b = out.length < 2 || out.at(-2) >= T0, floor = out.findLast((i) => i >= T0) ?? T0;
    if (!n) { for (let i = 0; i < T0; i++) l[i] = -Infinity; for (let i = T0 + 51; i < l.length; i++) l[i] = -Infinity; }
    else { if (a && b) for (let i = T0; i < l.length; i++) l[i] = -Infinity; else if (a) for (let i = 0; i < EOT; i++) l[i] = -Infinity; for (let i = T0; i < floor + (a && !b ? 0 : 1); i++) l[i] = -Infinity; }
    // time marks are chosen when all of them together are likelier than any word
    let top = -Infinity; for (const v of l) if (v > top) top = v; let marks = 0, word = 0; for (let i = 0; i < l.length; i++) { const p = Math.exp(l[i] - top); if (i >= T0) marks += p; else if (p > word) word = p; }
    const from = marks > word ? T0 : 0; let best = from; for (let i = from; i < l.length; i++) if (l[i] > l[best]) best = i;
    if (best === EOT) break; out.push(best);
    const w = out.filter((i) => i < EOT); if (w.length > 24) { const t = w.slice(-6).join(); if ([1, 2, 3].every((k) => w.slice(-6 - k * 6, -k * 6).join() === t)) break; } // it began to repeat itself
    ({ l, past } = await ask([best], sound, past, false, heads));
  }
  const parts = [], end = pcm.length / RATE; let at = 0, ids = [];
  for (const i of out) if (i < T0) ids.push(i); else { const t = (i - T0) * 0.02; if (ids.length) parts.push({ a: at, b: Math.max(at + 0.2, t), text: spell(ids).trim() }); ids = []; at = t; }
  if (ids.length) parts.push({ a: at, b: end, text: spell(ids).trim() });
  // two time marks at the end: a sentence was left for the next round
  return { parts: parts.filter((p) => p.text), lang, next: out.at(-1) >= T0 && out.at(-2) >= T0 && at > 1 ? at : end };
}

self.onmessage = async ({ data }) => {
  try {
    if (data.model) { const { encoder, decoder, words, silent, wasm, name } = data.model; await enc?.release(); await dec?.release(); ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = { wasm }; const o = { executionProviders: ["wasm"] }; enc = await ort.InferenceSession.create(encoder, o); dec = await ort.InferenceSession.create(decoder, o); vocab = []; for (const [k, v] of Object.entries(words)) vocab[v] = k; quiet = silent; kind = name; }
    if (!kind) throw new Error("no model"); const { pcm } = data, all = []; let lang = data.lang || 0, at = 0;
    while (at < pcm.length - RATE * 0.3) {
      const part = pcm.subarray(at, at + RATE * 30); let loud = 0; for (let i = 0; i < part.length; i += 1600) { let s = 0; const e = Math.min(part.length, i + 1600); for (let j = i; j < e; j++) s += part[j] * part[j]; loud = Math.max(loud, Math.sqrt(s / (e - i))); }
      if (loud < 0.004) { at += part.length; continue; } // silence makes the model invent words
      const r = await chunk(part, lang); lang = r.lang; const got = r.parts.map((p) => ({ ...p, a: p.a + at / RATE, b: Math.min(pcm.length / RATE, p.b + at / RATE) })); all.push(...got);
      at += Math.max(RATE, Math.round((part.length < RATE * 30 ? part.length / RATE : r.next) * RATE)); self.postMessage({ p: Math.min(1, at / pcm.length), last: got.at(-1)?.text });
    }
    self.postMessage({ done: all.filter((x, i) => !(i > 1 && x.text === all[i - 1].text && x.text === all[i - 2].text)), lang });
  } catch (e) { self.postMessage({ error: String(e?.message || e) }); }
};
