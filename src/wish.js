// The search box that does the work: “PDF under 1 MB” opens the right tool with the size already set.
import { put } from "./tools/data.js";
const KIND = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };
/** → { id, say, set: [[saved key, value]] } or null */
export function wish(text) {
  const q = text.toLowerCase().replace(/,/g, ""), m = q.match(/(\d+(?:\.\d+)?)\s*(kb|mb)\b/), n = m && Number(m[1]), kb = m && (m[2] === "mb" ? n * 1000 : n), box = q.match(/\b(\d{2,4})\s*(?:x|×|by)\s*(\d{2,4})\b/), pdf = /\bpdf\b/.test(q), video = /\b(video|reel|clip|mp4|mov)\b/.test(q), photo = /\b(photo|picture|image|jpe?g|png|pic|signature)\b/.test(q);
  if (pdf && m && n > 0) return { id: "compress-pdf", say: `Make a PDF smaller than ${n} ${m[2].toUpperCase()}`, set: [["squeeze", "form"], ["squeeze-kb", String(n)], ["squeeze-unit", m[2].toUpperCase()]] };
  if (pdf && /whatsapp|e-?mail/.test(q) && /small|send|compress|for/.test(q)) return { id: "compress-pdf", say: `Make a PDF small enough for ${/mail/.test(q) ? "email" : "WhatsApp"}`, set: [["squeeze", /mail/.test(q) ? "email" : "whatsapp"]] };
  if (video && m && m[2] === "mb") return { id: "compress-video", say: `Make a video smaller than ${n} MB`, set: [["set-compress-video-mb", String(n)]] };
  if (photo && (kb || box) && !pdf) return { id: "exact-size", say: `Make a photo ${box ? `${box[1]} × ${box[2]} pixels` : ""}${box && kb ? ", " : ""}${kb ? `under ${n} ${m[2].toUpperCase()}` : ""}`, set: [["set-exact-size-form", "own"], ...(kb ? [["set-exact-size-kb", String(kb)], ["set-exact-size-least", ""]] : []), ["set-exact-size-fix", !!box], ...(box ? [["set-exact-size-w", box[1]], ["set-exact-size-h", box[2]], ["set-exact-size-unit", "px"]] : [])] };
  const to = q.match(/\b(?:heic|jpe?g|png|webp|avif|svg|photo|image)s?\b.*?\b(?:to|into|as|in)\s+(jpe?g|png|webp)\b/); if (to) return { id: "convert-image", say: `Turn pictures into ${to[1].toUpperCase().replace("JPEG", "JPG")}`, set: [["set-convert-image-type", KIND[to[1]]]] };
  if (video && /\b(mp3|audio|sound|music)\b/.test(q) && /\b(to|from|extract|get|out)\b/.test(q)) return { id: "extract-audio", say: "Save the sound of a video as MP3", set: [["set-extract-audio-to", "mp3"]] };
  const pw = q.match(/password.*?\b(\d{1,2})\b|\b(\d{1,2})\b.*password/), len = pw && Number(pw[1] || pw[2]); if (len >= 8 && len <= 64) return { id: "password", say: `Make a password of ${len} characters`, set: [["password", { kind: "random", len, words: 5, caps: true, digits: true, signs: true }]] };
  const t = q.match(/\b(\d{1,3})\s*(?:min|minute)s?\b.*\b(timer|focus|study|pomodoro)|\b(timer|focus|study|pomodoro)\b.*?\b(\d{1,3})\s*(?:min|minute)/), mins = t && Number(t[1] || t[4]); if (mins > 0 && mins <= 180) return { id: "study-timer", say: `Start a timer for ${mins} minutes`, set: [["timerset", { work: mins, short: 5, long: 15, sound: true }], ["timer", { kind: "work", left: mins * 60, end: 0, round: 0 }]] };
  return null;
}
export const grant = (w) => w.set.forEach(([k, v]) => put(k, v));

const isJson = (t) => { try { return /^[[{]/.test(t) && !!JSON.parse(t); } catch { return false; } };
/** Words that were pasted where nothing takes them: which tool they are for. → [tool, sentence, saved key?] */
export function forWords(raw) {
  const t = raw.trim(); if (t.length < 3 || t.length > 2e5) return null;
  if (isJson(t)) return ["json", "That looks like JSON.", "json"]; if (/^curl\s/i.test(t)) return ["api", "That is a cURL request."]; if (/^\s*(select|insert|update|delete|create|with)\s[\s\S]*\b(from|into|set|table|as)\b/i.test(t)) return ["sql", "That looks like SQL."];
  if (/^https?:\/\/\S+$/.test(t)) return ["qr", "A link. Make a QR code from it?"]; if (/^eyJ[\w-]+\.[\w-]+\.[\w-]*$/.test(t)) return ["jwt", "That looks like a login token."];
  if (/^\d+\s*\n\d\d:\d\d:\d\d,\d{3} -->/.test(t)) return ["subtitles", "Those look like subtitles."]; if (t.split(/\s+/).length > 7) return ["caption", "Count the words, or check it as a caption?", "caption"]; return null;
}
