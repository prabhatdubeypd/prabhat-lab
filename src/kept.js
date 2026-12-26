// Tools that stay open while somebody is somewhere else: their work, and a job that is still running, wait for them.
import { createContext, useSyncExternalStore } from "react";
import { pending } from "./tools/inbox.js";
import { wordsWait } from "./ui.js";
import { weak } from "./weak.js";

/** What a tool in here knows about itself: { id, keys, files, stops }. */
export const Kept = createContext(null);
// these hold a camera, a microphone or a whole office program, or keep their own files: they start new each time
const ONCE = new Set(["teleprompter", "screen-recorder", "voice-recorder", "scan-qr", "word", "excel", "powerpoint", "text", "read-pdf", "edit-pdf", "sign-pdf"]);
const MOST = weak ? 1 : innerWidth <= 640 ? 3 : 6, subs = new Set(), last = new Map();
let before = [], here = [];
let open = [], jobs = {}, now = "", turn = 0, moving = false;
const tell = () => subs.forEach((f) => f()), hear = (f) => { subs.add(f); return () => subs.delete(f); };
const make = (id) => ({ id, key: `${id}:${++turn}`, keys: new Set(), files: [], stops: new Set() });
const end = (k) => { k.stops.forEach((f) => f()); k.stops.clear(); };
/** Is the page only being put away, and not closed? */
export const putAway = () => moving;
/** Something that must stay open while its tool is put away, and be closed with it. */
export const park = (f) => open.filter((k) => before.includes(k.id)).forEach((k) => k.stops.add(f));
/** Runs a change of page: work that goes on in the background is not stopped by it. */
export const during = (f) => { moving = true; try { return f(); } finally { moving = false; } };

/** Called when the page changes. ids: what is on the screen now. */
export function show(...ids) {
  const l = ids.filter(Boolean); now = l[0] || ""; before = here; here = l; l.forEach((id) => last.set(id, Date.now()));
  const fresh = pending() || wordsWait(); let next = open.filter((k) => l.includes(k.id) || !ONCE.has(k.id));
  for (const id of l) { const i = next.findIndex((k) => k.id === id); if (i < 0) next = [...next, make(id)]; else if (fresh && id === now) { end(next[i]); next = next.with(i, make(id)); } }
  while (next.length > MOST) { const old = next.filter((k) => !l.includes(k.id) && !jobs[k.id]).sort((a, b) => last.get(a.id) - last.get(b.id))[0]; if (!old) break; next = next.filter((k) => k !== old); }
  open.filter((k) => !next.includes(k)).forEach(end); if (next.length !== open.length || next.some((k, i) => k !== open[i])) { open = next; tell(); }
}
export function shut(id) { const k = open.find((x) => x.id === id); if (!k) return; end(k); open = open.filter((x) => x !== k); if (jobs[id]) { jobs = { ...jobs }; delete jobs[id]; } tell(); }
export function restart(id) { const i = open.findIndex((x) => x.id === id); if (i < 0) return; end(open[i]); open = open.with(i, make(id)); tell(); }
/** The files a tool was given, so that they can move with the work. */
export const took = (k, l, many) => { if (k) k.files = many ? [...new Set([...k.files, ...l])].slice(-5) : l.slice(0, 1); };
export const keptOf = (id) => open.find((k) => k.id === id);
export const useOpen = () => useSyncExternalStore(hear, () => open);

/** Slow work, seen from outside its tool. state: { p, note } while it runs, null when it is over, ok: it worked. */
export function job(k, state, ok) {
  if (!k || !open.includes(k)) return; const had = jobs[k.id]; jobs = { ...jobs }; if (state) jobs[k.id] = state; else delete jobs[k.id]; tell();
  if (!state && had && ok && now !== k.id) import("./tools/list.js").then((m) => dispatchEvent(new CustomEvent("lab-undo", { detail: { said: `${m.toolOf(k.id)?.name || "Your work"} is ready`, does: "Open", back: () => { location.hash = `#/t/${k.id}`; } } })));
}
export const useJobs = () => useSyncExternalStore(hear, () => jobs);
