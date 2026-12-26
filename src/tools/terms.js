// Reads an agreement the way a careful friend would: dates, amounts, and the lines that deserve a second look. Only patterns, nothing is sent.
import { sentences } from "./short.js";

const MON = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";
export const DATE = new RegExp(`\\b(?:\\d{1,2}(?:st|nd|rd|th)?\\s+(?:day\\s+of\\s+)?${MON},?\\s+\\d{4}|${MON}\\s+\\d{1,2}(?:st|nd|rd|th)?,?\\s+\\d{4}|\\d{4}-\\d{2}-\\d{2}|\\d{1,2}[/.-]\\d{1,2}[/.-](?:\\d{4}|\\d{2}))\\b`, "gi");
export const MONEY = /(?:(?:US|CA|AU)?\$|€|£|₹|\bRs\.?|\bINR|\bUSD|\bEUR|\bGBP|\bAED)\s?\d[\d,]*(?:\.\d+)?(?:\s?(?:k|lakhs?|crores?|million|billion)\b)?(?:\s?(?:per|a|an|\/)\s?(?:hour|day|week|month|year|annum))?|\b\d[\d,]*(?:\.\d+)?\s?(?:dollars|euros|pounds|rupees)\b|\b\d+(?:\.\d+)?\s?(?:%|percent\b)(?:\s?(?:per|a|\/)\s?(?:day|month|year|annum))?/gi;
export const SPAN = /\b(?:\w+\s\()?(\d{1,3})\)?\s(?:business |working |calendar )?(days?|weeks?|months?|years?)\b/gi;

