import { ENGLISH } from "../region.js";
import { lazy, Suspense, useState } from "react";
import Start from "./Start.jsx";
import { BOOKS } from "./books.js";
import { bookOf, openBook, TABLES } from "./sheets.js";
import { newId } from "./store.js";
import { leaveTo, openTab, useWanted } from "./tabs.js";
import { small } from "./small.js";
import { base, useTask } from "../tools/use.js";
import { remember } from "../tools/recent.js";
import { Busy } from "../tools/kit.jsx";

const Edit = lazy(() => import("./ExcelEdit.jsx"));
const mini = (l) => l && <span className="of-mini">{l.map(([a, b], i) => <span key={i}><b>{a}</b><i>{typeof b === "number" ? b.toLocaleString(ENGLISH) : b}</i></span>)}</span>;
export function Excel() {
  const [doc, setDoc] = useState(null), task = useTask();
  const open = (f, kept) => task.run(async ({ step }) => { await step(null, "Opening your sheet…"); const { note, ...book } = await openBook(f); if (!kept) remember([f]); const id = kept?.id || newId(), name = kept?.name || base(f.name); openTab({ id, kind: "excel", name, file: f }); setDoc({ id, name, book, note, reading: !kept && small() }); });
  useWanted("excel", open);
  const fresh = (n, make) => { const id = newId(), name = n === "Blank sheet" ? "Sheet" : n; openTab({ id, kind: "excel", name }); setDoc({ id, name, book: bookOf(make()), note: "New sheet" }); };
  return <><Start kind="excel" accept={TABLES} title="Open a sheet" hint="XLSX, XLS, ODS or CSV" wide open={open} news={BOOKS.map(([n, l, make]) => [n, mini(l), make])} fresh={fresh} note={<Busy task={task}>Opening…</Busy>} />
    {doc && <Suspense fallback={<div className="lab of"><div className="of-body"><div className="of-wait" role="status"><i aria-hidden="true" /><b>Getting the sheet ready…</b><p className="hush">It is only slow the first time.</p></div></div></div>}><Edit key={doc.id} {...doc} close={(next) => leaveTo(doc.id, next, () => setDoc(null))} /></Suspense>}</>;
}
