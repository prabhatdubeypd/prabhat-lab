(() => {
  const info = window.__lab; delete window.__lab;
  const up = window.parent;
  const send = (kind, data) => up.postMessage({ lab: kind, data }, "*");
  window.__env = { MODE: "development", DEV: true, PROD: false, SSR: false, BASE_URL: "/", ...info.env };

  // the address the page thinks it has
  const HOME = "https://preview.lab";
  let here = new URL(info.start || "/", HOME);
  const jump = (to) => { const u = new URL(String(to), here); if (u.origin !== HOME) { send("out", u.href); return; }
    if (here.pathname === u.pathname && here.search === u.search && u.hash) { here = u; dispatchEvent(new HashChangeEvent("hashchange")); toHash(); return; }
    send("route", u.pathname + u.search + u.hash); };
  const toHash = (how = "smooth") => { let id = here.hash.slice(1); try { id = decodeURIComponent(id); } catch { /* as written */ } if (id) document.getElementById(id)?.scrollIntoView({ behavior: how }); };
  const loc = { assign: jump, replace: jump, reload: () => send("reload"), toString: () => here.href, get origin() { return HOME; }, ancestorOrigins: [] };
  for (const k of ["pathname", "search", "hash", "href", "host", "hostname", "protocol", "port"]) Object.defineProperty(loc, k, { get: () => here[k], set: (v) => { if (k === "href") jump(v); else { const u = new URL(here); u[k] = v; jump(u); } } });
  Object.defineProperty(window, "__loc", { get: () => loc, set: jump });
  const tell = () => send("at", here.pathname + here.search + here.hash);
  let state = null;
  const past = [];
  history.pushState = (s, _, to) => { past.push([state, here]); state = s; if (to != null) { here = new URL(String(to), here); tell(); } };
  history.replaceState = (s, _, to) => { state = s; if (to != null) { here = new URL(String(to), here); tell(); } };
  history.back = () => { if (!past.length) send("back"); else { [state, here] = past.pop(); tell(); dispatchEvent(new PopStateEvent("popstate", { state })); } };
  history.go = (n) => { if (n < 0) history.back(); else if (!n) send("reload"); };
  Object.defineProperty(history, "state", { get: () => state });

  // things a page without an origin may not touch would throw and stop the app: quiet stand-ins
  const set = (on, name, value) => { try { Object.defineProperty(on, name, { configurable: true, ...value }); } catch { /* fixed in this browser */ } };
  let jar = String(info.store?.cookie || "");
  set(document, "cookie", { get: () => jar, set: (v) => { const [pair] = String(v).split(";"); const k = pair.split("=")[0].trim(); jar = [...jar.split("; ").filter((c) => c && c.split("=")[0] !== k), pair.trim()].join("; "); send("store", { area: "cookie", value: jar }); } });
  set(navigator, "serviceWorker", { value: { register: () => new Promise(() => {}), getRegistration: async () => undefined, getRegistrations: async () => [], ready: new Promise(() => {}), controller: null, addEventListener() {}, removeEventListener() {} } });
  set(window, "caches", { value: { open: async () => ({ match: async () => undefined, put: async () => {}, add: async () => {}, addAll: async () => {}, keys: async () => [], delete: async () => false }), match: async () => undefined, keys: async () => [], has: async () => false, delete: async () => false } });

  // pictures, videos and data the page asks for while it runs come from the project
  const have = new Set(info.files), got = new Map(), waiting = new Map();
  const local = (u) => {
    u = String(u);
    if (u.startsWith(HOME)) u = u.slice(HOME.length) || "/";
    else if (/^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(u) || !u) return null;
    let p = u.split(/[?#]/)[0]; try { p = decodeURIComponent(p); } catch { /* as written */ }
    p = new URL(p, `${HOME}/${info.page}`).pathname.slice(1); try { p = decodeURIComponent(p); } catch { /* as written */ }
    return have.has(p) ? p : have.has(`public/${p}`) ? `public/${p}` : null;
  };
  const file = (path) => { if (!got.has(path)) got.set(path, new Promise((ok) => { waiting.set(path, ok); send("file", path); })); return got.get(path); };
  const swap = (proto, name) => {
    const d = Object.getOwnPropertyDescriptor(proto, name);
    Object.defineProperty(proto, name, { ...d, set(v) { const p = local(v); if (!p) { this.__want = null; d.set.call(this, v); return; } this.__want = p; file(p).then((f) => { if (this.__want === p) d.set.call(this, f.url); }); } });
  };
  swap(HTMLImageElement.prototype, "src"); swap(HTMLMediaElement.prototype, "src"); swap(HTMLSourceElement.prototype, "src"); swap(HTMLVideoElement.prototype, "poster");
  const attr = Element.prototype.setAttribute;
  const media = (el, name) => (name === "src" && (el instanceof HTMLImageElement || el instanceof HTMLMediaElement || el instanceof HTMLSourceElement)) || (name === "poster" && el instanceof HTMLVideoElement);
  Element.prototype.setAttribute = function (name, v) { if (media(this, name) && local(v)) { this[name] = v; if (name === "src" && this instanceof HTMLSourceElement) file(local(v)).then(() => this.parentElement?.load?.()); return; } attr.call(this, name, v); };
  const fix = (el) => {
    if (!(el instanceof Element)) return;
    for (const name of ["src", "poster"]) { const v = media(el, name) && el.getAttribute(name); if (v && local(v)) el[name] = v; }
    const many = el.getAttribute("srcset");
    if (many && many.split(",").some((x) => local(x.trim().split(/\s/)[0]))) Promise.all(many.split(",").map(async (x) => { const [u, ...size] = x.trim().split(/\s+/); const p = local(u); return [p ? (await file(p)).url : u, ...size].join(" "); })).then((l) => attr.call(el, "srcset", l.join(", ")));
    const style = el.getAttribute("style");
    if (style?.includes("url(")) for (const [, , u] of style.matchAll(/url\((["']?)([^"')]+)\1\)/g)) { const p = local(u); if (p) file(p).then((f) => { const now = el.getAttribute("style"); if (now?.includes(u)) attr.call(el, "style", now.split(u).join(f.url)); }); }
  };
  new MutationObserver((list) => { for (const m of list) { if (m.type === "attributes") fix(m.target); else for (const n of m.addedNodes) if (n instanceof Element) { fix(n); n.querySelectorAll("[src],[srcset],[poster],[style]").forEach(fix); } } }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["style", "srcset"] });
  const ask = window.fetch.bind(window);
  window.fetch = async (what, how) => {
    const url = what instanceof Request ? what.url : String(what);
    const p = local(url);
    if (p) { const f = await file(p); return new Response(f.blob, { status: 200, headers: { "content-type": f.blob.type } }); }
    if (url.startsWith(HOME) || !/^[a-z][a-z0-9+.-]*:/i.test(url)) { say("warn", [`The page asked for "${url.replace(HOME, "")}", which is not in this project.`]); return new Response("", { status: 404 }); }
    try { return await ask(what, how); } catch (e) {
      if (e?.name !== "AbortError" && !info.locked) say("warn", [`No answer from ${new URL(url).host}.`]);
      throw e;
    }
  };

  // a frame without an origin has no storage: give the page one that lasts while it is open
  for (const name of ["localStorage", "sessionStorage"]) {
    const box = new Map(Object.entries(info.store?.[name] || {}));
    const keep = (k) => send("store", { area: name, key: k, value: box.get(k) ?? null });
    const api = { getItem: (k) => box.get(String(k)) ?? null, setItem: (k, v) => { box.set(String(k), String(v)); keep(String(k)); }, removeItem: (k) => { box.delete(String(k)); keep(String(k)); }, clear: () => { const all = [...box.keys()]; box.clear(); all.forEach(keep); }, key: (i) => [...box.keys()][i] ?? null, get length() { return box.size; } };
    Object.defineProperty(window, name, { configurable: true, value: new Proxy(api, { get: (t, k) => (k in t ? t[k] : t.getItem(k) ?? undefined), set: (t, k, v) => { t.setItem(k, v); return true; }, deleteProperty: (t, k) => (t.removeItem(k), true) }) });
  }

  const show = (v, deep = 0) => {
    if (typeof v === "string") return v;
    if (v instanceof Error) return v.stack || String(v);
    if (v instanceof Element) return v.outerHTML.slice(0, 300);
    if (typeof v === "function") return `ƒ ${v.name || "anonymous"}()`;
    if (typeof v !== "object" || v === null) return String(v);
    if (deep > 1) return Array.isArray(v) ? "[…]" : "{…}";
    try { return JSON.stringify(v, (k, x) => (typeof x === "bigint" ? `${x}n` : typeof x === "function" ? "ƒ" : x), 1).slice(0, 4000); } catch { return Object.prototype.toString.call(v); }
  };
  let sent = 0, since = Date.now();
  const say = (level, args) => {
    if (Date.now() - since > 1000) { since = Date.now(); sent = 0; }
    if (++sent > 60) return; // a loop that logs must not freeze the Lab
    send("log", { level, text: args.map((a) => show(a)).join(" ").slice(0, 8000) });
  };
  for (const level of ["log", "info", "warn", "error", "debug"]) {
    const real = console[level].bind(console);
    console[level] = (...a) => { say(level, a); real(...a); };
  }
  console.clear = () => send("clear");
  addEventListener("error", (e) => { if (e.message) say("error", [`${e.message}${e.lineno && !e.filename.startsWith("https:") ? ` (${/^data:|srcdoc/.test(e.filename) ? "" : `${e.filename}, `}line ${e.lineno})` : ""}`]); else if ((e.target?.src || e.target?.href) && !e.target.__want && !local(e.target.getAttribute("src") || e.target.getAttribute("href"))) say("error", [`Could not load ${String(e.target.src || e.target.href).slice(0, 200)}`]); }, true);
  addEventListener("unhandledrejection", (e) => say("error", ["Unhandled promise:", e.reason]));

  addEventListener("click", (e) => {
    const a = e.target.closest?.("a[href]");
    if (!a || e.defaultPrevented) return;
    const to = a.getAttribute("href");
    if (to === "#") { e.preventDefault(); document.documentElement.scrollIntoView({ behavior: "smooth" }); return; }
    if (/^javascript:/i.test(to) || (a.hasAttribute("download") && /^(blob|data):/i.test(to))) return;
    e.preventDefault();
    try { jump(to); } catch { say("warn", [`This link has a broken address: ${to.slice(0, 200)}`]); }
  });
  addEventListener("submit", (e) => {
    if (e.defaultPrevented || e.target.method === "dialog") return;
    e.preventDefault();
    const u = new URL(e.target.getAttribute("action") || here, here);
    if (e.target.method === "get" && u.origin === HOME) { u.search = new URLSearchParams([...new FormData(e.target, e.submitter)].filter(([, v]) => typeof v === "string")); jump(u); }
    else send("say", "This form sends to a server the preview cannot reach. It works on the published site.");
  });
  // new windows and browser questions are not possible in here: say so instead of doing nothing
  window.open = (to) => {
    if (to) jump(to);
    const paper = document.implementation.createHTMLDocument("");
    return { closed: false, opener: null, document: paper, focus() {}, blur() {}, print() {}, postMessage() {}, addEventListener() {}, removeEventListener() {}, close() { this.closed = true; }, get location() { return { get href() { return ""; }, set href(v) { jump(v); }, assign: jump, replace: jump }; }, set location(v) { jump(v); } };
  };
  window.alert = (t) => send("say", `The page says: ${String(t).slice(0, 300)}`);
  window.confirm = (t) => { send("say", `The page asks: "${String(t).slice(0, 250)}" The preview always answers No, so nothing is changed by accident.`); return false; };
  window.prompt = (t) => { send("say", `The page asks for text: "${String(t).slice(0, 250)}" That only works on the published site.`); return null; };
  // a library can still move the whole frame, for example to a sign-in page. The Lab then brings the page back
  addEventListener("pagehide", () => send("left", info.turn));

  // three screens move together
  let mine = 0;
  addEventListener("scroll", () => { if (performance.now() < mine) return; const h = document.documentElement; send("scroll", h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight)); }, { passive: true });
  addEventListener("message", (e) => {
    if (e.source !== up) return;
    if (e.data?.lab === "scroll") { mine = performance.now() + 150; const h = document.documentElement; h.scrollTo({ top: e.data.data * (h.scrollHeight - h.clientHeight), behavior: "instant" }); }
    if (e.data?.lab === "move") { state = null; here = new URL(e.data.data, HOME); dispatchEvent(new PopStateEvent("popstate", { state })); }
    if (e.data?.lab === "file") { const blob = new Blob([e.data.body], { type: e.data.type }); waiting.get(e.data.path)?.({ blob, url: URL.createObjectURL(blob) }); waiting.delete(e.data.path); }
    if (e.data?.lab === "run") { try { say("result", [(0, eval)(e.data.data)]); } catch (x) { say("error", [x]); } }
  });

  if (info.locked) {
    for (const k of ["RTCPeerConnection", "webkitRTCPeerConnection", "WebTransport"]) { try { Object.defineProperty(window, k, { value: undefined }); } catch { /* not in this browser */ } }
    const shut = () => document.querySelectorAll('input[type="password"], input[autocomplete^="cc-"]').forEach((i) => { i.disabled = true; i.value = ""; i.placeholder = "Switched off in shared projects"; });
    addEventListener("DOMContentLoaded", () => { shut(); new MutationObserver(shut).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["type", "autocomplete", "disabled"] }); });
  }
  // is there anything to see? A page can load without an error and still be empty
  const look = (t) => {
    const seen = (el) => { const r = el.getBoundingClientRect(); return r.width * r.height > 400 && r.bottom > 0 && r.top < innerHeight && el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) !== false; };
    const text = (document.body?.innerText || "").trim().length;
    send("look", { late: t >= 9000, blank: text < 2 && ![...document.querySelectorAll("canvas,img,video,svg,input,button")].some(seen) });
  };
  addEventListener("load", () => { send("ready", { title: document.title.slice(0, 120) }); for (const t of [100, 900, 2500]) if (here.hash) setTimeout(() => { if (scrollY < 5) toHash("instant"); }, t); for (const t of [300, 1200, 2500, 5000, 9000, 15000, 25000]) setTimeout(() => look(t), t); });
})();
