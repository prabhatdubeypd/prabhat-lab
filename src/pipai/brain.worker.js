// A small language model that writes on this device's graphics chip. Qwen3 0.6B, Apache 2.0. Nothing that is typed leaves the device.
import * as ort from "onnxruntime-web/webgpu";
import { Tokenizer } from "@huggingface/tokenizers";
let session, tok, halt = false; const LAYERS = 28, END = new Set([151643, 151645]), CHUNK = 64;
const ints = (l, dims) => new ort.Tensor("int64", BigInt64Array.from(l, BigInt), dims);
async function open({ wasm, model, words, config }) {
  ort.env.logLevel = "error"; ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = { wasm }; tok = new Tokenizer(words, config);
  const there = Object.fromEntries(Array.from({ length: LAYERS }, (_, i) => ["key", "value"].map((k) => [`present.${i}.${k}`, "gpu-buffer"])).flat());
  session = await ort.InferenceSession.create(new Uint8Array(model), { executionProviders: ["webgpu"], graphOptimizationLevel: "all", preferredOutputLocation: { ...there, logits: "gpu-buffer" } });
}
const prompt = (l) => `${l.map((m) => `<|im_start|>${m.role}\n${m.content}<|im_end|>\n`).join("")}<|im_start|>assistant\n<think>\n\n</think>\n\n`;
/** Chooses the next word: mostly the likeliest, never one that was used too often just now. */
function next(l, used, warm, own) {
  const n = l.length, near = new Map(); for (const k of used.slice(-160)) near.set(k, (near.get(k) || 0) + 1); for (const [k, c] of near) if (!own.has(k)) l[k] -= 0.5 + 0.25 * Math.min(4, c); else if (c > 3) l[k] -= 0.4 * (c - 3);
  const top = []; for (let k = 0; k < n; k++) if (top.length < 20 || l[k] > top.at(-1)[0]) { let i = top.length; while (i && top[i - 1][0] < l[k]) i--; top.splice(i, 0, [l[k], k]); if (top.length > 20) top.pop(); }
  if (!warm) return top[0][1]; let sum = 0; const p = top.map(([v]) => { const e = Math.exp((v - top[0][0]) / warm); sum += e; return e; }); let cut = 0, m = 0; while (m < p.length && cut < sum * 0.9) cut += p[m++]; let r = Math.random() * cut; for (let i = 0; i < m; i++) if ((r -= p[i]) <= 0) return top[i][1]; return top[0][1];
}
async function write({ talk, most = 420, warm = 0.6, copy }) {
  // words of the person's own text may come back as often as they like: leaving them out would change what it says
  const own = new Set(copy ? tok.encode(` ${copy} ${copy}`, { add_special_tokens: false }).ids : []);
  const ids = tok.encode(prompt(talk), { add_special_tokens: false }).ids, names = session.inputNames; let past = Object.fromEntries(names.filter((k) => k.startsWith("past")).map((k) => [k, new ort.Tensor("float16", new Uint16Array(0), [1, 8, 0, 128])])), seen = 0;
  const go = async (part, want) => {
    const all = seen + part.length, feed = { input_ids: ints(part, [1, part.length]), attention_mask: ints(Array(all).fill(1), [1, all]), ...past }; if (names.includes("position_ids")) feed.position_ids = ints(part.map((_, i) => seen + i), [1, part.length]);
    const r = await session.run(feed), old = past; past = Object.fromEntries(Object.keys(past).map((k) => [k, r[k.replace("past_key_values", "present")]])); if (seen) for (const t of Object.values(old)) t.dispose(); seen = all;
    let out = null; if (want) { const d = await r.logits.getData(); out = r.logits.type === "float16" && d instanceof Uint16Array ? half(d) : Float32Array.from(d); } r.logits.dispose(); return out;
  };
  for (let i = 0; i < ids.length - 1 && !halt; i += CHUNK) await go(ids.slice(i, Math.min(ids.length - 1, i + CHUNK)));
  const said = []; let one = ids.at(-1), sent = 0;
  while (said.length < most && !halt) { const k = next(await go([one], true), said, warm, own); if (END.has(k)) break; said.push(k); one = k; const now = performance.now(); if (now - sent > 60) { sent = now; postMessage({ text: tok.decode(said, { skip_special_tokens: true }) }); } }
  for (const t of Object.values(past)) t.dispose(); return { text: tok.decode(said, { skip_special_tokens: true }).trim(), full: said.length >= most, n: said.length };
}
const half = (d) => { const o = new Float32Array(d.length); for (let i = 0; i < d.length; i++) { const h = d[i], s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, f = h & 1023; o[i] = e ? (e === 31 ? s * 1e9 : s * 2 ** (e - 15) * (1 + f / 1024)) : s * 2 ** -14 * (f / 1024); } return o; };
self.onmessage = async ({ data }) => {
  if (data.stop) { halt = true; return; }
  try { halt = false; if (data.open) { await open(data.open); postMessage({ ready: true }); } else postMessage({ done: await write(data) }); } catch (e) { postMessage({ error: String(e?.message || e) }); }
};
