// The Lab in other languages. The words of the page are swapped after they are drawn: names, short lines and the main buttons.
// What somebody typed, and every paper that will be printed or saved, is left alone.
import KEYS from "./lang/keys.js";
import { also, TOOLS } from "./tools/list.js";

/* hi.more.txt: the words inside the tools, as English|Hindi */
export const LANGS = [["en", "English"], ["hi", "हिन्दी"], ["bn", "বাংলা"], ["mr", "मराठी"], ["te", "తెలుగు"], ["ta", "தமிழ்"], ["gu", "ગુજરાતી"], ["kn", "ಕನ್ನಡ"], ["ml", "മലയാളം"], ["pa", "ਪੰਜਾਬੀ"]];
const FILES = import.meta.glob("./lang/*.txt", { query: "?raw", import: "default" });
export const lang = (() => { try { const l = localStorage.getItem("lab_lang"); return LANGS.some((x) => x[0] === l) ? l : "en"; } catch { return "en"; } })();
export function speak(l) { try { localStorage.setItem("lab_lang", l); } catch { return; } location.reload(); }

const words = new Map(), LEAVE = "textarea, script, style, code, pre, svg, [contenteditable], .sheet, .rd-pages, .words, .rowsy .t, .tasks li, [data-as-is]", ATTRS = ["placeholder", "aria-label", "title"], done = new WeakMap();
const swap = (s) => { const t = s.trim(), to = t && words.get(t); return to ? s.replace(t, () => to) : null; };
function text(n) { if (done.get(n) === n.data || !n.parentElement || n.parentElement.closest(LEAVE)) return; const to = swap(n.data); if (to !== null && to !== n.data) { done.set(n, to); n.data = to; } }
function attrs(el) { for (const a of ATTRS) { const v = el.getAttribute(a); if (!v) continue; const to = swap(v); if (to !== null && to !== v) el.setAttribute(a, to); } }
function walk(root) {
  if (root.nodeType === 3) return text(root);
  if (root.nodeType !== 1) return;
  attrs(root); const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode; if (n.nodeType === 3) text(n); else attrs(n); }
}
/** Reads a language and starts swapping. Without it, or when it does not arrive in time, the page is in English. */
export async function begin() {
  if (lang === "en") return;
  const load = (async () => { const l = (await FILES[`./lang/${lang}.txt`]()).split(/\r?\n/).map((x) => x.trim()).filter(Boolean), at = l.indexOf("---"); for (const row of l.slice(0, at)) { const [id, name, what] = row.split("|"), t = TOOLS.find((x) => x.id === id); if (!t) continue; words.set(t.name, name); if (what) words.set(t.what, what); also.set(id, `${name} ${what || ""}`.toLowerCase()); } l.slice(at + 1).forEach((x, i) => { if (KEYS[i] && !words.has(KEYS[i])) words.set(KEYS[i], x); }); words.set("All 75+ tools", words.get("All tools")); const more = FILES[`./lang/${lang}.more.txt`]; if (more) for (const row of (await more()).split(/\r?\n/)) { const [a, b] = row.split("|"); if (a && b && !words.has(a)) words.set(a, b); } })();
  await Promise.race([load.catch(() => {}), new Promise((ok) => setTimeout(ok, 4000))]); if (!words.size) return;
  document.documentElement.lang = lang;
  new MutationObserver((l) => { for (const m of l) { if (m.type === "characterData") text(m.target); else if (m.type === "attributes") attrs(m.target); else for (const n of m.addedNodes) walk(n); } }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  walk(document.body);
}
