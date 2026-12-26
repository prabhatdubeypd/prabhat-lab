// The cards of the home page, and the tools a person starts with.
import { SETS } from "./sets.js";
export const toolsOf = (role) => SETS.find((s) => s[0] === role)?.[2] || [];
export const CARDS = [["ask", "Ask Pip"], ["find", "Search"], ["quick", "Your tools"], ["live", "Coming up"], ["goon", "Continue"], ["today", "Today and tasks"], ["word", "Word of the day"], ["one", "Tool of the day"], ["sets", "Made for"], ["site", "Build a website"]];
export const names = Object.fromEntries(CARDS);
/** The saved order, with cards that are new since then at their place. */
export const cardsOf = (saved) => { const l = (saved?.order || []).filter((k) => names[k]); CARDS.forEach(([k], i) => { if (!l.includes(k)) l.splice(Math.min(i, l.length), 0, k); }); return { order: l, off: saved?.off || [] }; };
