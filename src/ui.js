import { useSyncExternalStore } from "react";
// Which clothes the Lab wears: "phone", "tablet" or "desk". "" is one tool inside another website. index.html asks the same question before the first paint.
const q = new URLSearchParams(location.search), embed = q.has("embed");
/** Shown in a frame on the owner's admin page: nothing is counted there. */
export const preview = q.has("preview");
const ask = () => (embed ? "" : innerWidth <= 640 ? "phone" : innerWidth <= 1024 || (innerWidth <= 1400 && matchMedia("(pointer: coarse)").matches) ? "tablet" : "desk");
let now = ask(), wide = innerWidth >= 1000; const subs = new Set();
const wear = () => { if (now) document.documentElement.dataset.ui = now; else delete document.documentElement.dataset.ui; };
wear();
addEventListener("resize", () => { const n = ask(), w = innerWidth >= 1000; if (n === now && w === wide) return; now = n; wide = w; wear(); subs.forEach((f) => f()); });
const hear = (f) => { subs.add(f); return () => subs.delete(f); };
export const useUi = () => useSyncExternalStore(hear, () => now);
/** A computer, or a tablet held sideways, has room for the list beside the tool. */
export const useWide = () => useSyncExternalStore(hear, () => wide);

/** Opens one of the panels that belong to the whole app: find, plus, tongue, data, cup. */
export const sheet = (name) => dispatchEvent(new CustomEvent("lab-sheet", { detail: name }));

// Back goes to where the person came from, and never out of the Lab.
let steps = 0; const trail = [location.hash]; addEventListener("hashchange", () => { if (trail.at(-2) === location.hash) { trail.pop(); steps = -1; } else { trail.push(location.hash); steps = 1; } });
/** 1: went further, -1: came back. */
export const way = () => steps;
export const back = (to = "#/tools") => { if (trail.length > 1) history.back(); else location.replace(to); };

export const goTo = (hash) => { location.hash = hash; };

// Words that should land in the next tool that opens.
let words = "";
export const handText = (t) => { words = t; };
export const wordsWait = () => !!words;
/** Types the waiting words into the first writing field of the tool, as if the person did. */
export function typeInto(el) {
  if (!words) return undefined; const mine = words; let n = 0; words = "";
  const t = setInterval(() => { const f = el.querySelector(".pane textarea:not([readonly])") || el.querySelector('.pane input:not([type]), .pane input[type="text"], .pane input[type="url"]'); if (!f && ++n < 40) return; clearInterval(t); if (!f) return; Object.getOwnPropertyDescriptor((f.tagName === "TEXTAREA" ? HTMLTextAreaElement : HTMLInputElement).prototype, "value").set.call(f, f.maxLength > 0 ? mine.slice(0, f.maxLength) : mine); f.dispatchEvent(new Event("input", { bubbles: true })); }, 150);
  return () => clearInterval(t);
}
