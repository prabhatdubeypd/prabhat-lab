import { useSyncExternalStore } from "react";

// Files that arrived from outside: shared from another app, opened with Pip Lab, or chosen on the "Open a file" page.
let files = [], waiting = [], late = 0;
const subs = new Set(), hear = (f) => { subs.add(f); return () => subs.delete(f); };
export const useInbox = () => useSyncExternalStore(hear, () => files);
export const receive = (l) => { files = [...l]; waiting = []; subs.forEach((f) => f()); };
/** Gives files to the tool that opens next. If it does not take them soon, they are not given to any other. here: the tool may already be open. */
export const hand = (l, here) => { waiting = [...l]; clearTimeout(late); late = setTimeout(() => { waiting = []; }, 30000); if (here) dispatchEvent(new Event(HANDED)); };
/** Is a file on its way to the next tool? */
export const pending = () => waiting.length > 0;
export const HANDED = "lab-handed";
export const claim = (fits) => { const l = waiting.filter(fits); if (l.length) { waiting = []; done(); } return l; };

/** Is this file one of the kinds in an accept list? */
export const fits = (accept, f) => accept.split(",").map((a) => a.trim()).some((k) => k === "*/*" || (k.startsWith(".") ? f.name.toLowerCase().endsWith(k) : k.endsWith("/*") ? f.type.startsWith(k.slice(0, -1)) || (k === "image/*" && /\.(heic|heif)$/i.test(f.name)) : f.type === k));
export const isPdf = (f) => fits("application/pdf,.pdf", f);

/** What another app shared is kept on the device by the service worker. It goes away a moment after a tool has taken it, so a page that has to load again does not lose it. */
const IN = "lab-in", OLD = 10 * 60000; let held = "";
const since = async () => { if (!("caches" in window) || !(await caches.has(IN))) return ""; const c = await caches.open(IN), [q] = await c.keys(); return (q && (await c.match(q))?.headers.get("x-at")) || "0"; };
function done() { if (!held) return; const mine = held; held = ""; setTimeout(async () => { if ((await since().catch(() => "")) === mine) await caches.delete(IN); }, 15000); }
/** Takes away what nobody came back for. */
export async function tidy() { const at = await since(); if (at && Date.now() - at > OLD) await caches.delete(IN); }
export async function collect() {
  const at = await since(); if (!at) return null;
  if (+at && Date.now() - at > OLD) { await caches.delete(IN); return null; }
  const c = await caches.open(IN), got = [];
  for (const q of await c.keys()) { const r = await c.match(q); got.push(new File([await r.arrayBuffer()], decodeURIComponent(r.headers.get("x-name") || "file"), { type: r.headers.get("content-type") || "" })); }
  if (got.length) { held = at; receive(got); } else await caches.delete(IN);
  return got;
}

const WORD = ".docx,.docm,.dotx,.doc,.odt,.rtf", SHEET = ".xlsx,.xlsm,.xlsb,.xls,.ods,.csv,.tsv", SHOW = ".pptx,.ppsx,.potx,.pptm,.ppt,.pps,.odp", PLAIN = ".txt,.md,.markdown,.log,.json,.xml,.css,.js,.jsx,.ts,.py,.java,.c,.cpp,.h,.cs,.php,.rb,.go,.rs,.kt,.sql,.sh,.ini,.cfg,.conf,.yml,.yaml,.toml,.srt,.vtt,.tex";
const TYPE = [["wordprocessingml|msword|opendocument.text|rtf", "word"], ["spreadsheetml|ms-excel|opendocument.spreadsheet|csv", "excel"], ["presentationml|ms-powerpoint|opendocument.presentation", "powerpoint"]];
/** The tool that simply opens this file, as a double click would. */
export function homeOf(f) { if (isPdf(f)) return "read-pdf"; if (fits(WORD, f)) return "word"; if (fits(SHEET, f)) return "excel"; if (fits(SHOW, f)) return "powerpoint"; if (fits(PLAIN, f)) return "text"; const t = TYPE.find(([k]) => new RegExp(k).test(f.type)); return t ? t[1] : /\.html?$/i.test(f.name) ? "" : f.type.startsWith("text/") ? "text" : ""; }
const MORE = { word: ["word", "word-to-pdf"], excel: ["excel", "excel-to-pdf"], powerpoint: ["powerpoint", "powerpoint-to-pdf"], text: ["text", "word"] };
/** The tools that can work with these files, the most useful first. */
export function toolsFor(l) {
  if (!l.length) return [];
  if (l.every(isPdf)) return l.length > 1 ? ["merge-pdf", "compare-pdf", "read-pdf"] : ["read-pdf", "edit-pdf", "sign-pdf", "compress-pdf", "pdf-to-word", "ocr-pdf", "split-pdf", "organise-pdf", "pdf-to-excel", "pdf-to-powerpoint", "pdf-to-images", "protect-pdf", "unlock-pdf", "redact-pdf", "number-pdf", "rotate-pdf", "crop-pdf", "merge-pdf", "repair-pdf", "pdf-to-pdfa"];
  if (l.length === 1) { const h = homeOf(l[0]); if (h === "text" && fits("application/json,.json", l[0])) return ["json", "text"]; if (fits(".sql", l[0])) return ["sql", "text"]; if (fits(".srt,.vtt", l[0])) return ["subtitles", "text"]; if (fits(".vcf,.ics,text/vcard,text/x-vcard,text/calendar", l[0])) return ["birthdays", "text"]; if (fits(".csv,.tsv", l[0])) return ["excel", "text", "excel-to-pdf"]; if (MORE[h]) return MORE[h]; if (fits(".html,.htm,text/html", l[0])) return ["html-to-pdf", "text", "word"]; }
  if (l.every((f) => fits("image/*", f))) return l.length > 1 ? ["images-to-pdf", "photo-steps", "compress-image", "convert-image", "watermark", "collage", "grid"] : ["edit-photo", "magic-eraser", "compress-image", "images-to-pdf", "exact-size", "photo-to-text", "scan-qr", "background", "resize", "passport", "convert-image", "hide", "photo-info", "scanner", "signature"];
  if (l.every((f) => fits("video/*", f))) return ["video-editor", "trim-video", "compress-video", "vertical-video", "gif", "extract-audio", "subtitles"];
  if (l.every((f) => fits("audio/*", f))) return ["extract-audio"];
  return [];
}
