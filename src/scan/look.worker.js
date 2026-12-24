// Finds codes in a picture, away from the page so nothing ever hangs. Reader: ZXing-C++ through zxing-wasm, MIT / Apache 2.0.
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";
onmessage = async ({ data }) => {
  try {
    if (data.wasm) { await prepareZXingModule({ overrides: { locateFile: () => data.wasm }, fireImmediately: true }); postMessage({ ok: true }); return; }
    const l = await readBarcodes(new ImageData(data.px, data.w, data.h), { tryHarder: true, tryRotate: true, tryInvert: true, tryDownscale: true, maxNumberOfSymbols: data.many || 8, textMode: "HRI", ...(data.deep && { tryDenoise: true }) });
    postMessage({ ok: l.filter((x) => x.isValid && x.text).map((x) => ({ text: x.text, type: x.format, gs1: x.contentType === "GS1", at: [x.position.topLeft, x.position.topRight, x.position.bottomRight, x.position.bottomLeft].map((p) => [p.x / data.w, p.y / data.h]) })) });
  } catch (e) { postMessage({ error: e.message || String(e) }); }
};
