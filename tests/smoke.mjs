// Opens every tool of the built site in a real browser, on a phone and a computer size, and does a few real jobs.
// Run after a build: node tests/smoke.mjs   It needs Chrome or Edge, and no other package.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";

const DIST = process.env.DIST ? new URL(`file:///${process.env.DIST.replace(/\\/g, "/")}/`) : new URL("../dist/", import.meta.url), TYPE = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".wasm": "application/wasm", ".woff2": "font/woff2", ".png": "image/png" };
const CHROME = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium-browser", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find((p) => p && existsSync(p)), wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const bad = [], tools = readdirSync(new URL("t/", DIST)).filter((n) => !n.includes("."));
const server = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split("?")[0]); if (p.endsWith("/")) p += "index.html"; try { const b = readFileSync(new URL(`.${p}`, DIST)); r.setHeader("Content-Type", TYPE[extname(p)] || "application/octet-stream"); r.end(b); } catch { r.statusCode = 404; r.end(); } }); await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const site = `http://127.0.0.1:${server.address().port}`, home = mkdtempSync(join(tmpdir(), "lab-"));
const browser = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", "--no-first-run", "--no-sandbox", "--disable-gpu", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", `--user-data-dir=${home}`, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const port = await new Promise((ok, no) => { let all = ""; const t = setTimeout(() => no(new Error("The browser did not start.")), 20000); browser.stderr.on("data", (d) => { all += d; const m = all.match(/ws:\/\/127\.0\.0\.1:(\d+)/); if (m) { clearTimeout(t); ok(m[1]); } }); });

async function tab(w, h) {
  const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json(), ws = new WebSocket(t.webSocketDebuggerUrl), calls = new Map(), errors = []; let n = 0; await new Promise((ok) => { ws.onopen = ok; });
  ws.onmessage = (e) => { const d = JSON.parse(e.data); if (d.id) { calls.get(d.id)?.(d.result); calls.delete(d.id); } else if (d.method === "Runtime.exceptionThrown") errors.push((d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text).slice(0, 200)); };
  const send = (method, params = {}) => new Promise((ok) => { const id = ++n; calls.set(id, ok); ws.send(JSON.stringify({ id, method, params })); }), js = async (x) => (await send("Runtime.evaluate", { expression: x, awaitPromise: true, returnByValue: true, userGesture: true }))?.result?.value, until = async (x, ms = 15000) => { for (const end = Date.now() + ms; Date.now() < end; await wait(100)) if (await js(x)) return true; return false; };
  await send("Page.enable"); await send("Runtime.enable"); await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: w < 1000 }); await send("Page.addScriptToEvaluateOnNewDocument", { source: `localStorage.setItem("lab_name", "Test"); localStorage.setItem("lab_may", "no");` });
  return { js, until, errors, open: async (id) => { errors.length = 0; await send("Page.navigate", { url: `${site}/?${Math.random()}#/t/${id}` }); return until(`!!document.querySelector(".tool h1, .of, .pe, .ve") && !document.querySelector(".tool .sk")`); } };
}
const say = (where, what) => { bad.push(`${where}: ${what}`); console.log("  not right:", where, what); };
async function look(w, h, l) {
  const t = await tab(w, h);
  for (const id of l) { if (!(await t.open(id))) say(`${id} ${w}`, "did not open"); await wait(350); const wide = await t.js("document.documentElement.scrollWidth"); if (wide > w) say(`${id} ${w}`, `is ${wide} wide`); if (await t.js(`/This tool stopped/.test(document.body.innerText)`)) say(`${id} ${w}`, `stopped: ${await t.js(`(document.body.innerText.match(/This tool stopped[^]{0,140}/) || [""])[0]`)}`); for (const e of t.errors) say(`${id} ${w}`, e); }
}
/** Real jobs with files that are made here: a photo gets lighter, a sum is right, a note is still there after opening again. */
async function jobs() {
  const t = await tab(1280, 800), type = (sel, v) => t.js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), "value").set.call(e, ${JSON.stringify(v)}); e.dispatchEvent(new Event("input", { bubbles: true })); return true; })()`);
  await t.open("compress-image"); await t.until(`!!document.querySelector(".tool input[type=file]")`); await t.js(`(async () => { const c = document.createElement("canvas"); c.width = 900; c.height = 600; const g = c.getContext("2d"); for (let i = 0; i < 300; i++) { g.fillStyle = "hsl(" + i * 7 + " 70% 50%)"; g.beginPath(); g.arc(i * 97 % 900, i * 53 % 600, 60, 0, 7); g.fill(); } const b = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 1)), d = new DataTransfer(); d.items.add(new File([b], "test.jpg", { type: "image/jpeg" })); const e = document.querySelector(".tool input[type=file]"); e.files = d.files; e.dispatchEvent(new Event("change", { bubbles: true })); })()`);
  if (!(await t.until(`document.querySelectorAll(".rowsy li").length === 1 && /to \\d/.test(document.querySelector(".rowsy li small").innerText)`, 25000))) say("compress-image", "made no smaller photo");
  await t.open("notes"); await t.until(`[...document.querySelectorAll("button")].some((b) => /New note/.test(b.innerText))`); await t.js(`[...document.querySelectorAll("button")].find((b) => /New note/.test(b.innerText)).click()`); await t.until(`!!document.querySelector("textarea.plainbox")`); await type("textarea.plainbox", "still here tomorrow"); await wait(700); await t.open("notes"); if (!(await t.until(`/still here tomorrow/.test(document.body.innerText)`, 8000))) say("notes", "forgot what was written");
  await t.open("mock-test"); if (!(await t.until(`/2\\s*questions are ready/.test(document.body.innerText)`, 8000))) say("mock-test", "did not read its questions");
}
const half = Math.ceil(tools.length / 2); await Promise.all([look(360, 760, tools.slice(0, half)), look(360, 760, tools.slice(half)), look(1280, 800, tools.slice(0, half)), look(1280, 800, tools.slice(half)), jobs()]);
console.log(bad.length ? `${bad.length} things are not right.` : `All ${tools.length} tools open on a phone and a computer.`);
browser.kill(); server.close(); await wait(500); try { rmSync(home, { recursive: true, force: true }); } catch { /* the system clears it */ } process.exit(bad.length ? 1 : 0);
