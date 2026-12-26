import { lazy, Suspense, useEffect, useState } from "react";
import { flushSync } from "react-dom";
import Tool from "./Tool.jsx";
import { get, ready } from "./tools/data.js";
import { collect, hand, homeOf, receive, tidy, toolsFor } from "./tools/inbox.js";
import { toolOf } from "./tools/list.js";
import Ask from "./Ask.jsx";
import { Everything } from "./About.jsx";
import Done from "./Done.jsx";
import Fresh from "./Fresh.jsx";
import Undo from "./Undo.jsx";
import { forWords } from "./wish.js";
import { put } from "./tools/data.js";
import { weak } from "./weak.js";
import { Dock, Me, Saved, Shelf, Start, Up } from "./Phone.jsx";
import { preview, useUi, useWide, way } from "./ui.js";
import { BuildSkel, StudioSkel } from "./Skel.jsx";

// Every page is its own small download
const build = () => import("./Home.jsx");
const Home = lazy(build), View = lazy(() => import("./View.jsx")), RemotePage = lazy(() => import("./tools/remotepage.jsx")), SendPage = lazy(() => import("./tools/Beam.jsx")), Welcome = lazy(() => import("./Pip.jsx")), Inbox = lazy(() => import("./Inbox.jsx")), Privacy = lazy(() => import("./Privacy.jsx")), Ready = lazy(() => import("./Ready.jsx")), AndroidApp = lazy(() => import("./AndroidApp.jsx")), Guides = lazy(() => import("./Guides.jsx")), Compare = lazy(() => import("./Compare.jsx")), News = lazy(() => import("./News.jsx")), Studio = lazy(() => import("./Studio.jsx"));
/** Fetches what the next page needs. It rarely takes longer than the wait below, so most pages open with no skeleton at all. */
const warm = ([page, id]) => Promise.race([(page === "t" ? Promise.resolve(toolOf(id)?.load()) : page === "build" ? build() : Promise.resolve()).catch(() => {}), new Promise((ok) => setTimeout(ok, 110))]);

