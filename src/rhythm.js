// What somebody uses when, kept on this device only: the right tools stand first at the right time of the week.
import { get, put } from "./tools/data.js";
const part = (d) => Math.floor(d.getHours() / 6), fade = (l) => l.map((x) => (x > 40 ? x * 0.7 : x));
let last = "", at = 0;
/** One more visit to a tool. */
export function beat(id) {
  const now = new Date(), all = { ...get("rhythm", {}) }, r = all[id] || { h: [0, 0, 0, 0], w: [0, 0, 0, 0, 0, 0, 0], next: {} };
  all[id] = { ...r, h: fade(r.h.with(part(now), r.h[part(now)] + 1)), w: fade(r.w.with(now.getDay(), r.w[now.getDay()] + 1)) };
  if (last && last !== id && now - at < 900000) { const p = all[last] || { h: [0, 0, 0, 0], w: [0, 0, 0, 0, 0, 0, 0], next: {} }; all[last] = { ...p, next: Object.fromEntries(Object.entries({ ...p.next, [id]: (p.next?.[id] || 0) + 1 }).sort((a, b) => b[1] - a[1]).slice(0, 5)) }; }
  last = id; at = +now; put("rhythm", all);
}
/** How much a tool belongs to this moment. n: how often it was used at all. */
export const fitNow = (all, id, n, now = new Date()) => { const r = all[id]; return n + (r ? 2 * r.h[part(now)] + 2 * r.w[now.getDay()] : 0); };
/** Tools that usually came after this one. */
export const after = (id) => Object.entries(get("rhythm", {})[id]?.next || {}).filter(([, n]) => n > 1).map(([x]) => x);
/** A habit that is plain to see: the same tool on this weekday, at least three times. */
export function habit(all, now = new Date()) { const d = now.getDay(), l = Object.entries(all).filter(([, r]) => r.w[d] >= 3 && r.w[d] >= 0.5 * r.w.reduce((a, b) => a + b, 0)).sort((a, b) => b[1].w[d] - a[1].w[d]); return l[0]?.[0] || ""; }