/** [what it is, how it looks, what it means, how serious (2 look closely, 1 good to know)] */
export const RISKS = [
  ["Renews by itself", /\b(auto(matic)?(ally)?[\s-]+(be\s+)?(renew|extend)|renews? automatically|deemed (renewed|extended)|successive (periods?|terms?))/i, "It goes on, and may cost again, unless you cancel in time. Put the last day to cancel in your calendar.", 2],
  ["They can end it at any time", /\b(terminate|cancel)\b.{0,90}\b(at any time|without (cause|notice|reason)|for convenience|immediately|sole discretion)/i, "Look who may do this. If only they can, ask for the same right, and to be paid for the work done.", 2],
  ["Rules can change later", /\b(reserves? the right to|may|can)\b.{0,40}\b(modify|change|amend|revise|vary)\b.{0,80}\b(at any time|without (prior )?notice|sole discretion|these terms|this agreement)/i, "What you sign today can be changed by them. Ask that changes need your written yes.", 2],
  ["You pay for their losses", /\b(indemnif(y|ies|ication)|hold (them |the \w+ )?harmless)\b/i, "You may have to pay when somebody else makes a claim. Ask for a limit, and that it goes both ways.", 2],
  ["No limit to what you may owe", /\b(unlimited liability|without (any )?limit(ation)?|jointly and severally|personal(ly)? (guarantee|liable))\b/i, "You could owe more than you were paid, even with your own money.", 2],
  ["You cannot work for others", /\b(non[\s-]?compet\w*|shall not (compete|work for|engage)|exclusiv(e|ity|ely)|restraint of trade)\b/i, "This can stop you from taking other work. Look how long, where, and for which clients.", 2],
  ["They own what you make", /\b(work (made )?for hire|assigns? .{0,60}(right|title|interest)|intellectual property .{0,80}(belong|vest|owned|property of)|all rights?,? title)/i, "Your work becomes theirs. Check that this happens only after you are paid, and that you may show it.", 2],
  ["Money that does not come back", /\b(non[\s-]?refundable|no refunds?|shall not be refund\w*|forfeit\w*)\b/i, "What you pay here is gone, even if you stop early.", 2],
  ["A penalty", /\b(penalt(y|ies)|liquidated damages|late (fee|charge|payment)|interest (at|of) .{0,30}(%|percent)|early (exit|termination) (fee|charge))/i, "This costs extra when something is late or ends early. Check how much, and from which day.", 2],
  ["You are locked in", /\b(lock[\s-]?in|minimum (term|period|commitment)|may not (terminate|cancel)|shall not (terminate|vacate))\b/i, "You cannot leave before this time without paying.", 2],
  ["No day in court", /\b(waive\w*|give up)\b.{0,60}\b(jury|class action|right to sue|claims?)\b|\bbinding arbitration\b/i, "A dispute is settled in private or on your own, not in an open court.", 2],
  ["Sold as it is", /\b(as[\s-]is|without (any )?warrant(y|ies)|no warrant(y|ies))\b/i, "If it does not work, they do not have to fix it.", 1],
  ["Their limit", /\b(in no event|shall not be liable|limitation of liability|not (be )?responsible for|aggregate liability)\b/i, "They limit what they pay when things go wrong. Compare it with what you could lose.", 1],
  ["Where you would have to go", /\b(exclusive jurisdiction|governed by|courts? (of|in|at))\b/i, "A dispute follows the law of this place. Far away means costly.", 1],
  ["Keep it secret", /\b(confidential(ity)?|non[\s-]?disclosure|trade secrets?)\b/i, "Look for how long, and what you may still tell or show.", 1],
  ["Somebody else may take over", /\b(may assign|assign this agreement|transfer .{0,30}(agreement|rights))\b/i, "The other side can hand the agreement to a company you do not know.", 1],
  ["Your personal data", /\b(personal (data|information)|share .{0,40}(third part|affiliates))\b/i, "Look who gets your data and what for.", 1],
  ["A deposit", /\b(security deposit|advance payment|caution money)\b/i, "Check when you get it back, and what they may take from it.", 1],
];
const MISSING = [[/\b(terminat|cancel|end of (the|this) agreement|notice period)/i, "How to end it is not said."], [/\b(pay(able|ment|s)?|fee|rent|salary|price|invoice)\b/i, "Nothing about payment was found."], [/\b(within|by|on or before|due)\b.{0,40}\b(days?|date|month)/i, "No day by which something must be paid or done."], [/\b(signed|signature|sign here|witness)/i, "No place to sign was found."]];
const near = (s, re) => { const m = new RegExp(re.source, re.flags.replace("g", "")).exec(s); if (!m) return s.slice(0, 220); const a = Math.max(0, m.index - 100), b = Math.min(s.length, m.index + m[0].length + 130); return `${a ? "…" : ""}${s.slice(a, b).trim()}${b < s.length ? "…" : ""}`; };
const lines = (t) => { const l = sentences(t); return l.length ? l : t.split(/\n+/).map((s) => s.trim()).filter((s) => s.length > 8); };
/** pages: [text] → { dates, money, spans, risks, missing } each with its page */
export function checkTerms(pages) {
  const dates = [], money = [], risks = [], spans = [], put = (l, key, x) => { if (!l.some((y) => y.t.toLowerCase() === key.toLowerCase() && y.about === x.about)) l.push({ t: key, ...x }); };
  pages.forEach((t, i) => { const flat = t.replace(/\s+/g, " ");
    for (const [l, re] of [[dates, DATE], [money, MONEY], [spans, SPAN]]) for (const m of flat.matchAll(re)) { const a = flat.slice(Math.max(0, m.index - 60), m.index).split(/[.;:]\s/).at(-1).trimStart(), b = flat.slice(m.index + m[0].length, m.index + m[0].length + 40).split(/[.;]\s/)[0]; put(l, m[0].trim(), { n: i + 1, about: `${a.replace(/^\S*\s/, (x) => (a.length > 58 ? "" : x))}${m[0]}${b}`.trim() }); }
    for (const s of lines(t)) for (const [name, re, say, k] of RISKS) if (re.test(s) && !risks.some((r) => r.name === name && r.n === i + 1)) risks.push({ name, say, k, n: i + 1, line: near(s, re) }); });
  const all = pages.join(" "); return { dates: dates.slice(0, 60), money: money.slice(0, 60), spans: spans.slice(0, 40), risks: risks.sort((a, b) => b.k - a.k || a.n - b.n).slice(0, 60), missing: MISSING.filter(([re]) => !re.test(all)).map(([, s]) => s), legal: /\b(agreement|contract|party|parties|terms|lease|tenant|landlord|employee|employer|client|contractor)\b/i.test(all) };
}

