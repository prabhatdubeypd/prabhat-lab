// Before something is saved, Pip opens it once and says what it is. And it can go straight into the next tool.
import { useContext, useEffect, useState } from "react";
import { ArrowRight, CircleAlert, CircleCheck } from "lucide-react";
import { Kept } from "./kept.js";
import { hand, toolsFor } from "./tools/inbox.js";
import { toolOf } from "./tools/list.js";
import { lay } from "./tray.js";
import { goTo } from "./ui.js";

/** → { ok, say } or null when there is nothing to say. */
async function look(blob, name) {
  if (/^image\/(png|jpe?g|webp)/.test(blob.type)) {
    let b; try { b = await createImageBitmap(blob); } catch { return { ok: false, say: "This picture does not open. Make it again before you send it." }; }
    const w = b.width, h = b.height, c = document.createElement("canvas"); c.width = c.height = 48; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(b, 0, 0, 48, 48); b.close(); const d = g.getImageData(0, 0, 48, 48).data;
    let same = 0, clear = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 8) clear++; if (Math.abs(d[i] - d[0]) + Math.abs(d[i + 1] - d[1]) + Math.abs(d[i + 2] - d[2]) + Math.abs(d[i + 3] - d[3]) < 12) same++; }
    if (same === 2304) return { ok: false, say: clear === 2304 ? "This picture is empty. Look at it before you save." : "This picture has only one color. Look at it before you save." };
    return { ok: true, say: `${w} × ${h}${clear > 40 ? ", see-through" : ""}` };
  }
  if (blob.type === "application/pdf" && blob.size < 40e6) {
    const { load } = await import("./tools/pdf.js"); try { const d = await load(await blob.arrayBuffer()), n = d.getPageCount(); return n ? { ok: true, say: `${n} ${n === 1 ? "page" : "pages"}, opens fine` } : { ok: false, say: "This PDF has no pages." }; } catch (e) { return /encrypt/i.test(String(e?.message)) ? { ok: true, say: "Locked with a password" } : { ok: false, say: "This PDF does not open. Make it again before you send it." }; }
  }
  if (/^(video|audio)\//.test(blob.type)) return new Promise((ok) => { const u = URL.createObjectURL(blob), v = document.createElement(blob.type.startsWith("video") ? "video" : "audio"), end = (r) => { clearTimeout(t); v.removeAttribute("src"); v.load(); URL.revokeObjectURL(u); ok(r); }, t = setTimeout(() => end(null), 8000); v.preload = "metadata"; v.onloadedmetadata = () => { const s = v.duration; end({ ok: true, say: `${Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}, ` : ""}${v.videoWidth ? `${v.videoWidth} × ${v.videoHeight}, ` : ""}plays fine` }); }; v.onerror = () => end({ ok: false, say: `${name.split(".").pop().toUpperCase()} does not play in this browser. Test it before you send it.` }); v.src = u; });
  if (/\.zip$/.test(name)) { const { unzip } = await import("fflate"), b = new Uint8Array(await blob.arrayBuffer()); let n = 0; return new Promise((ok) => unzip(b, { filter: () => { n++; return false; } }, (e) => ok(e ? { ok: false, say: "This ZIP is broken. Make it again." } : { ok: true, say: `${n} files inside` }))); }
  return null;
}
export default function Checked({ blob, name }) {
  const [got, set] = useState(null), [more, setMore] = useState(false), kept = useContext(Kept), id = kept?.id || location.hash.split("/")[2] || "";
  useEffect(() => { let on = true; lay(blob, name, id); const t = setTimeout(() => look(blob, name).then((r) => on && set({ blob, r }), () => {}), 250); return () => { on = false; clearTimeout(t); }; }, [blob, name, id]);
  const r = got?.blob === blob ? got.r : null, to = toolsFor([new File([], name, { type: blob.type })]).filter((x) => x !== id).slice(0, 8).map(toolOf).filter(Boolean), go = (t) => { hand([new File([blob], name, { type: blob.type })]); goTo(`#/t/${t.id}`); };
  if (!r && !to.length) return null;
  return <div className="checkd">{r && <p data-bad={!r.ok || undefined} role={r.ok ? undefined : "alert"}>{r.ok ? <CircleCheck size={15} aria-hidden="true" /> : <CircleAlert size={15} aria-hidden="true" />}{r.ok ? `Pip checked it: ${r.say}` : r.say}</p>}{to.length > 0 && (more ? <div className="row">{to.map((t) => <button type="button" className="b" key={t.id} onClick={() => go(t)}><t.Icon size={15} />{t.name}</button>)}</div> : <button type="button" className="as-link" onClick={() => setMore(true)}>Use it in another tool<ArrowRight size={14} aria-hidden="true" /></button>)}</div>;
}
