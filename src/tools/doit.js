// Whole jobs in one go: “join these, number the pages, under 1 MB, lock with 4521”.
// A job is a list of steps { id, o }. Each step takes files and gives files back. Everything happens on the device.
import { base, canvas, EXT, flat, num, picture, size, toBlob } from "./use.js";
import { fits, homeOf, isPdf } from "./inbox.js";

const IMG = "img", PDF = "pdf", VID = "vid", AUD = "aud", DOC = "doc";
export const kindOf = (f) => (isPdf(f) ? PDF : fits("image/*", f) ? IMG : fits("video/*,.mkv,.mov,.mp4,.webm", f) ? VID : fits("audio/*,.mp3,.wav,.m4a,.ogg,.aac,.flac", f) ? AUD : ["word", "excel", "powerpoint"].includes(homeOf(f)) ? DOC : "");
const NAMES = { [IMG]: "photos", [PDF]: "PDFs", [VID]: "videos", [AUD]: "sounds", [DOC]: "office files" };
const make = (blob, name) => new File([blob], name, { type: blob.type }), each = async (l, t, f) => { const out = []; for (const [i, x] of l.entries()) { if (t.signal.aborted) throw new Error("stopped"); await t.step(l.length > 1 ? i / l.length : null, l.length > 1 ? `${i + 1} of ${l.length}: ${x.name}` : x.name); out.push(...[await f(x, { ...t, step: l.length > 1 ? async (_, n) => t.step(i / l.length, n) : t.step })].flat()); } return out; };
/* ---------- pictures: drawn once per step, saved without loss between the steps ---------- */
const drawnStep = (kind, o) => async (l, t) => { const { DO } = await import("./picsteps.js"); return each(l, t, async (f) => { const p = await picture(f), c = canvas(p.w, p.h); c.getContext("2d").drawImage(p.img, 0, 0); p.img.close?.(); return put(DO[kind](c, o), f); }); };
const put = async (c, f, type) => { const was = f.type === "image/webp" ? "image/webp" : f.type === "image/png" ? "image/png" : "image/jpeg", to = type || was, b = await toBlob(to === "image/jpeg" ? flat(c) : c, to, 0.95); return make(b, `${base(f.name)}.${EXT[b.type]}`); };
const better = async (l, t) => { const { brighter, whiter } = await import("./photofix.js"); return each(l, t, async (f) => { const p = await picture(f), a = brighter(p.img) || p.img, b = whiter(a) || a, c = canvas(p.w, p.h); c.getContext("2d").drawImage(b, 0, 0); return put(c, f); }); };
const cutter = async (l, o, t) => { const { cutOut, hasModel, isGraphic, paint, PLAIN } = await import("./cut.js"), { shrink } = await import("./use.js"), best = await hasModel("best").catch(() => false); return each(l, t, async (f, u) => { const p = await picture(f), img = shrink(p.img, 2200), logo = await isGraphic(img).catch(() => false), r = await cutOut(img, logo ? "logo" : best ? "best" : "fast", u.step, t.signal); if (r.share < 0.004) throw new Error(`Nothing clear was found in front in ${f.name}.`); const c = paint({ img, fine: r.fine, mask: r.mask }, { ...PLAIN, back: o.color ? "color" : "none", color: o.color || "#ffffff" }); return put(c, f, o.color ? "image/jpeg" : "image/png"); }); };
const story = async (l, o, t) => each(l, t, async (f) => { const p = await picture(f), r = Number(o.r), W = 1080, H = Math.round(W / r), c = canvas(W, H), g = c.getContext("2d"), { cover, contain } = await import("./use.js"); g.filter = "blur(34px)"; cover(g, p.img, -60, -60, W + 120, H + 120); g.filter = "none"; contain(g, p.img, 0, 0, W, H); return put(c, f, "image/jpeg"); });
const imgUnder = async (l, kb, t) => { const { under } = await import("./check.js"); return each(l, t, async (f) => { if (f.size <= kb * 1000) return f; const p = await picture(f), { blob } = await under(flat(p.img), p.w, p.h, kb * 1000); return make(blob, `${base(f.name)}.jpg`); }); };
const imgsToPdf = async (l, t) => {
  const { PDFDocument, pdfBlob } = await import("./pdf.js"), d = await PDFDocument.create();
  for (const [i, f] of l.entries()) { await t.step(i / l.length, `Photo ${i + 1} of ${l.length}`); const p = await picture(f), k = Math.min(1, 2600 / Math.max(p.w, p.h)), c = flat(p.img, p.w * k, p.h * k), j = await d.embedJpg(await (await toBlob(c, "image/jpeg", 0.86)).arrayBuffer()), [W, H] = c.width > c.height ? [841.89, 595.28] : [595.28, 841.89], s = Math.min((W - 40) / c.width, (H - 40) / c.height); d.addPage([W, H]).drawImage(j, { x: (W - c.width * s) / 2, y: (H - c.height * s) / 2, width: c.width * s, height: c.height * s }); c.width = 0; p.img.close?.(); }
  return pdfBlob(d);
};
/* ---------- PDF ---------- */
const opened = async (f, job) => { const { openPdf } = await import("./pdf.js"); let p; try { p = await openPdf(f); } catch (e) { throw e?.name === "PasswordException" ? new Error(`${f.name} has a password. Say “unlock with” and its password first.`) : e; } try { return await job(p); } finally { p.close(); } };
const pdfs = (l, t, job) => each(l, t, (f, u) => opened(f, async (p) => { const r = await job(p, u, f); return r instanceof Blob ? make(r, f.name) : r; }));
const asPdf = async (f, t) => { if (isPdf(f)) return f; if (kindOf(f) === IMG) return make(await imgsToPdf([f], t), `${base(f.name)}.pdf`); const { convert } = await import("./office.js"), k = { word: "word", excel: "excel", powerpoint: "slides" }[homeOf(f)], r = await convert(k, f, t, { paper: "a4", turn: "auto", lines: false, names: false, big: false }, base(f.name)); r.close(); return make(r.blob, `${base(f.name)}.pdf`); };
const join = async (l, t) => { const { openPdf } = await import("./pdf.js"), { joined } = await import("./joinpdf.js"), all = await each(l, t, (f, u) => asPdf(f, u)); if (all.length < 2) return all; const list = []; try { for (const f of all) { const p = await openPdf(f); list.push({ name: base(f.name), bytes: p.bytes, doc: p.doc, close: p.close }); } return [make(await joined(list, false, t.step), `${base(l[0].name)}-joined.pdf`)]; } finally { list.forEach((p) => p.close()); } };
const pdfUnder = (l, kb, t) => pdfs(l, t, async (p, u, f) => { if (f.size <= kb * 1000) return f; const { under } = await import("./pdf.js"), r = await under(p, kb * 1000, { ...t, step: u.step }); if (r.blob.size > kb * 1000) { t.note(`${f.name} could not get under ${size(kb * 1000)}. The smallest that can still be read is ${size(r.blob.size)}.`); } return r.blob; });
const keepPages = (l, text, out, t) => pdfs(l, t, async (p) => { const { range, take } = await import("./pdf.js"), s = range(text, p.n), left = out ? Array.from({ length: p.n }, (_, i) => i + 1).filter((n) => !s.includes(n)) : s; if (!left.length) throw new Error("No page would be left."); return take(p.bytes, left); });
/* ---------- video and sound ---------- */
const films = (l, t, job) => each(l, t, async (f, u) => { const { look } = await import("./video.js"); return job(await look(f), { ...t, step: u.step }, f); });
const vertical = (l, o, t) => films(l, t, async (m, u, f) => { const { convert } = await import("./video.js"), { even } = await import("./press.js"), r = Number(o.r), wide = m.w / m.h > r, cw = wide ? m.h * r : m.w, ch = wide ? m.h : m.w / r, k = Math.min(1, 1920 / Math.max(cw, ch)), x = await convert(m, { video: { crop: { left: Math.round((m.w - cw) / 2), top: Math.round((m.h - ch) / 2), width: Math.floor(cw), height: Math.floor(ch) }, width: even(cw * k), height: even(ch * k), fit: "fill", forceTranscode: true }, note: "Making it the right shape." }, u); return make(x.blob, `${base(f.name)}.mp4`); });
const cutTo = (l, o, t) => films(l, t, async (m, u, f) => { const { convert } = await import("./video.js"), a = o.last ? Math.max(0, m.dur - o.last) : Math.min(o.a || 0, Math.max(0, m.dur - 0.5)), b = o.last ? m.dur : Math.min(m.dur, o.b || m.dur); if (b - a < 0.3) throw new Error(`${f.name} is only ${Math.round(m.dur)} seconds long.`); const to = m.video ? "mp4" : "mp3", x = await convert(m, { to, ...(m.video ? { video: { forceTranscode: true } } : { audio: { codec: "mp3", bitrate: 192e3 } }), trim: { start: a, end: b }, note: "Cutting." }, u); return make(x.blob, `${base(f.name)}.${to}`); });
const mute = (l, t) => films(l, t, async (m, u, f) => { const { convert } = await import("./video.js"); return make((await convert(m, { audio: { discard: true }, note: "Taking the sound away." }, u)).blob, `${base(f.name)}.mp4`); });
const toMp3 = (l, t) => films(l, t, async (m, u, f) => { if (!m.audio) throw new Error(`${f.name} has no sound.`); const { convert } = await import("./video.js"); return make((await convert(m, { to: "mp3", video: { discard: true }, audio: { codec: "mp3", bitrate: 192e3 }, note: "Making an MP3." }, u)).blob, `${base(f.name)}.mp3`); });
const vidUnder = (l, mb, t) => films(l, t, async (m, u, f) => { if (f.size <= mb * 1e6) return f; const { plan, press } = await import("./press.js"); if (plan(m, mb).bad) throw new Error(`${f.name} is too long to look good in ${mb} MB. Cut it shorter first.`); const r = await press(m, mb, u); if (r.over) t.note(`${f.name} came out at ${size(r.blob.size)}.`); return make(r.blob, `${base(f.name)}.mp4`); });
const clean = (l, t) => films(l, t, async (m, u, f) => { if (!m.audio) throw new Error(`${f.name} has no sound.`); const { stereo, writeSound } = await import("./sound.js"), { level, quiet, soften } = await import("./filmfix.js"); if (m.dur > 1200) throw new Error("Cleaning works for up to 20 minutes."); const buf = await stereo(m, 0, m.dur), q = (await quiet(buf, u.step)) || buf; level(q); soften(q); return make(await writeSound(q, "mp3", 192e3, u), `${base(f.name)}-clean.mp3`); });
/** The clearest moment of a video as a picture. */
export async function coverOf(f, t) { const { look, frames } = await import("./video.js"), { gauge, nice } = await import("./filmfix.js"), m = await look(f), at = Array.from({ length: 9 }, (_, i) => (m.dur * (i + 0.6)) / 9.6); let best = null; for await (const c of frames(m, at, Math.min(1080, m.w))) { const k = canvas(c.width, c.height); k.getContext("2d").drawImage(c, 0, 0); const q = nice(gauge(k)); if (!best || q > best.q) best = { q, k }; await t.step(null, "Looking for the best moment…"); } if (!best) throw new Error("No picture could be taken from this video."); return make(await toBlob(best.k, "image/jpeg", 0.92), `${base(f.name)}-cover.jpg`); }

