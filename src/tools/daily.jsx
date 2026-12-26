import { ENGLISH } from "../region.js";
import { useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Busy, CopyBtn, Drop, Num, Pick, Seg, Slide, Tick, Two } from "./kit.jsx";
import { useSaved } from "./data.js";
import { sheet } from "./sheet.js";
import { num, useTask } from "./use.js";
import { UNITS, convert } from "./units.js";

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
/** Looks for the same password on several sites, in the file a browser exports. Nothing is saved and no password is shown. */
function Repeats() {
  const task = useTask(), [r, setR] = useState(null);
  const read = ([f]) => task.run(async () => { setR(null); const rows = await sheet(f), head = rows[0].map((h) => h.toLowerCase()), P = head.findIndex((h) => /^(password|login_password|pass)$/.test(h)), U = head.findIndex((h) => /^(url|website|login_uri|web site|site)$/.test(h)), N = head.findIndex((h) => /^(name|title|account)$/.test(h)), W = head.findIndex((h) => /^(username|login_username|user|email|login)$/.test(h)); if (P < 0) throw new Error("There is no “password” column in this file. Export it from your browser’s password settings as CSV."); const by = new Map(); let all = 0; const weak = [];
    for (const x of rows.slice(1)) { const p = x[P]; if (!p) continue; all++; let where = x[N] || x[U] || "Unknown"; try { where = new URL(x[U]).hostname.replace(/^www\./, "") || where; } catch { /* the name will do */ } const who = W >= 0 && x[W] ? `${where} (${x[W]})` : where; by.set(p, [...(by.get(p) || []), who]); if (p.length < 9 || /^(.)\1+$|^(?:123|password|qwerty|admin|abc|iloveyou|india|welcome)/i.test(p) || /^\d+$/.test(p)) weak.push(who); }
    setR({ all, same: [...by.values()].filter((l) => l.length > 1).sort((a, b) => b.length - a.length), weak }); });
  return <div className="split"><div className="c pane"><p>If one site leaks a password you use twice, the other account is open too. This finds the repeats.</p><p className="hush">In Chrome: Settings, Passwords, Settings, Download file. In Safari, Edge and Firefox it is called Export.</p><Drop accept=".csv,.xlsx,.tsv,.txt" title="Choose the exported file" hint="It is read here, on your device. Nothing is sent or saved." onFiles={read} /><Busy task={task} /><p className="oops">That file holds all your passwords in plain sight. Delete it, also from the bin, as soon as you are done.</p></div>
    <div className="c pane live">{r ? <><p role="status"><b>{r.same.length ? `${r.same.length} ${r.same.length === 1 ? "password is" : "passwords are"} used in more than one place.` : "No password is used twice."}</b> {r.all} were checked.</p>{r.same.length > 0 && <ul className="rowsy">{r.same.map((l, i) => <li key={i}><span className="t"><b>Same password in {l.length} places</b><small style={{ overflowWrap: "anywhere" }}>{l.join(", ")}</small></span></li>)}</ul>}{r.weak.length > 0 && <><h3>Easy to guess, {r.weak.length}</h3><p style={{ overflowWrap: "anywhere" }}>{r.weak.join(", ")}</p></>}<button type="button" className="b" onClick={() => setR(null)}>Clear this</button></> : <p>The answer appears here. The passwords themselves are never shown.</p>}</div></div>;
}
export function Password() {
  const [tab, setTab] = useState("make"); return <div className="stack"><Seg label="" value={tab} onChange={setTab} options={[["make", "Make one"], ["same", "Find repeats"]]} />{tab === "make" ? <Maker /> : <Repeats />}</div>;
}
function Maker() {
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
  const at = (u) => convert(n, `${o.kind}|${o.from}`, `${o.kind}|${u}`), show = (x) => (x && (Math.abs(x) >= 1e12 || Math.abs(x) < 1e-5) ? x.toExponential(5) : Number(x.toPrecision(10)).toLocaleString(ENGLISH, { maximumFractionDigits: 8 }));
  return <Two options={<><Seg label="What" value={o.kind} onChange={(kind) => setO({ ...o, kind, from: UNITS[kind][0][0], to: UNITS[kind][1][0] })} options={Object.keys(UNITS)} />
    <div className="cols"><Num label="Amount" value={o.n} onChange={(x) => setO({ ...o, n: x })} /><Pick label="From" value={o.from} onChange={(from) => setO({ ...o, from })} options={list.map((u) => u[0])} /><Pick label="To" value={o.to} onChange={(to) => setO({ ...o, to })} options={list.map((u) => u[0])} /><button type="button" className="b" onClick={() => setO({ ...o, from: o.to, to: o.from })}><RefreshCw size={16} />Swap</button></div></>}>
    <div className="figs"><div className="fig lime"><span>{o.n || 0} {o.from.toLowerCase()} is</span><b>{show(at(o.to))}<i>{o.to.toLowerCase()}</i></b></div></div>
    <div className="figs">{list.filter((u) => u[0] !== o.from && u[0] !== o.to).map((u) => <div className="fig" key={u[0]}><span>{u[0]}</span><b style={{ fontSize: 20 }}>{show(at(u[0]))}</b></div>)}</div>{o.kind === "Land in India" && <p className="hush">Bigha and katha change from district to district. Ask your land record office before you buy, sell or sign.</p>}</Two>;
}
