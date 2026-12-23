(() => {
  const info = window.__lab; delete window.__lab;
  const up = window.parent;
  const send = (kind, data) => up.postMessage({ lab: kind, data }, "*");
  window.__env = { MODE: "development", DEV: true, PROD: false, SSR: false, BASE_URL: "/" };

  // a frame without an origin has no storage: give the page one that lasts while it is open
  for (const name of ["localStorage", "sessionStorage"]) {
    const box = new Map();
    const api = { getItem: (k) => box.get(String(k)) ?? null, setItem: (k, v) => void box.set(String(k), String(v)), removeItem: (k) => void box.delete(String(k)), clear: () => box.clear(), key: (i) => [...box.keys()][i] ?? null, get length() { return box.size; } };
    Object.defineProperty(window, name, { configurable: true, value: new Proxy(api, { get: (t, k) => (k in t ? t[k] : t.getItem(k) ?? undefined), set: (t, k, v) => (t.setItem(k, v), true), deleteProperty: (t, k) => (t.removeItem(k), true) }) });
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
  addEventListener("error", (e) => { if (e.message) say("error", [`${e.message}${e.lineno ? ` (line ${e.lineno})` : ""}`]); else if (e.target?.src || e.target?.href) say("error", [`Could not load ${String(e.target.src || e.target.href).slice(0, 200)}`]); }, true);
  addEventListener("unhandledrejection", (e) => say("error", ["Unhandled promise:", e.reason]));

  addEventListener("click", (e) => {
    const a = e.target.closest?.("a[href]");
    if (!a || e.defaultPrevented) return;
    const to = a.getAttribute("href");
    if (to.startsWith("#")) { e.preventDefault(); const id = decodeURIComponent(to.slice(1)); (id ? document.getElementById(id) : document.documentElement)?.scrollIntoView({ behavior: "smooth" }); return; }
    if (/^javascript:/i.test(to)) return;
    e.preventDefault();
    send("go", { to, from: info.page });
  });
  addEventListener("submit", (e) => { if (!e.defaultPrevented) { e.preventDefault(); say("info", ["A form was sent. Forms do not leave the preview."]); } });

  // three screens move together
  let mine = 0;
  addEventListener("scroll", () => { if (performance.now() < mine) return; const h = document.documentElement; send("scroll", h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight)); }, { passive: true });
  addEventListener("message", (e) => {
    if (e.source !== up) return;
    if (e.data?.lab === "scroll") { mine = performance.now() + 150; const h = document.documentElement; h.scrollTo({ top: e.data.data * (h.scrollHeight - h.clientHeight), behavior: "instant" }); }
    if (e.data?.lab === "run") { try { say("result", [(0, eval)(e.data.data)]); } catch (x) { say("error", [x]); } }
  });

  if (info.locked) {
    for (const k of ["RTCPeerConnection", "webkitRTCPeerConnection", "WebTransport"]) { try { Object.defineProperty(window, k, { value: undefined }); } catch { /* not in this browser */ } }
    const shut = () => document.querySelectorAll('input[type="password"], input[autocomplete^="cc-"]').forEach((i) => { i.disabled = true; i.value = ""; i.placeholder = "Switched off in shared projects"; });
    addEventListener("DOMContentLoaded", () => { shut(); new MutationObserver(shut).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["type", "autocomplete", "disabled"] }); });
  }
  addEventListener("load", () => send("ready", { title: document.title.slice(0, 120) }));
})();
