// Sorts money by what it was for, from the words beside it. Used for bank statements, bills and expenses. Everything stays on the device.
import { american } from "../region.js";

export const KINDS = [
  ["Food and groceries", /\b(grocer\w*|supermarket|market|walmart|aldi|lidl|tesco|kroger|whole ?foods|trader joe\w*|costco|safeway|bigbasket|blinkit|zepto|instamart|dmart|kirana|milk|dairy|bakery|fruit|vegetable\w*|bread|rice)\b/i],
  ["Eating out", /\b(restaurant|cafe|coffee|starbucks|mcdonald\w*|kfc|subway|domino\w*|pizza|burger|swiggy|zomato|uber ?eats|doordash|grubhub|deliveroo|dine|diner|bar|pub|tea|lunch|dinner|breakfast|bistro|grill)\b/i],
  ["Travel", /\b(uber|lyft|ola|taxi|cab|rapido|metro|train|rail(way)?|irctc|bus|flight|airline\w*|airways|indigo|delta|ryanair|easyjet|hotel|airbnb|booking\.?com|expedia|makemytrip|toll|fastag|parking)\b/i],
  ["Fuel and car", /\b(petrol|diesel|fuel|gas station|gasoline|shell|bp|exxon\w*|chevron|hpcl|iocl|bpcl|indian ?oil|car wash|garage|tyres?|tires?|mechanic)\b/i],
  ["Home and rent", /\b(rent|landlord|mortgage|maintenance|society|furniture|ikea|plumb\w*|electrician|repairs?|cleaning)\b/i],
  ["Bills", /\b(electric\w*|power|water|gas bill|internet|broadband|wifi|phone|mobile|recharge|airtel|jio|vodafone|verizon|at&t|t-?mobile|comcast|xfinity|utility|utilities|insurance|premium|lic)\b/i],
  ["Shopping", /\b(amazon|flipkart|myntra|ebay|etsy|target|best ?buy|apple store|clothes|clothing|shoes|zara|h&m|nike|adidas|mall|store|shop|electronics|croma)\b/i],
  ["Subscriptions", /\b(netflix|spotify|prime|hulu|disney\+?|hotstar|youtube|icloud|google one|adobe|canva|figma|notion|dropbox|microsoft|office 365|patreon|subscription|membership|gym|fitness)\b/i],
  ["Health", /\b(pharmacy|chemist|medicine|medical|hospital|clinic|doctor|dentist|dental|apollo|cvs|walgreens|lab test|health)\b/i],
  ["Study", /\b(school|college|university|tuition|course|udemy|coursera|books?|stationery|exam|fees?)\b/i],
  ["Work", /\b(hosting|domain|namecheap|godaddy|hostinger|aws|software|printer|ink|office supplies|coworking|freelancer|advert\w*|google ads|facebook ads|courier|fedex|ups|dhl|postage)\b/i],
  ["Cash", /\b(atm|cash ?(withdrawal|wdl)|cwdr|nwd|withdrawal at)\b/i],
  ["Loans and cards", /\b(emi|loan|credit card|card payment|interest|finance charge)\b/i],
  ["Bank fees", /\b(bank charge\w*|service charge|sms charge|annual fee|overdraft|penalty|gst on)\b/i],
  ["Sent to people", /\b(upi|zelle|venmo|cash ?app|paypal|transfer|neft|imps|rtgs|sent to|p2p)\b/i],
];
export const NAMES = [...KINDS.map(([n]) => n), "Other"];
export const kindOf = (t, rules = {}) => { const low = t.toLowerCase(); for (const [k, v] of Object.entries(rules)) if (low.includes(k)) return v; return KINDS.find(([, re]) => re.test(t))?.[0] || "Other"; };

