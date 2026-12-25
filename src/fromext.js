// Pictures, PDFs and words that the Pip Lab button in Chrome (folder "extension") brings along. They come from this browser and stay in it.
import { hand, receive } from "./tools/inbox.js";
import { get, put, ready, uid } from "./tools/data.js";

const FILES = ["edit-photo", "background", "compress-image", "photo-to-text", "scan-qr", "images-to-pdf", "read-pdf", "compress-pdf", "pdf-to-word", "edit-pdf", "sign-pdf"], MOST = 100000;
/** The words for a tool that does not save them by itself. They wait a few seconds, because a page may be drawn twice while it opens. */
let words = "", late = 0; export const WORDS = "lab-words"; export const newWords = () => words;
/** New words in place of older ones: the older ones can come back. */
function swap(key, text) { const was = get(key, ""); put(key, text); if (was.trim() && was !== text) setTimeout(() => dispatchEvent(new CustomEvent("lab-undo", { detail: { n: 1, said: "Your older words were replaced", back: () => put(key, was) } })), 900); }
async function take(d) {
  if (d.tool === "caption" || d.tool === "teleprompter" || d.tool === "qr") {
    const text = String(d.words || "").slice(0, MOST); if (!text.trim()) return; await ready;
    if (d.tool === "caption") swap("caption", text); else if (d.tool === "qr") { words = text; clearTimeout(late); late = setTimeout(() => { words = ""; }, 6000); dispatchEvent(new Event(WORDS)); }
    else { const old = get("script", ""); if (old.trim() && old !== text && !get("scripts", []).some((s) => s.text === old)) put("scripts", [{ id: uid(), name: old.trim().slice(0, 40), text: old }, ...get("scripts", [])]); put("script", text); }
  } else if (FILES.includes(d.tool) && Array.isArray(d.files)) { const l = d.files.filter((f) => f instanceof File && f.size); if (!l.length) return; receive(l); hand(l, true); } else return;
  location.hash = `#/t/${d.tool}`;
}
if (window.top === window) addEventListener("message", (e) => { if (e.source !== window || e.origin !== location.origin || !e.data) return; if (e.data.pip === "hello") postMessage({ pip: "here" }, location.origin); else if (e.data.pip === "take") { take(e.data); postMessage({ pip: "got" }, location.origin); } });
