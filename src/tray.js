// The tray: what was made since the page was opened, ready for the next tool. It lives in memory only and is gone when the page closes.
import { useSyncExternalStore } from "react";
import { fits } from "./tools/inbox.js";
import { put } from "./tools/data.js";

const MOST = 12, ROOM = 300e6, subs = new Set();
let items = [];
const tell = () => subs.forEach((f) => f());
/** saved: it was downloaded too. */
export function lay(blob, name, from = "", saved = false) {
  if (!blob?.size || blob.size > ROOM || /^lab-backup/.test(name)) return; const old = items.find((x) => x.blob === blob || (x.name === name && x.from === from)), file = blob instanceof File && blob.name === name ? blob : new File([blob], name, { type: blob.type });
  if (old?.blob === blob && old.name === name && (old.saved || !saved)) return;
  let sum = 0; items = [{ id: old?.id || crypto.randomUUID(), blob, file, name, from, at: Date.now(), saved: saved || (old?.blob === blob && !!old.saved) }, ...items.filter((x) => x !== old)].filter((x, i) => { sum += x.blob.size; return i < MOST && (i === 0 || sum < ROOM); }); tell();
}
export const lift = (id) => { items = id ? items.filter((x) => x.id !== id) : []; tell(); };
export const useTray = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => items);
/** What fits an accept list, and was not made by this tool. */
export const inTray = (l, accept, id) => l.filter((x) => x.from !== id && fits(accept, x.file));
addEventListener("lab-done", (e) => { const { blob, name } = e.detail, id = location.hash.startsWith("#/t/") ? location.hash.split("/")[2] : ""; if (id) put("lastjob", { id, at: Date.now() }); if (blob) lay(blob, name, id, true); });
