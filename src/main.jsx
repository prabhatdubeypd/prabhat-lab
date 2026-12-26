import "./sent.js";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import "@fontsource-variable/inter-tight";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/fraunces/full.css";
import "./lab.css";
import "./desk.css";
import "./phone.css";
import "./small.css";
import "./calm.css";
import "./tone.js";
import "./install.js";
import "./fromext.js";
import { installed } from "./install.js";
import App from "./App.jsx";
import { begin, lang } from "./lang.js";
import { goodNet, rest, weak } from "./weak.js";
if (weak) document.documentElement.dataset.lite = "";

// Links to tools have real addresses, for search engines and for a new tab. A plain click stays in the app.
addEventListener("click", (e) => { if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; const a = e.target.closest?.("a[href^='/']"), m = a && !a.target && a.getAttribute("href").match(/^\/(t|how|tools)(?:\/([\w-]+))?\/$/); if (!m) return; e.preventDefault(); location.hash = `#/${m[1]}${m[2] ? `/${m[2]}` : ""}`; });

// In another language the words come first, so the page does not jump from English.
const draw = () => createRoot(document.getElementById("root")).render(<App />);
if (lang === "en") draw(); else begin().finally(draw);

/** All tools for use without internet: only on good internet, and when the person is not in the middle of something. */
function later(r) {
  let touched = Date.now(); const mark = () => { touched = Date.now(); }; for (const k of ["pointerdown", "keydown", "scroll", "hashchange"]) addEventListener(k, mark, { passive: true });
  const t = setInterval(() => { if (document.hidden || Date.now() - touched < 12000 || !(installed() || goodNet())) return; clearInterval(t); rest(() => r.active?.postMessage("rest")); }, 5000);
}

if (import.meta.env.PROD) {
  // An old open page can ask for a file that a new version replaced: load the new version, once.
  addEventListener("vite:preloadError", () => { const last = Number(sessionStorage.getItem("lab_again") || 0); if (navigator.onLine && Date.now() - last > 60000) { sessionStorage.setItem("lab_again", String(Date.now())); location.reload(); } });
  if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).then(() => navigator.serviceWorker.ready).then((r) => { if (installed()) setTimeout(() => r.active?.postMessage("reader"), 9000); later(r); setTimeout(() => { if (installed() || goodNet()) import("./ready.js").then((m) => m.again(installed() && goodNet())); }, 25000); }).catch(() => {}));
}

// Last of all, when the page is ready and resting: Pip in the tab.
addEventListener("load", () => (window.requestIdleCallback || setTimeout)(() => { import("./tabpip.js").then((m) => m.livePip()).catch(() => {}); import("./ring.js").then((m) => m.watch()).catch(() => {}); }));
