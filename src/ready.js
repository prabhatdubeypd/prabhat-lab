// Keeping parts of Pip Lab on the device, so they open without internet. The lists come from the build (offline.json).
import { useSyncExternalStore } from "react";
const FLAG = "lab_keep", subs = new Set(); let state = { parts: null, busy: "", done: 0, all: 0, bad: "", used: 0, room: 0, safe: false }, stop = null, list = null;
const tell = (v) => { state = { ...state, ...v }; subs.forEach((f) => f()); }; export const useReady = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);
const wanted = () => { try { return JSON.parse(localStorage.getItem(FLAG) || "[]"); } catch { return []; } }, want = (l) => { try { localStorage.setItem(FLAG, JSON.stringify(l)); } catch { /* storage is off */ } };
/** The name, what it is for, the files of this site, and helpers that come from elsewhere once. */
const PARTS = [
  ["tools", "All tools", "PDF, photo, video, QR and everything else", ["tools"]], ["office", "Word, Excel and PowerPoint", "Reading and editing", ["office"]], ["read", "Words from photos", "Printed English and Hindi, searchable PDFs", ["read"]],
  ["hand", "Handwriting", "Reads handwriting in English", ["read", "brain", "hand"], "hand"], ["cut", "Background remover", "People, products, logos and faces", ["brain"], "cut"], ["listen", "Subtitles from speech", "The fast one, for most languages", ["brain"], "listen"], ["code", "Website builder", "The code editor and preview", ["code"]],
];
async function outside(kind) { if (kind === "hand") return (await import("./tools/handread.js")).HAND_PARTS; if (kind === "cut") { const c = await import("./tools/cut.js"), f = await import("./tools/faces.js"), strong = await c.canClear(); return [c.MODELS.fast, c.MODELS.best, ...(strong ? [c.MODELS.clear] : []), f.FACE]; } if (kind === "listen") return (await import("./tools/listen.js")).hearParts("tiny"); return []; }
const at = (p) => new URL(p, document.baseURI).href, box = (p, help) => caches.open(p.startsWith("http") ? "lab-models" : p.startsWith("helpers/") ? help : "lab-files");
/** Looks at what is here already. */
export async function look() {
  try {
    const own = await caches.open("lab-keep"), u = at("offline.json"); list ??= await fetch(u, { cache: "no-cache" }).then(async (r) => { if (!r.ok) throw new Error("offline"); await own.put(u, r.clone()); return r.json(); }).catch(async (e) => { const old = await own.match(u); if (!old) throw e; return old.json(); }); const out = []; const here = new Set(); for (const n of ["lab-files", list.help, "lab-models"]) for (const q of await (await caches.open(n)).keys()) here.add(q.url);
    for (const [id, name, what, sets, far] of PARTS) { const strong = far === "cut" && (await (await import("./tools/cut.js")).canClear()), files = [...sets, ...(strong ? ["strong"] : [])].flatMap((s) => list.parts[s]).concat(await outside(far)), miss = files.filter(([p]) => !here.has(at(p))); out.push({ id, name, what, files, miss, size: files.reduce((a, f) => a + f[1], 0), left: miss.reduce((a, f) => a + f[1], 0) }); }
    const e = await navigator.storage?.estimate?.().catch(() => null); tell({ parts: out, used: e?.usage || 0, room: e ? e.quota - e.usage : 0, safe: !!(await navigator.storage?.persisted?.().catch(() => false)), bad: "" });
  } catch { tell({ bad: navigator.onLine ? "This browser does not let the page keep files. A private window does that." : "Connect to the internet once to see this list." }); }
}
/** Gets everything that is missing in these parts. */
export async function get(ids, quiet) {
  if (state.busy) return; if (!state.parts) await look(); if (!state.parts) return; const c = new AbortController(); stop = c; const jobs = [...new Map(state.parts.filter((p) => ids.includes(p.id)).flatMap((p) => p.miss).map((f) => [f[0], f])).values()], all = jobs.reduce((a, f) => a + f[1], 0); let done = 0, i = 0; tell({ busy: ids.length > 1 ? "all" : ids[0], done: 0, all, bad: "" }); if (!quiet) { want([...new Set([...wanted(), ...ids])]); navigator.storage?.persist?.().catch(() => {}); }
  const one = async () => { while (i < jobs.length && !c.signal.aborted) { const [p, size, print] = jobs[i++], u = at(p), store = await box(p, list.help); if (await store.match(u)) { done += size; continue; } const far = p.startsWith("http"), r = await fetch(u, { signal: c.signal, priority: quiet ? "low" : "auto", ...(far && { credentials: "omit", referrerPolicy: "no-referrer" }) }); if (!r.ok) throw new Error(p); if (!far) { await store.put(u, r); done += size; tell({ done }); } else { const rd = r.body.getReader(), bits = []; let n = 0; for (;;) { const x = await rd.read(); if (x.done) break; bits.push(x.value); n += x.value.length; tell({ done: done + Math.min(n, size) }); } const b = new Blob(bits), whole = Number(r.headers.get("x-linked-size")) || size; if (b.size !== whole) throw new Error(p); if (print && [...new Uint8Array(await crypto.subtle.digest("SHA-256", await b.arrayBuffer()))].map((z) => z.toString(16).padStart(2, "0")).join("") !== print) throw new Error(p); await store.put(u, new Response(b)); done += size; tell({ done }); } } };
  let bad = ""; try { await Promise.all(Array.from({ length: quiet ? 2 : 5 }, one)); } catch (e) { c.abort(); bad = e.name === "AbortError" ? "" : e.name === "QuotaExceededError" ? "There is not enough free space on this device." : "The internet stopped in between. Press again, and it goes on from there."; } stop = null; tell({ busy: "", bad }); await look(); if (bad) tell({ bad });
}
export const halt = () => stop?.abort();
/** Gives the space back. All tools stay, because the page needs them. */
export async function drop(id) { const p = state.parts.find((x) => x.id === id), keep = new Set(state.parts.filter((x) => x.id !== id && (x.id === "tools" || wanted().includes(x.id))).flatMap((x) => x.files.map((f) => f[0]))); want(wanted().filter((x) => x !== id)); for (const [f] of p.files) if (!keep.has(f)) await (await box(f, list.help)).delete(at(f)); await look(); }
/** After a new version, the parts that were kept are completed again, quietly. */
export async function again(installed) { const l = [...new Set([...wanted(), ...(installed ? ["tools", "office"] : [])])]; if (!l.length || !("caches" in window)) return; await look(); if (state.parts?.some((p) => l.includes(p.id) && p.miss.length)) await get(l, true); }
export const everything = PARTS.map((p) => p[0]);
