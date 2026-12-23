// Runs first in a published page. A GitHub website lives in a folder (/my-site/), while most projects
// expect to be at "/". This makes "/img/a.png", "/about" and the address bar work from the folder.
(() => {
  const real = window.location, inside = real.pathname === window.__at.slice(0, -1) || real.pathname.startsWith(window.__at);
  const base = inside ? window.__at : "/";
  window.__base = base;
  const path = (s) => (s.startsWith(base) || s === base.slice(0, -1) ? s : base + s.slice(1));
  const fix = (v) => {
    if (base === "/" || v == null) return v;
    const s = String(v);
    if (/^\/(?!\/)/.test(s)) return path(s);
    return s.startsWith(`${real.origin}/`) ? real.origin + path(s.slice(real.origin.length)) : v;
  };
  const loc = {
    assign: (u) => real.assign(fix(u)), replace: (u) => real.replace(fix(u)), reload: () => real.reload(), toString: () => real.href, ancestorOrigins: real.ancestorOrigins,
    get origin() { return real.origin + base.slice(0, -1); },
    get pathname() { return inside && base !== "/" ? `/${real.pathname.slice(base.length)}` : real.pathname; }, set pathname(v) { real.pathname = fix(v); },
    get href() { return real.href; }, set href(v) { real.href = fix(v); },
  };
  for (const k of ["search", "hash", "host", "hostname", "protocol", "port"]) Object.defineProperty(loc, k, { get: () => real[k], set: (v) => { real[k] = v; } });
  Object.defineProperty(window, "__loc", { get: () => loc, set: (v) => { real.href = fix(v); } });
  // the offline helper of the project was written for its own build, not for this one
  try { Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: { register: () => new Promise(() => {}), getRegistration: async () => undefined, getRegistrations: async () => [], ready: new Promise(() => {}), controller: null, addEventListener() {}, removeEventListener() {} } }); } catch { /* fixed in this browser */ }
  if (base === "/") return;

  for (const k of ["pushState", "replaceState"]) { const was = history[k].bind(history); history[k] = (s, t, u) => was(s, t, u == null ? u : fix(u)); }
  const ask = window.fetch.bind(window);
  window.fetch = (what, how) => {
    if (!(what instanceof Request)) return ask(fix(what), how);
    const to = fix(what.url); return ask(to === what.url ? what : new Request(to, what), how);
  };
  const xhr = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function (m, u, ...rest) { return xhr.call(this, m, fix(u), ...rest); };
  const win = window.open.bind(window); window.open = (u, ...rest) => win(fix(u), ...rest);
  const Sound = window.Audio; window.Audio = function (u) { return u === undefined ? new Sound() : new Sound(fix(u)); }; window.Audio.prototype = Sound.prototype;
  const swap = (proto, name) => { const d = Object.getOwnPropertyDescriptor(proto, name); Object.defineProperty(proto, name, { ...d, set(v) { d.set.call(this, fix(v)); } }); };
  for (const [C, name] of [[HTMLImageElement, "src"], [HTMLMediaElement, "src"], [HTMLSourceElement, "src"], [HTMLVideoElement, "poster"], [HTMLScriptElement, "src"], [HTMLLinkElement, "href"]]) swap(C.prototype, name);
  const attr = Element.prototype.setAttribute;
  const many = (v) => String(v).split(",").map((x) => { const [u, ...size] = x.trim().split(/\s+/); return [fix(u), ...size].join(" "); }).join(", ");
  const urls = (v) => String(v).replace(/url\((["']?)(\/[^"')]+)\1\)/g, (all, q, u) => `url(${q}${fix(u)}${q})`);
  const better = (el, name, v) => (name === "srcset" ? (/data:/.test(v) ? v : many(v)) : name === "style" ? urls(v) : name === "src" || name === "poster" || (name === "href" && !(el instanceof HTMLAnchorElement)) ? fix(v) : v);
  Element.prototype.setAttribute = function (name, v) { attr.call(this, name, better(this, name, v)); };
  const mend = (el) => { for (const name of ["src", "poster", "srcset", "style"]) { const v = el.getAttribute(name); if (v) { const b = better(el, name, v); if (b !== v) attr.call(el, name, b); } } };
  new MutationObserver((list) => { for (const m of list) { if (m.type === "attributes") mend(m.target); else for (const n of m.addedNodes) if (n instanceof Element) { mend(n); n.querySelectorAll("[src],[srcset],[poster],[style]").forEach(mend); } } }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["style"] });
  // links keep the address the project wrote until somebody really follows them
  const follow = (e) => { const a = e.target.closest?.("a[href]"); if (!a || e.defaultPrevented) return; const to = a.getAttribute("href"), good = fix(to); if (good !== to) attr.call(a, "href", good); };
  for (const k of ["click", "auxclick", "contextmenu"]) addEventListener(k, follow);
  addEventListener("submit", (e) => { const to = e.target.getAttribute?.("action"); if (to && !e.defaultPrevented) attr.call(e.target, "action", fix(to)); });
})();
