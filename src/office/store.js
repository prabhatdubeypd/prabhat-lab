// Documents somebody made or changed here. They are kept in this browser, so nothing is lost when a page is closed too early.
import { useEffect, useState } from "react";
import { openDB } from "idb";
import { uid } from "../tools/data.js";

const EACH = 60e6, ALL = 300e6, MANY = 60, subs = new Set();
let base; const db = () => (base ??= openDB("lab-office", 1, { upgrade(d) { d.createObjectStore("docs", { keyPath: "id" }); } }));
const tell = () => subs.forEach((f) => f());
const list = async () => (await (await db()).getAll("docs")).sort((a, b) => b.at - a.at);
export const newId = uid;
/** Keeps one document, the newest version only. more: what is needed to go on changing it. → false when there is no room for it */
export async function keepDoc({ id, kind, name, blob, more }) {
  const size = blob.size + (more?.srcs || []).reduce((a, f) => a + f.bytes.length, 0); if (size > EACH * (more ? 2 : 1)) return false;
  try {
    const d = await db(); await d.put("docs", { id, kind, name, at: Date.now(), size, blob: new Blob([await blob.arrayBuffer()], { type: blob.type }), ...(more ? { more } : {}) });
    let sum = 0; for (const [i, x] of (await list()).entries()) { sum += x.size; if (x.id !== id && (i >= MANY || sum > ALL)) await d.delete("docs", x.id); }
    tell(); return true;
  } catch { return false; }
}
export async function getDoc(id) { try { return await (await db()).get("docs", id); } catch { return null; } }
export async function dropDoc(id) { try { await (await db()).delete("docs", id); } catch { /* it was not there */ } tell(); }
export async function nameDoc(id, name) { try { const d = await db(), x = await d.get("docs", id); if (x) await d.put("docs", { ...x, name }); } catch { /* it was not there */ } tell(); }
/** All kept documents, or only one kind of them. */
export function useDocs(kind) {
  const [l, set] = useState([]);
  useEffect(() => { let live = true; const go = () => list().then((x) => live && set(x), () => {}); go(); subs.add(go); return () => { live = false; subs.delete(go); }; }, []);
  return kind ? l.filter((x) => x.kind === kind) : l;
}
const ENDS = { word: "docx", excel: "xlsx", slides: "pptx", text: "txt", pdf: "pdf" };
export const fileOf = (d) => new File([d.blob], /\.\w{2,5}$/.test(d.name) ? d.name : `${d.name}.${ENDS[d.kind] || "txt"}`, { type: d.blob.type });
