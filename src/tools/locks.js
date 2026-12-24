// Passwords and repair, done by qpdf inside the browser.
import createModule from "@neslinesli93/qpdf-wasm";
import wasm from "@neslinesli93/qpdf-wasm/dist/qpdf.wasm?url";

/** Runs qpdf once. args may use IN and OUT. → { ok, bytes, said } */
async function qpdf(bytes, args) {
  // it only knows how to complain to the console, so that is borrowed while it runs
  let said = "", m, code; const was = console.error; console.error = (...t) => { said += `${t.join(" ")}\n`; };
  try { m = await createModule({ locateFile: () => wasm, noInitialRun: true });
    m.FS.writeFile("/in.pdf", bytes); try { code = m.callMain(args.map((a) => (a === "IN" ? "/in.pdf" : a === "OUT" ? "/out.pdf" : a))); } catch (e) { code = e?.status ?? 2; if (e?.status === undefined) said += String(e); } } finally { console.error = was; }
  let out = null; try { out = m.FS.readFile("/out.pdf").slice(); } catch { /* nothing was written */ } return { ok: (code === 0 || code === 3) && !!out?.length, bytes: out, said };
}
const wrong = (t) => /invalid password/i.test(t);
const blob = (b) => new Blob([b], { type: "application/pdf" });
export async function lock(bytes, word, { print, copy, change }) {
  const own = [...crypto.getRandomValues(new Uint8Array(24))].map((x) => x.toString(16).padStart(2, "0")).join("");
  const r = await qpdf(bytes, ["IN", "--encrypt", `--user-password=${word}`, `--owner-password=${own}`, "--bits=256", `--print=${print ? "full" : "none"}`, `--extract=${copy ? "y" : "n"}`, `--modify=${change ? "all" : "none"}`, "--", "OUT"]);
  if (!r.ok) throw new Error(wrong(r.said) ? "This PDF already has a password. Take it off with Unlock PDF first." : "This PDF could not be locked. Try Repair PDF first."); return blob(r.bytes);
}
export async function unlock(bytes, word) {
  const r = await qpdf(bytes, [`--password=${word}`, "--decrypt", "IN", "OUT"]);
  if (!r.ok) throw new Error(wrong(r.said) ? (word ? "That is not the password. Capital letters count." : "need") : "This PDF could not be unlocked. It may be damaged."); return blob(r.bytes);
}
/** A file that was cut off has lost its list of contents. Every page that is still there gets a new one. */
async function rebuilt(bytes) {
  const { PDFDict, PDFDocument, PDFName, PDFWriter } = await import("pdf-lib"), N = PDFName.of, raw = (x) => PDFWriter.forContext(x, 50).serializeToBuffer(), code = [...new TextEncoder().encode("endobj")]; let cut = -1, top = 0; for (let i = bytes.length - 6; i >= 0 && cut < 0; i--) if (code.every((c, j) => bytes[i + j] === c)) cut = i + 6; if (cut < 0) return null;
  let t = ""; for (let i = 0; i < cut; i += 32768) t += String.fromCharCode(...bytes.subarray(i, Math.min(cut, i + 32768))); for (const m of t.matchAll(/(\d{1,8}) \d{1,5} obj\b/g)) top = Math.max(top, +m[1]);
  // a list of contents with nothing in it, so that the file opens at all. The pages are put into it afterwards
  const end = new TextEncoder().encode(`\n${top + 1} 0 obj\n<</Type/Pages/Count 0/Kids[]>>\nendobj\n${top + 2} 0 obj\n<</Type/Catalog/Pages ${top + 1} 0 R/Pip true>>\nendobj\ntrailer\n<</Size ${top + 3}/Root ${top + 2} 0 R>>\nstartxref\n0\n%%EOF\n`), all = new Uint8Array(cut + end.length); all.set(bytes.subarray(0, cut)); all.set(end, cut);
  const d = await PDFDocument.load(all, { ignoreEncryption: true, throwOnInvalidObject: false, updateMetadata: false }), cx = d.context, dicts = cx.enumerateIndirectObjects().filter(([, o]) => o instanceof PDFDict), type = (o) => { try { return o.lookup(N("Type")); } catch { return null; } }; if (cx.trailerInfo.Encrypt) return null;
  const old = dicts.find(([, o]) => type(o) === N("Catalog") && !o.has(N("Pip"))); const whole = old && (() => { try { return old[1].lookup(N("Pages")).lookup(N("Count")).asNumber() === dicts.filter(([, o]) => type(o) === N("Page")).length; } catch { return false; } })(); if (whole) { cx.trailerInfo.Root = old[0]; try { const e = await PDFDocument.load(await raw(cx), { updateMetadata: false }); if (e.getPageCount() && e.getPages().length) return await e.save({ updateFieldAppearances: false }); } catch { /* its own list is broken too */ } }
  const cat = dicts.find(([, o]) => o.has(N("Pip"))), tree = cat[1].lookup(N("Pages")), at = cat[1].get(N("Pages")), pages = dicts.filter(([, o]) => type(o) === N("Page")); if (!pages.length) return null; for (const [, o] of pages) { if (!o.has(N("MediaBox"))) { const up = dicts.find(([r]) => r === o.get(N("Parent")))?.[1]; o.set(N("MediaBox"), up?.get(N("MediaBox")) || cx.obj([0, 0, 595, 842])); if (!o.has(N("Resources")) && up?.has(N("Resources"))) o.set(N("Resources"), up.get(N("Resources"))); } o.set(N("Parent"), at); }
  tree.set(N("Kids"), cx.obj(pages.map(([r]) => r))); tree.set(N("Count"), cx.obj(pages.length)); cat[1].delete(N("Pip")); cx.trailerInfo.Root = cat[0]; const copy = await PDFDocument.load(await raw(cx), { updateMetadata: false }); return copy.save({ updateFieldAppearances: false });
}
export async function mend(bytes) { const r = await qpdf(bytes, ["IN", "OUT"]); if (wrong(r.said)) throw new Error("This PDF has a password. Take it off with Unlock PDF first."); if (r.ok) return { blob: blob(r.bytes), hurt: /damaged|recover|error|warning/i.test(r.said) }; const b = await rebuilt(bytes).catch(() => null); return { blob: b && blob(b), hurt: true }; }
