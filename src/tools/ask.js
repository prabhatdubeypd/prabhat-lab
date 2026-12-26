// The Ask box. It sends nothing anywhere: it knows the clock, sums, units, dates and your own lists.
import { ENGLISH } from "../region.js";
import { MAIL } from "../help.js";
import { between, dayOf, get, nice, plus, put, uid } from "./data.js";
import { convert, UNIT_WORDS } from "./units.js";
import { when } from "./when.js";
import { findTools, toolOf } from "./list.js";

/** Sums without eval: + - * / ^ % and brackets. */
export function sum(text) {
  const s = text.replace(/,/g, "").replace(/×|x(?=\s*\d)/gi, "*").replace(/÷/g, "/").replace(/\s+/g, "");
  let i = 0;
  const atom = () => {
    if (s[i] === "-") { i++; return -atom(); }
    if (s[i] === "+") { i++; return atom(); }
    if (s[i] === "√") { i++; return Math.sqrt(atom()); }
    let v;
    if (s[i] === "(") { i++; v = add(); if (s[i++] !== ")") throw 0; }
    else { const m = s.slice(i).match(/^\d*\.?\d+/); if (!m) throw 0; i += m[0].length; v = Number(m[0]); }
    while (s[i] === "%" && !/[\d(]/.test(s[i + 1] || "")) { i++; v /= 100; }
    if (s[i] === "^") { i++; v **= atom(); }
    return v;
  };
  const mul = () => { let v = atom(); while (/[*/%]/.test(s[i] || "")) { const o = s[i++], b = atom(); v = o === "*" ? v * b : o === "/" ? v / b : v % b; } return v; };
  const add = () => { let v = mul(); while (/[+-]/.test(s[i] || "")) { const o = s[i++], at = i, b = mul(); v += (o === "+" ? 1 : -1) * (/^\d*\.?\d+%$/.test(s.slice(at, i)) ? v * b : b); } return v; };
  try { const v = add(); return i === s.length && Number.isFinite(v) ? v : null; } catch { return null; }
}
const show = (n) => (Math.abs(n) >= 1e15 || (n && Math.abs(n) < 1e-6) ? n.toExponential(4) : Number(n.toFixed(6)).toLocaleString(ENGLISH, { maximumFractionDigits: 6 }));

const ZONES = { london: "Europe/London", "new york": "America/New_York", dubai: "Asia/Dubai", tokyo: "Asia/Tokyo", sydney: "Australia/Sydney", singapore: "Asia/Singapore", paris: "Europe/Paris", berlin: "Europe/Berlin", toronto: "America/Toronto", "los angeles": "America/Los_Angeles", california: "America/Los_Angeles", chicago: "America/Chicago", moscow: "Europe/Moscow", beijing: "Asia/Shanghai", china: "Asia/Shanghai", japan: "Asia/Tokyo", uk: "Europe/London", usa: "America/New_York", canada: "America/Toronto", australia: "Australia/Sydney", germany: "Europe/Berlin", france: "Europe/Paris", nepal: "Asia/Kathmandu", kathmandu: "Asia/Kathmandu", dhaka: "Asia/Dhaka", bangladesh: "Asia/Dhaka", india: "Asia/Kolkata", delhi: "Asia/Kolkata", mumbai: "Asia/Kolkata", vietnam: "Asia/Ho_Chi_Minh", bangkok: "Asia/Bangkok", thailand: "Asia/Bangkok", bali: "Asia/Makassar", qatar: "Asia/Qatar", riyadh: "Asia/Riyadh", karachi: "Asia/Karachi", colombo: "Asia/Colombo", seoul: "Asia/Seoul", korea: "Asia/Seoul" };
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/** "25 dec", "dec 25 2027", "2027-01-05", "5/1/2027" (day first), "tomorrow", "friday" */
export function dateIn(text) {
  const t = text.toLowerCase(), today = dayOf();
  if (/\btoday\b/.test(t)) return today;
  if (/\bday after tomorrow\b/.test(t)) return plus(today, 2);
  if (/\btomorrow\b/.test(t)) return plus(today, 1);
  if (/\byesterday\b/.test(t)) return plus(today, -1);
  if (/\bnew year/.test(t)) return `${Number(today.slice(0, 4)) + 1}-01-01`;
  if (/\bchristmas\b/.test(t)) return next(12, 25, today);
  let m = t.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/); if (m) return real(+m[1], +m[2], +m[3]);
  m = t.match(/\b(\d{1,2})[/.](\d{1,2})[/.](\d{4})\b/); if (m) return real(+m[3], +m[2], +m[1]);
  const mon = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*";
  m = t.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${mon}\\.?(?:,?\\s+(\\d{4}))?`)); let d, k, y;
  if (m) [, d, k, y] = m; else { m = t.match(new RegExp(`\\b${mon}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?\\b`)); if (m) [, k, d, y] = m; }
  if (m) { const mm = MONTHS.indexOf(k) + 1; return y ? real(+y, mm, +d) : next(mm, +d, today); }
  m = t.match(/\bin (\d{1,4}) (day|week)s?\b/); if (m) return plus(today, m[1] * (m[2] === "week" ? 7 : 1));
  m = t.match(/\b(sun|mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?)(?:day)?\b/);
  if (m) { const want = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"].indexOf(m[1].slice(0, 3)), now = new Date().getDay(); return plus(today, (want - now + 7) % 7 || 7); }
  return null;
}
const real = (y, m, d) => { const x = new Date(y, m - 1, d); return x.getMonth() === m - 1 && x.getDate() === d ? dayOf(x) : null; };
const next = (m, d, today) => { const y = Number(today.slice(0, 4)), a = real(y, m, d); return a && a >= today ? a : real(y + 1, m, d); };
const many = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

/** → { say, go?: tool id, name?: new name }. sure: only what is certain, or null */
export function answer(q, sure) {
  const t = q.trim().toLowerCase().replace(/[?!.]+$/, ""), now = new Date(), today = dayOf();
  if (!t) return null;
  const go = (id, words) => ({ say: words, go: id });
  let m;
  if ((m = q.trim().match(/^(?:call me|my name is|i am called)\s+(.{1,40}?)[.!]*$/i))) return { say: `Nice to meet you, ${m[1]}.`, name: m[1] };
  if (/^(hi+|hey+|hello|namaste|hlo|yo)\b/.test(t) && t.length < 20) return { say: "Hello. Ask me a sum, a date, a unit, the time somewhere, or what is on your list." };
  if (/^(thanks|thank you|thx|shukriya|dhanyavaad)/.test(t)) return { say: "Any time." };
  if (/\b(report|support|contact|complain|complaint|bug|feedback|not working|broken)\b/.test(t) && t.length < 60 && !/^(add|remind|todo)/.test(t)) return { say: `Write to ${MAIL}. Report a problem on the Me page starts the email for you.` };
  if (/^(what can you do|help( me)?$|who are you|how do you work)/.test(t) && t.length < 40) return { say: "I know the clock, sums, units, dates and your own lists, and I can find any tool. Nothing you type leaves this device. Try “18% of 4500”, “5 feet in cm” or “add task call Ravi tomorrow”." };
  if ((m = q.trim().match(/^(?:add (?:a )?(?:task|todo|to-do)|remind me to|todo:?)\s+(.+)$/i))) {
    const w = when(m[1], today), day = w.day || dateIn(m[1]) || today; const text = w.day || w.time || w.again ? w.text : m[1].replace(/\s*\b(?:on\s+)?(today|tomorrow|day after tomorrow|(?:sun|mon|tues|wednes|thurs|fri|satur)day|in \d+ (?:day|week)s?|\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:\s+\d{4})?)\s*$/i, "").trim() || m[1];
    put("todo", [...get("todo", []), { id: uid(), text: text.slice(0, 200), day, done: "", ...(w.time && { time: w.time }), ...(w.again && { again: w.again }) }]); return go("todo", `Added “${text.slice(0, 80)}” for ${day === today ? "today" : nice(day, { weekday: "long", day: "numeric", month: "short" })}${w.time ? ` at ${w.time}` : ""}.`);
  }
  if ((m = q.trim().match(/^(?:add (?:a )?note|note:?|write down)\s+(.+)$/i))) { put("notes", [{ id: uid(), text: m[1], at: Date.now(), pin: false }, ...get("notes", [])]); return go("notes", "Saved to your notes."); }
  if (/\b(my|any|what).*(tasks?|to-?dos?|plan|today'?s list)\b|what.*(do|have) (i|today)|due today/.test(t)) {
    const l = get("todo", []).filter((x) => !x.done && x.day && x.day <= today); return go("todo", l.length ? `${many(l.length, "thing")} to do: ${l.slice(0, 4).map((x) => x.text).join(", ")}${l.length > 4 ? " and more" : ""}.` : "Nothing is due today.");
  }
  if (/\bexams?\b/.test(t) && !/plan|make|tool/.test(t)) { const l = get("exams", []).filter((x) => x.day >= today).sort((a, b) => a.day.localeCompare(b.day)); return go("exams", l.length ? `${l[0].name} is ${between(today, l[0].day) ? `in ${many(between(today, l[0].day), "day")}` : "today"}, ${nice(l[0].day)}.` : "No exams are saved yet. Add one and I will count down."); }
  if (/\battendance\b/.test(t)) { const l = get("attendance", []).filter((x) => x.held > 0); return go("attendance", l.length ? l.slice(0, 5).map((x) => `${x.name} ${((x.went / x.held) * 100).toFixed(0)}%`).join(", ") : "No subjects are saved yet."); }
  if (/\b(time|clock|baje)\b/.test(t) && !/timer|zone|table|stamp|convert|track/.test(t)) {
    const z = Object.keys(ZONES).sort((a, b) => b.length - a.length).find((c) => new RegExp(`\\b${c}\\b`).test(t));
    if (z) return go("time", `It is ${now.toLocaleTimeString(ENGLISH, { hour: "numeric", minute: "2-digit", timeZone: ZONES[z] })} on ${now.toLocaleDateString(ENGLISH, { weekday: "long", timeZone: ZONES[z] })} in ${z.length < 4 ? z.toUpperCase() : z.replace(/\b\w/g, (c) => c.toUpperCase())}.`);
    if (/\bin [a-z]/.test(t)) return go("time", "I do not know that place. The time converter has every time zone.");
    return { say: `It is ${now.toLocaleTimeString(ENGLISH, { hour: "numeric", minute: "2-digit" })}.` };
  }
  if (/how old|(?:born|birthday|dob).*\d/.test(t)) { const y = t.match(/\b(19|20)\d\d\b/), d = dateIn(t); if (y && d && d <= today) { let a = Number(today.slice(0, 4)) - Number(d.slice(0, 4)); if (today.slice(5) < d.slice(5)) a--; return { say: `${a} years old, which is ${between(d, today).toLocaleString(ENGLISH)} days.` }; } }
  if (/how (many|long).*(day|week)|days? (until|till|to|since|left)|when is|what day|which day|what.*date|today'?s date|^date$|^day$|week ?number/.test(t)) {
    const d = dateIn(t) || (/date|day/.test(t) && !/until|till|since|left|between/.test(t) ? today : null);
    if (d) { const n = between(today, d); return { say: n === 0 ? `Today is ${nice(today, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}.` : `${nice(d, { weekday: "long", day: "numeric", month: "long", year: "numeric" })} ${n > 0 ? `is in ${many(n, "day")}` : `was ${many(-n, "day")} ago`}.` }; }
  }
  if ((m = t.replace(/^(what is|what's|calculate|convert|how much is)\s+/, "").match(/^(-?[\d.,]+)\s*([a-z°²³/ ]+?)\s+(?:in|to|into|as)\s+([a-z°²³/ ]+)$/))) {
    const a = UNIT_WORDS[m[2].trim()], b = UNIT_WORDS[m[3].trim()], n = Number(m[1].replace(/,/g, "")); const r = a && b && convert(n, a, b);
    if (r !== null && r !== undefined && r !== false) return go("units", `${show(n)} ${m[2].trim()} is ${show(r)} ${m[3].trim()}.`);
    if (/rupee|inr|dollar|usd|euro|pound/.test(t) && !a) return { say: "Money rates change all day and need the internet, so I do not guess them." };
  }
  if ((m = t.match(/([\d.,]+)\s*(?:%|percent)\s*(?:of)\s*([\d.,]+)/))) { const v = (Number(m[1].replace(/,/g, "")) / 100) * Number(m[2].replace(/,/g, "")); if (Number.isFinite(v)) return { say: `${m[1]}% of ${m[2]} is ${show(v)}.` }; }
  const maths = t.replace(/^(what is|what's|calculate|how much is|solve)\s+/, "").replace(/\bplus\b/g, "+").replace(/\bminus\b/g, "-").replace(/\b(times|into|multiplied by)\b/g, "*").replace(/\bdivided by\b/g, "/").replace(/=$/, "");
  if (/\d/.test(maths) && /^[\d\s.,+\-*/x×÷^%()√]+$/i.test(maths) && /[+\-*/x×÷^%√]/i.test(maths)) { const v = sum(maths); if (v !== null) return { say: `That is ${show(v)}.` }; }
  if (/weather|rain|temperature (today|outside|in )|news|score|cricket|price of|stock/.test(t)) return { say: "That needs the internet and a live service. I only know what is on this device." };
  if (/\bjoke\b/.test(t)) return { say: ["Why did the PDF go to therapy? Too many attachments.", "I told my computer I needed a break. It said: no problem, I will go to sleep.", "There are 10 kinds of people: those who read binary and those who do not."][now.getSeconds() % 3] };
  if (sure) return null;
  const words = t.replace(/\b(how (do|can|to)|i|want|need|to|a|an|the|my|me|please|can|you|open|show|make|start|find|tool|for|with|of|some|is|there|do|mujhe|chahiye|karna|hai)\b/g, " ").trim(), found = words && findTools(words);
  if (found?.length) return go(found[0].id, found.length === 1 ? `${found[0].name} does that.` : `Try ${found.slice(0, 3).map((x) => x.name).join(", ")}.`);
  return { say: "I do not know that one. I can do sums, units, dates, times and your lists, or find a tool for you." };
}

export function greeting(now, name) {
  const h = now.getHours(), hi = h < 5 ? "Still up" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : h < 21 ? "Good evening" : "Good night";
  return `${hi}, ${name}`;
}
/** One useful line about today, from what is saved here. */
export function today(now) {
  const day = dayOf(now), todo = get("todo", []).filter((x) => !x.done && x.day), late = todo.filter((x) => x.day < day).length, due = todo.filter((x) => x.day === day).length;
  const exam = get("exams", []).filter((x) => x.day >= day).sort((a, b) => a.day.localeCompare(b.day))[0], posts = get("posts", []).filter((x) => x.day === day && !x.done).length;
  const out = [];
  if (exam && between(day, exam.day) <= 30) out.push(between(day, exam.day) ? `${exam.name} is in ${many(between(day, exam.day), "day")}.` : `${exam.name} is today. All the best.`);
  if (late) out.push(`${many(late, "task")} from earlier ${late === 1 ? "is" : "are"} waiting.`);
  if (due) out.push(`${many(due, "thing")} to do today.`);
  if (posts) out.push(`${many(posts, "post")} planned for today.`);
  if (!out.length) { const h = now.getHours(); out.push(h < 5 ? "Finish the small thing, then sleep." : h < 12 ? "A clear day so far. What is first?" : h < 17 ? "Nothing is waiting for you." : h < 21 ? "Nothing left on your list." : "Your list is clear for tonight."); }
  return out.slice(0, 2).join(" ");
}
export const toolName = (id) => toolOf(id)?.name;
