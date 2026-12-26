// Finds the lines of a document that answer a question. It shows the document's own words and makes nothing up.
import { sentences, shorten } from "./short.js";
import { telling, wordsIn } from "./topics.js";
import { DATE, MONEY, SPAN } from "./terms.js";

const root = (w) => w.replace(/(ies)$/, "y").replace(/(ations?|ments?|ings?|ed|es|s|ly|er|al)$/, "").slice(0, 9) || w;
const SAME = [["pay", "payment", "fee", "price", "cost", "amount", "rent", "charge", "salary", "total"], ["end", "terminate", "termination", "cancel", "expire", "leave", "stop"], ["start", "begin", "commence", "effective"], ["refund", "return", "deposit"], ["late", "delay", "penalty", "overdue", "interest"], ["own", "owner", "ownership", "rights", "copyright"], ["contact", "phone", "email", "address", "call"], ["name", "party", "client", "tenant"], ["win", "result", "outcome", "conclusion"], ["buy", "purchase", "order"], ["work", "job", "service", "task"], ["holiday", "vacation", "leave"], ["deadline", "due", "last", "submit"]].map((l) => l.map(root));
const ASK = [[/\b(when|which (day|date)|what (day|date)|deadline|how long|until)\b/i, [DATE, SPAN]], [/\b(how much|price|cost|amount|total|fee|salary|rent|pay)\b/i, [/[$€£₹]\s?\d|\b(?:Rs\.?|USD|EUR|GBP|INR)\s?\d/g]], [/\b(phone|call|number)\b/i, [/\+?\d[\d\s()-]{7,}\d/g]], [/\b(mail|contact)\b/i, [/[\w.+-]+@[\w-]+\.[\w.-]+/g]], [/\b(how many)\b/i, [/\b\d+\b/g]], [/\b(who|whose)\b/i, [/\b\p{Lu}\p{Ll}+\s\p{Lu}\p{Ll}+/gu]]];
const pieces = (t) => { const l = sentences(t); if (l.length) return l; return t.split(/\n+|(?<=[.;])\s+/).map((s) => s.trim()).filter((s) => s.length > 3); };
/** pages: [text] → [{ n, s, words, v }] the best first */
export function askDoc(pages, q, most = 6) {
  const asked = [...new Set(wordsIn(q).filter((w) => telling(w) || /\d/.test(w)).map(root))], want = ASK.filter(([re]) => re.test(q)).flatMap(([, l]) => l); if (!asked.length && !want.length) return [];
  const near = new Map(); for (const a of asked) for (const g of SAME) if (g.includes(a)) for (const w of g) if (!asked.includes(w)) near.set(w, 0.45);
  const all = pages.flatMap((t, i) => { const l = pieces(t); return l.map((s, k) => ({ n: i + 1, s, next: l[k + 1] || "", w: wordsIn(s).map(root) })); }), df = new Map(); for (const x of all) for (const w of new Set(x.w)) df.set(w, (df.get(w) || 0) + 1);
  const idf = (w) => Math.log(1 + all.length / (1 + (df.get(w) || 0)));
  for (const x of all) { const has = new Set(x.w), hit = asked.filter((a) => has.has(a) || x.w.some((w) => w.length > 4 && a.length > 4 && (w.startsWith(a) || a.startsWith(w)))); x.v = hit.reduce((a, w) => a + idf(w), 0) * (0.5 + hit.length / (asked.length || 1)); for (const [w, k] of near) if (has.has(w)) x.v += idf(w) * k; const f = want.filter((re) => new RegExp(re.source, re.flags.replace("g", "")).test(x.s)).length; if (f && (x.v > 0 || !asked.length)) x.v = (x.v + 0.6) * 1.55; x.v /= 1 + Math.max(0, x.w.length - 45) / 90; x.words = x.w.length ? [...new Set(wordsIn(x.s).filter((w) => { const r = root(w); return asked.includes(r) || near.has(r); }))] : []; }
  const top = all.filter((x) => x.v > 0.35).sort((a, b) => b.v - a.v), best = top[0]?.v || 0, out = []; for (const x of top) { if (out.length >= most || x.v < best * 0.3) break; if (!out.some((y) => y.s === x.s)) out.push(x); } return out;
}
/** Things that can be asked about this document, taken from its own words. */
export function askable(pages) { const t = pages.join("\n"), has = (re) => new RegExp(re.source, re.flags.replace("g", "")).test(t); return [has(MONEY) && "How much do I pay?", has(DATE) && "Which dates matter?", /\b(terminat|cancel)/i.test(t) && "How can it be ended?", /@|\bphone\b/i.test(t) && "Who can I contact?", /\b(conclusion|result|summary)\b/i.test(t) && "What is the result?"].filter(Boolean).slice(0, 4); }
/** One page about a long document: { points: [{ n, s }], dates, money, words, mins } */
export function onePage(pages, n) {
  const words = pages.reduce((a, t) => a + (t.match(/\S+/g) || []).length, 0), l = shorten(pages.join("\n\n"), n), at = (s) => pages.findIndex((t) => t.replace(/\s+/g, " ").includes(s.slice(0, 40))) + 1, pick = (re) => { const o = []; pages.forEach((t, i) => { for (const m of t.replace(/\s+/g, " ").matchAll(re)) if (!o.some((x) => x.t === m[0].trim())) o.push({ t: m[0].trim(), n: i + 1 }); }); return o.slice(0, 10); };
  return { points: l.map((s) => ({ s, n: at(s) })), dates: pick(DATE), money: pick(MONEY).filter((x) => /\d{2}/.test(x.t)), words, mins: Math.max(1, Math.round(words / 230)) };
}
/** Lines of a page with their letter size → parts with a heading and points, for slides. pages: [[{ t, z }]] */
export function outlineOf(pages, title) {
  const all = pages.flat(), sizes = new Map(); for (const l of all) sizes.set(Math.round(l.z), (sizes.get(Math.round(l.z)) || 0) + l.t.length); const body = [...sizes].sort((a, b) => b[1] - a[1])[0]?.[0] || 11, seen = new Map(); for (const l of all) seen.set(l.t, (seen.get(l.t) || 0) + 1);
  const parts = [{ h: "", t: "" }]; for (const p of pages) for (const l of p) { if (/^\W*(page\s*)?\d*\W*$/i.test(l.t) || (pages.length > 2 && seen.get(l.t) > pages.length / 2)) continue; if (l.z > body * 1.12 && l.t.length > 2 && l.t.length < 90) { const last = parts.at(-1); if (!last.t && last.h) last.h = `${last.h} ${l.t}`.slice(0, 90); else parts.push({ h: l.t, t: "" }); } else parts.at(-1).t += `${l.t}\n`; }
  let l = parts.filter((p) => p.t.trim().length > 30); if (l.length < 2) l = pages.map((p, i) => ({ h: "", t: p.map((x) => x.t).join("\n"), i })).filter((p) => p.t.trim().length > 40); const first = parts.find((p) => p.h)?.h;
  const short = (s) => { const w = s.replace(/^[•\-–*\d.)\s]+/, "").split(/\s+/); return w.length > 20 ? `${w.slice(0, 19).join(" ")}…` : w.join(" "); };
  return { title: first && first.length < 70 ? first : title, slides: l.slice(0, 24).map((p, i) => { const items = p.t.split("\n").filter((s) => /^\s*[•\-–*]\s|^\s*\d{1,2}[.)]\s/.test(s)), pts = items.length > 2 ? items.slice(0, 6) : shorten(p.t, 4); return { h: p.h || `Part ${i + 1}`, pts: (pts.length ? pts : p.t.split("\n").filter((s) => s.trim().length > 6).slice(0, 5)).map(short) }; }).filter((s) => s.pts.length) };
}
