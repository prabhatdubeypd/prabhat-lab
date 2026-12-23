import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { Area, Busy, Drop, Seg, Text, Tint } from "./kit.jsx";
import { uid, useSaved } from "./data.js";
import { asData, canvas, cover, download, flat, picture, toBlob, useTask } from "./use.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
/** Only web, mail and phone links. */
const href = (u) => { const t = u.trim(); if (!t) return ""; if (/^[^\s@/:]+@[^\s@/]+\.[a-z]{2,}$/i.test(t)) return `mailto:${t}`; if (/^\+?[\d\s-]{8,16}$/.test(t)) return `tel:${t.replace(/[^\d+]/g, "")}`; if (/^(mailto:|tel:)/i.test(t)) return t; try { const x = new URL(/^[a-z][a-z\d+.-]*:/i.test(t) ? t : `https://${t}`); return /^https?:$/.test(x.protocol) && x.hostname.includes(".") ? x.href : ""; } catch { return ""; } };
const light = (c) => { const n = parseInt(c.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 140; };
function pageOf(o) {
  const links = o.links.filter((l) => l.t.trim() && href(l.u)), ink = light(o.bg) ? "#15180f" : "#ffffff", on = light(o.btn) ? "#15180f" : "#ffffff", r = { round: 99, soft: 16, sharp: 0 }[o.shape];
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(o.name || "My links")}</title>
<meta name="description" content="${esc(o.bio.replace(/\s+/g, " ").slice(0, 150))}">
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;background:${o.bg};color:${ink};font:17px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans Devanagari",sans-serif;display:flex;justify-content:center;padding:56px 20px}
main{width:100%;max-width:460px;text-align:center}
img{width:112px;height:112px;border-radius:50%;object-fit:cover;display:block;margin:0 auto 18px}
h1{font-size:30px;line-height:1.15;letter-spacing:-.02em;margin:0 0 8px;overflow-wrap:anywhere}
p{margin:0 0 28px;white-space:pre-line;overflow-wrap:anywhere}
a{display:block;margin:0 0 12px;padding:16px 20px;border-radius:${r}px;background:${o.btn};color:${on};text-decoration:none;font-weight:650;overflow-wrap:anywhere;transition:transform .15s}
a:hover{transform:translateY(-2px)}
a:focus-visible{outline:3px solid ${ink};outline-offset:3px}
@media (prefers-reduced-motion:reduce){a{transition:none}a:hover{transform:none}}
</style>
</head>
<body>
<main>
${o.photo ? `<img src="${o.photo}" alt="${esc(o.name)}">\n` : ""}<h1>${esc(o.name)}</h1>
<p>${esc(o.bio)}</p>
${links.map((l) => `<a href="${esc(href(l.u))}" target="_blank" rel="noopener noreferrer">${esc(l.t)}</a>`).join("\n")}
</main>
</body>
</html>
`;
}
export function LinkPage() {
  const [o, setO] = useSaved("linkpage", { name: "Meera Paints", bio: "Watercolours and small classes in Bhubaneswar", photo: "", bg: "#f3ecdf", btn: "#24512f", shape: "round", links: [{ id: "a", t: "Instagram", u: "instagram.com/yourname" }, { id: "b", t: "Book a class", u: "" }] }), set = (k) => (v) => setO({ ...o, [k]: v }), task = useTask(), html = pageOf(o), edit = (id, f) => set("links")(o.links.map((l) => (l.id === id ? { ...l, ...f } : l))), move = (i, d) => { const l = [...o.links], j = i + d; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; set("links")(l); };
  return <div className="split"><div className="c pane"><Text label="Name" value={o.name} onChange={set("name")} maxLength={60} /><Area label="About you" rows={2} value={o.bio} onChange={set("bio")} maxLength={240} /><div className="row"><Drop small title={o.photo ? "Change photo" : "Add your photo"} onFiles={([f]) => task.run(async () => { const p = await picture(f), c = canvas(336, 336); cover(c.getContext("2d"), p.img, 0, 0, 336, 336, { x: 0.5, y: 0.3, zoom: 1 }); set("photo")(await asData(await toBlob(flat(c), "image/jpeg", 0.86))); })} />{o.photo && <button type="button" className="b" onClick={() => set("photo")("")}>Remove photo</button>}</div><Busy task={task} /><h3>Links</h3>{o.links.map((l, i) => <div key={l.id} className="stack" style={{ gap: 8, background: "var(--card-2)", borderRadius: 18, padding: 12 }}><input className="in" aria-label={`Name of link ${i + 1}`} placeholder="Name" value={l.t} maxLength={60} onChange={(e) => edit(l.id, { t: e.target.value })} /><input className="in" aria-label={`Address of link ${i + 1}`} placeholder="Link, email or phone" value={l.u} autoCapitalize="none" onChange={(e) => edit(l.id, { u: e.target.value })} />{l.u && !href(l.u) && <p className="oops">This does not look like a link.</p>}<div className="row"><button type="button" className="ib" aria-label={`Move ${l.t || "link"} up`} disabled={!i} onClick={() => move(i, -1)}><ArrowUp size={16} /></button><button type="button" className="ib" aria-label={`Move ${l.t || "link"} down`} disabled={i === o.links.length - 1} onClick={() => move(i, 1)}><ArrowDown size={16} /></button><button type="button" className="ib" aria-label={`Remove ${l.t || "link"}`} onClick={() => set("links")(o.links.filter((x) => x.id !== l.id))}><X size={16} /></button></div></div>)}<button type="button" className="b" disabled={o.links.length > 39} onClick={() => set("links")([...o.links, { id: uid(), t: "", u: "" }])}><Plus size={16} />Add a link</button><Seg label="Buttons" value={o.shape} onChange={set("shape")} options={[["round", "Round"], ["soft", "Soft"], ["sharp", "Sharp"]]} /><div className="cols tight"><Tint label="Background" value={o.bg} onChange={set("bg")} /><Tint label="Buttons" value={o.btn} onChange={set("btn")} /></div></div>
    <div className="c pane live"><iframe title="Your page" sandbox="" srcDoc={html} style={{ width: "100%", height: 560, border: "1px solid var(--rule)", borderRadius: 22, background: o.bg }} /><button type="button" className="b lime" onClick={() => download(new Blob([html], { type: "text/html" }), "index.html")}>Save my page</button><p><b>To put it online for free:</b> open netlify.com/drop, put index.html in a folder and drop the folder there. GitHub Pages works too. Then use that address in your bio.</p><p className="hush">Pip Lab does not host it, so nobody can take it away from you. Links without an address are left out.</p></div></div>;
}
