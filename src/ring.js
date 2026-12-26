// Reminders while Pip Lab is open or was open a moment ago. The calendar file of a task rings when it is closed.
import { dayOf, get } from "./tools/data.js";

export const askRing = () => { if ("Notification" in window && Notification.permission === "default") Notification.requestPermission(); };
/** Phones show these only through the service worker, computers also without. */
export async function ring(text, tool = "todo") {
  if (!("Notification" in window) || Notification.permission !== "granted") return false; const how = { body: "Pip Lab", icon: "/icon-192.png", badge: "/icon-192.png", tag: text.slice(0, 60), data: `#/t/${tool}` };
  try { const r = await navigator.serviceWorker?.getRegistration(); if (r) { await r.showNotification(text, how); return true; } } catch { /* the page shows it itself */ }
  try { new Notification(text, how); return true; } catch { return false; }
}
/** Looks twice a minute if a task is due, on every page. Only one open tab tells it. */
export function watch() {
  const rung = new Set(); let last = Date.now();
  const look = () => { const now = new Date(), from = new Date(Math.max(last, now - 36e5)); last = +now; const hm = (d) => `${dayOf(d)} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`, a = hm(from), b = hm(now);
    for (const x of get("todo", [])) { const at = x.time && x.day && !x.done ? `${x.day} ${x.time}` : "", k = `${x.id}${at}`; if (!at || at < a || at > b || rung.has(k)) continue; rung.add(k); const tell = () => { try { const o = localStorage.getItem("lab_rung") || ""; if (o === k) return; localStorage.setItem("lab_rung", k); } catch { /* tell it anyway */ } ring(x.text); }; tell(); } };
  look(); setInterval(look, 30000); addEventListener("visibilitychange", () => !document.hidden && look());
}
