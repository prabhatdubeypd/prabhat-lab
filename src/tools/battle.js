import { between, plus } from "./data.js";
/** 1 weak, 2 so-so, 3 strong. A topic with the same name in the mock tests decides, else 2. */
export const levelOf = (name, topics = {}) => { const k = Object.keys(topics || {}).find((x) => x.toLowerCase() === name.trim().toLowerCase()), [g, n] = k ? topics[k] : [0, 0]; return !n ? 2 : g / n < 0.5 ? 1 : g / n < 0.75 ? 2 : 3; };
const TIME = { 1: 3, 2: 2, 3: 1 };
/** Every day until the exams: { day: [{ t, w, exam }] }. Weak topics first and longest, then once more near the end. The last day is for everything. */
export function battle(exams, today, lv) {
  const plan = {};
  for (const x of exams) {
    const open = x.topics.filter((t) => !t.done), left = between(today, x.day), days = Math.max(1, left - 1), sorted = open.map((t) => ({ ...t, lv: lv(t) })).sort((a, b) => a.lv - b.lv), again = days > 2 ? sorted.filter((t) => t.lv === 1).map((t) => ({ ...t, id: `a${t.id}`, t: `${t.t} again`, w: 1.5 })) : [], items = [...sorted.map((t) => ({ ...t, w: TIME[t.lv] })), ...again], sum = items.reduce((n, t) => n + t.w, 0), per = sum / days; let at = 0;
    for (const t of items) { for (let d = Math.floor(at / per + 1e-9); d < days && d * per < at + t.w - 1e-9; d++) { const w = Math.min(at + t.w, (d + 1) * per) - Math.max(at, d * per); if (w > Math.min(0.12 * per, 0.2 * t.w)) (plan[plus(today, d)] ??= []).push({ ...t, w, exam: x }); } at += t.w; }
    if (left > 1) (plan[plus(x.day, -1)] ??= []).push({ id: `r${x.id}`, t: "Go over everything", w: per || 1, exam: x });
  }
  return plan;
}
export const minutes = (l, t, hours) => Math.max(5, Math.round((hours * 60 * t.w) / l.reduce((n, x) => n + x.w, 0) / 5) * 5);
