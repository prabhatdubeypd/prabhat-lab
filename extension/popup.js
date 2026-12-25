import { float, load, send, shoot } from "./store.js";
const $ = (id) => document.getElementById(id), [tab] = await chrome.tabs.query({ active: true, currentWindow: true }), web = /^https?:/.test(tab?.url || "");
const say = (t) => { $("said").textContent = t; $("said").hidden = !t; };
const CLOSED = "Chrome does not let any extension work on this page. Try it on a normal website.";
/** Does one thing and closes, or says why not. */
const go = (f) => async () => { say(""); try { await f(); close(); } catch (e) { say(/cannot|cannot be|gallery|chrome:|Extension/i.test(e.message || "") || e instanceof TypeError ? CLOSED : e.message); } };

const { said } = await chrome.storage.session.get("said"); if (said) { say(said); chrome.storage.session.remove("said"); chrome.action.setBadgeText({ text: "" }); }
const { script = "", part = "tools" } = await chrome.storage.local.get(["script", "part"]); $("script").value = script;
const show = (id) => { for (const k of ["tools", "words"]) { $(k).hidden = k !== id; $(`t-${k}`).setAttribute("aria-selected", k === id); } (id === "tools" ? $("q") : $("script")).focus(); chrome.storage.local.set({ part: id }); };
$("t-tools").onclick = () => show("tools"); $("t-words").onclick = () => show("words");

const TOOLS = await (await fetch("tools.json")).json(), FIRST = ["merge-pdf", "compress-pdf", "background", "edit-photo", "exact-size", "teleprompter", "qr", "pdf-to-word"];
const seek = (q) => { const l = q.toLowerCase().split(/\s+/).filter(Boolean); if (!l.length) return FIRST.map((id) => TOOLS.find((t) => t.id === id)).filter(Boolean); return TOOLS.map((t) => { const n = t.name.toLowerCase(), all = `${n} ${t.what} ${t.words} ${t.id}`.toLowerCase(); return [l.every((w) => all.includes(w)) ? l.reduce((a, w) => a + (n.startsWith(w) ? 4 : n.includes(w) ? 3 : 1), 0) : 0, t]; }).filter(([n]) => n).sort((a, b) => b[0] - a[0]).slice(0, 12).map(([, t]) => t); };
const list = () => { const found = seek($("q").value); $("list").replaceChildren(...(found.length ? found : [null]).map((t) => { const li = document.createElement("li"); if (!t) { li.className = "none"; li.textContent = "No tool with these words. Try other ones."; return li; } const b = document.createElement("button"), s = document.createElement("small"); b.type = "button"; b.textContent = t.name; s.textContent = t.what; b.append(s); b.onclick = go(() => send(t.id, null, tab)); li.append(b); return li; })); };
$("q").oninput = list; $("q").onkeydown = (e) => { if (e.key === "Enter") $("list").querySelector("button")?.click(); }; list(); show(part);

$("shot").onclick = go(async () => send("edit-photo", { files: [await shoot(tab)] }, tab));
$("link").hidden = !web; $("link").onclick = go(() => send("qr", { words: tab.url }, tab));
$("pdf").hidden = !(web && /\.pdf($|[?#])/i.test(tab.url)); $("pdf").onclick = go(async () => send("read-pdf", { files: [await load(tab.url, true, tab)] }, tab));
$("all").onclick = go(() => chrome.tabs.create({ url: "https://lab.prabhatdubey.com/#/tools" }));
let timer = 0; const keep = () => { clearTimeout(timer); return chrome.storage.local.set({ script: $("script").value }); }, able = () => { $("float").disabled = !$("script").value.trim(); }; $("script").oninput = () => { able(); clearTimeout(timer); timer = setTimeout(keep, 200); }; able();
$("float").onclick = go(async () => { await keep(); await float(tab, $("script").value); }); $("prompter").onclick = go(async () => { await keep(); const t = $("script").value; await send("teleprompter", t.trim() ? { words: t } : null, tab); });
