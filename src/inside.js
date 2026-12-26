// Search in what somebody wrote and saved in the tools.
import { get } from "./tools/data.js";
import { allFiles } from "./projects.js";
const WHERE = { notes: "notes", todo: "todo", bills: "invoice", khata: "khata", exams: "exams", decks: "flashcards", posts: "calendar", scripts: "teleprompter", quotes: "quote", hashtags: "hashtags", birthdays: "birthdays", clients: "invoice", worklog: "work-timer", minds: "mind-map", goods: "price-tags", folders: "#/saved", business: "invoice", trip: "trip", resume: "resume", letter: "letters", wordbook: "" };
const words = (v, d = 0) => (typeof v === "string" ? (v.startsWith("data:") ? "" : v) : d > 5 || !v || typeof v !== "object" ? (typeof v === "number" ? String(v) : "") : Object.entries(v).filter(([k]) => !/^(id|look|color|font|img|logo|photo|at|pin|lock|secret)$/.test(k)).map(([, x]) => words(x, d + 1)).join(" "));
const cut = (t, q) => { const i = t.toLowerCase().indexOf(q), a = Math.max(0, i - 18); return `${a ? "…" : ""}${t.slice(a, a + 70).trim()}${t.length > a + 70 ? "…" : ""}`; };
/** → [{ to, name, line }] */
export async function inside(text) {
  const q = text.trim().toLowerCase(); if (q.length < 2) return []; const out = [];
  for (const [k, to] of Object.entries(WHERE)) { const v = get(k), l = Array.isArray(v) ? v : v && typeof v === "object" ? [v] : []; let n = 0; for (const x of l) { if (x?.lock) continue; const t = words(x).replace(/\s+/g, " ").trim(); if (n < 3 && t.toLowerCase().includes(q)) { out.push({ to: to.startsWith("#") ? to : to ? `#/t/${to}` : "#/", id: to, line: cut(t, q) }); n++; } } }
  for (const f of await allFiles()) if (f.name.toLowerCase().includes(q)) out.push({ to: "#/saved", id: "", line: f.name }); return out.slice(0, 8);
}
