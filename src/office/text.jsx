import { ENGLISH } from "../region.js";
import { lazy, Suspense, useState } from "react";
import Start from "./Start.jsx";
import { newId } from "./store.js";
import { leaveTo, openTab, useWanted } from "./tabs.js";
import { small } from "./small.js";
import { readText, TEXTS } from "./textwork.js";
import { base, useTask } from "../tools/use.js";
import { remember } from "../tools/recent.js";
import { Busy } from "../tools/kit.jsx";

const Edit = lazy(() => import("./TextEdit.jsx"));
const endOf = (n) => (/\.([a-z0-9]{1,8})$/i.exec(n)?.[1] || "txt").toLowerCase();
const mini = (...l) => <>{l.map((t, i) => <span key={i} style={{ display: "block", minHeight: "1em", fontWeight: /^#/.test(t) ? 700 : 400 }}>{t}</span>)}</>, day = () => new Date().toLocaleDateString(ENGLISH, { day: "numeric", month: "long", year: "numeric" });
const NEW = [["Empty text", null, () => ["txt", ""]], ["Empty Markdown", mini("# Title", "Some **bold** words", "- one", "- two"), () => ["md", "# Title\n\n"]],
  ["Meeting notes", mini("# Meeting", "Who was there", "## Decided", "- [ ] Next step"), () => ["md", `# Meeting, ${day()}\n\n**Who was there:** \n\n## Talked about\n\n- \n\n## Decided\n\n- \n\n## Next steps\n\n- [ ] Who does what, until when\n`]],
  ["README", mini("# Project", "What it does", "## Start", "```npm start```"), () => ["md", "# Project name\n\nOne or two lines on what it does and who it is for.\n\n## Start\n\n```\nnpm install\nnpm start\n```\n\n## How to use it\n\n1. \n2. \n\n## Licence\n\nMIT\n"]],
  ["Study notes", mini("# Chapter", "> In one line", "| Word | Means |"), () => ["md", "# Chapter\n\n> The whole chapter in one line.\n\n## Main points\n\n1. \n2. \n3. \n\n## Words to remember\n\n| Word | What it means |\n| --- | --- |\n|  |  |\n\n## Questions for myself\n\n- \n"]],
  ["To-do list", mini("- [ ] First", "- [ ] Second", "- [x] Done"), () => ["md", `# To do, ${day()}\n\n- [ ] \n- [ ] \n- [ ] \n`]]];
export function TextDoc() {
  const [doc, setDoc] = useState(null), task = useTask();
  const open = (f, kept) => task.run(async ({ step }) => { await step(null, "Opening your file…"); if (f.size > 40e6) throw new Error("This text file is over 40 MB, which a browser page cannot edit."); const r = readText(new Uint8Array(await f.arrayBuffer())); if (!kept) remember([f]); const end = endOf(kept?.name || f.name) , id = kept?.id || newId(), name = kept?.name || f.name; openTab({ id, kind: "text", name, file: f }); setDoc({ id, name: base(name), end, ...r, reading: !kept && small() }); });
  useWanted("text", open);
  const fresh = (n, make) => { const [end, text] = make(), id = newId(), name = /^Empty/.test(n) ? "Text" : n; openTab({ id, kind: "text", name, file: new File([text], `${name}.${end}`) }); setDoc({ id, name, end, text, way: "utf-8", ends: "\n" }); };
  return <><Start kind="text" accept={TEXTS} title="Open a text file" hint="TXT, Markdown, CSV, JSON, LOG, HTML, code and subtitles" open={open} news={NEW} fresh={fresh} note={<Busy task={task}>Opening…</Busy>} />
    {doc && <Suspense fallback={<div className="lab of"><div className="of-body"><div className="of-wait" role="status"><i aria-hidden="true" /><b>Opening…</b></div></div></div>}><Edit key={doc.id} {...doc} close={(next) => leaveTo(doc.id, next, () => setDoc(null))} /></Suspense>}</>;
}