const kbOf = (o) => num(o.n) * (o.unit === "MB" ? 1000 : 1), SHAPE = { 1: "square", 0.8: "4:5", 0.5625: "9:16", 1.7778: "16:9" };
/** Every step: which files it takes, what it is called, what it does. sort: 1 happens near the end, 2 is always last. */
export const STEPS = {
  unlock: { on: [PDF], say: () => "Take the password off", go: (l, o, t) => each(l, t, async (f) => { const { unlock } = await import("./locks.js"); return make(await unlock(new Uint8Array(await f.arrayBuffer()), o.word || ""), f.name); }) },
  cut: { on: [IMG], say: (o) => (o.color ? "White background" : "Remove the background"), go: (l, o, t) => cutter(l, o, t) },
  better: { on: [IMG], say: () => "Better light and color", go: (l, o, t) => better(l, t) },
  shape: { on: [IMG, VID], say: (o) => `Make it ${SHAPE[o.r]}`, go: (l, o, t) => (kindOf(l[0]) === VID ? vertical(l, o, t) : drawnStep("shape", o)(l, t)) },
  story: { on: [IMG], say: (o) => `Whole photo in ${SHAPE[o.r]}, soft edges`, go: story },
  side: { on: [IMG], say: (o) => `Longest side ${o.px} pixels`, go: (l, o, t) => drawnStep("side", o)(l, t) },
  grey: { on: [IMG], say: () => "Black and white", go: (l, o, t) => drawnStep("grey", o)(l, t) },
  turn: { on: [IMG, PDF], say: (o) => `Turn ${o.by === "90" ? "to the right" : o.by === "270" ? "to the left" : "upside down"}`, go: (l, o, t) => (kindOf(l[0]) === IMG ? drawnStep("turn", o)(l, t) : pdfs(l, t, async (p) => { const { degrees, load, pdfBlob } = await import("./pdf.js"), d = await load(p.bytes); d.getPages().forEach((g) => g.setRotation(degrees((g.getRotation().angle + Number(o.by)) % 360))); return pdfBlob(d); })) },
  frame: { on: [IMG], say: () => "White frame", go: (l, o, t) => drawnStep("frame", { px: 40, color: "#ffffff" })(l, t) },
  words: { on: [IMG, PDF], say: (o) => `Write “${o.text}” on it`, go: (l, o, t) => (kindOf(l[0]) === IMG ? drawnStep("words", o)(l, t) : pdfs(l, t, async (p, u) => { const { STAMP, stamped } = await import("./stamp.js"); return stamped(p, { ...STAMP, num: false, wm: true, mark: o.text }, [], u.step); })) },
  pages: { on: [PDF], say: (o) => `${o.out ? "Without" : "Only"} pages ${o.text}`, go: (l, o, t) => keepPages(l, o.text, o.out, t) },
  blank: { on: [PDF], say: () => "Take out empty pages", go: (l, o, t) => pdfs(l, t, async (p, u, f) => { const { blanks, take } = await import("./pdf.js"), b = await blanks(p.doc, u.step, t.signal), empty = b.map((x) => x?.n ?? x); if (!empty.length) return f; const left = Array.from({ length: p.n }, (_, i) => i + 1).filter((n) => !empty.includes(n)); return left.length ? take(p.bytes, left) : f; }) },
  grayp: { on: [PDF], say: () => "Without color, for printing", go: (l, o, t) => pdfs(l, t, async (p, u) => { const { flatten } = await import("./pdf.js"); return flatten(p.doc, 170, 0.75, u.step, t.signal, true); }) },
  pdf: { on: [IMG, DOC], say: (o, n) => (n > 1 ? "Put all in one PDF" : "Make a PDF"), go: async (l, o, t) => (l.every((f) => kindOf(f) === IMG) ? [make(await imgsToPdf(l, t), l.length > 1 ? "photos.pdf" : `${base(l[0].name)}.pdf`)] : each(l, t, asPdf)) },
  join: { on: [PDF, IMG, DOC], say: () => "Join them into one PDF", go: (l, o, t) => join(l, t) },
  numbers: { on: [PDF], say: () => "Number the pages", go: (l, o, t) => pdfs(l, t, async (p, u) => { const { STAMP, stamped } = await import("./stamp.js"); return stamped(p, STAMP, [], u.step); }) },
  pics: { on: [PDF], say: () => "Every page as a picture", go: (l, o, t) => pdfs(l, t, async (p, u, f) => { const { drawPage } = await import("./pdf.js"), out = []; for (let n = 1; n <= p.n; n++) { await u.step(null, `Page ${n} of ${p.n}`); const { canvas: c } = await drawPage(p.doc, n, 0, { scale: 2, signal: t.signal }); out.push(make(await toBlob(c, "image/jpeg", 0.9), `${base(f.name)}-${n}.jpg`)); c.width = 0; } return out; }) },
  clip: { on: [VID, AUD], say: (o) => (o.last ? `Only the last ${o.last} seconds` : o.a ? `From second ${o.a}${o.b ? ` to ${o.b}` : ""}` : `Only the first ${o.b} seconds`), go: cutTo },
  mute: { on: [VID], say: () => "No sound", go: (l, o, t) => mute(l, t) },
  clean: { on: [AUD, VID], say: () => "Clean the sound and save it as MP3", go: (l, o, t) => clean(l, t) },
  mp3: { on: [VID, AUD], say: () => "Save the sound as MP3", go: (l, o, t) => toMp3(l, t) },
  type: { on: [IMG], sort: 1, say: (o) => `Save as ${EXT[o.type].toUpperCase()}`, go: (l, o, t) => each(l, t, async (f) => { if (f.type === o.type) return f; const p = await picture(f), c = canvas(p.w, p.h); c.getContext("2d").drawImage(p.img, 0, 0); return put(c, f, o.type); }) },
  under: { on: [IMG, PDF, VID], sort: 1, say: (o) => `Under ${o.n} ${o.unit}`, go: (l, o, t) => (kindOf(l[0]) === PDF ? pdfUnder(l, kbOf(o), t) : kindOf(l[0]) === VID ? vidUnder(l, kbOf(o) / 1000, t) : imgUnder(l, kbOf(o), t)) },
  lock: { on: [PDF], sort: 2, say: () => "Lock it with your password", go: (l, o, t) => each(l, t, async (f) => { const { lock } = await import("./locks.js"); return make(new Blob([await lock(new Uint8Array(await f.arrayBuffer()), o.word, { print: true, copy: true, change: true })], { type: "application/pdf" }), f.name); }) },
};
/** What the files are after a step. */
export const after = (kind, id) => (id === "pdf" || id === "join" ? PDF : id === "pics" ? IMG : id === "mp3" || id === "clean" ? AUD : kind);

