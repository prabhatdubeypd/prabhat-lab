import { useSyncExternalStore } from "react";

// Files that arrived from outside: shared from another app, opened with Pip Lab, or chosen on the "Open a file" page.
let files = [], waiting = [], late = 0;
const subs = new Set(), hear = (f) => { subs.add(f); return () => subs.delete(f); };
export const useInbox = () => useSyncExternalStore(hear, () => files);
export const receive = (l) => { files = [...l]; waiting = []; subs.forEach((f) => f()); };
/** Gives files to the tool that opens next. If it does not take them soon, they are not given to any other. */
export const hand = (l) => { waiting = [...l]; clearTimeout(late); late = setTimeout(() => { waiting = []; }, 20000); };
export const claim = (fits) => { const l = waiting.filter(fits); if (l.length) waiting = []; return l; };

/** Is this file one of the kinds in an accept list? */
export const fits = (accept, f) => accept.split(",").map((a) => a.trim()).some((k) => (k.startsWith(".") ? f.name.toLowerCase().endsWith(k) : k.endsWith("/*") ? f.type.startsWith(k.slice(0, -1)) || (k === "image/*" && /\.(heic|heif)$/i.test(f.name)) : f.type === k));
export const isPdf = (f) => fits("application/pdf,.pdf", f);

/** What another app shared is kept by the service worker until this page picks it up. */
export async function collect() {
  if (!("caches" in window) || !(await caches.has("lab-in"))) return null;
  const c = await caches.open("lab-in"), got = [];
  for (const q of await c.keys()) { const r = await c.match(q); got.push(new File([await r.arrayBuffer()], decodeURIComponent(r.headers.get("x-name") || "file"), { type: r.headers.get("content-type") || "" })); }
  await caches.delete("lab-in"); if (got.length) receive(got); return got;
}

const OFFICE = [[".docx,.doc", "word-to-pdf"], [".xlsx,.xlsm,.xls", "excel-to-pdf"], [".pptx,.ppt", "powerpoint-to-pdf"], [".html,.htm", "html-to-pdf"]];
/** The tools that can work with these files, the most useful first. */
export function toolsFor(l) {
  if (!l.length) return [];
  if (l.every(isPdf)) return l.length > 1 ? ["merge-pdf", "compare-pdf", "read-pdf"] : ["read-pdf", "edit-pdf", "sign-pdf", "compress-pdf", "pdf-to-word", "ocr-pdf", "split-pdf", "organise-pdf", "pdf-to-excel", "pdf-to-powerpoint", "pdf-to-images", "protect-pdf", "unlock-pdf", "redact-pdf", "number-pdf", "rotate-pdf", "crop-pdf", "merge-pdf", "repair-pdf", "pdf-to-pdfa"];
  if (l.length === 1) for (const [k, id] of OFFICE) if (fits(k, l[0])) return [id];
  if (l.every((f) => fits("image/*", f))) return l.length > 1 ? ["images-to-pdf", "photo-steps", "compress-image", "convert-image", "watermark", "collage", "grid"] : ["edit-photo", "compress-image", "images-to-pdf", "exact-size", "photo-to-text", "background", "resize", "passport", "convert-image", "hide", "photo-info", "scanner", "signature"];
  if (l.every((f) => fits("video/*", f))) return ["video-editor", "trim-video", "compress-video", "vertical-video", "gif", "extract-audio", "subtitles"];
  if (l.every((f) => fits("audio/*", f))) return ["extract-audio"];
  if (l.every((f) => fits("application/json,.json", f))) return ["json"];
  return [];
}
