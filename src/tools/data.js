// Everything the tools remember lives in this browser. Reads are instant, because it is all loaded once.
import { useCallback, useContext, useEffect, useSyncExternalStore } from "react";
import { Kept } from "../kept.js";
import { openDB } from "idb";
import { place } from "../region.js";
import { remember } from "../versions.js";

const db = openDB("lab-tools", 1, { upgrade(d) { d.createObjectStore("kv"); } });
const mem = new Map(), subs = new Set(), dirty = new Set();
const tabs = "BroadcastChannel" in self ? new BroadcastChannel("lab-tools") : null;
let timer = 0;
const tell = () => subs.forEach((f) => f());
const hear = (f) => { subs.add(f); return () => subs.delete(f); };
let trouble = "";
const fail = (e) => { trouble = e?.name === "QuotaExceededError" ? "This browser is out of space, so the last change was not saved." : "This browser is blocking storage, so nothing can be saved here."; tell(); };

const plain = (v) => v && typeof v === "object" && !Array.isArray(v);
let loaded = false;
const reading = (async () => {
  try {
    const d = await db, [keys, values] = await Promise.all([d.getAllKeys("kv"), d.getAll("kv")]);
    // changed while the phone was still reading: what is saved and what is new are put together
    keys.forEach((k, i) => { const old = values[i], now = mem.get(k); if (!mem.has(k)) mem.set(k, old); else if (Array.isArray(old) && Array.isArray(now)) mem.set(k, [...old, ...now.filter((x) => !old.some((y) => (x?.id ? y?.id === x.id : y === x)))]); else if (plain(old) && plain(now)) mem.set(k, { ...old, ...now }); });
    loaded = true;
    tell();
  } catch (e) { loaded = true; fail(e); }
  if (dirty.size) flush();
})();
/** Some phones answer very late, or never. The page opens anyway after a moment. */
export const ready = Promise.race([reading, new Promise((ok) => setTimeout(ok, 2500))]);

async function flush() {
  clearTimeout(timer);
  if (!dirty.size || !loaded) return;
  const keys = [...dirty]; dirty.clear();
  try {
    const t = (await db).transaction("kv", "readwrite");
    for (const k of keys) mem.has(k) ? t.store.put(mem.get(k), k) : t.store.delete(k);
    await t.done; if (trouble) { trouble = ""; tell(); }
  } catch (e) { fail(e); }
}
addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });
addEventListener("pagehide", flush);
if (tabs) tabs.onmessage = (e) => { const [k, v] = e.data; if (v === undefined) mem.delete(k); else mem.set(k, v); tell(); };

const NO_UNDO = /^(stars|uses|group|pip|todo|notes)$|^set-|^old-/;
export const get = (k, first) => (mem.has(k) ? mem.get(k) : first);
export function put(k, v) {
  const was = mem.get(k);
  // something was taken out of a saved list by hand: it can come back
  if (Array.isArray(was) && Array.isArray(v) && v.length < was.length && !NO_UNDO.test(k) && navigator.userActivation?.isActive !== false) { const n = was.length - v.length; queueMicrotask(() => dispatchEvent(new CustomEvent("lab-undo", { detail: { n, back: () => put(k, mem.get(k) === v ? was : [...(mem.get(k) || []), ...was.filter((x) => !v.includes(x))]) } }))); }
  if (v !== undefined && was !== v) remember(k, was);
  if (v === undefined) mem.delete(k); else mem.set(k, v);
  dirty.add(k); tabs?.postMessage([k, v]); tell();
  clearTimeout(timer); timer = setTimeout(flush, 250);
}
/** Like useState, but it is still there tomorrow. */
export function useSaved(key, first) {
  const value = useSyncExternalStore(hear, () => mem.get(key)), kept = useContext(Kept);
  useEffect(() => { kept?.keys.add(key); }, [kept, key]); // so that this work can move to another device
  const set = useCallback((next) => put(key, typeof next === "function" ? next(get(key, first)) : next), [key, first]);
  return [value === undefined ? first : value, set];
}
export const useTrouble = () => useSyncExternalStore(hear, () => trouble);

export const dayOf = (d = new Date()) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
export const plus = (day, n) => { const [y, m, d] = day.split("-").map(Number); return dayOf(new Date(y, m - 1, d + n)); };
export const between = (a, b) => { const t = (s) => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((t(b) - t(a)) / 864e5); };
export const nice = (day, how = { day: "numeric", month: "short", year: "numeric" }) => { const [y, m, d] = day.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString(place, how); };
export const uid = () => crypto.randomUUID().slice(0, 8);

/** Which tools were opened on which day, for the home screen. Thirty days are kept. */
export function used(id) {
  const all = { ...get("uses", {}) }, day = dayOf();
  all[day] = { ...all[day], [id]: (all[day]?.[id] || 0) + 1 };
  for (const k of Object.keys(all)) if (between(k, day) > 30) delete all[k];
  put("uses", all);
}
/** All files that were ever made here. */
export const madeAll = () => get("made-all") ?? Object.values(get("made", {})).reduce((n, m) => n + m.n, 0);
/** Counts what was made, for the page Me. */
export function made(bytes) { put("made-all", madeAll() + 1); const all = { ...get("made", {}) }, day = dayOf(), t = all[day] || { n: 0, b: 0 }; all[day] = { n: t.n + 1, b: t.b + bytes }; for (const k of Object.keys(all)) if (between(k, day) > 60) delete all[k]; put("made", all); }
/** Adds focused minutes to today. */
export function focused(minutes) { const all = { ...get("focus", {}) }, day = dayOf(); all[day] = (all[day] || 0) + minutes; put("focus", all); }

export async function backup() {
  await reading;
  return new Blob([JSON.stringify({ lab: "tools", v: 1, made: new Date().toISOString(), name: localStorage.getItem("lab_name") || "", data: Object.fromEntries(mem) })], { type: "application/json" });
}
export async function restore(file) {
  let got; try { got = JSON.parse(await file.text()); } catch { throw new Error("This is not a Pip Lab backup file."); }
  if (got?.lab !== "tools" || !plain(got.data)) throw new Error("This is not a Pip Lab backup file.");
  const n = await bring(got.data);
  if (typeof got.name === "string" && got.name) localStorage.setItem("lab_name", got.name.slice(0, 40));
  return n;
}
/** Takes in saved things from a file or another device. A value of another kind than the one in use would break its tool, so it is left out. */
export async function bring(data) {
  let n = 0;
  for (const [k, v] of Object.entries(data)) { if (!/^[\w-]{1,40}$/.test(k) || k === "__proto__") continue; const now = mem.get(k); if (now !== undefined && now !== null && (Array.isArray(now) !== Array.isArray(v) || typeof now !== typeof v)) continue; put(k, v); n++; }
  await flush(); return n;
}
export async function wipe() { await import("./projects.js").then((m) => m.forgetAll()).catch(() => {}); await import("./recent.js").then((m) => m.forget()).catch(() => {}); await import("../projects.js").then((m) => m.forgetAll()).catch(() => {}); for (const k of [...mem.keys()]) put(k, undefined); await flush(); }
