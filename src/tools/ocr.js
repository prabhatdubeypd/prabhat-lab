// The text reader. It runs here; the photo is never sent anywhere.
async function opened(lang, onPart) {
  const { createWorker } = await import("tesseract.js"), root = new URL("helpers/ocr/", document.baseURI).href;
  return createWorker(lang.split("+"), 1, { workerPath: `${root}worker.min.js`, corePath: root.slice(0, -1), langPath: root.slice(0, -1), workerBlobURL: false, logger: (m) => { if (m.status === "recognizing text") onPart(m.progress); } });
}
/** Opens it, gives it to `job`, and always closes it again. onPart gets 0..1 of the page being read. job(w, other): other(lang, n) opens one more reader, once for each language and n. */
export async function withReader(lang, signal, onPart, job) {
  const all = {}, tell = (p) => { if (!signal.aborted) onPart(p); }, get = (l, n = 1) => (all[l + n] ??= opened(l, n > 1 ? () => {} : tell)), stop = () => { for (const p of Object.values(all)) p.then((w) => w.terminate()).catch(() => {}); }; signal.addEventListener("abort", stop);
  try { const w = await get(lang); if (signal.aborted) throw new Error("stopped"); return await job(w, get); }
  finally { signal.removeEventListener("abort", stop); await Promise.all(Object.values(all).map((p) => p.then((w) => w.terminate()).catch(() => {}))); }
}
