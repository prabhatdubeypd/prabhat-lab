// A recorded talk as notes: the short version first, then the parts, then what somebody has to do.
import { shorten } from "./short.js";
import { talkNotes } from "./topics.js";
import { when } from "./when.js";
import { dayOf, uid } from "./data.js";

const DO = /\b(need to|needs to|have to|has to|must|should|let'?s|remember to|don'?t forget|make sure|action item|to ?do|follow up|(?:i|we|you|he|she|they|[A-Z]\w+)(?:'ll| will| can| is going to| are going to)|can you|could you|please|by (?:today|tomorrow|tonight|monday|tuesday|wednesday|thursday|friday|saturday|sunday|next week|the end of))\b/i, ACT = /\b(send|call|email|write|make|finish|check|buy|book|pay|prepare|fix|ask|review|share|update|plan|meet|bring|design|order|clean|read|test|publish|post|sign|talk|look|deliver|draft|create|add|move|change|find|schedule|print|submit|study|learn|build)\b/i;
/** The sentences that ask somebody to do something */
export const todos = (list) => [...new Set(list.map((x) => x.text.trim()).join(" ").split(/(?<=[.!?।])\s+/).map((t) => t.trim()).filter((t) => t.length > 8 && t.length < 220 && DO.test(t) && ACT.test(t)))].slice(0, 20);
export function meetingNotes(list, stamp) {
  const all = list.map((x) => x.text.trim()).join(" "), parts = talkNotes(list, stamp).split(/\n\n# To do\n/)[0], short = all.split(/\s+/).length > 90 ? shorten(all, 4).map((x) => `- ${x}`).join("\n") : "", jobs = todos(list);
  return [short && `# In short\n${short}`, jobs.length && `# To do\n${jobs.map((t) => `[ ] ${t}`).join("\n")}`, parts].filter(Boolean).join("\n\n");
}
/** The lines with [ ] as things for the to-do list, with the day that was said */
export const tasksIn = (text) => text.split("\n").filter((l) => /^\s*\[ \]\s+\S/.test(l)).map((l) => { const t = l.replace(/^\s*\[ \]\s+/, "").trim(), d = when(t.replace(/[.,!?]+(?=\s|$)/g, "").replace(/\bbefore (?=(?:mon|tues|wednes|thurs|fri|satur|sun)day)/i, "by ")); return { id: uid(), text: t.replace(/[.!]$/, "").slice(0, 200), day: d.day || dayOf(), done: "", ...(d.time && d.day && { time: d.time }), list: "Meeting" }; });
