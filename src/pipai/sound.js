// English words written the way they sound in an Indian script ("एज कैलकुलेट", "রিজিউম") → the English words the tools are described with.
import { ABOUT } from "../about/words.js";
import { TOOLS } from "../tools/list.js";

// The scripts of India share one order of letters, 128 places apart, so every one of them is read as Devanagari.
export const deva = (w) => [...w.normalize("NFD")].map((c) => { const n = c.codePointAt(0); return n >= 0x980 && n < 0xd80 ? String.fromCodePoint(0x900 + ((n - 0x900) % 0x80)) : c; }).join("");
const SOUND = Object.fromEntries(Object.entries({ k: "कखक़", g: "गघ", c: "चछ", j: "जझ", t: "टठतथ", d: "डढदध", n: "नणङञऩंँ", p: "प", f: "फ", b: "बभ", m: "म", y: "य", r: "रऱ", l: "लळऴ", v: "व", s: "शषस", h: "ह" }).flatMap(([k, l]) => [...l].map((c) => [c, k])));
delete SOUND["\u093c"]; // the dot under a letter has no sound of its own
const press = (s) => s.replace(/n(?=[pbf])/g, "m").replace(/(?!^)y/g, "").replace(/(.)\1+/g, "$1");
const heard = (w) => press((/^[अ-औॲ]/.test(w) ? "a" : "") + [...w].map((c) => SOUND[c] || "").join(""));
/** The sounds of an English word. Some letters have two, so there can be more than one answer. */
const told = (w) => {
  const x = w.replace(/tion|sion/g, "Sn").replace(/ture$/, "cr").replace(/ph/g, "f").replace(/igh/g, "i").replace(/ck/g, "k").replace(/ch/g, "C").replace(/sh/g, "s").replace(/th/g, "t").replace(/wr/g, "r").replace(/^kn/, "n").replace(/c(?=[eiy])/g, "s").replace(/dge/g, "j").replace(/[cq]/g, "k").replace(/x/g, "ks").replace(/z/g, "j").replace(/w/g, "v").replace(/y(?![aeiou])/g, "i");
  const base = (/^[aeiou]/.test(x) ? "a" : "") + x.toLowerCase().replace(/[aeiou]/g, (v, i) => (x[i] === v ? "" : v)), one = (s) => press(s.replace(/[^a-z]/g, "")), soft = x.replace(/g(?=[eiy])/g, "j"), out = [one(base)];
  if (soft !== x) out.push(one((/^[aeiou]/.test(soft) ? "a" : "") + soft.toLowerCase().replace(/[aeiou]/g, ""))); if (/[aeiou]s[aeiou]/.test(w)) out.push(...out.map((s) => s.replace("s", "j"))); return [...new Set(out)];
};
// The vowels decide between words with the same sounds in between: palette and plot.
const VOWEL = { अ: "a", आ: "a", इ: "i", ई: "i", उ: "u", ऊ: "u", ए: "e", ऐ: "ai", ऑ: "o", ऍ: "a", ओ: "o", औ: "au", "\u093e": "a", "\u093f": "i", "\u0940": "i", "\u0941": "u", "\u0942": "u", "\u0945": "a", "\u0947": "e", "\u0948": "a", "\u0949": "o", "\u094b": "o", "\u094c": "au" };
const letters = (w) => { const l = [...w]; return l.map((c, i) => (SOUND[c] ? SOUND[c] + (i < l.length - 1 && SOUND[l[i + 1]] && !/[ंँ]/.test(c) ? "a" : "") : VOWEL[c] || "")).join(""); };
const far = (a, b) => { let row = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const r = [i]; for (let j = 1; j <= b.length; j++) r.push(Math.min(row[j] + 1, r[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))); row = r; } return row[b.length] / Math.max(a.length, b.length); };
let words = null;
const book = () => { if (words) return words; words = []; const n = new Map(); for (const t of TOOLS) for (const [s, v] of [[t.name, 3], [t.words, 1], [`${t.id} ${ABOUT[t.id]?.title || ""}`, 1]]) for (const w of s.toLowerCase().match(/[a-z]{3,}/g) || []) n.set(w, (n.get(w) || 0) + v); for (const [w, often] of n) for (const s of told(w)) if (s.length > 1) words.push([s, w, Math.min(0.12, often * 0.01)]); return words; };
/** The English word this one sounds like, or "" */
export function english(word) {
  const w = deva(word), s = heard(w); if (s.length < 3) return ""; const said = letters(w), best = (l, most) => l.map(([k, x, o]) => [far(said, x.replace(/c(?![eiy])/g, "k").replace(/ph/g, "f").replace(/z/g, "j").replace(/(..)e$/, "$1")) - o + Math.abs(k.length - s.length) * 0.1, x]).filter((x) => x[0] < most).sort((a, b) => a[0] - b[0])[0]?.[1];
  const b = book(); return best(b.filter(([k]) => k === s), 0.55) || (s.length > 3 && best(b.filter(([k]) => k.length > 3 && (k.startsWith(s) || (s.startsWith(k) && s.length - k.length < 3))), 0.6)) || "";
}