/** Shared from WhatsApp or another app. One PDF opens for reading at once; anything else asks what to do. */
async function fetchShared() { const l = await collect().catch(() => null); if (l?.length !== 1) return; const home = homeOf(l[0]), to = home ? [home] : toolsFor(l); if (to.length === 1) { hand(l); location.replace(`#/t/${to[0]}`); } }
/** The page had to load again after a tool was opened for a shared file: that tool gets the file now. */
const fetchAgain = () => (/[?&]shared=/.test(location.search) ? collect().then((l) => { if (l?.length) hand(l, true); }) : tidy()).catch(() => {});
const read = () => location.hash.replace(/^#\/?/, "").split("/").map((p) => { try { return decodeURIComponent(p); } catch { return p; } });
const embed = new URLSearchParams(location.search).has("embed"); // inside somebody else's website: only the tool
const TABS = ["", "tools", "saved", "me"];
const calm = (p) => !["edit", "view", "gh"].includes(p);

export default function App() {
  const [[page, id, ...rest], set] = useState(read);
  const [name, setName] = useState(() => localStorage.getItem("lab_name") || (preview ? "friend" : ""));
  const ui = useUi(), wide = useWide();
  const [up, setUp] = useState(false), [boot] = useState(() => document.getElementById("boot")?.innerHTML || "");
  useEffect(() => {
    let was = read()[0], turn = 0;
    const go = async () => {
      const mine = ++turn; await warm(read()); if (read()[0] === "open") await fetchShared(); if (mine !== turn) return;
      const next = read(), soft = calm(was) && calm(next[0]) && !weak && document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches;
      // like an app: going into something slides in, coming back slides out, and the menu's own pages only fade
      document.documentElement.dataset.go = TABS.includes(was) && TABS.includes(next[0]) ? "tab" : way() < 0 ? "out" : "in";
      was = next[0];
      if (soft) { const v = document.startViewTransition(() => flushSync(() => set(next))); v.ready.catch(() => {}); v.finished.catch(() => {}); } else set(next); // a quick second tap skips the first animation
    };
    addEventListener("hashchange", go);
    ready.then(() => { document.documentElement.toggleAttribute("data-big", get("set-big", false)); setUp(true); }); if (read()[0] === "open") fetchShared(); else fetchAgain();
    return () => removeEventListener("hashchange", go);
  }, []);
  // a file dropped or pasted where no tool is waiting for one
  useEffect(() => {
    if (page === "t" || !calm(page)) return;
    const take = (l) => { receive(l); location.hash = "#/open"; }, over = (e) => { if ([...e.dataTransfer.types].includes("Files")) e.preventDefault(); };
    const drop = (e) => { if (e.defaultPrevented || !e.dataTransfer?.files.length) return; e.preventDefault(); take(e.dataTransfer.files); }, paste = (e) => { if (!e.defaultPrevented && e.clipboardData?.files.length) { e.preventDefault(); return take(e.clipboardData.files); }
      // words that nobody is waiting for: Pip names the tool for them
      if (e.defaultPrevented || e.target.closest?.("input, textarea, [contenteditable]") || document.querySelector("dialog[open]")) return; const text = e.clipboardData?.getData("text/plain") || "", w = forWords(text); if (w) dispatchEvent(new CustomEvent("lab-undo", { detail: { said: w[1], does: "Open it", back: () => { if (w[2]) put(w[2], text); else navigator.clipboard?.writeText(text).catch(() => {}); location.hash = `#/t/${w[0]}`; } } })); };
    addEventListener("dragover", over); addEventListener("drop", drop); addEventListener("paste", paste);
    return () => { removeEventListener("dragover", over); removeEventListener("drop", drop); removeEventListener("paste", paste); };
  }, [page]);
  if (page === "edit" && id) return <Suspense fallback={<StudioSkel />}><Studio key={id} id={id} /></Suspense>;
  if ((page === "view" && id) || (page === "gh" && id && rest[0])) return <Suspense fallback={<p className="wait">Opening the project…</p>}><View key={location.hash} from={page === "view" ? { packed: id } : { repo: `${id}/${rest[0]}` }} /></Suspense>;
  if (page === "send") return <Suspense fallback={<p className="wait">Connecting…</p>}><div className="lab"><SendPage key={id} code={id} /></div></Suspense>;
  if (page === "remote") return <Suspense fallback={<p className="wait">Connecting…</p>}><RemotePage key={id} code={id} /></Suspense>;
  // the same shapes index.html painted, so nothing jumps
  const still = <div className="lab" aria-hidden="true" dangerouslySetInnerHTML={{ __html: boot }} />;
  if (!up) return still;
  const save = (n) => { const x = n || "friend"; try { localStorage.setItem("lab_name", x); } catch { /* storage is off: it lasts for this visit */ } setName(x); };
  const where = page === "saved" || page === "me" ? page : page === "build" ? "build" : page === "tools" || page === "t" || page === "open" || page === "privacy" || page === "offline" || page === "how" || page === "new" || page === "compare" || page === "app" ? "tools" : "home";
  if (where === "home" && !name && !embed) return <Suspense fallback={still}><div className="lab"><Welcome onName={save} /><Everything /><Ask /></div></Suspense>;
  if (ui) {
    const tab = TABS.includes(page), tool = page === "t", side = tool && ui !== "phone" && wide, on = tab ? page : tool || page === "open" ? "tools" : page === "build" || !["how", "new", "privacy", "offline", "compare", "app"].includes(page) ? "" : "me";
    const body = tool ? <Tool id={id} /> : page === "tools" ? <Shelf /> : page === "saved" ? <Saved /> : page === "me" ? <Me name={name} onName={save} /> : page === "build" ? <><Up title="Build a website" /><Suspense fallback={<BuildSkel />}><Home /></Suspense></> : ["privacy", "offline", "how", "new", "open", "compare", "app"].includes(page) ? <><Up /><Suspense fallback={null}>{page === "privacy" ? <Privacy /> : page === "offline" ? <Ready /> : page === "app" ? <AndroidApp /> : page === "how" ? <Guides id={id} /> : page === "compare" ? <Compare /> : page === "new" ? <News /> : <Inbox />}</Suspense></> : <Start name={name} />;
    return <div className="lab is-app" data-page={tool ? "tool" : undefined} data-side={side || undefined}><Dock page={on} name={name} onName={save} hidden={tool && ui === "phone"} tool={tool ? id : ""} />{side && <Shelf at={id} />}{body}<Ask /><Done key={tool ? id : page} id={tool ? id : ""} /><Undo /><Fresh busy={tool} /></div>;
  }
  return <div className="lab" data-page={page === "t" ? "tool" : undefined}><a className="by-pip" href={`${location.origin}/${location.hash}`} target="_blank" rel="noopener noreferrer">Pip Lab</a>{page === "t" ? <Tool id={id} /> : <Shelf />}<Done key={id} id={page === "t" ? id : ""} /><Undo /></div>;
}
