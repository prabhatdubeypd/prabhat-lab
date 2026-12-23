import { useEffect, useState } from "react";
import { Busy, Drop, Num, Save, Seg, Tick } from "./kit.jsx";
import { Name, Page } from "./pages.jsx";
import { PDF, usePdf } from "./usepdf.js";
import { flatten, openPdf, parts, squeeze, under, weigh } from "./pdf.js";
import { useSaved } from "./data.js";
import { num, size, useTask, zipAll } from "./use.js";

const GOALS = [["form", "Online form"], ["whatsapp", "WhatsApp"], ["email", "Email"], ["size", "My size"], ["best", "Best quality"]], LIMIT = { whatsapp: 5e6, email: 10e6 };

export function CompressPdf() {
  const task = useTask(), [pdf, open, clear] = usePdf(task), [goal, setGoal] = useSaved("squeeze", "form"), [kb, setKb] = useSaved("squeeze-kb", "200"), [unit, setUnit] = useSaved("squeeze-unit", "KB"), [grey, setGrey] = useSaved("set-compress-pdf-grey", false), [heavy, setHeavy] = useState(null), [out, setOut] = useState(null), [after, setAfter] = useState(null), [cut, setCut] = useState(null);
  const re = (f) => (v) => { f(v); setOut(null); setAfter(null); setCut(null); }, typed = goal === "form" || goal === "size", most = typed ? num(kb) * (unit === "MB" ? 1e6 : 1000) : LIMIT[goal] || 0;
  useEffect(() => { if (!pdf) return; let on = true; weigh(pdf.bytes).then((w) => on && setHeavy(w), () => {}); return () => { on = false; setHeavy(null); }; }, [pdf]);
  useEffect(() => () => { after?.close(); }, [after]);
  const show = async (b) => { setOut(b); setAfter(await openPdf(new File([b.blob], "after.pdf"))); };
  const go = () => task.run(async (t) => {
    if (!most) { const b = grey ? await flatten(pdf.doc, 170, 0.75, t.step, t.signal, true) : await squeeze(pdf.bytes, 1900, 0.76, t.step); return show({ blob: b, way: grey ? "flat" : "keep" }); }
    if (most < 5000) throw new Error("Type a size of at least 5 KB.");
    if (pdf.size <= most && !grey) return show({ blob: new Blob([pdf.bytes], { type: "application/pdf" }), way: "same" });
    return show(await under(pdf, most, t, grey));
  });
  const split = () => task.run(async ({ step }) => { const l = await parts(new Uint8Array(await out.blob.arrayBuffer()), pdf.n, most, step); setCut({ n: l.length, ok: l.every((b) => b.size <= most), blob: await zipAll(l.map((b, i) => [`${pdf.name}-part-${i + 1}.pdf`, b])) }); });
  if (!pdf) return <div className="c pane"><Drop accept={PDF} title="Drop a PDF here" onFiles={([f]) => { setOut(null); setAfter(null); setCut(null); open(f); }} /><Busy task={task} /></div>;
  const share = heavy ? heavy.all / pdf.size : 0, guess = heavy ? pdf.size - heavy.all * 0.62 : 0, mean = heavy ? heavy.all / pdf.n : 0, top = heavy && pdf.n > 2 ? heavy.pages.map((b, i) => [i + 1, b]).filter(([, b]) => b > mean * 1.8 && b > pdf.size * 0.12).sort((a, b) => b[1] - a[1]).slice(0, 4) : [];
  const less = out ? out.blob.size < pdf.size * 0.99 : false, fits = out && (!most || out.blob.size <= most);
  return <div className="split"><div className="c pane"><Name pdf={pdf} clear={clear} />
    {heavy && <p className="hush">{share < 0.15 ? "This PDF is mostly text, so there is not much to take away without turning pages into pictures." : `Pictures are ${Math.round(share * 100)}% of this file. In good quality it can become about ${size(guess)}.`}{top.length > 0 && ` The heaviest: page ${top.map(([n, b]) => `${n} (${size(b)})`).join(", ")}.`}</p>}
    <Seg label="What is it for" value={goal} onChange={re(setGoal)} options={GOALS} />
    {typed && <><div className="row nowrap" style={{ alignItems: "end" }}><div className="grow"><Num label="Must be under" value={kb} onChange={re(setKb)} /></div><Seg label="" value={unit} onChange={re(setUnit)} options={["KB", "MB"]} /></div><div className="row chips">{["100", "200", "500"].map((v) => <button key={v} type="button" className="b" aria-pressed={kb === v && unit === "KB"} onClick={() => { re(setKb)(v); setUnit("KB"); }}>{v} KB</button>)}<button type="button" className="b" aria-pressed={kb === "1" && unit === "MB"} onClick={() => { re(setKb)("1"); setUnit("MB"); }}>1 MB</button></div></>}
    {LIMIT[goal] && <p className="hush">Aims for under {size(LIMIT[goal])}, which sends quickly.</p>}{goal === "best" && <p className="hush">Only the pictures get lighter. Words stay sharp and can be copied.</p>}
    <Tick label="Black and white, for scanned papers" value={grey} onChange={re(setGrey)} /><Busy task={task} />{!out && <button type="button" className="b lime" disabled={task.busy || (typed && !most)} onClick={go}>Make it smaller</button>}</div>
    <div className="c pane live">{out ? <>
      {out.way === "same" ? <p><b>Nothing to do.</b> It is {size(pdf.size)}, already under {size(most)}.</p> : !fits ? <p className="oops">The smallest it can be is {size(out.blob.size)}, which is still over {size(most)}. {pdf.n > 1 ? "You can cut it into parts, or ask if a bigger file is allowed." : "Ask if a bigger file is allowed."}</p> : !less && <p className="oops">This file is already as light as it gets. Keep the original.</p>}
      {out.way === "flat" && less && <p className="hush">To get this small, pages became pictures. Words can no longer be copied, so zoom in and check that small letters are clear.</p>}
      {less && <Save was={pdf.size} blob={out.blob} name={`${pdf.name}-small.pdf`} note={`${Math.min(99, Math.round((1 - out.blob.size / pdf.size) * 100))}% smaller`} />}
      {!fits && pdf.n > 1 && (cut ? <><p>{cut.ok ? `${cut.n} parts, each under ${size(most)}.` : `${cut.n} parts. Some single pages are still over ${size(most)}.`}</p><Save blob={cut.blob} name={`${pdf.name}-parts.zip`}>Download the parts</Save></> : <div className="row"><button type="button" className="b" disabled={task.busy} onClick={split}>Cut it into parts under {size(most)}</button></div>)}
      {after && less && <div className="cols tight">{[[pdf, "Before"], [after, "After"]].map(([p, l]) => <figure key={l} style={{ margin: 0 }}><Page doc={p.doc} n={1} width={900} /><figcaption className="hush" style={{ paddingTop: 6 }}>{l}</figcaption></figure>)}</div>}</> : <Page doc={pdf.doc} n={1} width={700} style={{ maxWidth: 420, width: "100%", margin: "auto" }} />}</div></div>;
}
