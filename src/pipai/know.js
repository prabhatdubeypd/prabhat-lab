// What Pip knows without any AI: every tool with its steps and questions, and the guides. It finds the piece that fits the question.
import { ABOUT } from "../about/words.js";
import { GUIDES } from "../guides.js";
import { also, findTools, SAY, TOOLS, toolOf } from "../tools/list.js";

const SMALL = new Set("a an the to my me i is it its of for in on at and or with do does did can could how what why when where which who this that be are was you your want need please help tell show get make made from into under over below less than more much many kb mb gb size one two this here use tool tools put add should which best why really please lab pip free app as if will would should have has there any some so not dont don use using way".split(" "));
const stem = (w) => (w.length > 4 ? w.replace(/(ing|ed|es|s|er)$/, "") : w), cut = (s) => s.toLowerCase().replace(/[’']/g, "").split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
const keys = (s) => [...new Set(cut(s).filter((w) => !SMALL.has(w) && !/^\d/.test(w)).flatMap((w) => (SAY[w] && SAY[w] !== w ? [stem(w), stem(SAY[w])] : [stem(w)])))];
const DOCS = [
  ...TOOLS.flatMap((t) => { const a = ABOUT[t.id]; if (!a) return []; return [{ tool: t.id, q: `${t.name} ${a.title} ${t.id.replace(/-/g, " ")}`, more: `${t.words} ${a.what} ${also.get(t.id) || ""}`, say: a.what, steps: a.steps }, ...a.asked.map(([q, r]) => ({ tool: t.id, q, more: `${t.name} ${r}`, say: r, asked: q }))]; }),
  ...GUIDES.map(([id, title, tool, line, steps, note]) => ({ tool, guide: id, q: title, more: `${line} ${steps.join(" ")}`, say: line, steps, note })),
  ...[
    ["Is it safe private secure upload my files data where go", "Your files are opened and changed on your own device. They are never uploaded, and there is no account."],
    ["Is Pip Lab free cost price pay watermark limit account sign up", "Every tool is free, with no account, no watermark and no limit on how often you use it."],
    ["Does it work offline without internet", "Yes. Open Me, then “Use without internet”, and keep the parts you like. Then the tools open without a connection.", "#/offline"],
    ["Backup move save my data to another phone computer device lost", "Open Me, then “Backup and saved data”. You can download one file with everything you saved, or send it to your other device.", "#/me"],
    ["Install Pip Lab app phone computer home screen android", "Open Me and press Install. On Android there is also an app that opens files from WhatsApp and Gmail.", "#/me"],
    ["Change language hindi bengali tamil", "Open Me, then Language. There are ten languages.", "#/me"], ["Dark mode colors night theme", "Open Me and switch on “Dark colors”.", "#/me"],
    ["Update new version old outdated what is new", "Pip Lab updates by itself. When a newer version is out while a page is open, a small note at the top offers it.", "#/new"],
  ].map(([q, say, to]) => ({ q, more: "", say, to, whole: true })),
].map((d) => ({ ...d, a: new Set(keys(d.q)), b: new Set(keys(d.more)), own: d.steps && !d.guide ? keys(d.tool.replace(/-/g, " ")) : [], said: d.tool?.replace(/-/g, " ") }));
const often = new Map(); for (const d of DOCS) for (const w of new Set([...d.a, ...d.b])) often.set(w, (often.get(w) || 0) + 1); const rare = (w) => Math.log(1 + DOCS.length / (often.get(w) || 3));

/** The best pieces for a question, each with how sure it is (0..1). here: the tool that is open now. */
export function find(q, here) {
  const ask = keys(q), low = q.toLowerCase(); if (!ask.length) return []; const all = ask.reduce((s, w) => s + rare(w), 0), how = /\b(how|kaise|steps?)\b/i.test(q);
  return DOCS.map((d) => { const hit = ask.reduce((s, w) => s + (d.a.has(w) ? rare(w) : d.b.has(w) ? rare(w) * 0.55 : 0), 0) / all; return { ...d, sure: hit * (d.tool && d.tool === here ? 1.3 : 1) + (hit && how && d.steps ? 0.06 : 0) - d.a.size * 0.004 + (d.own.length ? (d.own.filter((w) => ask.includes(w)).length / d.own.length) * 0.05 + (d.own.length > 1 && low.includes(d.said) ? 0.05 : 0) : 0) * (hit > 0.3) }; }).filter((d) => d.sure > 0.3).sort((x, y) => y.sure - x.sure).slice(0, 6);
}
/** A sure answer in the words of Pip Lab itself, or null. */
export function known(q, here) {
  const about = /\b(safe|private|privacy|secure|security|leak|steal|trust|uploaded?|see my)\b/i.test(q) && !/password|protect|lock|\bhow\b/i.test(q) ? DOCS.find((d) => d.whole) : /\b(under|below|less than|smaller than|max(imum)?)\s*\d+\s*[km]b\b|\b\d+\s*[km]b\b/i.test(q) && !/\bpdf|video\b/i.test(q) ? DOCS.find((d) => d.tool === "exact-size" && d.steps) : /\d+\s*[km]b\b/i.test(q) && /\bpdf\b/i.test(q) ? DOCS.find((d) => d.tool === "compress-pdf" && d.steps) : null;
  const l = find(q, here), a = about || l[0]; if (!a || (!about && a.sure < 0.56)) return null; if (a.whole) return { say: a.say, tools: [], to: a.to }; const tools = [...new Set([a.tool, ...l.filter((x) => x.sure > a.sure * 0.88).map((x) => x.tool), ...findTools(q).slice(0, 1).map((t) => t.id)])].filter(Boolean).slice(0, 3);
  return { say: a.say, steps: a.steps, note: a.note, tools, to: a.to };
}
/** Facts for the AI, so it speaks about real tools and does not invent any. */
export function facts(q, here) {
  const t = here && toolOf(here), a = t && ABOUT[here], l = find(q, here).slice(0, 4);
  return [t && a && `The person has this tool open: ${t.name}. ${a.what} Steps: ${a.steps.join(" ")}`, ...l.map((d) => `${d.tool ? `${toolOf(d.tool).name}: ` : ""}${d.say}${d.steps ? ` Steps: ${d.steps.join(" ")}` : ""}`)].filter(Boolean).join("\n");
}
export const questions = (id) => ABOUT[id]?.asked.map((x) => x[0]) || [];
