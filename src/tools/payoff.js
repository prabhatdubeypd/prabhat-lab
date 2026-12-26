// Sums for loans, subscriptions and prices. No screen here, so they can be tested alone.
/** Pays loans month by month. list: [{ name, left, rate, min }]. way: "cost" (dearest interest first) or "small" (smallest loan first). */
export function payoff(list, extra, way) {
  const l = list.map((x, i) => ({ ...x, i, left: x.left })).filter((x) => x.left > 0), done = []; let int = 0, m = 0; const pot = l.reduce((a, x) => a + x.min, 0) + extra, line = [l.reduce((a, x) => a + x.left, 0)]; if (!l.length) return { months: 0, int: 0, done, line };
  const order = (a, b) => (way === "small" ? a.left - b.left || b.rate - a.rate : b.rate - a.rate || a.left - b.left);
  while (l.some((x) => x.left > 0.005) && m < 1200) { m++; const before = l.reduce((a, x) => a + x.left, 0); for (const x of l) if (x.left > 0) { const k = (x.left * x.rate) / 1200; int += k; x.left += k; } let have = pot; for (const x of l) { const p = Math.min(x.left, x.min, have); x.left -= p; have -= p; } for (const x of l.filter((y) => y.left > 0.005).sort(order)) { const p = Math.min(x.left, have); x.left -= p; have -= p; if (have <= 0) break; } for (const x of l) if (x.left <= 0.005 && !done.some((d) => d.i === x.i)) done.push({ i: x.i, name: x.name, m }); const now = l.reduce((a, x) => a + x.left, 0); line.push(now); if (now >= before) return { stuck: true, months: 0, int: 0, done: [], line: [] }; }
  return m >= 1200 ? { stuck: true, months: 0, int: 0, done: [], line: [] } : { months: m, int, done, line };
}
export const EVERY = { week: ["Every week", 52], month: ["Every month", 12], quarter: ["Every 3 months", 4], half: ["Every 6 months", 2], year: ["Every year", 1] };
export const yearly = (x) => x.n * (EVERY[x.every]?.[1] || 12);
/** The next day a subscription is paid, from any day it was paid before. day: "2026-01-31" */
export function nextPay(day, every, today) {
  if (!day || day >= today) return day; const [y, m, d] = day.split("-").map(Number), out = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; for (let i = 1; i < 4000; i++) { let t; if (every === "week") t = new Date(y, m - 1, d + 7 * i); else { const add = i * { month: 1, quarter: 3, half: 6, year: 12 }[every]; t = new Date(y, m - 1 + add, Math.min(d, new Date(y, m + add, 0).getDate())); } if (out(t) >= today) return out(t); } return day;
}
/** Bill words from a photo → { shop, total, day } */
export function readBill(text, daysOf) {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean), nums = (l) => [...l.replace(/(\d)\s([.,])\s?(\d{2})\b/g, "$1$2$3").matchAll(/(?<![\d/:-])(\d{1,3}(?:[, ]\d{2,3})+|\d+)([.,]\d{2})?(?![\d/:%-])/g)].map((m) => ({ v: Number(m[1].replace(/[, ]/g, "") + (m[2] ? `.${m[2].slice(1)}` : "")), cents: !!m[2] })).filter((x) => x.v > 0 && x.v < 1e7);
  const best = (re, not) => { for (let i = lines.length - 1; i >= 0; i--) { if (!re.test(lines[i]) || not?.test(lines[i])) continue; const n = nums(lines[i]).concat(/\d/.test(lines[i]) ? [] : nums(lines[i + 1] || "")); if (n.length) return n.at(-1).v; } return 0; };
  const total = best(/\b(grand total|total due|amount due|amount payable|balance due|net (payable|amount|total)|total amount|to pay|total paid)\b/i) || best(/\btota[l1]\b/i, /sub|tax|items|qty|saving|discount/i) || Math.max(0, ...lines.flatMap(nums).filter((x) => x.cents).map((x) => x.v));
  const raw = lines.flatMap((l) => l.match(/\b\d{4}[-/.]\d{1,2}[-/.]\d{1,2}\b|\b\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}\b|\b\d{1,2}[\s-][A-Za-z]{3,9}[\s,-]+\d{2,4}\b|\b[A-Za-z]{3,9}\.?\s\d{1,2},?\s\d{4}\b/g) || []), day = daysOf(raw).find(Boolean) || "";
  const shop = lines.slice(0, 6).find((l) => (l.match(/\p{L}/gu) || []).length > 3 && (l.match(/\p{L}/gu) || []).length > l.length * 0.55 && !/\b(receipt|invoice|tax|bill|welcome|tel|phone|date|gstin|street|road|thank)\b/i.test(l)) || lines.find((l) => /\p{L}{3}/u.test(l)) || ""; return { shop: shop.replace(/[^\p{L}\p{N}&'’. -]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60), total, day };
}
