import { lazy, Suspense, useState } from "react";
import Start from "./Start.jsx";
import { PAPERS } from "./paper.js";
import { WORDS, toWord } from "./old.js";
import { newId } from "./store.js";
import { leaveTo, openTab, useWanted } from "./tabs.js";
import { small } from "./small.js";
import { base, useTask } from "../tools/use.js";
import { remember } from "../tools/recent.js";
import { Busy } from "../tools/kit.jsx";

const Edit = lazy(() => import("./WordEdit.jsx"));
const mini = (l) => l && <>{l.map((t, i) => <span key={i} style={{ display: "block", minHeight: "1em", fontWeight: i ? 400 : 700, fontSize: i ? undefined : 8 }}>{t}</span>)}</>;
export function Word() {
  const [doc, setDoc] = useState(null), task = useTask();
  const open = (f, kept) => task.run(async ({ step }) => { await step(null, "Opening your document…"); const { bytes, note } = await toWord(f); if (!kept) remember([f]); const id = kept?.id || newId(), name = kept?.name || base(f.name); openTab({ id, kind: "word", name, file: f }); setDoc({ id, name, bytes, note, reading: !kept && small() }); });
  useWanted("word", open);
  const fresh = (n, [blocks, more]) => task.run(async () => { const { docxOf } = await import("./make.js"), l = blocks(); const id = newId(), name = n === "Blank page" ? "Document" : n, b = await docxOf(l, { title: n, ...more }); openTab({ id, kind: "word", name, file: new File([b], `${name}.docx`) }); setDoc({ id, name, bytes: await b.arrayBuffer(), note: "New document" }); });
  return <><Start kind="word" accept={WORDS} title="Open a document" hint="DOCX, DOC, ODT, RTF, TXT, Markdown or HTML" open={open} news={PAPERS.map(([n, l, make, more]) => [n, mini(l), [make, more]])} fresh={fresh} note={<Busy task={task}>Opening…</Busy>} />
    {doc && <Suspense fallback={<div className="lab of"><div className="of-body"><div className="of-wait" role="status"><i aria-hidden="true" /><b>Getting the editor ready…</b><p className="hush">It is only slow the first time.</p></div></div></div>}><Edit key={doc.id} {...doc} close={(next) => leaveTo(doc.id, next, () => setDoc(null))} /></Suspense>}</>;
}
