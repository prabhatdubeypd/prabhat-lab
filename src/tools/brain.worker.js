// Runs one helper at a time on this device. What it gets and what it gives never leave it.
import * as ort from "onnxruntime-web/wasm";
let session = null, holds = "", turn = Promise.resolve();
self.onmessage = ({ data }) => { turn = turn.then(() => one(data)); };
async function one({ id, name, model, wasm, feeds }) {
  try {
    if (model) { await session?.release(); session = null; ort.env.logLevel = "error"; ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = { wasm }; session = await ort.InferenceSession.create(model, { executionProviders: ["wasm"] }); holds = name; }
    if (holds !== name) throw new Error("not ready");
    const r = await session.run(Object.fromEntries(Object.entries(feeds).map(([k, [t, d, s]]) => [k === "*" ? session.inputNames[0] : k, new ort.Tensor(t, d, s)]))), out = {}, move = [];
    for (const k of session.outputNames) { const v = r[k], d = v.data.slice(); out[k] = { data: d, dims: [...v.dims] }; move.push(d.buffer); }
    self.postMessage({ id, out, first: session.outputNames[0] }, move);
  } catch (e) { self.postMessage({ id, error: String(e?.message || e) }); }
}
