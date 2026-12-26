// Talking with Pip, for free: the browser listens and the device speaks. Voices that live on the device come first, so the answers stay here.
import { again, why } from "./ears.js";
const Ear = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canListen = !!Ear, canSpeak = "speechSynthesis" in window;
export const TALKS = [["en-US", "English"], ["en-IN", "English, India"], ["hi-IN", "Hindi"], ["es-ES", "Spanish"], ["fr-FR", "French"], ["de-DE", "German"], ["pt-BR", "Portuguese"], ["bn-IN", "Bengali"], ["mr-IN", "Marathi"], ["ta-IN", "Tamil"], ["te-IN", "Telugu"], ["gu-IN", "Gujarati"], ["kn-IN", "Kannada"], ["ml-IN", "Malayalam"], ["pa-IN", "Punjabi"]];
export const firstTalk = TALKS.find(([v]) => v === navigator.language)?.[0] || (/^en-(IN|PK|BD|NP|LK)/.test(navigator.language) ? "en-IN" : TALKS.find(([v]) => v.slice(0, 2) === navigator.language?.slice(0, 2))?.[0] || "en-US");
let ear = null;
export const stopListening = () => { ear?.abort(); ear = null; };
/** One question. It ends by itself when the person stops talking. → the words, or "" when nothing was said */
export function listen(lang, hear, tries = 0) {
  stopListening(); quiet();
  return new Promise((ok, no) => {
    const e = new Ear(); let all = "", bad = ""; const mine = { abort: () => e.abort() }; ear = mine; e.lang = lang; e.interimResults = true; e.continuous = false; e.maxAlternatives = 1;
    e.onresult = (r) => { all = [...r.results].map((x) => x[0].transcript).join(" ").trim(); hear?.(all); };
    e.onerror = (x) => { if (x.error !== "no-speech" && x.error !== "aborted") bad = x.error || "?"; }; e.onend = () => {
      if (ear !== mine) return ok(""); if (all || !bad) { ear = null; return ok(all); } // words that did arrive count, whatever happened after them
      if (!again(bad, tries)) { ear = null; return no(new Error(why(bad))); }
      const id = setTimeout(() => { if (ear !== mine) return; ear = null; listen(lang, hear, tries + 1).then(ok, no); }, 350 + tries * 700); mine.abort = () => { clearTimeout(id); ok(""); };
    };
    try { e.start(); } catch { no(new Error("Listening could not start. Try again.")); }
  });
}
let voices = []; const load = () => { voices = speechSynthesis.getVoices(); }; if (canSpeak) { load(); speechSynthesis.addEventListener?.("voiceschanged", load); }
/** A voice for these words: the right language, on the device before online, and a natural one before a robot. */
function voiceFor(text, lang) {
  const want = /[\u0900-\u097F]/.test(text) && !lang.startsWith("mr") ? "hi-IN" : lang, low = (v) => v.lang.replace("_", "-").toLowerCase(), l = voices.filter((v) => low(v).slice(0, 2) === want.slice(0, 2)), near = l.filter((v) => low(v) === want.toLowerCase());
  const best = (x) => [...x].sort((a, b) => b.localService - a.localService || /natural|premium|enhanced|neural|siri/i.test(b.name) - /natural|premium|enhanced|neural|siri/i.test(a.name))[0]; return { lang: want, voice: best(near.some((v) => v.localService) || !l.some((v) => v.localService) ? near : l) || best(l) };
}
/** Words as a person would say them: no signs, no addresses. */
const spoken = (t) => t.replace(/```[\s\S]*?```/g, " ").replace(/https?:\/\/\S+/g, " ").replace(/[*_#`>|~]/g, "").replace(/\p{Extended_Pictographic}/gu, "").replace(/\s+/g, " ").trim();
let turn = 0;
export const quiet = () => { turn++; if (canSpeak) speechSynthesis.cancel(); };
/** Speaks while the answer is still being written, sentence by sentence. add(text so far), then end() → true when it was not interrupted */
export function talker(lang, rate = 1) {
  quiet(); const mine = turn; let from = 0, chain = Promise.resolve(true), n = 0;
  const one = (p) => { n++; chain = chain.then(async () => { if (mine !== turn) return false; const { voice, lang: l } = voiceFor(p, lang); await new Promise((ok) => { const u = new SpeechSynthesisUtterance(p); if (voice) u.voice = voice; u.lang = voice?.lang || l; u.rate = rate; const t = setTimeout(ok, 4000 + p.length * 160); u.onend = u.onerror = () => { clearTimeout(t); ok(); }; speechSynthesis.speak(u); }); return mine === turn; }); };
  const add = (text, last) => { const rest = text.slice(from), m = last ? [rest] : rest.match(/^[\s\S]*[.!?।:\n](?=\s)/); if (!m) return; from += m[0].length; for (const x of m[0].match(/[^.!?।\n]+[.!?।]*/g) || []) { const p = spoken(x); if (/[\p{L}\p{N}]/u.test(p)) one(p); } };
  return { add: (t) => mine === turn && add(t, false), end: (t) => { if (mine === turn) add(t, true); return chain; }, get started() { return n > 0; } };
}
export const say = (text, lang, rate) => talker(lang, rate).end(text);
