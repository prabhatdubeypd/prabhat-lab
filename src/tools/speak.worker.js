// Words to a voice on this device. Kitten TTS Nano 0.2 by KittenML, Apache 2.0.
import * as ort from "onnxruntime-web/wasm";
let talk = null, looks = null;
self.onmessage = async ({ data }) => {
  try {
    if (data.model) { ort.env.wasm.wasmPaths = { wasm: data.wasm }; ort.env.wasm.numThreads = 1; talk = await ort.InferenceSession.create(new Uint8Array(data.model), { executionProviders: ["wasm"] }); looks = new Float32Array(data.looks); return self.postMessage({ ready: true }); }
    const { ids, voice, speed, n } = data, r = await talk.run({ input_ids: new ort.Tensor("int64", BigInt64Array.from(ids.map(BigInt)), [1, ids.length]), style: new ort.Tensor("float32", looks.slice(voice * 256, voice * 256 + 256), [1, 256]), speed: new ort.Tensor("float32", Float32Array.of(speed), [1]) }), s = Float32Array.from(r[talk.outputNames[0]].data); for (const x of Object.values(r)) x.dispose?.();
    self.postMessage({ n, sound: s }, [s.buffer]);
  } catch (e) { self.postMessage({ error: String(e?.message || e) }); }
};
