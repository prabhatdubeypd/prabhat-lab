import { useMemo, useState } from "react";
import { encode, renderSVG } from "uqr";
import { Check, Download, Pin, Plus, RefreshCw, Trash2 } from "lucide-react";
import { Area, Board, CopyBtn, Field, Num, Pick, Seg, Slide, Text, Tick, Tint, Sure } from "./kit.jsx";
import { between, dayOf, nice, uid, useSaved } from "./data.js";
import { base, contain, download, num, picture, useTask } from "./use.js";
import { UNITS, convert } from "./units.js";
import { Busy, Drop } from "./kit.jsx";

const EMPTY = [];

/* ---- QR ---- */
const esc = (s) => s.replace(/([\\;,":])/g, "\\$1");
const line = (s) => s.replace(/\\/g, "\\\\").replace(/([;,])/g, "\\$1").replace(/\n/g, "\\n");
const QR = {
  link: ["Link or text", (v) => (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(v.link?.trim() || "") ? `https://${v.link.trim()}` : v.link || "")],
  wifi: ["Wi-Fi", (v) => (v.ssid ? `WIFI:T:${v.open ? "nopass" : "WPA"};S:${esc(v.ssid)};${v.open ? "" : `P:${esc(v.pass || "")};`}${v.hid ? "H:true;" : ""};` : "")],
  upi: ["UPI payment", (v) => (/^[\w.-]+@[\w.-]+$/.test(v.upi?.trim() || "") ? `upi://pay?${new URLSearchParams({ pa: v.upi.trim(), ...(v.payee && { pn: v.payee }), ...(num(v.amount) > 0 && { am: num(v.amount).toFixed(2) }), cu: "INR", ...(v.why && { tn: v.why }) }).toString().replace(/\+/g, "%20").replace("%40", "@")}` : "")],
  card: ["Contact", (v) => (v.cname ? `BEGIN:VCARD\r\nVERSION:3.0\r\nN:;${line(v.cname)};;;\r\nFN:${line(v.cname)}${v.phone ? `\r\nTEL;TYPE=CELL:${line(v.phone)}` : ""}${v.mail ? `\r\nEMAIL:${line(v.mail)}` : ""}${v.org ? `\r\nORG:${line(v.org)}` : ""}${v.web ? `\r\nURL:${line(v.web)}` : ""}\r\nEND:VCARD` : "")],
  mail: ["Email", (v) => (v.to ? `mailto:${v.to.trim()}?${new URLSearchParams({ ...(v.subject && { subject: v.subject }), ...(v.body && { body: v.body }) }).toString().replace(/\+/g, "%20")}` : "")],
};
export function Qr() {
  const [kind, setKind] = useState("link"), [v, setV] = useState({ link: "https://prabhatdubey.com" }), [ink, setInk] = useState("#171b12"), [paper, setPaper] = useState("#ffffff"), [dots, setDots] = useState("square"), [logo, setLogo] = useState(null), task = useTask();
  const f = (k) => ({ value: v[k] || "", onChange: (x) => setV({ ...v, [k]: x }) }), text = QR[kind][1](v);
  const qr = useMemo(() => { if (!text) return null; try { return encode(text, { ecc: logo ? "H" : "M", border: 0 }); } catch { return "long"; } }, [text, logo]);
  const ok = qr && qr !== "long", S = 1024;
  const lum = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).reduce((a, c, i) => a + c * [0.299, 0.587, 0.114][i], 0), weak = lum(paper) - lum(ink) < 0.4;
  const draw = (g) => {
    g.fillStyle = paper; g.fillRect(0, 0, S, S); if (!ok) return; const n = qr.size, u = S / (n + 8); g.fillStyle = ink;
    const finder = (x, y) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
    qr.data.forEach((row, y) => row.forEach((on, x) => { if (!on) return; const X = (x + 4) * u, Y = (y + 4) * u; if (dots === "round" && !finder(x, y)) { g.beginPath(); g.arc(X + u / 2, Y + u / 2, u * 0.46, 0, 7); g.fill(); } else g.fillRect(X, Y, u + 0.6, u + 0.6); }));
    if (logo) { const w = S * 0.2, a = (S - w) / 2; g.fillStyle = paper; g.beginPath(); g.roundRect(a - 14, a - 14, w + 28, w + 28, 26); g.fill(); contain(g, logo.img, a, a, w, w); }
  };
  return <div className="split"><div className="c pane"><Pick label="What it opens" value={kind} onChange={setKind} options={Object.entries(QR).map(([k, [n]]) => [k, n])} />
    {kind === "link" && <Area label="Link or text" rows={3} {...f("link")} />}
    {kind === "wifi" && <><Text label="Network name" {...f("ssid")} />{!v.open && <Text label="Password" {...f("pass")} />}<Tick label="No password" value={v.open} onChange={(open) => setV({ ...v, open })} /><Tick label="Hidden network" value={v.hid} onChange={(hid) => setV({ ...v, hid })} /></>}
    {kind === "upi" && <><Text label="UPI ID" placeholder="name@bank" hint={v.upi && !text ? "A UPI ID looks like name@bank." : ""} {...f("upi")} /><Text label="Name shown to the payer" {...f("payee")} /><Num label="Amount (optional)" unit="₹" {...f("amount")} /><Text label="Note (optional)" {...f("why")} /></>}
    {kind === "card" && <><Text label="Name" {...f("cname")} /><Text label="Phone" inputMode="tel" {...f("phone")} /><Text label="Email" {...f("mail")} /><Text label="Company" {...f("org")} /><Text label="Website" {...f("web")} /></>}
    {kind === "mail" && <><Text label="Send to" {...f("to")} /><Text label="Subject" {...f("subject")} /><Area label="Message" rows={3} {...f("body")} /></>}
    <div className="cols"><Tint label="Colour" value={ink} onChange={setInk} /><Tint label="Background" value={paper} onChange={setPaper} /></div><Seg label="Shape" value={dots} onChange={setDots} options={[["square", "Square"], ["round", "Dots"]]} />
    <div className="row"><Drop small title={logo ? "Change logo" : "Add a logo"} onFiles={([x]) => task.run(async () => setLogo(await picture(x)))} />{logo && <button type="button" className="b" onClick={() => setLogo(null)}>Remove logo</button>}</div><Busy task={task} /></div>
    <div className="c pane live">{!text && <p>Fill in the details and the code appears here.</p>}{qr === "long" && <p className="oops">That is too much text for one QR code. Keep it under about 1,200 letters.</p>}{ok && weak && <p className="oops">Many phones will not read this. Make the code darker or the background lighter.</p>}
      {ok && <Board w={S} h={S} draw={draw} name="qr-code"><button type="button" className="b" onClick={() => download(new Blob([renderSVG(text, { ecc: "M", border: 4, blackColor: ink, whiteColor: paper })], { type: "image/svg+xml" }), "qr-code.svg")}><Download size={16} />SVG</button></Board>}
      {ok && <p className="hush">It never expires and nobody counts the scans. Test it with your phone before you print it.</p>}</div></div>;
}

/* ---- passwords ---- */
const WORDS = "able acid aged also area army away baby back ball band bank barn base bath bear beat been bell belt bend best bird blow blue boat body bold bone book born both bowl bulk burn bush busy cake calm camp card care cash cave cell chat chef city clay club coal coat code coin cold comb cook cool copy corn cost crew crop dark data date dawn deal deep deer desk dish door dose down draw drum duck dust duty each earn ease east easy echo edge even exam face fact fair fall farm fast feed feel film find fine fire firm fish flag flat flow foam fold folk food fork form fort frog fuel full fund gain game gate gear gift girl give glad glow goal goat gold golf good gray grid grow gulf hair half hall hand harp hawk heat help herb hero high hill hive hold home hood hope horn host hour huge hunt idea inch iron item jazz join joke jump jury keen keep kick kind king kite knee knot lace lake lamp land lane last leaf lean left lemon lens lift lime line lion list loaf loan lock loft long loop loud love luck lung made mail main make mango many maple mark mask meal melt menu mild milk mill mind mint moon more moss move much music near neat neck nest news next nice nine node noon north nose note oak oats ocean odd olive once onion open orbit oval oven owl pace pack page paint palm park part path peach pear pen pepper piano pick pine pink pipe plan play plum poem poet pond pony pool port post pull pump pure quick quiet quilt race rail rain rank rapid ray reef rest rice rich ride ring ripe rise river road robin rock roof room root rope rose ruby rule run safe sage sail salt sand save scan sea seal seed ship shoe shop shore silk silver sing sink six skin sky slate sleep slow small smile snow soap sock soft soil solar song soup south spark spice spoon spring square star stem step stone storm story sugar sun swan swim table tail tall tank tea team tent tide tiger tile time tiny toast tone tool town toy track train tree trip tulip tune turn twin two unit van vast verb view vine violet voice wagon walk wall warm wash water wave wheat wheel white wide wild wind window wing winter wire wolf wood wool word world yard year yellow young zebra zero zone".split(" ");
const pickOne = (list) => { const n = list.length, top = Math.floor(4294967296 / n) * n, a = new Uint32Array(1); do crypto.getRandomValues(a); while (a[0] >= top); return list[a[0] % n]; };
function makePass({ kind, len, words, caps, digits, marks, clear }) {
  if (kind === "words") return { text: Array.from({ length: words }, () => { const w = pickOne(WORDS); return caps ? w[0].toUpperCase() + w.slice(1) : w; }).join("-") + (digits ? `-${pickOne("23456789")}${pickOne("0123456789")}` : ""), bits: words * Math.log2(WORDS.length) + (digits ? 6.3 : 0) };
  const cut = (s) => (clear ? s.replace(/[Il1O0o]/g, "") : s), sets = ["abcdefghijklmnopqrstuvwxyz", caps && "ABCDEFGHIJKLMNOPQRSTUVWXYZ", digits && "0123456789", marks && "!@#$%&*?+-_="].filter(Boolean).map(cut), all = sets.join("");
  const out = sets.map((s) => pickOne(s)); while (out.length < len) out.push(pickOne(all));
  for (let i = out.length - 1; i > 0; i--) { const j = pickOne(Array.from({ length: i + 1 }, (_, k) => k)); [out[i], out[j]] = [out[j], out[i]]; }
  return { text: out.join(""), bits: len * Math.log2(all.length) };
}
export function Password() {
  const [o, setO] = useSaved("password", { kind: "random", len: 18, words: 5, caps: true, digits: true, marks: true, clear: true }), [turn, setTurn] = useState(0), set = (k) => (x) => setO({ ...o, [k]: x });
  const p = useMemo(() => (turn, makePass(o)), [o, turn]);
  const how = p.bits < 45 ? "Weak. Make it longer." : p.bits < 65 ? "Fine for small accounts" : p.bits < 90 ? "Strong" : "Very strong";
  return <div className="split"><div className="c pane"><Seg label="Kind" value={o.kind} onChange={set("kind")} options={[["random", "Random"], ["words", "Easy to remember"]]} />
    {o.kind === "words" ? <Slide label="Words" min={3} max={9} value={o.words} onChange={set("words")} /> : <Slide label="Length" min={8} max={64} value={o.len} onChange={set("len")} />}
    <Tick label="Capital letters" value={o.caps} onChange={set("caps")} /><Tick label="Numbers" value={o.digits} onChange={set("digits")} />{o.kind !== "words" && <><Tick label="Symbols" value={o.marks} onChange={set("marks")} /><Tick label="Leave out letters that look alike" value={o.clear} onChange={set("clear")} /></>}</div>
    <div className="c pane live"><output className="codebox" style={{ fontSize: 26, padding: 26 }}>{p.text}</output><div className="busy" aria-hidden="true" style={{ padding: 0, height: 8, minHeight: 0 }}><i style={{ width: `${Math.min(100, p.bits)}%`, height: 8 }} /></div><p><b>{how}</b></p>
      <div className="row"><CopyBtn text={p.text} className="b lime">Copy password</CopyBtn><button type="button" className="b" onClick={() => setTurn(turn + 1)}><RefreshCw size={16} />Another one</button></div><p className="hush">It is made here and not saved anywhere. Put it in your password manager.</p></div></div>;
}

/* ---- units ---- */
export function Units() {
  const [o, setO] = useSaved("units", { kind: "Length", n: "1", from: "Metre", to: "Foot" }), list = UNITS[o.kind], n = num(o.n);
  const at = (u) => convert(n, `${o.kind}|${o.from}`, `${o.kind}|${u}`), show = (x) => (x && (Math.abs(x) >= 1e12 || Math.abs(x) < 1e-5) ? x.toExponential(5) : Number(x.toPrecision(10)).toLocaleString("en-IN", { maximumFractionDigits: 8 }));
  return <div className="c pane"><Seg label="What" value={o.kind} onChange={(kind) => setO({ ...o, kind, from: UNITS[kind][0][0], to: UNITS[kind][1][0] })} options={Object.keys(UNITS)} />
    <div className="cols"><Num label="Amount" value={o.n} onChange={(x) => setO({ ...o, n: x })} /><Pick label="From" value={o.from} onChange={(from) => setO({ ...o, from })} options={list.map((u) => u[0])} /><Pick label="To" value={o.to} onChange={(to) => setO({ ...o, to })} options={list.map((u) => u[0])} /><button type="button" className="b" onClick={() => setO({ ...o, from: o.to, to: o.from })}><RefreshCw size={16} />Swap</button></div>
    <div className="figs"><div className="fig lime"><span>{o.n || 0} {o.from.toLowerCase()} is</span><b>{show(at(o.to))}<i>{o.to.toLowerCase()}</i></b></div></div>
    <div className="figs">{list.filter((u) => u[0] !== o.from && u[0] !== o.to).map((u) => <div className="fig" key={u[0]}><span>{u[0]}</span><b style={{ fontSize: 20 }}>{show(at(u[0]))}</b></div>)}</div></div>;
}

/* ---- notes ---- */
export function Notes() {
  const [notes, setNotes] = useSaved("notes", EMPTY), [open, setOpen] = useState(null), [q, setQ] = useState(""), [gone, setGone] = useState(null);
  const list = [...notes].filter((n) => n.text.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || b.at - a.at), now = notes.find((n) => n.id === open) || null;
  const add = () => { const n = { id: uid(), text: "", at: Date.now(), pin: false }; setNotes([n, ...notes.filter((x) => x.text.trim())]); setOpen(n.id); setQ(""); };
  const words = now ? now.text.split(/\s+/).filter(Boolean).length : 0;
  return <div className="split"><div className="c pane"><button type="button" className="b lime" onClick={add}><Plus size={16} />New note</button>{notes.length > 3 && <Text label="Search" value={q} onChange={setQ} />}
    {gone && <p className="row">Deleted. <button type="button" className="as-link" onClick={() => { setNotes([gone, ...notes]); setOpen(gone.id); setGone(null); }}>Bring it back</button></p>}
    <ul className="rowsy">{list.map((n) => <li key={n.id}><button type="button" className="t" style={{ textAlign: "left", fontWeight: n.id === open ? 700 : 500 }} onClick={() => setOpen(n.id)}>{n.text.trim().split("\n")[0].slice(0, 60) || "Empty note"}<small>{new Date(n.at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</small></button><button type="button" className="ib" aria-pressed={n.pin} aria-label={n.pin ? "Unpin" : "Pin to the top"} onClick={() => setNotes(notes.map((x) => (x.id === n.id ? { ...x, pin: !x.pin } : x)))}><Pin size={16} fill={n.pin ? "currentColor" : "none"} /></button></li>)}</ul>{!notes.length && <p className="hush">Nothing written yet.</p>}</div>
    <div className="c pane live">{now ? <><textarea key={now.id} className="plainbox" autoFocus aria-label="Note" rows={14} placeholder="Write here. It saves by itself." value={now.text} onChange={(e) => setNotes(notes.map((x) => (x.id === now.id ? { ...x, text: e.target.value, at: Date.now() } : x)))} />
      <div className="row"><CopyBtn text={now.text} /><button type="button" className="b" disabled={!now.text} onClick={() => download(new Blob([now.text], { type: "text/plain" }), `${base(now.text.trim().split("\n")[0].replace(/[\\/:*?"<>|]/g, "") || "note").slice(0, 40)}.txt`)}><Download size={16} />Text file</button><button type="button" className="b" onClick={() => { setGone(now); setNotes(notes.filter((x) => x.id !== now.id)); setOpen(null); }}><Trash2 size={16} />Delete</button><span className="hush">{words} {words === 1 ? "word" : "words"}</span></div></> : <p>Choose a note, or start a new one.</p>}</div></div>;
}

/* ---- to-do ---- */
export function Todo() {
  const [todo, setTodo] = useSaved("todo", EMPTY), [text, setText] = useState(""), [day, setDay] = useState(dayOf()), [again, setAgain] = useState(""), [gone, setGone] = useState(null), today = dayOf();
  const add = (e) => { e.preventDefault(); if (!text.trim()) return; setTodo([...todo, { id: uid(), text: text.trim().slice(0, 200), day, done: "", ...(again && { again }) }]); setText(""); };
  const flip = (x) => {
    let l = todo.map((y) => (y.id === x.id ? { ...y, done: y.done ? "" : today } : y));
    // a repeating task makes its next one when it is ticked, and takes it back when unticked
    if (x.again && x.day) { if (!x.done) { const [Y, M, D] = x.day.split("-").map(Number); let n, i = 1; do { n = x.again === "month" ? dayOf(new Date(Y, M - 1 + i, Math.min(D, new Date(Y, M + i, 0).getDate()))) : dayOf(new Date(Y, M - 1, D + i * (x.again === "week" ? 7 : 1))); i++; } while (n <= today); l.push({ ...x, id: uid(), day: n, done: "", from: x.id }); } else l = l.filter((y) => y.from !== x.id || y.done); }
    setTodo(l);
  };
  const open = todo.filter((x) => !x.done).sort((a, b) => (a.day || "9").localeCompare(b.day || "9")), done = todo.filter((x) => x.done).sort((a, b) => b.done.localeCompare(a.done));
  const groups = [["Late", open.filter((x) => x.day && x.day < today)], ["Today", open.filter((x) => x.day === today)], ["Coming", open.filter((x) => x.day > today)], ["Any day", open.filter((x) => !x.day)], ["Done", done.slice(0, 30)]];
  const row = (x) => <li key={x.id} data-done={!!x.done}><button type="button" className="dot" aria-label={x.done ? `Mark ${x.text} as not done` : `Mark ${x.text} as done`} onClick={() => flip(x)}>{x.done && <Check size={13} />}</button><span className="t">{x.text}{x.again && <small>Every {x.again}</small>}</span>{!x.done && <input type="date" aria-label={`Day for ${x.text}`} value={x.day || ""} onChange={(e) => setTodo(todo.map((y) => (y.id === x.id ? { ...y, day: e.target.value } : y)))} style={{ background: "none", fontSize: 13.5 }} />}<button type="button" className="ib" aria-label={`Delete ${x.text}`} onClick={() => { setGone(x); setTodo(todo.filter((y) => y.id !== x.id)); }}><Trash2 size={16} /></button></li>;
  return <div className="c pane"><form className="cols" onSubmit={add}><Text label="What needs doing" required value={text} onChange={setText} maxLength={200} /><Field label="Day"><input type="date" value={day} onChange={(e) => setDay(e.target.value)} /></Field><Pick label="Repeat" value={again} onChange={setAgain} options={[["", "Once"], ["day", "Every day"], ["week", "Every week"], ["month", "Every month"]]} /><button className="b lime"><Plus size={16} />Add</button></form>
    {gone && <p>Deleted “{gone.text.slice(0, 40)}”. <button type="button" className="as-link" onClick={() => { setTodo([...todo, gone]); setGone(null); }}>Bring it back</button></p>}
    {!todo.length && <p className="hush">Nothing here yet. Tasks you add also show on your home screen.</p>}
    {groups.map(([n, l]) => l.length > 0 && <section key={n}><h3>{n}{n === "Late" && ` (since ${nice(l[0].day, { day: "numeric", month: "short" })}, ${between(l[0].day, today)} ${between(l[0].day, today) === 1 ? "day" : "days"})`}</h3><ul className="rowsy">{l.map(row)}</ul></section>)}
    {done.length > 0 && <div className="row"><Sure ask="Remove finished tasks" onYes={() => setTodo(open)}>Clear finished</Sure></div>}</div>;
}
