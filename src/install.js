import { useSyncExternalStore } from "react";
import { hand, homeOf, receive } from "./tools/inbox.js";

let ask = null; const subs = new Set(), tell = () => subs.forEach((f) => f());
export const installed = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
export const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const now = () => (installed() || store ? "" : ask ? "ask" : apple ? "apple" : "");
/** "ask": this browser can install it now. "apple": the person has to do it in the Share menu. "": installed, or not possible. */
export const useInstall = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, now);
export async function install() { const e = ask; if (!e) return; ask = null; await e.prompt(); await e.userChoice; tell(); }
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); ask = e; tell(); });
addEventListener("appinstalled", () => { ask = null; tell(); navigator.serviceWorker?.ready.then((r) => r.active?.postMessage("reader")); });

/** The Android app was opened with a file, but this page was never here before and cannot take files yet. When it can, it calls the app back. */
export const firstFile = /[?&]app=first\b/.test(location.search);
export const callApp = () => { location.href = "intent://ready#Intent;scheme=piplab;package=com.prabhatdubey.piplab;end"; };
/** An Android phone that has not opened Pip Lab from the Android app yet. The app and Chrome share this note. */
const store = (() => { try { if (firstFile || document.referrer.startsWith("android-app://com.prabhatdubey.piplab")) localStorage.setItem("lab_apk", "1"); return localStorage.getItem("lab_apk") === "1"; } catch { return false; } })();
export const wantsApk = /Android/.test(navigator.userAgent) && !store;
export const canTake = () => navigator.serviceWorker?.ready ?? new Promise(() => {});

// "Open with Pip Lab" on a computer: one document opens at once, anything else asks what to do
window.launchQueue?.setConsumer(async (p) => {
  if (!p.files?.length) return;
  const l = await Promise.all(p.files.map((h) => h.getFile())); receive(l); hand(l);
  const home = l.length === 1 ? homeOf(l[0]) : ""; location.hash = home ? `#/t/${home}` : "#/open";
});
