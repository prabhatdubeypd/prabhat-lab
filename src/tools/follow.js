// The script follows the voice: the browser hears words, and this finds where they are in the script.
import { useEffect, useRef } from "react";
import { again, why } from "../pipai/ears.js";
const Ear = window.SpeechRecognition || window.webkitSpeechRecognition;
/* A phone gives its microphone to one listener only: hearing words while recording could leave the video without sound. */
export const canFollow = !!Ear, mayRecordToo = canFollow && !/Android|iPhone|iPad/i.test(navigator.userAgent);
export const bare = (t) => t.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "").match(/[\p{L}\p{M}\p{N}]+/gu) || [];
/** Every word of the script with its line and its place in that line. */
export const index = (list) => list.flatMap((x, i) => { if (x.cue) return []; const w = bare(x.text); return w.map((word, k) => ({ word, i, p: (k + 1) / w.length })); });
const like = (a, b) => a === b || (a.length > 4 && b.length > 4 && (a.startsWith(b.slice(0, -2)) || b.startsWith(a.slice(0, -2))));
/** Where the voice is now. at: the last known place. A far jump needs more words that fit. → the new place, or at */
export function place(all, heard, at) {
  const last = heard.slice(-6); if (!last.length) return at; let best = at, top = 0;
  for (let j = Math.max(0, at - 12); j < Math.min(all.length, at + 45); j++) {
    let n = 0, k = j; for (let q = last.length - 1; q >= 0 && k >= 0; q--) { if (like(all[k].word, last[q])) { n++; k--; } else if (k > 0 && like(all[k - 1].word, last[q])) { n += 0.7; k -= 2; } else if (q === last.length - 1) break; }
    const far = Math.abs(j - at), need = far < 6 ? 1 : far < 16 ? 2 : 3; if (n >= need) { const s = n - far * 0.02; if (s > top) { top = s; best = j; } }
  }
  return best;
}
/** Listens while on. to(line, part) moves the script; pace(words a minute) says how fast somebody speaks. */
export function useFollow({ on, list, lang, start, to, pace, bad, redo }) {
  const say = useRef({}); useEffect(() => { say.current = { to, pace, bad, start, redo }; });
  useEffect(() => {
    if (!on || !Ear || !list.length) return; const all = index(list), i0 = say.current.start?.() || 0; let at = Math.max(0, all.findIndex((w) => w.i >= i0) - 1), over = false, said = 0, ear = null, t0 = 0, n0 = at, slow = 0, tries = 0;
    const go = () => {
      if (over) return; said = 0; ear = new Ear(); ear.lang = lang; ear.continuous = true; ear.interimResults = true;
      ear.onresult = (r) => { tries = 0; const heard = r.results[r.results.length - 1], lastWord = bare(heard[0].transcript).at(-1); if (/^(again|repeat|फिर|दोबारा)$/.test(lastWord || "") && said !== r.results.length && !all.slice(at, at + 4).some((w) => w.word === lastWord)) { said = r.results.length; at = Math.max(0, all.findIndex((w) => w.i === all[at].i) - 1); say.current.redo?.(); return; } if (said === r.results.length) return; const words = bare([...r.results].slice(-3).map((x) => x[0].transcript).join(" ")), next = place(all, words, at), now = performance.now(); if (next !== at) { if (!t0) { t0 = now; n0 = at; } at = next; say.current.to(all[at].i, all[at].p); if (now - t0 > 6000) { say.current.pace?.(Math.round(((at - n0) / (now - t0)) * 60000)); t0 = now; n0 = at; } } };
      ear.onerror = (e) => { if (e.error === "no-speech" || e.error === "aborted") return; if (again(e.error, tries)) { tries++; return; } over = true; say.current.bad?.(e.error === "not-allowed" ? "The microphone is not allowed." : e.error === "network" ? why("network") : "Your voice cannot be followed here."); };
      ear.onend = () => { if (!over) slow = setTimeout(go, 250 + tries * 700); }; try { ear.start(); } catch { slow = setTimeout(go, 600); }
    };
    go(); return () => { over = true; clearTimeout(slow); ear?.abort(); };
  }, [on, list, lang]);
}
/** What makes people stay or leave, checked by simple rules. → [[good, what]] */
export function checkScript(list) {
  const say = list.filter((x) => !x.cue).map((x) => x.text); if (!say.length) return []; const first = say[0], end = say.slice(-2).join(" "), n = (t) => t.split(/\s+/).length, long = say.filter((x) => n(x) > 22), out = [];
  const dull = /^(hi|hello|hey|namaste|good (morning|evening)|welcome|what'?s up|in this video|today (i|we)|my name is|i am|i'?m)\b/i.test(first), hook = /\?|\d|\b(you|your|stop|never|why|how|secret|mistake|free|nobody|everyone|before|imagine)\b/i.test(first);
  out.push(dull ? [false, "The first line is a greeting. Start with the most interesting thing, then say who you are."] : hook ? [true, "The first line speaks to people or makes them curious."] : [false, "Make the first line a question, a number or a promise to “you”."]);
  out.push(n(first) > 14 ? [false, `The first line has ${n(first)} words. Under 12 is easier to catch.`] : [true, "The first line is short."]);
  out.push(/\b(follow|comment|save|share|subscribe|link|try|tell me|message|dm|visit|buy|book|download|like|write to|sign up|join|see you)\b/i.test(end) ? [true, "The ending says what to do next."] : [false, "End with one thing to do: follow, comment, save or visit."]);
  out.push(long.length ? [false, `${long.length} long ${long.length > 1 ? "sentences" : "sentence"}. Cut it in two: “${long[0].slice(0, 46)}…”`] : [true, "No sentence is too long to say in one breath."]); return out;
}
