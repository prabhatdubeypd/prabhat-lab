import { toolOf } from "./tools/list.js";
/** What happened from one day to another. */
export function sum({ uses, made, focus, todo }, from, to) {
  const n = {}, by = [0, 0, 0, 0, 0, 0, 0]; let days = 0, files = 0, bytes = 0, mins = 0, best = 0, bestDay = ""; const inside = (d) => d >= from && d <= to;
  for (const [d, l] of Object.entries(uses)) if (inside(d)) { days++; let k = 0; for (const [id, x] of Object.entries(l || {})) { n[id] = (n[id] || 0) + x; k += x; } by[new Date(`${d}T12:00`).getDay()] += k; }
  for (const [d, m] of Object.entries(made)) if (inside(d)) { files += m.n; bytes += m.b; if (m.n > best) { best = m.n; bestDay = d; } } for (const [d, m] of Object.entries(focus)) if (inside(d)) mins += m;
  return { days, files, bytes, mins, best, bestDay, done: todo.filter((x) => x.done && inside(x.done)).length, kinds: Object.keys(n).length, top: Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, k]) => [toolOf(id), k]).filter(([t]) => t), week: by.indexOf(Math.max(...by)) };
}
