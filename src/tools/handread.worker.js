// Reads handwriting, one line at a time. Nothing is sent anywhere.
// lines: PP-OCRv5 mobile, Apache 2.0, says where writing is. eyes and pen: TrOCR small handwritten, MIT, look at a line and write it down.
import * as ort from "onnxruntime-web/wasm";
let lines, eyes, pen, words;
const T = (type, data, dims) => new ort.Tensor(type, data, dims);

/** Where the writing is: boxes that may be slanted. → [{ x, y, w, h, a }] with x, y in the middle */
async function find(px, w, h) {
  const n = w * h, x = new Float32Array(n * 3), M = [0.485, 0.456, 0.406], S = [0.229, 0.224, 0.225]; for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) x[c * n + i] = (px[i * 4 + 2 - c] / 255 - M[c]) / S[c];
  const map = (await lines.run({ [lines.inputNames[0]]: T("float32", x, [1, 3, h, w]) }))[lines.outputNames[0]].data, at = new Uint8Array(n), heap = new Int32Array(n), out = [];
  for (let s = 0; s < n; s++) {
    if (at[s] || map[s] < 0.3) continue; let top = 0, end = 0, sum = 0, mx = 0, my = 0; heap[end++] = s; at[s] = 1;
    while (top < end) { const i = heap[top++], X = i % w, Y = (i - X) / w; sum += map[i]; mx += X; my += Y; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const q = X + dx, r = Y + dy, j = r * w + q; if (q >= 0 && r >= 0 && q < w && r < h && !at[j] && map[j] >= 0.3) { at[j] = 1; heap[end++] = j; } } }
    if (end < 12 || sum / end < 0.5) continue; mx /= end; my /= end; let xx = 0, yy = 0, xy = 0; for (let i = 0; i < end; i++) { const X = (heap[i] % w) - mx, Y = Math.floor(heap[i] / w) - my; xx += X * X; yy += Y * Y; xy += X * Y; }
    let a = 0.5 * Math.atan2(2 * xy, xx - yy); const big = (xx + yy) / 2 + Math.hypot((xx - yy) / 2, xy), little = xx + yy - big; if (big < little * 5) a = 0; if (a > Math.PI / 4) a -= Math.PI / 2; if (a < -Math.PI / 4) a += Math.PI / 2;
    const c = Math.cos(a), si = Math.sin(a); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (let i = 0; i < end; i++) { const X = (heap[i] % w) - mx, Y = Math.floor(heap[i] / w) - my, u = X * c + Y * si, v = Y * c - X * si; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; }
    const W = u1 - u0 + 1, H = v1 - v0 + 1, more = (W * H * 1.6) / (2 * (W + H)), cu = (u0 + u1) / 2, cv = (v0 + v1) / 2; if (H < 3 || W < 3) continue; out.push({ x: mx + cu * c - cv * si, y: my + cu * si + cv * c, w: W + more * 2, h: H + more * 2, a, sure: sum / end });
  }
  return out;
}
/** Dark ink on white paper, however faint the pen or whatever the board: white chalk is turned round. */
function ink(px) {
  const n = px.length / 4, h = new Uint32Array(256); for (let i = 0; i < n; i++) h[px[i * 4]]++; const at = (q) => { let a = 0, v = 0; while (v < 255 && (a += h[v]) < n * q) v++; return v; };
  const lo = at(0.015), hi = at(0.6), top = at(0.985), chalk = hi - lo < (top - hi) * 0.6, from = chalk ? top : lo, to = chalk ? at(0.4) : hi, span = Math.max(30, Math.abs(to - from)) * (chalk ? -1 : 1);
  for (let i = 0; i < px.length; i++) px[i] = 255 * Math.max(0, Math.min(1, (px[i] - from) / span)); return px;
}
const WAYS = 3, rate = (b) => b.sum / b.ids.length;
/** One line, squeezed into 384 × 384 the way the model learned it. The three best readings are followed side by side. */
async function read(px) {
  ink(px); const n = 384 * 384, x = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) x[c * n + i] = px[i * 4 + c] / 127.5 - 1;
  const seen = (await eyes.run({ pixel_values: T("float32", x, [1, 3, 384, 384]) })).last_hidden_state, names = pen.inputNames.filter((k) => k.startsWith("past")); let live = [{ ids: [], p: [], sum: 0, past: Object.fromEntries(names.map((k) => [k, T("float32", new Float32Array(0), [1, 8, 0, 32])])) }]; const done = [];
  for (let i = 0; i < 110 && live.length; i++) {
    const next = [];
    for (const b of live) {
      const r = await pen.run({ input_ids: T("int64", BigInt64Array.of(BigInt(b.ids.at(-1) ?? 2)), [1, 1]), encoder_hidden_states: seen, ...b.past, use_cache_branch: T("bool", Uint8Array.of(i ? 1 : 0), [1]) }), l = r.logits.data, len = r.logits.dims[2], past = { ...b.past }; for (const k of names) if (!i || !k.includes(".encoder.")) past[k] = r[k.replace("past_key_values", "present")];
      let best = -1e9, all = 0; for (let k = 2; k < len; k++) if (l[k] > best) best = l[k]; for (let k = 2; k < len; k++) all += Math.exp(l[k] - best); const top = []; for (let k = 2; k < len; k++) if (l[k] > best - 7 && (top.length < WAYS || l[k] > top.at(-1)[0])) { top.push([l[k], k]); top.sort((u, v) => v[0] - u[0]); if (top.length > WAYS) top.pop(); }
      for (const [v, k] of top) { const p = Math.exp(v - best) / all; next.push({ ids: [...b.ids, k], p: [...b.p, p], sum: b.sum + Math.log(p), past }); }
    }
    next.sort((u, v) => v.sum - u.sum); live = []; for (const b of next.slice(0, WAYS)) { const o = b.ids; if (o.at(-1) === 2) done.push(b); else if (o.length > 11 && o.slice(-4).join() === o.slice(-8, -4).join() && o.slice(-4).join() === o.slice(-12, -8).join()) done.push({ ...b, ids: o.slice(0, -8), p: b.p.slice(0, -8), sum: b.sum * 2 }); else live.push(b); }
    if (done.length >= WAYS || (done.length && live.length && Math.max(...done.map(rate)) > Math.max(...live.map((b) => b.sum / (b.ids.length + 1))))) break;
  }
  const won = [...done, ...live].sort((u, v) => rate(v) - rate(u))[0], l = [];
  // words, each with how sure it is; the model puts a space before a comma, people do not
  for (const [i, t] of won.ids.entries()) { if (t === 2) continue; const w = words[t] ?? ""; if (w.startsWith("\u2581") || !l.length) l.push([w.replace(/^\u2581/, ""), won.p[i]]); else { l.at(-1)[0] += w; l.at(-1)[1] = Math.min(l.at(-1)[1], won.p[i]); } }
  const out = []; for (const [t, p] of l) { const w = t.replaceAll("\u2581", " "); if (!w) continue; if (out.length && /^([,.;:!?)%\]]+|'(s|t|re|ve|ll|d|m))$/i.test(w)) out.at(-1)[0] += w; else if (out.length && /^[([]$/.test(out.at(-1)[0])) { out.at(-1)[0] += w; out.at(-1)[1] = Math.min(out.at(-1)[1], p); } else out.push([w, p]); }
  return { words: out, sure: Math.exp(rate(won)) };
}
onmessage = async ({ data }) => {
  try {
    if (data.pen) { ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = { wasm: data.wasm }; const o = { executionProviders: ["wasm"], graphOptimizationLevel: "all" }; words = data.words; if (data.lines) lines = await ort.InferenceSession.create(data.lines, o); eyes = await ort.InferenceSession.create(data.eyes, o); pen = await ort.InferenceSession.create(data.pen, o); postMessage({ ok: true }); }
    else if (data.find) postMessage({ ok: await find(data.find, data.w, data.h) }); else postMessage({ ok: await read(data.read) });
  } catch (e) { postMessage({ error: e.message || String(e) }); }
};
