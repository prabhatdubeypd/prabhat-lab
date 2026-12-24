import { lazy, Suspense, useState } from "react";
import Start from "./Start.jsx";
import { Look } from "./slideparts.jsx";
import { DECKS, DESIGNS, make } from "./decks.js";
import { openDeck, SLIDES } from "./slideout.js";
import { newId } from "./store.js";
import { leaveTo, openTab, useWanted } from "./tabs.js";
import { small } from "./small.js";
import { base, useTask } from "../tools/use.js";
import { remember } from "../tools/recent.js";
import { Busy } from "../tools/kit.jsx";

const Edit = lazy(() => import("./SlideEdit.jsx"));
export function PowerPoint() {
  const [doc, setDoc] = useState(null), task = useTask();
  const open = (f, kept) => task.run(async ({ step }) => { await step(null, "Opening your slides…"); const { z, note } = await openDeck(f); if (!kept) remember([f]); const id = kept?.id || newId(), name = kept?.name || base(f.name); openTab({ id, kind: "slides", name, file: f }); setDoc({ id, name, deck: z, note, reading: !kept && small(), showFirst: /\.pps[xm]?$/i.test(f.name) && !kept }); });
  useWanted("slides", open);
  const fresh = (n, [design, slides]) => task.run(async () => { const z = await make(design, slides), id = newId(), name = n === "Blank presentation" ? "Presentation" : n; openTab({ id, kind: "slides", name }); setDoc({ id, name, deck: z, note: "New presentation" }); });
  return <><Start kind="slides" accept={SLIDES} title="Open a presentation" hint="PPTX, PPT, PPSX or ODP" wide open={open} news={DECKS.map(([n, design, slides]) => [n, n === "Blank presentation" ? null : <Look key={n} d={DESIGNS.find((d) => d.n === design)} w="100%" />, [design, slides]])} fresh={fresh} note={<Busy task={task}>Opening…</Busy>} />
    {doc && <Suspense fallback={<div className="lab of"><div className="of-body"><div className="of-wait" role="status"><i aria-hidden="true" /><b>Getting the slides ready…</b><p className="hush">It is only slow the first time.</p></div></div></div>}><Edit key={doc.id} {...doc} close={(next) => leaveTo(doc.id, next, () => setDoc(null))} /></Suspense>}</>;
}
