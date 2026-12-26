// All habits of the last year on one picture.
import { canvas } from "../tools/use.js";
import { full, nice, plus, streak, today, weekOf } from "./dates.js";

export function yearPicture(all) {
  const list = all.filter((h) => Object.keys(h.done).length).slice(0, 12), end = today(), start = plus(weekOf(end), -7 * 52), S = 24, W = 60 * 2 + 53 * S, one = 7 * S + 104, H = 200 + list.length * one, c = canvas(W, H), g = c.getContext("2d"), f = (w, s) => { g.font = `${w} ${s}px "Inter Variable", sans-serif`; };
  g.fillStyle = "#fbfcf6"; g.fillRect(0, 0, W, H); g.fillStyle = "#171b12"; f(750, 54); g.fillText("My year", 60, 96); f(500, 26); g.fillStyle = "#5c6550"; g.fillText(`${nice(start)} to ${nice(end)}`, 60, 138);
  list.forEach((h, n) => { const y = 190 + n * one; g.textAlign = "left"; g.fillStyle = "#171b12"; f(650, 30); g.fillText(`${h.e} ${h.name}`, 60, y + 24, W * 0.6); const s = streak(h), days = Object.keys(h.done).filter((d) => d >= start && full(h, d)).length; g.textAlign = "right"; f(500, 25); g.fillStyle = "#5c6550"; g.fillText(`${days} ${days === 1 ? "day" : "days"}, best row ${s.best}`, W - 60, y + 24); g.textAlign = "left";
    for (let w = 0; w < 53; w++) for (let d = 0; d < 7; d++) { const k = plus(start, w * 7 + d); if (k > end) continue; const v = h.done[k] || 0; g.globalAlpha = v ? 0.35 + 0.65 * Math.min(1, v / h.goal) : 1; g.fillStyle = v ? h.c : "#e7eadc"; g.beginPath(); g.roundRect(60 + w * S, y + 42 + d * S, S - 4, S - 4, 5); g.fill(); } g.globalAlpha = 1; });
  return c;
}
