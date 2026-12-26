import { useSyncExternalStore } from "react";
/** The colour of Pip Lab. Text on it stays dark, so it can be read in each. */
export const TONES = [["lime", "Lime", "#dfff4f"], ["ocean", "Ocean", "#8fdcff"], ["rose", "Rose", "#ffb8d2"], ["sun", "Sun", "#ffd75e"], ["lilac", "Lilac", "#d3c1ff"], ["mint", "Mint", "#8ff0c0"]];
const subs = new Set(), get = () => { try { return localStorage.getItem("lab_tone") || "lime"; } catch { return "lime"; } };
let now = get(); const show = () => { if (now === "lime") delete document.documentElement.dataset.tone; else document.documentElement.dataset.tone = now; }; show();
export const setTone = (v) => { now = v; try { localStorage.setItem("lab_tone", v); } catch { /* for this visit only */ } show(); subs.forEach((f) => f()); };
export const useTone = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => now);
