// The documents that are open now, of every kind, shown as tabs on top. They are only remembered while this page is open:
// what somebody changed is kept in store.js, the rest is simply the file they opened.
import { useEffect, useRef, useSyncExternalStore } from "react";
import { fileOf, getDoc } from "./store.js";

let open = [], wanted = null; const subs = new Set(), files = new Map(), tell = () => subs.forEach((f) => f()), WANT = "lab-open-doc";
const listen = (f) => { subs.add(f); return () => subs.delete(f); }, now = () => open;
export const useOpen = () => useSyncExternalStore(listen, now);
/** A document was opened: it gets a tab, or its tab is used again. */
export function openTab({ id, kind, name, file }) { if (file) files.set(id, file); open = open.some((t) => t.id === id) ? open.map((t) => (t.id === id ? { id, kind, name } : t)) : [...open, { id, kind, name }]; tell(); }
export function nameTab(id, name) { if (open.some((t) => t.id === id && t.name !== name)) { open = open.map((t) => (t.id === id ? { ...t, name } : t)); tell(); } }
export function closeTab(id) { files.delete(id); open = open.filter((t) => t.id !== id); tell(); }
/** The tab that comes to the front when this one is closed. */
export const nextTo = (id) => { const i = open.findIndex((t) => t.id === id); return open[i + 1] || open[i - 1] || null; };
const PAGE = { word: "word", excel: "excel", slides: "powerpoint", pdf: "read-pdf", text: "text" };
export function goTab(t) { wanted = t; const h = `#/t/${PAGE[t.kind]}`; if (location.hash === h) dispatchEvent(new Event(WANT)); else location.hash = h; }
/** In the page of one kind: opens the document somebody chose from the tabs. take(file, { id, name }) */
export function useWanted(kind, take) {
  const last = useRef(take); useEffect(() => { last.current = take; });
  useEffect(() => { const go = async () => { const t = wanted; if (t?.kind !== kind) return; wanted = null; const d = await getDoc(t.id), f = d ? fileOf(d) : files.get(t.id); if (f) last.current(f, { id: t.id, name: d?.name || t.name }); else closeTab(t.id); }; go(); addEventListener(WANT, go); return () => removeEventListener(WANT, go); }, [kind]);
}
/** What a page does when its editor is closed: go to the tab that was tapped, or to the one beside it. */
export function leaveTo(id, next, off) { if (!next) closeTab(id); off(); if (next && next !== "new" && next !== "home") goTab(next); if (next === "home") location.hash = "#/"; }
