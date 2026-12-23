// The last files somebody opened, kept in this browser so they can be opened again. Only after they turn it on.
import { useEffect, useState } from "react";
import { openDB } from "idb";
import { get, uid, useSaved } from "./data.js";

const EACH = 30e6, ALL = 150e6, MANY = 12, subs = new Set();
let base; const db = () => (base ??= openDB("lab-recent", 1, { upgrade(d) { d.createObjectStore("files", { keyPath: "id" }); } }));
const tell = () => subs.forEach((f) => f());
const list = async () => (await (await db()).getAll("files")).sort((a, b) => b.at - a.at);
export async function remember(files) {
  if (!get("recent-on", false)) return;
  try {
    const d = await db(); let old = await list();
    for (const f of files.slice(0, 5)) { if (f.size > EACH) continue; const same = old.find((x) => x.name === f.name && x.size === f.size); if (same) { await d.put("files", { ...same, at: Date.now() }); continue; } await d.put("files", { id: uid(), at: Date.now(), name: f.name, type: f.type, size: f.size, blob: new Blob([await f.arrayBuffer()], { type: f.type }) }); }
    old = await list(); let sum = 0; for (const [i, x] of old.entries()) { sum += x.size; if (i >= MANY || sum > ALL) await d.delete("files", x.id); }
    tell();
  } catch { /* no room or no storage: the tool itself still works */ }
}
export async function forget(id) { try { const d = await db(); if (id) await d.delete("files", id); else await d.clear(); } catch { /* nothing was kept */ } tell(); }
export function useRecent() {
  const [on, setOn] = useSaved("recent-on", false), [l, set] = useState([]);
  useEffect(() => { if (!on) return; let live = true; const go = () => list().then((x) => live && set(x), () => {}); go(); subs.add(go); return () => { live = false; subs.delete(go); }; }, [on]);
  return [on, (v) => { setOn(v); if (!v) { forget(); set([]); } }, on ? l : []];
}
export const again = (x) => new File([x.blob], x.name, { type: x.type });
