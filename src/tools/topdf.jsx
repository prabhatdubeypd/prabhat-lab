import { useEffect, useRef, useState } from "react";
import { Printer } from "lucide-react";
import { Area, Busy, Drop, Pick, Save, Seg, Tick } from "./kit.jsx";
import { Leaf } from "./pages.jsx";
import { openPdf } from "./pdf.js";
import { convert } from "./office.js";
import { printOut } from "./pageup.js";
import { said } from "./usepdf.js";
import { base, size, useTask } from "./use.js";

const SIZES = [["a4", "A4"], ["letter", "Letter"], ["a3", "A3"], ["a5", "A5"]], TURN = [["auto", "Find it"], ["tall", "Upright"], ["wide", "Sideways"]];
/** Holds the finished PDF and tidies up when another one takes its place. */
function useMade(task) {
  const [r, setR] = useState(null), hold = useRef(null), drop = () => { hold.current?.close(); hold.current?.pdf.close(); hold.current = null; }; useEffect(() => drop, []);
  return { r, clear: () => { drop(); setR(null); }, make: (kind, what, o, name) => task.run(async (t) => { const x = await convert(kind, what, t, o, name), pdf = await openPdf(new File([x.blob], `${name}.pdf`)); drop(); hold.current = { ...x, pdf }; setR(hold.current); return true; }) };
}
function Result({ m, name, n, setN, task }) { const { r } = m; return r ? <Leaf pdf={r.pdf} n={Math.min(n, r.n)} setN={setN} wide={r.pages[0].w > r.pages[0].h ? 900 : 720} /> : <p>{task.busy ? "Laying out the pages…" : `${name} is ready to be changed.`}</p>; }
function Out({ m, name }) { const { r } = m; return r && <>{r.notes.map((t) => <p key={t} className="hush" role="status">{t}</p>)}<Save blob={r.blob} name={`${name}.pdf`} note={said(r.n)} />{r.print && <button type="button" className="b" onClick={() => { const [els, page] = r.print(); printOut(els, r.css, page, name); }}><Printer size={16} />Print it, or save it with sharper letters</button>}</>; }

const WHAT = {
  word: { accept: ".docx,.doc,application/vnd.openxmlformats-officedocument.wordprocessingml.document", title: "Drop a Word file here", hint: "DOCX. It stays on your device." },
  excel: { accept: ".xlsx,.xlsm,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", title: "Drop an Excel file here", hint: "XLSX. Every sheet with something in it becomes pages." },
  slides: { accept: ".pptx,.ppt,application/vnd.openxmlformats-officedocument.presentationml.presentation", title: "Drop a PowerPoint file here", hint: "PPTX. Every slide becomes a page." },
};
function Office({ kind }) {
  const task = useTask(), m = useMade(task), [f, setF] = useState(null), [n, setN] = useState(1), [o, setO] = useState({ paper: "a4", turn: "auto", lines: false, names: false, big: false }), name = f ? base(f.name) : "", go = (file, how) => { setN(1); m.make(kind, file, how, base(file.name)); }, set = (k) => (v) => { const q = { ...o, [k]: v }; setO(q); go(f, q); }, w = WHAT[kind];
  if (!f) return <div className="c pane"><Drop accept={w.accept} title={w.title} hint={w.hint} onFiles={([x]) => { setF(x); go(x, o); }} /></div>;
  return <div className="split"><div className="c pane"><div className="row apart"><span><b style={{ overflowWrap: "anywhere" }}>{f.name}</b> <span className="hush">{size(f.size)}</span></span><button type="button" className="b" onClick={() => { task.cancel(); m.clear(); setF(null); }}>Another file</button></div>{kind === "excel" && <><Pick label="Paper" value={o.paper} onChange={set("paper")} options={SIZES} /><Seg label="Which way" value={o.turn} onChange={set("turn")} options={TURN} /><Tick label="Lines around every cell" value={o.lines} onChange={set("lines")} /><Tick label="Sheet names on top" value={o.names} onChange={set("names")} /><Tick label="Small sheets a little bigger" value={o.big} onChange={set("big")} /></>}<Busy task={task} /><Out m={m} name={name} /></div>
    <div className="c pane live"><Result m={m} name={f.name} n={n} setN={setN} task={task} />{m.r && <p className="hush">Words can be searched and copied. Look through the pages once: letters this device does not have are swapped for close ones.</p>}</div></div>;
}
export const WordToPdf = () => <Office kind="word" />;
export const ExcelToPdf = () => <Office kind="excel" />;
export const PptToPdf = () => <Office kind="slides" />;

export function HtmlToPdf() {
  const task = useTask(), m = useMade(task), [code, setCode] = useState(""), [name, setName] = useState("page"), [n, setN] = useState(1), [o, setO] = useState({ paper: "a4", turn: "tall", edge: 38, screen: "page", long: false }), set = (k) => (v) => { setO({ ...o, [k]: v }); m.clear(); };
  return <div className="split"><div className="c pane"><Drop small accept=".html,.htm,text/html" title="Open an HTML file" onFiles={async ([f]) => { setCode(await f.text()); setName(base(f.name)); m.clear(); }} /><Area label="Or paste the code of a page" rows={7} value={code} spellCheck={false} placeholder="<h1>Hello</h1>" onChange={(v) => { setCode(v); if (m.r) m.clear(); }} /><Pick label="Paper" value={o.paper} onChange={set("paper")} options={SIZES} /><Seg label="Which way" value={o.turn} onChange={set("turn")} options={TURN.slice(1)} /><Seg label="Page looks like on" value={o.screen} onChange={set("screen")} options={[["page", "Paper"], ["390", "Phone"], ["820", "Tablet"], ["1280", "Computer"]]} /><Seg label="Edge" value={o.edge} onChange={set("edge")} options={[[0, "None"], [38, "Normal"], [76, "Wide"]]} /><Tick label="One long page, never cut" value={o.long} onChange={set("long")} /><Busy task={task} />{m.r ? <Out m={m} name={name} /> : <button type="button" className="b lime" disabled={!code.trim() || task.busy} onClick={() => { setN(1); m.make("web", code, o, name); }}>Make the PDF</button>}</div>
    <div className="c pane live"><Result m={m} name="Your page" n={n} setN={setN} task={task} /><p className="hush">A website cannot open the address of another website for you. Save the page first: press Ctrl and S in the browser, then open that file here.</p></div></div>;
}