/* ---------- from a sentence to steps ---------- */
const at = (h, m, s) => Number(h || 0) * 3600 + Number(m || 0) * 60 + Number(s || 0), LONG = { s: 1, m: 60 };
const RULES = [
  ["unlock", /\b(?:unlock|(?:remove|take off|without)\s+(?:the\s+)?password)(?:\s+(?:with|of|is))?\s*([^\s,.;]*)/i, (m) => ({ word: /^(and|then|it|the|from)$/i.test(m[1]) ? "" : m[1] })],
  ["cut", /\bwhite background\b/i, () => ({ color: "#ffffff" })], ["cut", /\b(?:remove|cut out|delete|no|without|take away)\s+(?:the\s+)?(?:background|bg)\b|\bcut ?out\b/i],
  ["better", /\b(?:better|brighte[rn]\w*|improve|enhance|fix the light)\b/i],
  ["shape", /\b(square|1:1|4:5|9:16|16:9|vertical|portrait|reel|shorts?|story|wide)\b(?!\s*pages?)/i, (m) => ({ r: { square: "1", "1:1": "1", "4:5": "0.8", portrait: "0.8", "16:9": "1.7778", wide: "1.7778" }[m[1].toLowerCase()] || "0.5625" })],
  ["side", /\b(\d{3,4})\s*(?:px|pixels?)\b/i, (m) => ({ px: m[1] })], ["grey", /\b(?:black and white|black & white|b&w|gr[ae]y(?:scale)?|no colou?r|without colou?r)\b/i],
  ["turn", /\b(?:turn|rotate)\b(?:[^,.;]*?\b(left|right|upside down|180|270|90)\b)?/i, (m) => ({ by: { left: "270", 270: "270", "upside down": "180", 180: "180" }[m[1]?.toLowerCase()] || "90" })],
  ["frame", /\b(?:frame|border)\b/i], ["words", /\b(?:watermark|write|stamp|words?)\b\s*(?:of|with|saying|it)?\s*(?:[“"']([^”"']{1,60})[”"']|([^\s,.;]{2,30}))?/i, (m) => ({ text: (m[1] || m[2] || "Draft").trim() })],
  ["pages", /\b(remove|delete|without|take out|only|keep|just)\s+(?:the\s+)?pages?\s+([\d\s,\-–to]*\d)/i, (m) => ({ out: /remove|delete|without|out/i.test(m[1]), text: m[2].replace(/\s*(?:to|–)\s*/g, "-").trim() })],
  ["blank", /\b(?:blank|empty)\s+pages?\b/i], ["join", /\b(?:join|merge|combine|together|(?:in)?to one|one (?:pdf|file))\b/i],
  ["pdf", /\b(?:(?:to|into|as|in|make|a)\s+(?:a\s+|one\s+)?pdf)\b/i], ["numbers", /\b(?:(?:page )?numbers?|number (?:the |all )?pages?|numbered)\b(?!\s*\d)/i],
  ["pics", /\b(?:to|into|as|every page as)\s+(?:a\s+)?(?:pictures?|images?|photos?|jpe?gs?|pngs?)\b/i],
  ["clip", /\bfirst\s+(\d+)\s*(s|m)/i, (m) => ({ a: 0, b: m[1] * LONG[m[2].toLowerCase()] })], ["clip", /\blast\s+(\d+)\s*(s|m)/i, (m) => ({ last: m[1] * LONG[m[2].toLowerCase()] })], ["clip", /\bfrom\s+(?:(\d+):)?(\d+):(\d\d)\s*(?:to|-|–|until)\s*(?:(\d+):)?(\d+):(\d\d)/i, (m) => ({ a: at(m[1], m[2], m[3]), b: at(m[4], m[5], m[6]) })],
  ["mute", /\b(?:mute|no sound|without sound|remove (?:the )?(?:sound|audio))\b/i], ["clean", /\b(?:clean|remove (?:the )?noise|less noise|no noise)\b/i], ["mp3", /\b(?:mp3|(?:only|save|get) (?:the )?(?:sound|audio))\b/i],
  ["type", /\b(?:to|as|into|in)\s+(jpe?g|png|webp)\b/i, (m) => ({ type: `image/${m[1].toLowerCase().replace("jpg", "jpeg")}` })],
  ["under", /\b(?:(?:under|below|less than|smaller than|max(?:imum)?|to|within|up to)\s*)?(\d+(?:\.\d+)?)\s*(kb|mb)\b/i, (m) => ({ n: m[1], unit: m[2].toUpperCase() })], ["under", /\bwhatsapp\b/i, () => ({ n: "16", unit: "MB" })], ["under", /\b(?:e-?mail|smaller|compress|small)\b/i, () => ({ n: "1", unit: "MB", soft: true })],
  ["lock", /\b(?:lock|protect|password)(?:\s+(?:it|this|that|them|the|pdf|file))*(?:\s+(?:with|by|is|to|using|and))*(?:\s+(?:a |the )?password)?\s*[“"']?([^\s,;"”']*)/i, (m) => ({ word: m[1].replace(/[.!?]$/, "") })],
];
/** → [{ id, o }] in a sensible order. kind: what the files are; without it, all steps are read. */
export function readJob(text, kind = "") {
  const found = []; let left = text;
  for (const [id, re, f] of RULES) { if (found.some((x) => x.id === id) || (id === "lock" && found.some((x) => x.id === "unlock") && !/\block\b/i.test(text))) continue; const m = re.exec(left); if (!m) continue; found.push({ id, o: f ? f(m) : {}, i: m.index }); if (["words", "unlock", "lock", "pages", "cut", "clip"].includes(id)) left = left.slice(0, m.index) + " ".repeat(m[0].length) + left.slice(m.index + m[0].length); }
  if (kind === PDF) { const p = found.find((x) => x.id === "grey"); if (p) p.id = "grayp"; }
  found.sort((a, b) => (STEPS[a.id].sort || 0) - (STEPS[b.id].sort || 0) || a.i - b.i);
  // things for photos happen before they become a PDF
  const p = found.findIndex((x) => x.id === "pdf" || x.id === "join"); if (p >= 0 && (kind === IMG || !kind)) { const own = found.filter((x, i) => i > p && STEPS[x.id].on.includes(IMG) && !STEPS[x.id].on.includes(PDF) && x.id !== "pdf"); own.forEach((x) => { found.splice(found.indexOf(x), 1); found.splice(found.findIndex((y) => y.id === "pdf" || y.id === "join"), 0, x); }); }
  const out = []; let k = kind; for (const x of found) { if (x.id === "type" && found.some((y) => y.id === "pics")) continue; if (k && !STEPS[x.id].on.includes(k)) continue; if (x.id === "pdf" && found.some((y) => y.id === "join")) continue; out.push({ id: x.id, o: x.o }); if (k) k = after(k, x.id); }
  return out;
}
export const sayStep = (s, n = 1) => STEPS[s.id].say(s.o, n);
/** What cannot be done with these files, in words, or "". */
export function cannot(steps, files) { const kinds = [...new Set(files.map(kindOf))]; if (kinds.includes("")) return `${files.find((f) => !kindOf(f)).name} cannot be changed here.`; let k = kinds.length > 1 ? "" : kinds[0]; for (const s of steps) { if (!k) { if (s.id !== "join" && !kinds.every((x) => STEPS[s.id].on.includes(x))) return "These are different kinds of files. Join them first, or do them one kind at a time."; } else if (!STEPS[s.id].on.includes(k)) return `“${sayStep(s)}” does not work with ${NAMES[k]}.`; k = after(k, s.id); } const lock = steps.find((s) => s.id === "lock"); return lock && !lock.o.word ? "Which password? Say “lock with” and the password." : ""; }
/** Does all steps, one after another. → { files, notes } */
export async function runJob(files, steps, t) {
  let l = files; const notes = []; for (const [i, s] of steps.entries()) { if (t.signal.aborted) throw new Error("stopped"); l = await STEPS[s.id].go(l, s.o, { signal: t.signal, note: (x) => notes.push(x), step: (p, n) => t.step(steps.length > 1 ? (i + (p || 0)) / steps.length : p, `${steps.length > 1 ? `${i + 1} of ${steps.length}. ` : ""}${n || sayStep(s)}`) }); }
  return { files: l, notes };
}
/* ---------- ready jobs ---------- */
export const KITS = [
  { id: "reel", on: VID, name: "Reel kit", what: "Upright video, cover picture and the sound", parts: [["reel", [{ id: "shape", o: { r: "0.5625" } }]], ["cover"], ["sound", [{ id: "mp3", o: {} }]]] },
  { id: "send", on: VID, name: "For WhatsApp", what: "Under 16 MB", parts: [["whatsapp", [{ id: "under", o: { n: "16", unit: "MB" } }]]] },
  { id: "post", on: IMG, name: "Post kit", what: "Square, 4:5 and story from each photo", parts: [["square", [{ id: "shape", o: { r: "1" } }, { id: "side", o: { px: "1080" } }]], ["post", [{ id: "shape", o: { r: "0.8" } }, { id: "side", o: { px: "1350" } }]], ["story", [{ id: "story", o: { r: "0.5625" } }]]] },
  { id: "shop", on: IMG, name: "Shop kit", what: "White background, square, under 200 KB", parts: [["shop", [{ id: "cut", o: { color: "#ffffff" } }, { id: "story", o: { r: "1" } }, { id: "under", o: { n: "200", unit: "KB" } }]]] },
  { id: "hand", on: PDF, name: "Hand-in kit", what: "One PDF, numbered, under 1 MB", parts: [["ready", [{ id: "join", o: {} }, { id: "numbers", o: {} }, { id: "under", o: { n: "1", unit: "MB" } }]]] },
  { id: "print", on: PDF, name: "Print kit", what: "No empty pages, without color", parts: [["print", [{ id: "blank", o: {} }, { id: "grayp", o: {} }]]] },
  { id: "talk", on: AUD, name: "Voice kit", what: "Less noise, even loudness, MP3", parts: [["voice", [{ id: "clean", o: {} }]]] },
];
export async function runKit(kit, files, t) {
  const out = [], notes = []; for (const [i, [name, steps]] of kit.parts.entries()) { const u = { ...t, step: (p, n) => t.step((i + (p || 0)) / kit.parts.length, n) }; if (name === "cover") { for (const f of files) out.push(await coverOf(f, u)); continue; } if (name === "sound") { try { const r = await runJob(files, steps, u); out.push(...r.files); } catch (e) { if (t.signal.aborted) throw e; notes.push(e.message); } continue; } const r = await runJob(files, steps, u); notes.push(...r.notes); out.push(...r.files.map((f) => new File([f], `${base(f.name)}-${name}.${f.name.split(".").pop()}`, { type: f.type }))); }
  return { files: out, notes };
}
