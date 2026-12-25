// What waits for the Pip Lab page that is opening. It is kept in this browser for a moment and deleted when the page has it.
export const LAB = "https://lab.prabhatdubey.com";
const OLD = 10 * 60000;
const open = () => new Promise((ok, no) => { const r = indexedDB.open("pip", 1); r.onupgradeneeded = () => r.result.createObjectStore("jobs", { keyPath: "tab" }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function run(mode, f) { const d = await open(); try { return await new Promise((ok, no) => { const t = d.transaction("jobs", mode), q = f(t.objectStore("jobs")); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } }
export const keep = (job) => run("readwrite", (s) => s.put({ ...job, at: Date.now() }));
export const find = (tab) => run("readonly", (s) => s.get(tab));
export const forget = (tab) => run("readwrite", (s) => s.delete(tab));
export async function tidy() { for (const j of await run("readonly", (s) => s.getAll())) if (Date.now() - j.at > OLD) await forget(j.tab); }

/** Opens a tool in a new tab, with files or words for it. */
export async function send(tool, what, near) {
  if (!what) return chrome.tabs.create({ url: `${LAB}/#/t/${tool}`, ...(near && { index: near.index + 1, openerTabId: near.id }) });
  // behind the page until all is ready: when a new tab comes to the front, Chrome closes the window of the button, and with it this work
  const t = await chrome.tabs.create({ url: "about:blank", active: false, ...(near && { index: near.index + 1, openerTabId: near.id }) }); await keep({ tab: t.id, tool, ...what }); return chrome.tabs.update(t.id, { url: `${LAB}/#/t/${tool}`, active: true });
}
const two = (n) => String(n).padStart(2, "0");
/** A picture of what can be seen of the page now. */
export async function shoot(tab) {
  const u = await chrome.tabs.captureVisibleTab(tab.windowId, { format: "png" }), b = await (await fetch(u)).blob(), d = new Date(); let host = "page"; try { host = new URL(tab.url).hostname.replace(/^www\./, "") || host; } catch { /* no address */ }
  return new File([b], `${host} ${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}.${two(d.getMinutes())}.png`, { type: "image/png" });
}
/** Floats a script over the page. */
export async function float(tab, text) { await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["words.js"] }); await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: (t) => globalThis.pipWords(t), args: [text] }); }

const MOST = 80e6, KIND = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif", "image/svg+xml": "svg", "image/bmp": "bmp", "application/pdf": "pdf" };
/** May this address be read? Chrome asks the person once for each website. Call it straight after the click. */
export function mayRead(url, page) { try { const u = new URL(url); if (!/^https?:$/.test(u.protocol) || u.origin === new URL(page).origin) return Promise.resolve(true); return chrome.permissions.request({ origins: [`${u.origin}/*`] }).catch(() => false); } catch { return Promise.resolve(false); } }
export async function load(url, pdf, tab, frame) {
  let b;
  if (url.startsWith("blob:")) { const [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id, frameIds: [frame || 0] }, args: [url], func: async (u) => { const x = await (await fetch(u)).blob(), f = new FileReader(); await new Promise((ok) => { f.onload = ok; f.readAsDataURL(x); }); return f.result; } }); b = await (await fetch(r.result)).blob(); }
  else { const r = await fetch(url, { credentials: "include" }); if (!r.ok) throw new Error("The website did not give the file. Save it first, then open it in Pip Lab."); if (Number(r.headers.get("content-length")) > MOST) throw new Error("This file is too big. Save it first, then open it in Pip Lab."); b = await r.blob(); }
  if (b.size > MOST) throw new Error("This file is too big. Save it first, then open it in Pip Lab.");
  let type = b.type.split(";")[0].toLowerCase(); const head = new Uint8Array(await b.slice(0, 1024).arrayBuffer()); if (new TextDecoder("latin1").decode(head).includes("%PDF-")) type = "application/pdf";
  if (pdf ? type !== "application/pdf" : !type.startsWith("image/")) throw new Error(pdf ? "This link did not give a PDF. You may have to sign in, or save it first." : "The website did not give a picture. Save it first, then open it in Pip Lab.");
  let name = ""; if (/^https?:/.test(url)) try { name = decodeURIComponent(new URL(url).pathname.split("/").pop()); } catch { /* an odd address */ } name = name.replace(/[\\/:*?"<>|]/g, " ").slice(-120).trim() || (pdf ? "document" : "picture"); const end = KIND[type]; if (end && !new RegExp(`\\.${end === "jpg" ? "jpe?g" : end}$`, "i").test(name)) name = `${name.replace(/\.[a-z0-9]{2,5}$/i, "")}.${end}`;
  return new File([b], name, { type });
}
