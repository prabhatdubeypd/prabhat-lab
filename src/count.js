import { useSyncExternalStore } from "react";
import { toolOf } from "./tools/list.js";

/* Counts visits in Google Analytics, and only after a yes.
   Google's own script is not used: it starts by itself, sends the real address and can look for emails and phone numbers on the page.
   This sends the few facts below and nothing else: the page or tool, the site the visitor came from, the utm_ words of a shared link,
   the screen size, the language and how long the page was looked at. Never the real address or title: those can hold a whole shared project. */
const ID = "G-79EYYX5E0P", KEY = "lab_count", WHO = "lab_visit", HOME = "https://lab.prabhatdubey.com", HALF_HOUR = 1800000;
const here = import.meta.env.PROD && location.hostname === "lab.prabhatdubey.com";
const PAGES = { "": "Home", tools: "All tools", build: "Website editor", edit: "Editing a project", view: "Shared project", gh: "GitHub project", open: "Open a file", privacy: "Your data" };
const get = (k) => { try { return localStorage.getItem(k) || ""; } catch { return ""; } }, put = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* storage is off: it lasts for this visit */ } };
let choice = navigator.globalPrivacyControl ? "no" : get(KEY), last = "", on = false, who = null, now = null, turn = 0, since = 0, seen = 0;
const heard = new Set(), load = Math.floor(Math.random() * 2 ** 31), digits = () => crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;

function where() {
  const [page, id] = location.hash.replace(/^#\/?/, "").split("/"), tool = page === "t" && toolOf(id);
  return tool ? [`/t/${tool.id}`, tool.name] : PAGES[page] ? [`/${page}`, PAGES[page]] : ["/other", "Other"];
}
const camp = () => { const q = new URLSearchParams(location.search), out = new URLSearchParams(); for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_content"]) { const v = q.get(k); if (v && /^[\w.-]{1,60}$/.test(v)) out.set(k, v); } return out.size ? `?${out}` : ""; };
const cameFrom = () => { try { return document.referrer ? `${new URL(document.referrer).origin}/` : ""; } catch { return ""; } };
const looked = () => { if (since) { seen += performance.now() - since; since = document.hidden ? 0 : performance.now(); } const ms = Math.round(seen); seen = 0; return ms; };

function send(name) {
  if (!navigator.onLine) return;
  const t = Date.now(); let fresh = false, first = false;
  if (!who) { try { who = JSON.parse(get(WHO)); } catch { who = null; } if (!who?.id) { first = true; who = { id: `${digits()}.${Math.floor(t / 1000)}`, times: 0, at: 0, visit: 0 }; } }
  if (t - who.at > HALF_HOUR) { fresh = true; who.visit = Math.floor(t / 1000); who.times++; who.views = 0; }
  who.at = t; if (name === "page_view") who.views = (who.views || 0) + 1; put(WHO, JSON.stringify(who));
  const ms = looked(), q = new URLSearchParams({ v: 2, tid: ID, _p: load, cid: who.id, ul: (navigator.language || "en").toLowerCase(), sr: `${screen.width}x${screen.height}`, npa: 1, _s: ++turn, sid: who.visit, sct: who.times, seg: who.views > 1 || ms > 10000 ? 1 : 0, dl: now.url, dt: now.title, en: name });
  if (now.from) q.set("dr", now.from); if (fresh) q.set("_ss", 1); if (first) q.set("_fv", 1); if (ms) q.set("_et", ms);
  fetch(`https://www.google-analytics.com/g/collect?${q}`, { method: "POST", mode: "no-cors", credentials: "omit", keepalive: true }).catch(() => {});
}
function view() {
  if (!on || choice !== "yes") return;
  const [path, title] = where(); if (path === last) return;
  now = { url: HOME + path + (last ? "" : camp()), title, from: last ? HOME + last : cameFrom() }; last = path; send("page_view");
}
const away = () => { if (choice !== "yes" || !now) return; if (document.hidden) { if (since && performance.now() - since + seen > 1000) send("user_engagement"); since = 0; } else since = performance.now(); };
function begin() {
  if (!here || choice !== "yes") return;
  since = document.hidden ? 0 : performance.now(); seen = 0; if (on) return view(); on = true;
  view(); addEventListener("hashchange", view); document.addEventListener("visibilitychange", away);
}
export function choose(v) {
  choice = v; put(KEY, v); if (v === "yes") begin(); else { last = ""; who = now = null; put(WHO, ""); }
  heard.forEach((f) => f());
}
const hear = (f) => { heard.add(f); return () => heard.delete(f); };
/** "yes", "no", or "" when nobody has answered yet. */
export const useCount = () => useSyncExternalStore(hear, () => choice);
begin();
