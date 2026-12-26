// Opens a PDF for the PDF screen: from the computer, from the ones kept here, or one that was handed over by another tool.
import { lazy, Suspense, useState } from "react";
import Start from "./Start.jsx";
import { source } from "./pdfview.js";
import { fresh } from "./pdfwork.js";
import { getDoc, newId } from "./store.js";
import { leaveTo, openTab, useWanted } from "./tabs.js";
import { small } from "./small.js";
import { rectOut } from "./pdfbits.js";
import { fromPics } from "./pdfout.js";
import { INKS } from "../tools/marks.js";
import { get as recall } from "../tools/data.js";
import { base, useTask } from "../tools/use.js";
import { remember } from "../tools/recent.js";
import { Busy } from "../tools/kit.jsx";

const Edit = lazy(() => import("./PdfEdit.jsx")), FillMany = lazy(() => import("./FillMany.jsx")), A4 = [595.28, 841.89];
const sizes = async (srcs) => { const d = {}; for (const p of srcs.values()) for (let i = 1; i <= Math.min(p.n, 40); i++) { const v = (await p.doc.getPage(i)).getViewport({ scale: 1 }); d[`${p.id}|${i}`] = [v.width, v.height]; d.first ||= [v.width, v.height]; } return d; };
async function about(doc) { const m = await doc.getMetadata().catch(() => null), i = m?.info || {}, d = /D:(\d{4})(\d\d)(\d\d)/.exec(i.CreationDate || ""); return { title: i.Title || "", author: i.Author || "", made: i.Creator || i.Producer || "", version: i.PDFFormatVersion || "", day: d ? `${d[3]}/${d[2]}/${d[1]}` : "" }; }
/** Highlights that were made in the older reader come along. */
function older(key, s) { const l = recall("marks", {})[key]; if (!l?.length) return s; return { ...s, items: l.flatMap((m) => m.at.flatMap((a) => { const p = s.pages[a.n - 1]; if (!p) return []; const o = { id: newId(), p: p.id, t: 0, say: true, at: Date.now(), color: INKS[m.color] || "#ffe45c", note: a === m.at[0] ? m.note || "" : "" }; if (a.r.length) return [{ ...o, kind: "mark", style: "hi", r: a.r, words: m.text }]; const b = rectOut(0, { x: 0.93, y: 0.02, w: 0, h: 0 }); return [{ ...o, kind: "note", x: b.x, y: b.y }]; })) }; }

