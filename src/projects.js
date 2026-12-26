// Folders for one job: files, tools and a few words that belong together. On this device only.
import { useEffect, useState } from "react";
import { openDB } from "idb";
import { get, put, uid } from "./tools/data.js";
const EACH = 60e6, ALL = 400e6, subs = new Set(); let base;
const db = () => (base ??= openDB("lab-folders", 1, { upgrade(d) { d.createObjectStore("files", { keyPath: "id" }).createIndex("of", "of"); } }).catch((e) => { base = null; throw e; }));
const tell = () => subs.forEach((f) => f()), change = (id, f) => put("folders", get("folders", []).map((x) => (x.id === id ? { ...x, ...f(x), at: Date.now() } : x)));
export const begin = (name) => { const id = uid(); put("folders", [{ id, name: name.trim().slice(0, 60), note: "", due: "", tools: [], at: Date.now() }, ...get("folders", [])]); return id; };
export const edit = (id, o) => change(id, () => o);
/** → a sentence when something did not fit, else "". */
export async function store(of, files) {
  const d = await db(); let sum = (await d.getAll("files")).reduce((n, x) => n + x.size, 0), left = 0;
  for (const f of files) { if (f.size > EACH || sum + f.size > ALL) { left++; continue; } sum += f.size; await d.put("files", { id: uid(), of, at: Date.now(), name: f.name, type: f.type, size: f.size, blob: new Blob([await f.arrayBuffer()], { type: f.type }) }); }
  change(of, () => ({})); tell(); return left ? `${left} ${left === 1 ? "file is" : "files are"} too big. A project takes files up to 60 MB, and 400 MB in all.` : "";
}
export async function drop(id) { await (await db()).delete("files", id); tell(); }
export async function remove(of) { const d = await db(); for (const x of await d.getAllFromIndex("files", "of", of)) await d.delete("files", x.id); put("folders", get("folders", []).filter((x) => x.id !== of)); tell(); }
export const allFiles = async () => { try { return await (await db()).getAll("files"); } catch { return []; } };
export async function forgetAll() { await (await db()).clear("files"); tell(); }
export function useFiles(of) { const [l, set] = useState([]); useEffect(() => { let on = true; const go = async () => { try { const x = await (await db()).getAllFromIndex("files", "of", of); if (on) set(x.sort((a, b) => b.at - a.at)); } catch { /* storage is off */ } }; go(); subs.add(go); return () => { on = false; subs.delete(go); }; }, [of]); return l; }
export const asFile = (x) => new File([x.blob], x.name, { type: x.type });
