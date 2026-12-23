import { useSyncExternalStore } from "react";
const subs = new Set();
const now = () => document.documentElement.dataset.dark === "1";
const hear = (f) => { subs.add(f); return () => subs.delete(f); };
/** One light or dark choice for the whole Lab. */
export const useDark = () => [useSyncExternalStore(hear, now), (v) => { document.documentElement.dataset.dark = v ? "1" : "0"; localStorage.setItem("lab_dark", v ? "1" : "0"); subs.forEach((f) => f()); }];
