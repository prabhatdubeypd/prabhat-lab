// Finds the person in a photo. The model is MODNet (Apache 2.0). It runs here, so the photo never leaves the device.
import * as ort from "onnxruntime-web/wasm";
let session;
self.onmessage = async ({ data: { model, wasm, px, w, h } }) => {
  try {
    if (!session) { ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = { wasm }; session = await ort.InferenceSession.create(model, { executionProviders: ["wasm"] }); }
    const n = w * h, x = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) x[c * n + i] = px[i * 4 + c] / 127.5 - 1;
    const out = await session.run({ [session.inputNames[0]]: new ort.Tensor("float32", x, [1, 3, h, w]) }), a = out[session.outputNames[0]].data, m = new Uint8ClampedArray(n); for (let i = 0; i < n; i++) m[i] = a[i] * 255;
    self.postMessage({ mask: m }, [m.buffer]);
  } catch (e) { self.postMessage({ error: String(e?.message || e) }); }
};
