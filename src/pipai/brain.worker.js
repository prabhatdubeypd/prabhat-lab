// A small language model that writes on this device's graphics chip. Qwen3 0.6B, Apache 2.0. Nothing that is typed leaves the device.
import * as ort from "onnxruntime-web/webgpu";
import { Tokenizer } from "@huggingface/tokenizers";
let session, tok, halt = false; const LAYERS = 28, END = new Set([151643, 151645]), CHUNK = 256;
const ints = (l, dims) => new ort.Tensor("int64", BigInt64Array.from(l, BigInt), dims);
async function open({ wasm, model, words, config }) {
  ort.env.logLevel = "error"; ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = { wasm }; tok = new Tokenizer(words, config);
  const there = Object.fromEntries(Array.from({ length: LAYERS }, (_, i) => ["key", "value"].map((k) => [`present.${i}.${k}`, "gpu-buffer"])).flat());
  session = await ort.InferenceSession.create(new Uint8Array(model), { executionProviders: ["webgpu"], graphOptimizationLevel: "all", preferredOutputLocation: { ...there, logits: "gpu-buffer" } });
}
const prompt = (l) => `${l.map((m) => `<|im_start|>${m.role}\n${m.content}<|im_end|>\n`).join("")}<|im_start|>assistant\n<think>\n\n</think>\n\n`;
/** Chooses the next word: mostly the likeliest, never one that was used too often just now. */
const plainTok = new Map(), isMark = (k) => { if (!plainTok.has(k)) plainTok.set(k, !/[\p{L}]/u.test(tok.decode([k]))); return plainTok.get(k); };
function next(l, used, warm, own) {
  const n = l.length, near = new Map(); for (const k of used.slice(-160)) near.set(k, (near.get(k) || 0) + 1); for (const [k, c] of near) if (isMark(k)) { if (c > 6) l[k] -= 0.3; } else if (!own.has(k)) l[k] -= 0.8 + 0.4 * Math.min(4, c); else if (c > 3) l[k] -= 0.4 * (c - 3);
  const top = []; for (let k = 0; k < n; k++) if (top.length < 20 || l[k] > top.at(-1)[0]) { let i = top.length; while (i && top[i - 1][0] < l[k]) i--; top.splice(i, 0, [l[k], k]); if (top.length > 20) top.pop(); }
  if (!warm) return top[0][1]; let sum = 0; const p = top.map(([v]) => { const e = Math.exp((v - top[0][0]) / warm); sum += e; return e; }); let cut = 0, m = 0; while (m < p.length && cut < sum * 0.9) cut += p[m++]; let r = Math.random() * cut; for (let i = 0; i < m; i++) if ((r -= p[i]) <= 0) return top[i][1]; return top[0][1];
}
const encode = (t) => tok.encode(t, { add_special_tokens: false }).ids, turnOf = (m) => `<|im_start|>${m.role}\n${m.content}<|im_end|>\n`;
const none = () => Object.fromEntries(session.inputNames.filter((k) => k.startsWith("past")).map((k) => [k, new ort.Tensor("float16", new Uint16Array(0), [1, 8, 0, 128])]));
/** One step: reads some words on top of what was read before. keep: what was before is still needed later. */
async function step({ past, seen }, part, want, keep) {
  const all = seen + part.length, names = session.inputNames, feed = { input_ids: ints(part, [1, part.length]), attention_mask: ints(Array(all).fill(1), [1, all]), ...past };
  if (names.includes("position_ids")) feed.position_ids = ints(part.map((_, i) => seen + i), [1, part.length]); if (names.includes("num_logits_to_keep")) feed.num_logits_to_keep = new ort.Tensor("int64", [1n], []);
  const r = await session.run(feed), now = Object.fromEntries(Object.keys(past).map((k) => [k, r[k.replace("past_key_values", "present")]])); if (seen && !keep) for (const t of Object.values(past)) t.dispose();
  let out = null; if (want) { const d = await r.logits.getData(), w = r.logits.dims[2], end = d.subarray(d.length - w); out = r.logits.type === "float16" && end instanceof Uint16Array ? half(end) : Float32Array.from(end); } r.logits.dispose(); return { past: now, seen: all, out };
}
async function read(at, ids, keep) { for (let i = 0; i < ids.length && !halt; i += CHUNK) at = await step(at, ids.slice(i, i + CHUNK), false, keep && !i); return at; }
/** The standing orders of Pip are read once and remembered, so an answer starts right away. */
const heads = new Map();
async function head(m) { const key = m.content; if (!heads.has(key)) { const at = await read({ past: none(), seen: 0 }, encode(turnOf(m))); if (halt) return null; if (heads.size > 5) { const [k, old] = heads.entries().next().value; heads.delete(k); for (const t of Object.values(old.past)) t.dispose(); } heads.set(key, at); } return heads.get(key); }
async function write({ talk, most = 420, warm = 0.6, copy, avoid }) {
  // words of the person's own text may come back as often as they like: leaving them out would change what it says
  const t0 = performance.now(), own = new Set(copy ? encode(` ${copy} ${copy}`) : []), base = await head(talk[0]); if (!base) return { text: "", n: 0 };
  const ids = encode(prompt(talk.slice(1))); let at = ids.length > 1 ? await read(base, ids.slice(0, -1), true) : base, one = ids.at(-1), sent = 0, first = 0, fresh = ids.length < 2; const said = [], old = avoid ? encode(avoid) : [];
  while (said.length < most && !halt) { at = await step(at, [one], true, fresh); fresh = false; const k = next(at.out, [...old, ...said], warm, own); first ||= performance.now() - t0; if (END.has(k)) break; said.push(k); one = k; const now = performance.now(); if (now - sent > 40) { sent = now; postMessage({ text: tok.decode(said, { skip_special_tokens: true }) }); } }
  if (at !== base) for (const t of Object.values(at.past)) t.dispose(); return { text: tok.decode(said, { skip_special_tokens: true }).trim(), full: said.length >= most, n: said.length, first, all: performance.now() - t0, read: ids.length };
}
const half = (d) => { const o = new Float32Array(d.length); for (let i = 0; i < d.length; i++) { const h = d[i], s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, f = h & 1023; o[i] = e ? (e === 31 ? s * 1e9 : s * 2 ** (e - 15) * (1 + f / 1024)) : s * 2 ** -14 * (f / 1024); } return o; };
// One job after the other: two at the same time would break the model.
let line = Promise.resolve();
async function job(data) {
  try {
    halt = false; if (data.open) { await open(data.open); postMessage({ ready: true }); }
    else if (data.heads) { for (const c of data.heads) if (!halt) await head({ role: "system", content: c }); if (!halt) await write({ talk: [{ role: "system", content: data.heads[0] }, { role: "user", content: "Hi" }], most: 2 }); postMessage({ done: true }); }
    else postMessage({ done: await write(data) });
  } catch (e) { postMessage({ error: String(e?.message || e) }); }
}
self.onmessage = ({ data }) => { if (data.stop) halt = true; else line = line.then(() => job(data)); };
