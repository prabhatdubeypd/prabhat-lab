// Finds what stands in front of the background. Both models are Apache 2.0 and run here, so the photo never leaves the device.
// fast: MODNet, for people. best: ORMBG, for people, animals and things.
import * as ort from "onnxruntime-web/wasm";
let session, kind = "";

/** Leaves out what is only half there, then every loose piece that is small next to the main one: words, logos, specks. */
function tidy(a, w, h) {
  const n = w * h, m = new Uint8ClampedArray(n), at = new Int32Array(n), heap = new Int32Array(n), sizes = [0];
  for (let i = 0; i < n; i++) m[i] = Math.max(0, Math.min(1, (a[i] - 0.14) / 0.74)) * 255;
  for (let s = 0; s < n; s++) {
    if (at[s] || m[s] < 40) continue;
    const id = sizes.length; let top = 0, count = 0; heap[top++] = s; at[s] = id;
    while (top) { const i = heap[--top], x = i % w; count++; if (x && !at[i - 1] && m[i - 1] >= 40) { at[i - 1] = id; heap[top++] = i - 1; } if (x < w - 1 && !at[i + 1] && m[i + 1] >= 40) { at[i + 1] = id; heap[top++] = i + 1; } if (i >= w && !at[i - w] && m[i - w] >= 40) { at[i - w] = id; heap[top++] = i - w; } if (i < n - w && !at[i + w] && m[i + w] >= 40) { at[i + w] = id; heap[top++] = i + w; } }
    sizes.push(count);
  }
  const least = sizes.reduce((x, y) => Math.max(x, y), 0) * 0.08; let gone = 0;
  const near = (i) => { const x = i % w; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const j = i + dy * w + dx; if (x + dx >= 0 && x + dx < w && j >= 0 && j < n && at[j] && sizes[at[j]] >= least) return true; } return false; };
  for (let i = 0; i < n; i++) if (m[i]) { if (at[i]) { if (sizes[at[i]] < least) { m[i] = 0; gone++; } } else if (!near(i)) m[i] = 0; }
  return { m, gone };
}

self.onmessage = async ({ data: { model, which, wasm, px, w, h } }) => {
  try {
    if (!session || kind !== which) { await session?.release(); session = null; ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = { wasm }; session = await ort.InferenceSession.create(model, { executionProviders: ["wasm"] }); kind = which; }
    const n = w * h, x = new Float32Array(n * 3), best = which === "best"; for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) x[c * n + i] = best ? px[i * 4 + c] / 255 : px[i * 4 + c] / 127.5 - 1;
    const out = await session.run({ [session.inputNames[0]]: new ort.Tensor("float32", x, [1, 3, h, w]) }), { m, gone } = tidy(out[session.outputNames[0]].data, w, h);
    self.postMessage({ mask: m, gone }, [m.buffer]);
  } catch (e) { self.postMessage({ error: String(e?.message || e) }); }
};
