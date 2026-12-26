import { useEffect, useRef, useState } from "react";
import { Camera, Eraser, Pencil, RotateCw, Trash2, Undo2, Zap } from "lucide-react";
import { Busy, Drop, Order, Pick, Save, Seg, Slide, Tick } from "./kit.jsx";
import { Corners } from "./corners.jsx";
import { PDFDocument, pdfBlob } from "./pdf.js";
import { corners, sharp, straighten, unseen } from "./scan.js";
import { fingers } from "./level.js";
import { said } from "./usepdf.js";
import { withReader } from "./ocr.js";
import { hider } from "./hide.js";
import { useSaved } from "./data.js";
import { canvas, download, picture, shrink, toBlob, useTask, zipAll } from "./use.js";
import { weak } from "../weak.js";

const KINDS = [["page", "Pages"], ["card", "ID card"], ["book", "Open book"]], LOOKS = [["auto", "Automatic"], ["clean", "Colour"], ["bw", "Black and white"], ["photo", "As it is"]], WHOLE = [[0, 0], [1, 0], [1, 1], [0, 1]], FLAT = [[0, 0], [0, 0]];
const CARD = 85.6 / 53.98, MM = 72 / 25.4, BLURRY = 45, uid = () => crypto.randomUUID();

/** From a photo and its corners to one finished page. */
async function build(p) {
  const i = await createImageBitmap(p.src); let c = straighten(i, p.q, p.look, p.kind === "card" ? 1500 : 2100, p.bend); i.close();
  if (p.side) { const m = Math.round((c.width * p.mid) / 100), w = p.side === "left" ? m : c.width - m, o = canvas(w, c.height); o.getContext("2d").drawImage(c, p.side === "left" ? 0 : -m, 0); c.width = 0; c = o; }
  if (p.kind === "card") { const tall = c.height > c.width, o = tall ? canvas(c.height / CARD, c.height) : canvas(c.width, c.width / CARD); o.getContext("2d").drawImage(c, 0, 0, o.width, o.height); c.width = 0; c = o; }
  for (let n = 0; n < (p.turn || 0); n++) { const o = canvas(c.height, c.width), g = o.getContext("2d"); g.translate(o.width, 0); g.rotate(Math.PI / 2); g.drawImage(c, 0, 0); c.width = 0; c = o; }
  const r = { ...p, blob: await toBlob(c, "image/jpeg", 0.84), w: c.width, h: c.height, thumb: shrink(c, 200).toDataURL("image/jpeg", 0.7) }; c.width = 0; return r;
}

