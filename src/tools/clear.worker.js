// Finds what stands in front of the background, on the graphics chip. BiRefNet lite, MIT. The photo never leaves the device.
import * as ort from "onnxruntime-web/webgpu";
let session;
const MEAN = [0.485, 0.456, 0.406], SD = [0.229, 0.224, 0.225], N = 1024;
self.onmessage = async ({ data: { model, wasm, px } }) => {
  try {
    if (!session) { ort.env.logLevel = "error"; ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = { wasm }; session = await ort.InferenceSession.create(model, { executionProviders: ["webgpu"], graphOptimizationLevel: "all" }); px = new Uint8ClampedArray(N * N * 4); }
    const n = N * N, x = new Float32Array(n * 3); for (let c = 0; c < 3; c++) for (let i = 0, k = c * n; i < n; i++) x[k + i] = (px[i * 4 + c] / 255 - MEAN[c]) / SD[c];
    const r = await session.run({ [session.inputNames[0]]: new ort.Tensor("float32", x, [1, 3, N, N]) }), out = r[session.outputNames[0]], y = await out.getData(), m = new Uint8ClampedArray(n); let ok = false;
    for (let i = 0; i < n; i++) { if (y[i] === y[i]) ok = true; m[i] = 255 / (1 + Math.exp(-y[i])); } out.dispose(); if (!ok) throw new Error("empty");
    if (model) return self.postMessage({ ready: true });
    self.postMessage({ mask: m }, [m.buffer]);
  } catch (e) { self.postMessage({ error: String(e?.message || e) }); }
};
