import { useSyncExternalStore } from "react";
import { installed } from "./install.js";
import { preview } from "./ui.js";

/* Is there a newer Pip Lab than the one that is open? The site keeps a tiny file with the name of its newest build. Nothing about the visitor is sent.
   The Android app cannot say its own version, so people who opened it once are told about each new one once. */
export const APP = "1.2"; // the newest Android app
const mine = import.meta.env.PROD ? document.querySelector('script[type="module"][src*="/assets/"]')?.getAttribute("src")?.split("/").pop() || "" : "", TEN = 600000, LATER = 12 * 36e5;
let last = 0, found = null; const subs = new Set(), tell = () => subs.forEach((f) => f()), hear = (f) => { subs.add(f); return () => subs.delete(f); };
const get = (k) => { try { return localStorage.getItem(k) || ""; } catch { return ""; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch { /* it asks again next time */ } };
/** null, or { kind: "site" | "app", id, what } */
export const useFresh = () => useSyncExternalStore(hear, () => found);

async function look() {
  if (!mine || preview || found || document.hidden || !navigator.onLine || Date.now() - last < TEN) return; last = Date.now();
  let v; try { const r = await fetch(new URL("version.json", document.baseURI), { cache: "no-store", credentials: "omit" }); if (!r.ok) return; v = await r.json(); } catch { return; }
  const quiet = (id) => { const [was, at] = get("lab_later").split("|"); return was === id && Date.now() - Number(at) < LATER; };
  if (typeof v?.build === "string" && /^[\w.-]{5,80}$/.test(v.build) && v.build !== mine) { if (!quiet(v.build)) { found = { kind: "site", id: v.build, name: String(v.name || "").slice(0, 30), what: String(v.what || "").slice(0, 80) }; tell(); } return; }
  if (get("lab_apk") === "1" && get("lab_apk_v") !== APP && /Android/.test(navigator.userAgent)) { found = { kind: "app", id: APP, what: "" }; tell(); }
}
export const later = () => { if (found?.kind === "site") put("lab_later", `${found.id}|${Date.now()}`); else put("lab_apk_v", APP); found = null; tell(); };
export const haveApp = () => { put("lab_apk_v", APP); if (found?.kind === "app") { found = null; tell(); } };
/** The new page is put where the offline copy lives before the page loads again, so a slow connection cannot bring the old one back. */
export async function renew() {
  try { const r = await fetch(new URL("./", document.baseURI), { cache: "no-store" }); if (r.ok && "caches" in window) for (const n of await caches.keys()) if (n.startsWith("lab-page-")) await (await caches.open(n)).put(new URL("./", document.baseURI).href, r.clone()); } catch { /* the reload asks the site itself */ }
  navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {});
  location.reload();
}
setTimeout(look, installed() ? 4000 : 9000); setInterval(look, 1800000); document.addEventListener("visibilitychange", () => { if (!document.hidden) setTimeout(look, 1500); });