/** The bytes of a file; a locked one is opened with its password first. */
async function unlocked(file, word) {
  try { return { p: await source(file) }; } catch (e) { if (e?.name !== "PasswordException") throw e; if (!word) return { ask: true }; }
  const { unlock } = await import("../tools/locks.js"); let b; try { b = await unlock(new Uint8Array(await file.arrayBuffer()), word); } catch { return { ask: true, wrong: true }; } b = b?.blob || b; return { p: await source(new File([b], file.name, { type: "application/pdf" })), word };
}
function Screen({ tab, title, hint }) {
  const [doc, setDoc] = useState(null), [lock, setLock] = useState(null), [word, setWord] = useState(""), [many, setMany] = useState(false), task = useTask();
  const show = async ({ id, name, s, srcs, from, note, reading, at0, warn }) => { const first = srcs.get(s.main); setLock(null); setDoc({ id, name, from, note, reading, at0, warn, tab, start: { s, first: s, srcs, dims: await sizes(srcs), info: await about(first.doc) } }); };
  const open = (f, kept, pass) => task.run(async ({ step }) => {
    await step(null, "Opening your PDF…"); const had = kept && (await getDoc(kept.id)), more = had?.more;
    if (more?.srcs?.length) { const srcs = new Map(); for (const x of more.srcs) srcs.set(x.id, await source(new File([x.bytes], `${x.name}.pdf`), x.id)); openTab({ id: kept.id, kind: "pdf", name: had.name }); return show({ id: kept.id, name: had.name, s: { ...more.s, lock: null }, srcs, from: more.from, note: "Saved in this browser", reading: false, warn: more.s.lock ? "Passwords are not kept here. Set the password again on the Protect tab before you save a copy." : "" }); }
    const r = await unlocked(f, pass); if (r.ask) { setWord(""); setLock({ file: f, kept, wrong: r.wrong }); return; }
    if (!kept) remember([f]); const key = `${base(f.name)}|${f.size}`, id = kept?.id || newId(), name = kept?.name || base(f.name), s = older(key, fresh(r.p)); if (r.word) s.lock = { word: r.word, print: true, copy: true, change: true };
    openTab({ id, kind: "pdf", name, file: f }); await show({ id, name, s, srcs: new Map([[r.p.id, r.p]]), from: key, note: r.word ? "Opened with its password" : "", reading: small() && !tab, at0: Math.min(r.p.n, recall("reading", {})[key] || 1) - 1 });
  });
  const blank = () => task.run(async () => { const p = await source(await fromPics([{ w: A4[0], h: A4[1] }])), id = newId(); p.name = "Document"; openTab({ id, kind: "pdf", name: "New PDF" }); await show({ id, name: "New PDF", s: fresh(p), srcs: new Map([[p.id, p]]), from: "", note: "New PDF" }); }), images = (l) => task.run(async ({ step }) => { const { asPdf } = await import("./pdfwork.js"), srcs = new Map(); let s; for (const f of l) { await step(null, `Adding ${f.name}`); const p = await source(await asPdf(f)); srcs.set(p.id, p); if (!s) s = fresh(p); else s.pages.push(...fresh(p).pages); } const id = newId(), name = base(l[0].name); openTab({ id, kind: "pdf", name }); await show({ id, name, s, srcs, from: "", note: "New PDF" }); });
  useWanted("pdf", open); const off = () => setDoc((d) => { if (d) setTimeout(() => d.start.srcs.forEach((p) => p.close()), 800); return null; });
  if (many) return <Suspense fallback={<p className="wait">One moment…</p>}><FillMany close={() => setMany(false)} /></Suspense>;
  return <>{lock ? <form className="c pane stack" onSubmit={(e) => { e.preventDefault(); if (word) open(lock.file, lock.kept, word); }}><h2>This PDF is locked</h2><p>{lock.file.name} needs its password. Banks often use your birth date or part of your name. It is only used here, on this device.</p><label className="f"><span>Password</span><input type="password" autoFocus autoComplete="off" value={word} onChange={(e) => setWord(e.target.value)} /></label>{lock.wrong && <p role="alert" className="oops">That password does not open it.</p>}<div className="row"><button className="b lime" disabled={!word || task.busy}>Open</button><button type="button" className="b" onClick={() => setLock(null)}>Another file</button></div><Busy task={task}>Opening…</Busy></form>
    : <Start kind="pdf" accept="application/pdf,.pdf" title={title} hint={hint} open={open} news={[...(tab === "sign" ? [["Fill for many people", null, () => setMany(true)]] : []), ["Empty page", null, blank], ["Pictures to PDF", null, () => { const f = document.createElement("input"); f.type = "file"; f.accept = "image/*"; f.multiple = true; f.onchange = () => f.files.length && images([...f.files]); f.click(); }]]} fresh={(n, go) => go()} note={<Busy task={task}>Opening…</Busy>} />}
    {doc && <Suspense fallback={<div className="lab of" data-kind="pdf"><div className="of-body"><div className="of-wait" role="status"><i aria-hidden="true" /><b>Getting your PDF ready…</b><p className="hush">It is only slow the first time.</p></div></div></div>}><Edit key={doc.id} {...doc} close={(next) => { if (next === "stay") { off(); return; } leaveTo(doc.id, next, off); }} /></Suspense>}</>;
}
export const ReadPdf = () => <Screen title="Open a PDF" hint="Read, search, comment, edit, sign and convert it" />;
export const EditPdf = () => <Screen tab="edit" title="Open a PDF to change it" hint="Words, pictures, pages, shapes, links and more" />;
export const SignPdf = () => <Screen tab="sign" title="Open a PDF to sign it" hint="Sign, fill forms, add dates and ticks" />;
