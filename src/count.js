import { useSyncExternalStore } from "react";
import { toolOf } from "./tools/list.js";
import { preview } from "./ui.js";

/* Counts visits in Google Analytics and in our own database, and only after a yes.
   Google's own script is not used: it starts by itself, sends the real address and can look for emails and phone numbers on the page.
   This sends the few facts below and nothing else: the page or tool, the site the visitor came from, the utm_ words of a shared link,
   the screen size, the language and how long the page was looked at. Our own database also gets the kind of device and browser, the time zone and,
   worked out from the connection, the country. It does not keep the IP address. Never the real address or title: those can hold a whole shared project. */
const ID = "G-79EYYX5E0P", KEY = "lab_may", WHO = "lab_visit", HOME = "https://lab.prabhatdubey.com", HALF_HOUR = 1800000;
// Our own database. This key is made to be public: with it one can only add a visit, never read one.
const OWN = "lab_seen", HOST = "https://enznuulufmkoivtmfynj.supabase.co", DOOR = `${HOST}/rest/v1/rpc/track_visit`, PUBLIC = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVuem51dWx1Zm1rb2l2dG1meW5qIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM3ODc4MzMsImV4cCI6MjEwOTM2MzgzM30.Ne4fsUq6lJhobHONMEbMPX6VQSSrFVMUHjZggOaRKR8";
/** The same address passes button presses between a phone and a computer (src/tools/remote.js). */
export const LINE = [HOST.replace("https", "wss"), PUBLIC];
const here = import.meta.env.PROD && location.hostname === "lab.prabhatdubey.com" && !preview; // the owner looking at it from the admin page is not a visit
const PAGES = { "": "Home", tools: "All tools", saved: "Saved", me: "Me", build: "Website editor", edit: "Editing a project", view: "Shared project", gh: "GitHub project", open: "Open a file", privacy: "Your data", how: "Guides", new: "What’s new" };
const get = (k) => { try { return localStorage.getItem(k) || ""; } catch { return ""; } }, put = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* storage is off: it lasts for this visit */ } };
// a yes from before our own database was added does not cover it, so those people are asked again
if (get("lab_count")) { if (get("lab_count") === "no" && !get(KEY)) put(KEY, "no"); put("lab_count", ""); }
let choice = navigator.globalPrivacyControl ? "no" : get(KEY), last = "", on = false, who = null, now = null, turn = 0, since = 0, seen = 0;
const heard = new Set(), load = Math.floor(Math.random() * 2 ** 31), digits = () => crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;

