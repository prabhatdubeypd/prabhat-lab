/* global __NOW__, __LATER__, __ALL__ */
// Written into the site at build time. Lets the Lab open without internet.
const NOW = __NOW__, LATER = __LATER__, ALL = new Set(__ALL__), FILES = "lab-files", PAGE = "lab-page-__BUILD__", HELP = "lab-help-__HELP__";
const at = (p) => new URL(p, self.registration.scope).href;
async function keep(list, priority = "auto") { const c = await caches.open(FILES); for (const p of list) { const u = at(p); if (!(await c.match(u))) { const r = await fetch(u, { priority }); if (!r.ok) throw new Error(p); await c.put(u, r); } } }
self.addEventListener("install", (e) => e.waitUntil((async () => { const r = await fetch(at("./"), { cache: "no-store" }); if (!r.ok) throw new Error("page"); await (await caches.open(PAGE)).put(at("./"), r); await keep(NOW.slice(1)); })()));
// It takes over only when no older page is open, so nobody loses a file they still need.
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const n of await caches.keys()) if (/^lab-(page|help)-/.test(n) && n !== PAGE && n !== HELP) await caches.delete(n);
  const c = await caches.open(FILES); for (const q of await c.keys()) if (!ALL.has(q.url.slice(self.registration.scope.length))) await c.delete(q);
  await self.clients.claim();
})()));
self.addEventListener("message", (e) => { if (e.data === "rest") e.waitUntil(keep(LATER, "low").catch(() => {})); });
async function page(q) { const c = await caches.open(PAGE), old = await c.match(at("./")); const net = fetch(q).then(async (r) => { if (r.ok) await c.put(at("./"), r.clone()); return r; }); if (!old) return net; net.catch(() => {}); return Promise.race([net.catch(() => old), new Promise((ok) => setTimeout(() => ok(old), 2500))]).then((r) => (r.bodyUsed ? old : r)); }
async function file(q, name) { const c = await caches.open(name), old = await c.match(q.url); if (old) return old; const r = await fetch(q); if (r.status === 200) c.put(q.url, r.clone()).catch(() => {}); return r; }
self.addEventListener("fetch", (e) => {
  const q = e.request, u = new URL(q.url); if (q.method !== "GET" || !q.url.startsWith(self.registration.scope) || q.headers.has("range")) return;
  const p = q.url.slice(self.registration.scope.length).split(/[?#]/)[0];
  if (q.mode === "navigate" && (p === "" || p === "index.html")) e.respondWith(page(q)); else if (p.startsWith("assets/")) e.respondWith(file(q, FILES)); else if (p.startsWith("helpers/") && !u.search) e.respondWith(file(q, HELP));
});