const MON = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
/** All dates of a column together, because 03/04 alone could be both. → ["2027-04-03" or ""] */
export function daysOf(list, year = new Date().getFullYear()) {
  const p = list.map((t) => { const s = String(t || "").trim(); let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/.exec(s); if (m) return { y: +m[1], m: +m[2], d: +m[3] }; m = /^(\d{1,2})[-/.\s]+([a-z]{3})[a-z]*\.?(?:[-/.,\s]+(\d{4}|\d{2}))?\b/i.exec(s); if (m && MON.includes(m[2].toLowerCase())) return { y: +(m[3] || year), m: MON.indexOf(m[2].toLowerCase()) + 1, d: +m[1] }; m = /^([a-z]{3})[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?\b/i.exec(s); if (m && MON.includes(m[1].toLowerCase())) return { y: +(m[3] || year), m: MON.indexOf(m[1].toLowerCase()) + 1, d: +m[2] }; m = /^(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{4}|\d{2}))?(?![\d.,])/.exec(s); return m ? { a: +m[1], b: +m[2], y: +(m[3] || year) } : null; });
  const both = p.filter((x) => x?.a), dayFirst = both.some((x) => x.a > 12) || !(both.some((x) => x.b > 12) || american);
  return p.map((x) => { if (!x) return ""; const y = x.y < 100 ? 2000 + x.y : x.y, m = x.m ?? (dayFirst ? x.b : x.a), d = x.d ?? (dayFirst ? x.a : x.b); return m > 0 && m < 13 && d > 0 && d < 32 && y > 1950 && y < 2100 ? `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` : ""; });
}
/** "1,234.50 Dr" → { v: -1234.5, sign: true } */
export function amountOf(t) { const s = String(t ?? "").trim(), m = /^(\()?\s*([-−+])?\s*(?:₹|Rs\.?|INR|\$|€|£|USD|EUR|GBP)?\s*([-−])?\s*(\d[\d,]*(?:\.\d{1,2})?|\.\d{2})\s*(\))?\s*(cr|dr|credit|debit|[-−])?\.?$/i.exec(s); if (!m) return null; const n = Number(m[4].replace(/,/g, "")); if (!Number.isFinite(n) || (!/[.,]/.test(m[4]) && m[4].length > 8)) return null; const minus = m[1] || /[-−]/.test(m[2] || "") || m[3] || /^(dr|debit|[-−])/i.test(m[6] || ""), plus = m[2] === "+" || /^cr/i.test(m[6] || ""); return { v: minus ? -n : n, sign: !!(minus || plus) }; }
/** rows: [[cell words]] of a statement → [{ day, what, v }], v below zero is money that went out */
export function movesOf(rows) {
  const width = Math.max(0, ...rows.map((r) => r.length)), heads = {}, out = []; if (!width) return [];
  const isDay = (t) => !!daysOf([t])[0], role = (t) => { const s = t.toLowerCase(); return /\b(balance|bal)\b/.test(s) ? "bal" : /\b(debits?|withdraw\w*|paid out|money out|spent|dr|charges?)\b/.test(s) ? "out" : /\b(credits?|deposits?|paid in|money in|received|cr)\b/.test(s) ? "in" : /\b(amount|value)\b/.test(s) ? "amt" : ""; };
  let last = null;
  for (const r of rows) {
    const cells = Array.from({ length: width }, (_, i) => String(r[i] ?? "").trim()), di = cells.findIndex((t) => t && isDay(t)), found = cells.map(role), titled = found.filter(Boolean).length > 1 && di < 0;
    if (titled) { for (const k of Object.keys(heads)) delete heads[k]; found.forEach((x, i) => { if (x) heads[i] = x; }); continue; }
    const nums = cells.map((t, i) => [i, i === di || (t && isDay(t)) ? null : amountOf(t)]).filter(([, a]) => a), day = di >= 0 ? cells[di].match(/^\S+(\s[a-z]{3,9}\.?(\s\d{4})?|\s\d{1,2},?\s\d{4})?/i)[0] : "", words = cells.filter((t, i) => t && i !== di && !isDay(t) && !nums.some(([k]) => k === i) && /\p{L}{2}/u.test(t)).join(" ").replace(/\s+/g, " "), lead = di >= 0 ? cells[di].slice(day.length).trim() : "", what = `${lead} ${words}`.trim();
    if (di < 0 || !nums.length) { if (last && what && !nums.length && di < 0 && what.length < 120 && !/\b(page|statement|total|opening|closing|continued)\b/i.test(what)) last.what = `${last.what} ${what}`.slice(0, 160); continue; }
    if (/\b(opening|closing|brought forward|carried forward|b\/f|c\/f|starting|ending) ?(balance)?\b/i.test(what)) { const b = nums.at(-1)[1].v; if (/\b(opening|brought|b\/f|starting)/i.test(what)) last = { bal: b, skip: true, what: "" }; continue; }
    let v = null, bal = null; for (const [i, a] of nums) { const h = heads[i]; if (h === "bal") bal = a.v; else if (h === "out" && a.v) v = -Math.abs(a.v); else if (h === "in" && a.v) v = Math.abs(a.v); }
    if (v === null) { const free = nums.filter(([i]) => heads[i] !== "bal"), two = !Object.values(heads).includes("bal") && free.length > 1, pick = free[0]?.[1]; if (two) bal = free.at(-1)[1].v; if (!pick) continue; v = pick.v; if (!pick.sign) { if (bal !== null && last?.bal !== undefined && last?.bal !== null) { const d = Math.round((bal - last.bal) * 100) / 100; v = Math.abs(Math.abs(d) - Math.abs(v)) < 0.02 ? d : -Math.abs(v); } else v = /\b(salary|refund|deposit|credit|received|interest paid|cashback|from)\b/i.test(what) ? Math.abs(v) : -Math.abs(v); } }
    if (!v) continue; last = { day, what: what || "No words", v, bal }; out.push(last);
  }
  const d = daysOf(out.map((x) => x.day)); return out.map((x, i) => ({ id: i, day: d[i], what: x.what, v: x.v })).filter((x) => x.day);
}
/** What of a line stays the same the next time: the shop, without numbers and codes. */
export const payee = (t) => { const w = t.replace(/\b(upi|pos|neft|imps|ach|card|payment|purchase|debit|credit|to|from|ref|txn|no|dr|cr|by|the)\b/gi, " ").replace(/[^\p{L}&' ]+/gu, " ").split(/\s+/).filter((x) => x.length > 2); return w.slice(0, 2).join(" ").toLowerCase(); };
