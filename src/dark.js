import { useSyncExternalStore } from "react";
const subs = new Set();
const now = () => document.documentElement.dataset.dark === "1";
const hear = (f) => { subs.add(f); return () => subs.delete(f); };
/** One light or dark choice for the whole Lab. */
/** Light in the day, dark in the evening. */
const auto = () => { try { return localStorage.getItem("lab_dark_auto") === "1"; } catch { return false; } }, tick = () => { if (!auto()) return; const h = new Date().getHours(), v = h < 6 || h >= 19 ? "1" : "0"; if (document.documentElement.dataset.dark !== v) { document.documentElement.dataset.dark = v; localStorage.setItem("lab_dark", v); subs.forEach((f) => f()); } };
tick(); setInterval(tick, 60000);
export const useAuto = () => [useSyncExternalStore(hear, auto), (v) => { localStorage.setItem("lab_dark_auto", v ? "1" : ""); subs.forEach((f) => f()); tick(); }];
export const useDark = () => [useSyncExternalStore(hear, now), (v) => { document.documentElement.dataset.dark = v ? "1" : "0"; localStorage.setItem("lab_dark", v ? "1" : "0"); localStorage.removeItem("lab_dark_auto"); subs.forEach((f) => f()); }];
