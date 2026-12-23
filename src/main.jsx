import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import "@fontsource-variable/inter-tight";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/fraunces/full.css";
import "./lab.css";
import "./desk.css";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(<App />);

if (import.meta.env.PROD) {
  // An old open page can ask for a file that a new version replaced: load the new version, once.
  addEventListener("vite:preloadError", () => { const last = Number(sessionStorage.getItem("lab_again") || 0); if (navigator.onLine && Date.now() - last > 60000) { sessionStorage.setItem("lab_again", String(Date.now())); location.reload(); } });
  if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).then(() => navigator.serviceWorker.ready).then((r) => { if (!navigator.connection?.saveData) setTimeout(() => r.active?.postMessage("rest"), 4000); }).catch(() => {}));
}