/** The camera, with the page's edge drawn live. It can take the photo by itself when the phone is still. */
function Live({ kind, taken, onShot, onClose }) {
  const video = useRef(null), over = useRef(null), seen = useRef({ q: null, still: 0, ready: true, busy: false }), [auto, setAuto] = useSaved("scan-auto", true), [lamp, setLamp] = useState(null), [hint, setHint] = useState("Starting the camera…"), [bad, setBad] = useState(""), [flash, setFlash] = useState(0), track = useRef(null), snap = useRef(null);
  useEffect(() => {
    snap.current = async () => {
      const v = video.current, s = seen.current; if (s.busy || !v?.videoWidth) return; s.busy = true; s.ready = false; s.still = 0; setFlash((n) => n + 1); navigator.vibrate?.(30);
      const c = canvas(v.videoWidth, v.videoHeight); c.getContext("2d").drawImage(v, 0, 0); const b = await toBlob(c, "image/jpeg", 0.92); c.width = 0; onShot(new File([b], "page.jpg", { type: "image/jpeg" })); s.busy = false;
    };
  });
  useEffect(() => {
    let on = true, t = 0, stream; const v = video.current, wide = weak ? 1920 : 3840;
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: wide }, height: { ideal: Math.round(wide * 0.5625) } } }).then(async (s) => {
      stream = s; if (!on) return s.getTracks().forEach((x) => x.stop()); track.current = s.getVideoTracks()[0]; v.srcObject = s; await v.play().catch(() => {}); if (track.current.getCapabilities?.().torch) setLamp(false); return look();
    }).catch((e) => { if (on) setBad(e.name === "NotAllowedError" ? "The camera is blocked. Allow it in the browser’s site settings, or choose photos instead." : "No camera could be opened. Choose photos instead."); });
    const look = () => {
      if (!on) return; const s = seen.current;
      if (v.videoWidth && !document.hidden) {
        const small = canvas(v.videoWidth, v.videoHeight), k = 220 / Math.max(small.width, small.height); small.width *= k; small.height *= k; small.getContext("2d").drawImage(v, 0, 0, small.width, small.height);
        const q = corners(small), ok = !unseen(q), o = over.current, g = o.getContext("2d"); o.width = v.videoWidth / 4; o.height = v.videoHeight / 4;
        if (ok) { g.beginPath(); q.forEach(([x, y], i) => g[i ? "lineTo" : "moveTo"](x * o.width, y * o.height)); g.closePath(); g.fillStyle = "#dfff4f33"; g.fill(); g.strokeStyle = "#dfff4f"; g.lineWidth = Math.max(3, o.width / 130); g.lineJoin = "round"; g.stroke(); }
        const moved = ok && s.q ? Math.max(...q.map((p, i) => Math.hypot(p[0] - s.q[i][0], p[1] - s.q[i][1]))) : 1; s.still = moved < 0.018 ? s.still + 1 : 0; if (!ok || moved > 0.09) s.ready = true; s.q = ok ? q : null;
        setHint(!ok ? "Point at the page. A dark table helps." : !s.ready ? "Got it. Turn to the next page." : s.still < 2 ? "Hold still…" : "Page found"); if (s.auto && ok && s.ready && s.still >= 4) snap.current();
      }
      t = setTimeout(look, weak ? 320 : 200);
    };
    return () => { on = false; clearTimeout(t); stream?.getTracks().forEach((x) => x.stop()); };
  }, []);
  useEffect(() => { seen.current.auto = auto; }, [auto]);
  useEffect(() => { const k = (e) => { if (e.key === "Escape") onClose(); }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [onClose]);
  if (bad) return <><p role="alert" className="oops">{bad}</p><button type="button" className="b" onClick={onClose}>Close</button></>;
  return <div className="eye"><div className="eye-in"><video ref={video} muted playsInline aria-label="Camera" /><canvas ref={over} aria-hidden="true" />{flash > 0 && <i key={flash} />}<p role="status">{kind === "card" ? (taken % 2 ? "Now the back of the card. " : "Front of the card. ") : ""}{hint}</p></div>
    <div className="row"><button type="button" className="b lime" onClick={() => snap.current()}><Camera size={18} />Take it</button><button type="button" className="b deep" onClick={onClose}>{taken ? `Done, ${said(taken)}` : "Close"}</button>{lamp !== null && <button type="button" className="b" aria-pressed={lamp} onClick={() => track.current.applyConstraints({ advanced: [{ torch: !lamp }] }).then(() => setLamp(!lamp), () => {})}><Zap size={16} />Light</button>}</div><Tick label="Take the photo by itself when I hold still" value={auto} onChange={setAuto} /></div>;
}

/** White paint for fingers, stains and holes at the edge. */
function Wipe({ page, onDone, onCancel }) {
  const ref = useRef(null), pen = useRef(null), past = useRef([]), [thick, setThick] = useState(6), [n, setN] = useState(0), [said, setSaid] = useState("");
  useEffect(() => { let on = true; createImageBitmap(page.blob).then((i) => { const c = ref.current; if (!on || !c) return; c.width = i.width; c.height = i.height; c.getContext("2d").drawImage(i, 0, 0); i.close(); }); return () => { on = false; }; }, [page]);
  const at = (e) => { const c = ref.current, r = c.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height]; };
  const move = (e) => { if (!pen.current) return; const p = at(e), g = ref.current.getContext("2d"); g.strokeStyle = pen.current.color; g.lineCap = "round"; g.lineWidth = (ref.current.width * thick) / 100; g.beginPath(); g.moveTo(...pen.current.p); g.lineTo(p[0] + 0.01, p[1]); g.stroke(); pen.current.p = p; };
  const down = (e) => { e.currentTarget.setPointerCapture(e.pointerId); const c = ref.current, g = c.getContext("2d"); past.current = [...past.current.slice(-4), shrink(c, 1e5)]; setN(past.current.length); pen.current = { p: at(e), color: "#fff" }; if (page.look === "photo") { const d = g.getImageData(0, 0, c.width, Math.min(40, c.height)).data; let r = 0, v = 0, b = 0, m = 0; for (let i = 0; i < d.length; i += 64) { r += d[i]; v += d[i + 1]; b += d[i + 2]; m++; } pen.current.color = `rgb(${r / m},${v / m},${b / m})`; } move(e); };
  return <><p>Paint over a finger, a stain or a punched hole. The paint is the colour of the paper.</p><canvas ref={ref} className="shot" aria-label="The page. Drag to paint." style={{ touchAction: "none", cursor: "crosshair", maxHeight: "64vh" }} onPointerDown={down} onPointerMove={move} onPointerUp={() => { pen.current = null; }} onPointerCancel={() => { pen.current = null; }} /><div className="row"><button type="button" className="b" onClick={() => { const c = ref.current, was = shrink(c, 1e5), k = fingers(c); if (k) { past.current = [...past.current.slice(-4), was]; setN(past.current.length); } setSaid(k ? `${k} ${k === 1 ? "finger" : "fingers"} painted over. Check that no words went with ${k === 1 ? "it" : "them"}.` : "No finger was found at the edge. Paint over it by hand."); }}>Take fingers out</button></div>{said && <p role="status">{said}</p>}<Slide label="Brush" min={1} max={20} value={thick} onChange={setThick} /><div className="row"><button type="button" className="b lime" onClick={async () => { const c = ref.current; onDone({ ...page, blob: await toBlob(c, "image/jpeg", 0.86), thumb: shrink(c, 200).toDataURL("image/jpeg", 0.7) }); }}>Done</button><button type="button" className="b" disabled={!n} onClick={() => { const c = past.current.pop(); if (c) ref.current.getContext("2d").drawImage(c, 0, 0); setN(past.current.length); }}><Undo2 size={16} />Undo</button><button type="button" className="b" onClick={onCancel}>Cancel</button></div></>;
}

