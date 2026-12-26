// Earlier versions of what somebody writes in a tool. Kept on the device, at most eight of each, one every few minutes.
import { get, put } from "./tools/data.js";
/** Which saved things belong to a tool. */
export const PAPERS = { resume: ["resume", "Resume"], letters: ["letter", "Letter"], invoice: ["bill", "Invoice"], teleprompter: ["script", "Script"], notes: ["notes", "Notes"], subtitles: ["subtitles", "Subtitles"], "media-kit": ["mediakit", "Media kit"], menu: ["menu", "Menu"], "mock-test": ["mocktest", "Test"], timetable: ["timetable", "Timetable"], "link-page": ["linkpage", "Page"], certificate: ["certificate", "Certificate"], invitation: ["invite", "Invitation"], thumbnail: ["thumb", "Thumbnail"] };
const KEYS = new Set(Object.values(PAPERS).map((x) => x[0])), EVERY = 180000, MOST = 8;
export function remember(k, was) {
  if (!KEYS.has(k) || !was || (typeof was === "string" ? was.trim().length < 20 : Array.isArray(was) && !was.length)) return;
  const l = get(`old-${k}`, []), now = Date.now(); if (l[0] && now - l[0].at < EVERY) return; const s = JSON.stringify(was); if (s.length > 4e5 || (l[0] && JSON.stringify(l[0].v) === s)) return;
  put(`old-${k}`, [{ at: now, v: was }, ...l].slice(0, MOST));
}
const words = (v) => (typeof v === "string" ? v : Array.isArray(v) ? v.map(words).join(" ") : v && typeof v === "object" ? Object.entries(v).filter(([k]) => !/^(id|look|photo|color|font|img|logo)$/.test(k)).map(([, x]) => words(x)).join(" ") : "");
/** A line that shows which one it is. */
export const gist = (v) => { const t = words(v).replace(/data:\S+/g, "").replace(/\s+/g, " ").trim(); return { line: t.slice(0, 70) || "Empty", n: t ? t.split(" ").length : 0 }; };
export const bringBack = (k, v) => { const now = get(k); put(`old-${k}`, [{ at: Date.now(), v: now }, ...get(`old-${k}`, []).filter((x) => x.v !== v)].slice(0, MOST)); put(k, v); dispatchEvent(new Event("lab-again")); };