function where() {
  const [page, id] = location.hash.replace(/^#\/?/, "").split("/"), tool = page === "t" && toolOf(id);
  return tool ? [`/t/${tool.id}`, tool.name] : PAGES[page] ? [`/${page}`, PAGES[page]] : ["/other", "Other"];
}
const camp = () => { const q = new URLSearchParams(location.search), out = new URLSearchParams(); for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_content"]) { const v = q.get(k); if (v && /^[\w.-]{1,60}$/.test(v)) out.set(k, v); } return out.size ? `?${out}` : ""; };
const cameFrom = () => { try { return document.referrer ? `${new URL(document.referrer).origin}/` : ""; } catch { return ""; } };
const looked = () => { if (since) { seen += performance.now() - since; since = document.hidden ? 0 : performance.now(); } const ms = Math.round(seen); seen = 0; return ms; };

function device() {
  const ua = navigator.userAgent, small = Math.min(screen.width, screen.height) < 600, ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), android = /Android/.test(ua), first = (l) => l.find(([re]) => re.test(ua))?.[1] || "Other";
  return { device: ipad || (android && !/Mobile/.test(ua)) ? "tablet" : /Mobi|iPhone/.test(ua) || (android && small) ? "phone" : "desktop",
    os: ipad ? "iPadOS" : first([[/iPhone|iPod/, "iOS"], [/Android/, "Android"], [/CrOS/, "ChromeOS"], [/Windows/, "Windows"], [/Mac OS X/, "macOS"], [/Linux/, "Linux"]]),
    browser: first([[/Instagram/, "Instagram"], [/LinkedInApp/, "LinkedIn"], [/FBAN|FBAV/, "Facebook"], [/Edg/, "Edge"], [/OPR|Opera/, "Opera"], [/SamsungBrowser/, "Samsung"], [/Firefox|FxiOS/, "Firefox"], [/Chrome|CriOS/, "Chrome"], [/Safari/, "Safari"]]) };
}
/** The same visit in our own database. opened: the page that was opened just now, spent: the page the time belongs to. */
function own(opened, spent, ms) {
  const t = Date.now(); let v; try { v = JSON.parse(get(OWN)); } catch { v = null; }
  if (!v?.who) v = { who: crypto.randomUUID(), at: 0 };
  if (!v.id || t - v.at > HALF_HOUR || t - v.from > 11 * 36e5) {
    const q = new URLSearchParams(now.url.split("?")[1] || ""), from = now.from && !now.from.startsWith(HOME) ? new URL(now.from).hostname.replace(/^www\./, "") : null;
    v = { who: v.who, id: crypto.randomUUID(), from: t, pages: {}, secs: 0, first: { ...device(), screen: `${screen.width}x${screen.height}`, vw: innerWidth, lang: navigator.language, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, referrer: from, utm_source: q.get("utm_source"), utm_medium: q.get("utm_medium"), utm_campaign: q.get("utm_campaign"), landing: now.path, design: "pip" } };
    opened ||= now.path; // back at a tab that was left open
  }
  v.at = t; const s = Math.min(ms / 1000, 3600); v.secs += s; if (spent && s >= 0.5 && (v.pages[spent] || Object.keys(v.pages).length < 60)) v.pages[spent] = Math.round(((v.pages[spent] || 0) + s) * 10) / 10; put(OWN, JSON.stringify(v));
  const p = { id: v.id, visitor: v.who, first: v.first, active: Math.round(v.secs), sections: v.pages, events: opened ? [{ k: "event", n: opened, ago: 0 }] : [] };
  fetch(DOOR, { method: "POST", credentials: "omit", referrerPolicy: "no-referrer", keepalive: true, headers: { apikey: PUBLIC, Authorization: `Bearer ${PUBLIC}`, "Content-Type": "application/json" }, body: JSON.stringify({ p }) }).catch(() => {});
}
function send(name, spent) {
  if (!navigator.onLine) return;
  const t = Date.now(); let fresh = false, first = false;
  if (!who) { try { who = JSON.parse(get(WHO)); } catch { who = null; } if (!who?.id) { first = true; who = { id: `${digits()}.${Math.floor(t / 1000)}`, times: 0, at: 0, visit: 0 }; } }
  if (t - who.at > HALF_HOUR) { fresh = true; who.visit = Math.floor(t / 1000); who.times++; who.views = 0; }
  who.at = t; if (name === "page_view") who.views = (who.views || 0) + 1; put(WHO, JSON.stringify(who));
  const ms = looked(), q = new URLSearchParams({ v: 2, tid: ID, _p: load, cid: who.id, ul: (navigator.language || "en").toLowerCase(), sr: `${screen.width}x${screen.height}`, npa: 1, _s: ++turn, sid: who.visit, sct: who.times, seg: who.views > 1 || ms > 10000 ? 1 : 0, dl: now.url, dt: now.title, en: name });
  if (now.from) q.set("dr", now.from); if (fresh) q.set("_ss", 1); if (first) q.set("_fv", 1); if (ms) q.set("_et", ms);
  own(name === "page_view" ? now.path : null, spent, ms);
  fetch(`https://www.google-analytics.com/g/collect?${q}`, { method: "POST", mode: "no-cors", credentials: "omit", keepalive: true }).catch(() => {});
}
function view() {
  if (!on || choice !== "yes") return;
  const [path, title] = where(); if (path === last) return;
  const spent = now?.path; now = { path, url: HOME + path + (last ? "" : camp()), title, from: last ? HOME + last : cameFrom() }; last = path; send("page_view", spent);
}
const away = () => { if (choice !== "yes" || !now) return; if (document.hidden) { if (since && performance.now() - since + seen > 1000) send("user_engagement", now.path); since = 0; } else since = performance.now(); };
function begin() {
  if (!here || choice !== "yes") return;
  since = document.hidden ? 0 : performance.now(); seen = 0; if (on) return view(); on = true;
  view(); addEventListener("hashchange", view); document.addEventListener("visibilitychange", away);
}
export function choose(v) {
  choice = v; put(KEY, v); if (v === "yes") begin(); else { last = ""; who = now = null; put(WHO, ""); put(OWN, ""); }
  heard.forEach((f) => f());
}
/** Yes or no under a tool: the name of the tool and the answer, and nothing about the visitor. It is sent only by pressing the button. */
export function answer(tool, yes) {
  if (!here || !navigator.onLine) return;
  fetch(`${HOST}/rest/v1/rpc/answer_tool`, { method: "POST", credentials: "omit", referrerPolicy: "no-referrer", keepalive: true, headers: { apikey: PUBLIC, Authorization: `Bearer ${PUBLIC}`, "Content-Type": "application/json" }, body: JSON.stringify({ p_tool: tool, p_yes: yes }) }).catch(() => {});
}
const hear = (f) => { heard.add(f); return () => heard.delete(f); };
/** "yes", "no", or "" when nobody has answered yet. */
export const useCount = () => useSyncExternalStore(hear, () => (preview ? "no" : choice));
begin();