export function Scanner() {
  const [pages, setPages] = useState([]), [kind, setKind] = useSaved("scan-kind", "page"), [look, setLook] = useSaved("scan-look", "auto"), [now, setNow] = useState(null), [wipe, setWipe] = useState(null), [live, setLive] = useState(false), [find, setFind] = useSaved("scan-find", false), [lang, setLang] = useSaved("scan-lang", "eng"), [paper, setPaper] = useSaved("scan-paper", "a4"), [out, setOut] = useState(null), [wait, setWait] = useState(0), again = useRef(null), swap = useRef(null), line = useRef(Promise.resolve()), gone = useRef(false), task = useTask(), { complain } = task;
  useEffect(() => { gone.current = false; return () => { gone.current = true; }; }, []);
  const change = (f) => { setPages(f); setOut(null); };
  // one after another, so many photos at once never fill the phone's memory
  const add = (files, from = kind) => { setWait((n) => n + files.length); for (const f of files) line.current = line.current.then(async () => { if (gone.current) return; try { const p = await picture(f), img = shrink(p.img, 2800); p.img.close?.(); const q = corners(img), base = { src: await toBlob(img, "image/jpeg", 0.92), q: unseen(q) ? WHOLE : q, lost: unseen(q), soft: sharp(img) < BLURRY, look, kind: from, bend: null, turn: 0, mid: 50 }; img.width = 0; for (const side of from === "book" ? ["left", "right"] : [null]) { const made = await build({ ...base, side, id: uid() }); change((l) => [...l, made]); } } catch (e) { complain(e.message); } finally { setWait((n) => n - 1); } }); };
  const edit = async (p) => setNow({ ...p, img: await createImageBitmap(p.src) });
  const keep = () => task.run(async ({ step }) => { await step(null, "Straightening…"); const { img, ...p } = now, r = await build(p); img.close(); change((l) => l.map((x) => (x.id === r.id ? r : x))); setNow(null); });
  const relook = (v) => { setLook(v); if (pages.length) task.run(async ({ step }) => { let i = 0; const l = []; for (const p of pages) { await step(i++ / pages.length, `Page ${i} of ${pages.length}`); l.push(await build({ ...p, look: v })); } change(l); }); };
  const retake = ([f]) => { const id = again.current; task.run(async () => { const p = await picture(f), img = shrink(p.img, 2800), q = corners(img), old = pages.find((x) => x.id === id), r = await build({ ...old, src: await toBlob(img, "image/jpeg", 0.92), q: unseen(q) ? WHOLE : q, lost: unseen(q), soft: sharp(img) < BLURRY, bend: null, turn: 0 }); change((l) => l.map((x) => (x.id === id ? r : x))); }); };
  const go = () => task.run(async ({ step, signal }) => {
    const d = await PDFDocument.create(), put = hider(d), read = {}, said = {}; let title = "", words = 0;
    if (find) { await step(0, lang === "hand" ? "Getting the handwriting reader…" : "Getting the text reader. The first time downloads about 6 MB."); let i = 0; const tell = (p, t) => step(t ? p : (i + p) / pages.length, t || `Reading page ${i + 1} of ${pages.length}`).catch(() => {}); await withReader(lang, signal, tell, async (w) => { for (const p of pages) { const { data } = await w.recognize(p.blob, { pdfTextOnly: true }, { text: true, pdf: true }); if ((data.pdf || data.blocks) && data.text.trim()) { read[p.id] = data.pdf ? new Uint8Array(data.pdf) : data.blocks.flatMap((b) => b.paragraphs.flatMap((g) => g.lines.flatMap((l) => l.words.map((q) => ({ t: q.text, x: q.bbox.x0, w: Math.max(1, q.bbox.x1 - q.bbox.x0), base: q.bbox.y1 - (q.bbox.y1 - q.bbox.y0) * 0.12, size: (l.bbox.y1 - l.bbox.y0) * 0.9 }))))); said[p.id] = data.text; words += data.text.trim().split(/\s+/).length; title ||= data.text.split("\n").map((x) => x.replace(/[\\/:*?"<>|]/g, " ").replace(/\s+/g, " ").trim()).find((x) => x.length > 5 && (x.match(/\p{L}/gu) || []).length > x.length * 0.6) || ""; } i++; } }); }
    const place = async (page, p, x, y, w, h) => { const j = await d.embedJpg(await p.blob.arrayBuffer()); page.drawImage(j, { x, y, width: w, height: h }); if (Array.isArray(read[p.id])) put(page, { convertToPdfPoint: (a, b) => [x + (a * w) / p.w, y + h - (b * h) / p.h] }, read[p.id]); else if (read[p.id]) { const [t] = await d.embedPdf(read[p.id]); page.drawPage(t, { x, y, width: w, height: h }); } };
    const cards = pages.filter((p) => p.kind === "card"), rest = pages.filter((p) => p.kind !== "card");
    for (let i = 0; i < cards.length; i += 2) { const page = d.addPage([595.28, 841.89]), two = cards.slice(i, i + 2); for (const [n, p] of two.entries()) { const tall = p.h > p.w, w = (tall ? 53.98 : 85.6) * MM, h = (tall ? 85.6 : 53.98) * MM; await place(page, p, (595.28 - w) / 2, 841.89 - 110 - h - n * (h + 34), w, h); } }
    for (const p of rest) { const wide = p.w > p.h, [W, H] = paper === "fit" ? [595.28, (595.28 * p.h) / p.w] : wide ? [841.89, 595.28] : [595.28, 841.89], k = Math.min(W / p.w, H / p.h); await place(d.addPage([W, H]), p, (W - p.w * k) / 2, (H - p.h * k) / 2, p.w * k, p.h * k); }
    if (title) d.setTitle(title); const day = new Date().toLocaleDateString("en-CA"); setOut({ blob: await pdfBlob(d), name: `${title.slice(0, 50).trim() || (cards.length ? "id-card" : `scan-${day}`)}.pdf`, words: find ? words : null });
  });
  if (now) return <div className="c pane"><p>{now.lost ? "No clear page edge was found. " : ""}Put the green dots on the corners of the {now.kind === "card" ? "card" : "page"}.{now.bend && " Pull the white dots to follow the curve."}</p><Corners img={now.img} q={now.q} bend={now.bend} onChange={(q) => setNow({ ...now, q })} onBend={(bend) => setNow({ ...now, bend })} /><Seg label="Look" value={now.look} onChange={(v) => setNow({ ...now, look: v })} options={LOOKS} />{now.kind !== "card" && <Tick label="The page is curved, like a thick book" value={!!now.bend} onChange={(v) => setNow({ ...now, bend: v ? FLAT : null })} />}{now.side && <Slide label="Middle of the book" min={30} max={70} value={now.mid} show={(v) => `${v}%`} onChange={(mid) => setNow({ ...now, mid })} />}<div className="row"><button type="button" className="b lime" disabled={task.busy} onClick={keep}>Done</button><button type="button" className="b" onClick={() => setNow({ ...now, q: WHOLE })}>Whole photo</button><button type="button" className="b" onClick={() => { now.img.close(); setNow(null); }}>Cancel</button></div><Busy task={task} /></div>;
  if (wipe) return <div className="c pane"><Wipe page={wipe} onCancel={() => setWipe(null)} onDone={(r) => { change((l) => l.map((x) => (x.id === r.id ? r : x))); setWipe(null); }} /></div>;
  const soft = pages.map((p, i) => (p.soft ? i + 1 : 0)).filter(Boolean), odd = pages.filter((p) => p.kind === "card").length % 2, cam = !!navigator.mediaDevices?.getUserMedia;
  return <div className="split"><div className="c pane"><Seg label="What are you scanning" value={kind} onChange={setKind} options={KINDS} />{kind === "card" && <p className="hush">Take the front, then the back. Both go on one A4 page in real card size.</p>}{kind === "book" && <p className="hush">One photo of the open book becomes two pages.</p>}
    <Seg label="Look" value={look} onChange={relook} options={LOOKS} />{pages.some((p) => p.kind !== "card") && <Pick label="Page size" value={paper} onChange={(v) => { setPaper(v); setOut(null); }} options={[["a4", "A4"], ["fit", "Same shape as the page"]]} />}
    <Tick label="Make the words searchable" value={find} onChange={(v) => { setFind(v); setOut(null); }} />{find && <><Seg label="Language" value={lang} onChange={(v) => { setLang(v); setOut(null); }} options={[["eng", "English"], ["hin", "Hindi"], ["eng+hin", "Both"], ["hand", "Handwriting"]]} /><p className="hush">Adds hidden words behind the picture, so you can search and copy them. {lang === "hand" ? "Handwriting is read in English only, and its reader is fetched once, 89 MB." : "The first time downloads about 6 MB."}</p></>}
    {pages.length > 0 && !live && <>{out ? <Save blob={out.blob} name={out.name} note={out.words !== null ? `${out.words} words can be searched` : ""} /> : <div className="row"><button type="button" className="b lime" disabled={task.busy || wait > 0} onClick={go}>Make the PDF</button><button type="button" className="b" disabled={task.busy || wait > 0} onClick={() => task.run(async () => (pages.length === 1 ? download(pages[0].blob, "scan.jpg") : download(await zipAll(pages.map((p, i) => [`scan-${i + 1}.jpg`, p.blob])), "scan.zip")))}>Save as pictures</button></div>}</>}</div>
    <div className="c pane live">{live ? <Live kind={kind} taken={pages.length + wait} onShot={(f) => add([f])} onClose={() => setLive(false)} /> : <>{cam && <button type="button" className="b lime" onClick={() => { setOut(null); setLive(true); }}><Camera size={18} />{pages.length ? "Scan more" : "Open the scanner"}</button>}<Drop many small={pages.length > 0} title={pages.length ? "Add photos" : "Or drop photos of the pages"} hint="A dark table under white paper finds the edges best." onFiles={(l) => add(l)} /></>}<Busy task={task} />{wait > 0 && <p role="status" className="hush">Straightening {wait === 1 ? "1 photo" : `${wait} photos`}…</p>}
      {soft.length > 0 && <p className="oops">{soft.length > 1 ? "Pages" : "Page"} {soft.join(", ")} {soft.length > 1 ? "look" : "looks"} blurry. Take {soft.length > 1 ? "them" : "it"} again for clear words.</p>}{odd > 0 && !live && <p className="hush">One card side is alone. Add its back, or keep it like this.</p>}
      {pages.length > 0 && !live && <><Order items={pages} label={() => "this page"} onChange={change} render={(p, i) => <span className="scan"><button type="button" aria-label={`Open page ${i + 1}`} onClick={() => edit(p)}><img src={p.thumb} alt="" /></button><span className="row">{[[Pencil, "Corners", () => edit(p)], [RotateCw, "Turn", () => task.run(async () => { const r = await build({ ...p, turn: ((p.turn || 0) + 1) % 4 }); change((l) => l.map((x) => (x.id === p.id ? r : x))); })], [Eraser, "Wipe", () => setWipe(p)], [Camera, "Again", () => { again.current = p.id; swap.current.click(); }]].map(([I, l, f]) => <button key={l} type="button" className="b" disabled={task.busy} aria-label={`${l}, page ${i + 1}`} onClick={f}><I size={15} />{l}</button>)}</span></span>} /><input ref={swap} hidden type="file" accept="image/*" capture="environment" onChange={(e) => { const l = [...e.target.files]; e.target.value = ""; if (l.length) retake(l); }} /><button type="button" className="b" style={{ justifySelf: "start" }} onClick={() => change([])}><Trash2 size={16} />Start again</button></>}</div></div>;
}
