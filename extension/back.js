// The right-click menu, and handing things over to the Pip Lab page.
import { LAB, find, float, forget, load, mayRead, send, shoot, tidy } from "./store.js";

const PDF = ["*://*/*.pdf", "*://*/*.pdf?*", "*://*/*.PDF", "*://*/*.PDF?*"];
const MENU = [
  ["image", "background", "Remove the background"], ["image", "edit-photo", "Edit this photo"], ["image", "compress-image", "Make this photo smaller"], ["image", "photo-to-text", "Get the words out of it"], ["image", "scan-qr", "Read the QR code in it"],
  ["link", "read-pdf", "Read this PDF"], ["link", "edit-pdf", "Edit this PDF"], ["link", "compress-pdf", "Make this PDF smaller"], ["link", "pdf-to-word", "PDF to Word"],
  ["selection", "qr", "Make a QR code of these words"], ["selection", "caption", "Count these words"], ["selection", "teleprompter", "Put them in the teleprompter"], ["selection", "float", "Float them over this page"],
  ["page", "shot", "Screenshot, then edit it"], ["page", "script", "Float my script over this page"],
];
chrome.runtime.onInstalled.addListener(() => chrome.contextMenus.removeAll(() => { for (const [c, id, title] of MENU) chrome.contextMenus.create({ id: `${c} ${id}`, title, contexts: [c], documentUrlPatterns: ["http://*/*", "https://*/*", "file:///*"], ...(c === "link" && { targetUrlPatterns: PDF }) }); }));
tidy().catch(() => {});
chrome.tabs.onRemoved.addListener((id) => forget(id).catch(() => {}));

/** A short note on the page. Where no note can be shown, the button says "!" and its window has the words. */
async function say(tab, text) {
  try { await chrome.scripting.executeScript({ target: { tabId: tab.id }, args: [text], func: (t) => { const h = document.createElement("div"), r = h.attachShadow({ mode: "closed" }), p = document.createElement("div"); p.textContent = t; p.setAttribute("role", "status"); p.style.cssText = "position:fixed;z-index:2147483647;left:50%;bottom:28px;transform:translateX(-50%);max-width:min(440px,88vw);padding:14px 20px;border-radius:20px;background:#171a12;color:#fff;font:500 15px/1.45 system-ui,sans-serif;box-shadow:0 8px 30px #0006"; r.append(p); document.documentElement.append(h); setTimeout(() => h.remove(), 7000); } }); }
  catch { await chrome.storage.session.set({ said: text }); await chrome.action.setBadgeBackgroundColor({ color: "#c7361b" }); await chrome.action.setBadgeText({ text: "!" }); }
}
chrome.contextMenus.onClicked.addListener((i, tab) => {
  const [kind, id] = String(i.menuItemId).split(" "), url = kind === "image" ? i.srcUrl : i.linkUrl, may = url ? mayRead(url, i.pageUrl || tab.url) : null; // Chrome wants this question asked before anything else
  (async () => {
    if (url) { await may; return send(id, { files: [await load(url, kind === "link", tab, i.frameId)] }, tab); }
    if (kind === "selection") { let text = i.selectionText || ""; try { const [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id, frameIds: [i.frameId || 0] }, func: () => { const a = document.activeElement; return String(getSelection()) || (a && typeof a.selectionStart === "number" && a.type !== "password" ? a.value.slice(a.selectionStart, a.selectionEnd) : ""); } }); if (r?.result?.trim()) text = r.result; } catch { /* the plain words will do */ } text = text.trim().slice(0, 100000); return id === "float" ? float(tab, text) : send(id, { words: text }, tab); }
    if (id === "shot") return send("edit-photo", { files: [await shoot(tab)] }, tab);
    const { script = "" } = await chrome.storage.local.get("script"); if (!script.trim()) throw new Error("Write your script first: press the Pip button at the top of Chrome, then “Words”."); return float(tab, script);
  })().catch((e) => say(tab, e instanceof TypeError || !e.message ? "The website did not give the file. Save it first, then open it in Pip Lab." : e.message));
});

const BIT = 3 * 1024 * 1024;
const b64 = async (b) => { const a = new Uint8Array(await b.arrayBuffer()); let s = ""; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768)); return btoa(s); };
// Only the Pip Lab page, in the tab that was opened for it, gets what waits for that tab
chrome.runtime.onMessage.addListener((m, from, answer) => {
  if (from.id !== chrome.runtime.id || !from.tab || from.frameId !== 0 || from.origin !== LAB) return false;
  (async () => { const j = await find(from.tab.id); if (!j) return null; if (m.k === "mine") return { tool: j.tool, words: j.words, files: j.files?.map((f) => ({ name: f.name, type: f.type, size: f.size })) }; if (m.k === "bit") return b64(j.files[m.i].slice(m.at, m.at + BIT)); if (m.k === "done") await forget(from.tab.id); return null; })().then(answer, () => answer(null));
  return true;
});
