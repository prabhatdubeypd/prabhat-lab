/* global __NOW__, __LATER__, __READER__, __ALL__ */
// Written into the site at build time. Lets the Lab open without internet.
const NOW = __NOW__, LATER = __LATER__, READER = __READER__, ALL = new Set(__ALL__), FILES = "lab-files", PAGE = "lab-page-__BUILD__", HELP = "lab-help-__HELP__";
const at = (p) => new URL(p, self.registration.scope).href;
async function keep(list, priority = "auto", name = FILES) { const c = await caches.open(name); for (const p of list) { const u = at(p); if (!(await c.match(u))) { const r = await fetch(u, { priority }); if (!r.ok) throw new Error(p); await c.put(u, r); } } }
self.addEventListener("install", (e) => e.waitUntil((async () => { const r = await fetch(at("./"), { cache: "no-store" }); if (!r.ok) throw new Error("page"); await (await caches.open(PAGE)).put(at("./"), r); await keep(NOW.slice(1)); })()));
// It takes over only when no older page is open, so nobody loses a file they still need.
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const n of await caches.keys()) if (/^lab-(page|help)-/.test(n) && n !== PAGE && n !== HELP) await caches.delete(n);
  const c = await caches.open(FILES); for (const q of await c.keys()) if (!ALL.has(q.url.slice(self.registration.scope.length))) await c.delete(q);
  await self.clients.claim();
})()));
self.addEventListener("message", (e) => { if (e.data === "reader") e.waitUntil(keep(READER, "low", HELP).catch(() => {})); if (e.data === "rest") e.waitUntil(keep(LATER, "low").catch(() => {})); });
// a tap on a reminder opens the tool it came from
self.addEventListener("notificationclick", (e) => { e.notification.close(); e.waitUntil((async () => { const u = at(`./${e.notification.data || ""}`), l = await self.clients.matchAll({ type: "window" }); if (l[0]) { await l[0].focus(); await l[0].navigate(u).catch(() => {}); } else await self.clients.openWindow(u); })()); });
async function page(q) { const c = await caches.open(PAGE), old = await c.match(at("./")); const net = fetch(q).then(async (r) => { if (r.ok) await c.put(at("./"), r.clone()); return r; }); if (!old) return net; net.catch(() => {}); return Promise.race([net.catch(() => old), new Promise((ok) => setTimeout(() => ok(old), 2500))]).then((r) => (r.bodyUsed ? old : r)); }
async function file(q, name) { const c = await caches.open(name), old = await c.match(q.url); if (old) return old; const r = await fetch(q).catch(() => new Promise((ok) => setTimeout(ok, 400)).then(() => fetch(q.url))); // one short failure is tried again
  if (r.status === 200) c.put(q.url, r.clone()).catch(() => {}); return r; }
// A file shared from another app, for example WhatsApp. It is kept on the device for the page to pick up, and sent nowhere.
async function shared(q) {
  await caches.delete("lab-in"); const c = await caches.open("lab-in"), d = await q.formData(), l = d.getAll("files").filter((f) => f instanceof File && f.size); let i = 0;
  // only words, for example a message: they become a small text file
  const words = [...new Set(["title", "text", "url"].map((k) => String(d.get(k) || "").trim()).filter(Boolean))].join("\n"); if (!l.length && words) l.push(new File([words], "Shared text.txt", { type: "text/plain" }));
  for (const f of l) await c.put(at(`shared/${i++}`), new Response(f, { headers: { "content-type": f.type || "application/octet-stream", "x-name": encodeURIComponent(f.name.slice(0, 180)), "x-at": String(Date.now()) } }));
  return Response.redirect(at(`./?shared=${Date.now()}#/open`), 303);
}
self.addEventListener("fetch", (e) => {
  if (e.request.method === "POST" && new URL(e.request.url).pathname === new URL(at("share")).pathname) return e.respondWith(shared(e.request).catch(() => Response.redirect(at("./#/open"), 303)));
  const q = e.request, u = new URL(q.url); if (q.method !== "GET" || !q.url.startsWith(self.registration.scope) || q.headers.has("range")) return;
  const p = q.url.slice(self.registration.scope.length).split(/[?#]/)[0];
  if (q.mode === "navigate" && (p === "" || p === "index.html")) e.respondWith(page(q)); else if (q.mode === "navigate" && /^(t|how|tools)\//.test(p)) e.respondWith(fetch(q).catch(async () => (await (await caches.open(PAGE)).match(at("./"))) || Response.error())); else if (p.startsWith("assets/")) e.respondWith(file(q, FILES)); else if (p.startsWith("helpers/") && !u.search) e.respondWith(file(q, HELP));
});
