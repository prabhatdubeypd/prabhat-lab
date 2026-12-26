// The few sentences that say the most, taken word for word from a text. Nothing is made up.
import { telling, wordsIn } from "./topics.js";
const ENDS = /(?<=[.!?।])\s+(?=[\p{Lu}\p{Lo}\d“"(])/u;
export const sentences = (t) => t.replace(/-\n(?=\p{Ll})/gu, "").replace(/[ \t]+/g, " ").split(/\n{2,}|(?<=^|\n)([^\n.!?]{4,70})\n(?=[\p{Lu}])|\n(?=[•\-–*]\s)/u).filter(Boolean).flatMap((p) => p.replace(/\s*\n\s*/g, " ").split(ENDS)).map((s) => s.trim()).filter((s) => s.length > 24 && s.length < 480 && /[\p{L}]{3}/u.test(s) && s.split(" ").length > 4);
/** How much each sentence says: words that come back often, names, numbers, and a good place. → [{ s, i, v }] */
export function weighed(text) {
  const l = sentences(text), n = new Map(); l.forEach((s) => new Set(wordsIn(s).filter(telling)).forEach((w) => n.set(w, (n.get(w) || 0) + 1)));
  return l.map((s, i) => { const w = wordsIn(s).filter(telling), v = w.reduce((a, x) => a + Math.log(1 + (n.get(x) || 0)), 0) / Math.sqrt(8 + w.length); return { s, i, v: v * (i < 2 ? 1.25 : i > l.length - 3 ? 1.1 : 1) * (/\b(in short|therefore|as a result|in conclusion|important|must|total|result|because|means)\b/i.test(s) ? 1.25 : 1) * (/[₹$€£%]|\d{2,}/.test(s) ? 1.1 : 1) * (/^(and|but|so|this|these|it|they|he|she)\b/i.test(s) ? 0.8 : 1) }; });
}
const like = (a, b) => { const A = new Set(wordsIn(a).filter(telling)), B = wordsIn(b).filter(telling); return B.length ? B.filter((w) => A.has(w)).length / Math.min(A.size || 1, B.length) : 0; };
/** The n best sentences in the order they were written, without saying the same twice. */
export function shorten(text, n = 5) { const all = weighed(text).sort((a, b) => b.v - a.v), out = []; for (const x of all) { if (out.length >= n) break; if (out.some((y) => like(y.s, x.s) > 0.6)) continue; out.push(x); } return out.sort((a, b) => a.i - b.i).map((x) => x.s); }
