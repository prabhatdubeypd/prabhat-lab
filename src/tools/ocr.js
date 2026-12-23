// The text reader. It runs here; the photo is never sent anywhere.
/** Opens it, gives it to `job`, and always closes it again. onPart gets 0..1 of the page being read. */
export async function withReader(lang, signal, onPart, job) {
  const { createWorker } = await import("tesseract.js"), root = new URL("helpers/ocr/", document.baseURI).href;
  let w; const stop = () => w?.terminate(); signal.addEventListener("abort", stop);
  try {
    w = await createWorker(lang.split("+"), 1, { workerPath: `${root}worker.min.js`, corePath: root.slice(0, -1), langPath: root.slice(0, -1), workerBlobURL: false, logger: (m) => { if (m.status === "recognizing text" && !signal.aborted) onPart(m.progress); } });
    if (signal.aborted) throw new Error("stopped"); return await job(w);
  } finally { signal.removeEventListener("abort", stop); await w?.terminate(); }
}