const digits = (t) => { const m = /\d[\d,]*(?:\.\d+)?/.exec(t); return m ? Number(m[0].replace(/,/g, "")) : NaN; }, only = (t, re) => [...t.matchAll(re)].map((m) => m[0].trim()), NO = /\b(not|no|never|without|except|unless)\b/i, cut = (t, n = 150) => (t.length > n ? `${t.slice(0, n).replace(/\s\S*$/, "")}…` : t);
const about = (t) => RISKS.find(([, re]) => re.test(t));
/** One change of two files in simple words. x: { was, now, before, after } */
export function inWords({ was = "", now = "", before = "", after = "" }) {
  const near2 = `${before.split(" ").slice(-5).join(" ")} … ${after.split(" ").slice(0, 4).join(" ")}`.trim(), where = before || after ? ` (near “${cut(near2, 70)}”)` : "", all = `${before} ${was} ${now} ${after}`;
  if (was && now) {
    const ctxWas = `${before.split(" ").slice(-2).join(" ")} ${was} ${after.split(" ").slice(0, 3).join(" ")}`, ctxNow = `${before.split(" ").slice(-2).join(" ")} ${now} ${after.split(" ").slice(0, 3).join(" ")}`;
    for (const [re, what] of [[DATE, "date"], [MONEY, "amount"], [SPAN, "time"]]) { const a = only(ctxWas, re), b = only(ctxNow, re); if (a.length && b.length && a[0] !== b[0]) { const p = digits(a[0]), q = digits(b[0]), more = what !== "date" && p && q ? (q > p ? `, that is ${Math.round(((q - p) / p) * 100)}% more` : `, that is ${Math.round(((p - q) / p) * 100)}% less`) : ""; return { k: 2, t: `The ${what} changed from ${a[0]} to ${b[0]}${more}${where}.` }; } }
    if (NO.test(was) !== NO.test(now)) return { k: 2, t: `The meaning may have turned around: it said “${cut(was, 90)}”, now “${cut(now, 90)}”${where}.` };
    if (/\b(may|can)\b/i.test(was) && /\b(must|shall|will)\b/i.test(now)) return { k: 2, t: `Something you could choose is now a duty: “${cut(was, 90)}” became “${cut(now, 90)}”${where}.` };
    if (/\b(must|shall|will)\b/i.test(was) && /\b(may|can)\b/i.test(now)) return { k: 2, t: `A duty became a choice: “${cut(was, 90)}” became “${cut(now, 90)}”${where}.` };
    if (was.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase() === now.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase()) return { k: 0, t: `Only commas, spaces or capital letters changed: “${cut(now, 60)}”.` };
    const r = about(now) || about(was); return { k: r || now.length > 120 ? 1 : 0, t: `“${cut(was, 90)}” became “${cut(now, 110)}”${was.length < 40 ? where : ""}.${r ? ` ${r[0]}: ${r[2]}` : ""}` };
  }
  const r = about(now || was) || about(all.length < 400 ? all : ""), gone = !now, one = now || was, few = one.split(/\s+/).length < 5;
  if (few && NO.test(one)) return { k: 2, t: `The word “${one}” was ${gone ? "taken out" : "added"}${where}. That can turn the meaning around.` };
  return { k: r && !few ? 2 : few ? 0 : 1, t: `${gone ? "Taken out" : "New"}: “${cut(one)}”${few ? where : ""}.${r && !few ? ` ${gone ? "This was about" : r[0]}${gone ? ` “${r[0].toLowerCase()}”.` : `: ${r[2]}`}` : ""}` };
}
