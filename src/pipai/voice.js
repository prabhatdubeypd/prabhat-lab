// Talking with Pip, for free: the browser listens and the device speaks. Voices that live on the device come first, so the answers stay here.
const Ear = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canListen = !!Ear, canSpeak = "speechSynthesis" in window;
export const TALKS = [["en-US", "English"], ["en-IN", "English, India"], ["hi-IN", "Hindi"], ["es-ES", "Spanish"], ["fr-FR", "French"], ["de-DE", "German"], ["pt-BR", "Portuguese"]];
export const firstTalk = TALKS.find(([v]) => v === navigator.language)?.[0] || (/^en-(IN|PK|BD|NP|LK)/.test(navigator.language) ? "en-IN" : TALKS.find(([v]) => v.slice(0, 2) === navigator.language?.slice(0, 2))?.[0] || "en-US");
const WHY = { "not-allowed": "The microphone is not allowed. Allow it next to the address of this page.", "service-not-allowed": "This browser does not allow talking. Try Chrome, Edge or Safari.", network: "Listening needs the internet in this browser.", "audio-capture": "No microphone was found.", "language-not-supported": "This browser cannot hear that language." };
let ear = null;
export const stopListening = () => { ear?.abort(); ear = null; };
/** One question. It ends by itself when the person stops talking. → the words, or "" when nothing was said */
export function listen(lang, hear) {
  stopListening(); quiet();
  return new Promise((ok, no) => {
    const e = new Ear(); let all = "", bad = ""; ear = e; e.lang = lang; e.interimResults = true; e.continuous = false; e.maxAlternatives = 1;
    e.onresult = (r) => { all = [...r.results].map((x) => x[0].transcript).join(" ").trim(); hear?.(all); };
    e.onerror = (x) => { if (x.error !== "no-speech" && x.error !== "aborted") bad = WHY[x.error] || "Listening stopped. Try again."; }; e.onend = () => { if (ear === e) ear = null; else all = ""; if (bad) no(new Error(bad)); else ok(all); };
    try { e.start(); } catch { no(new Error("Listening could not start. Try again.")); }
  });
}
let voices = []; const load = () => { voices = speechSynthesis.getVoices(); }; if (canSpeak) { load(); speechSynthesis.addEventListener?.("voiceschanged", load); }
/** A voice for these words: the right language, on the device before online, and a natural one before a robot. */
function voiceFor(text, lang) {
  const want = /[\u0900-\u097F]/.test(text) ? "hi-IN" : lang.startsWith("hi") ? "en-IN" : lang, low = (v) => v.lang.replace("_", "-").toLowerCase(), l = voices.filter((v) => low(v).slice(0, 2) === want.slice(0, 2)), near = l.filter((v) => low(v) === want.toLowerCase());
  const best = (x) => [...x].sort((a, b) => b.localService - a.localService || /natural|premium|enhanced|neural|siri/i.test(b.name) - /natural|premium|enhanced|neural|siri/i.test(a.name))[0]; return { lang: want, voice: best(near.some((v) => v.localService) || !l.some((v) => v.localService) ? near : l) || best(l) };
}
/** Words as a person would say them: no signs, no addresses. */
const spoken = (t) => t.replace(/```[\s\S]*?```/g, " ").replace(/https?:\/\/\S+/g, " ").replace(/[*_#`>|~]/g, "").replace(/\p{Extended_Pictographic}/gu, "").replace(/\s+/g, " ").trim();
let turn = 0;
export const quiet = () => { turn++; if (canSpeak) speechSynthesis.cancel(); };
/** Speaks, sentence by sentence, because some browsers stop in the middle of a long text. → true when it was not interrupted */
export async function say(text, lang, rate = 1) {
  quiet(); const mine = turn, parts = spoken(text).match(/[^.!?।\n]+[.!?।]*/g)?.map((x) => x.trim()).filter(Boolean) || [], { voice, lang: l } = voiceFor(text, lang);
  for (const p of parts) { if (mine !== turn) return false; await new Promise((ok) => { const u = new SpeechSynthesisUtterance(p); if (voice) u.voice = voice; u.lang = voice?.lang || l; u.rate = rate; const t = setTimeout(ok, 4000 + p.length * 160); u.onend = u.onerror = () => { clearTimeout(t); ok(); }; speechSynthesis.speak(u); }); }
  return mine === turn;
}
