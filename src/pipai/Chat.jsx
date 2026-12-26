import { useEffect, useRef, useState } from "react";
import { bigJob } from "../saying.js";
import { ArrowUp, ArrowUpRight, AudioLines, CornerDownLeft, Languages, Mic, RotateCcw, Sparkles, Square, Volume2, VolumeX, X } from "lucide-react";
import { Sheet } from "../Bar.jsx";
import { Pal } from "../Eyes.jsx";
import { answer } from "../tools/ask.js";
import { useSaved } from "../tools/data.js";
import { CopyBtn } from "../tools/kit.jsx";
import { findTools, toolOf } from "../tools/list.js";
import { BRAIN_MB, brainNow, forget, hush, look, sleep, speak, stopWake, useBrain, wake } from "./brain.js";
import { chatter, draft } from "./drafts.js";
import { facts, find, known, questions } from "./know.js";
import { grant, wish } from "../wish.js";
import { taken } from "./open.js";
import { byName, line, nameOf, plainOf, press, tongueOf, toolIn, voiceOf } from "./tongue.js";
import { canListen, canSpeak, firstTalk, listen, quiet, say, stopListening, talker, TALKS } from "./voice.js";
import "./chat.css";

const uid = () => crypto.randomUUID().slice(0, 8);
let kept = []; // the talk stays while the page is open, and is not saved
/** Words to write or change are writing work; everything about Pip Lab, sums and dates is answered at once. */
const WRITES = /\b(re-?write|write|draft|shorten|make (it|this|that|them)|longer|shorter|improve|polish|fix (the |my |this )?(grammar|spelling|text)|translat\w*|summar\w*|ideas?|hooks?|captions? (for|about)|reply to|e-?mail (to|for|about)|explain|bio for|headlines?|titles? for|names? for|slogans?|likho|in (hindi|spanish|french|german) language)\b/i;
/** Changes to a text that is there already, and when that text is Pip's last one. */
const CHANGES = /\b(make (it|this|that|them)|re-?write|shorten|longer|shorter|friendlier|improve|polish|fix|translat\w*|summar\w*|more ideas|in (hindi|spanish|french|german))\b/i, LASTS = /\b(it|that|them|more ideas)\b/i;
/** Pip's standing orders. They are always the same words, so the model reads them once and starts at once. */
const ORDERS = { edit: "You are a careful editor. Do only what the instruction says. Keep every fact, name, place, date and number of the text. Reply with the finished text only.", write: "You are a skilled writer. Write exactly what is asked, short, complete and ready to use, in plain, natural words. Never invent prices or dates. Reply with the finished text only.", help: "You are Pip, the friendly helper of Pip Lab, a free set of online tools. Answer in one or two short sentences with simple words. Name a tool only if it is in the facts. If you are not sure, say so." };
/** The writing field of the tool behind this panel, when there is one. */
const fieldOf = () => [...document.querySelectorAll(".tool textarea:not([readonly])")].filter((f) => f.offsetParent).sort((a, b) => b.offsetHeight * b.offsetWidth - a.offsetHeight * a.offsetWidth)[0] || null;
const putIn = (f, text) => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(f, f.maxLength > 0 ? text.slice(0, f.maxLength) : text); f.dispatchEvent(new Event("input", { bubbles: true })); };
const START = ["Make a PDF smaller than 1 MB", "Remove the background of a photo", "Write a caption about coffee", "18% of 4500"], EDIT = ["Make it shorter", "Fix the grammar", "Make it friendlier", "Give me 3 more ideas"];

export default function Chat({ close, id, onName }) {
  const brain = useBrain(), t = id ? toolOf(id) : null, [list, setList] = useState(kept), [q, setQ] = useState(""), [ears, setEars] = useState(false), [half, setHalf] = useState(""), [mouth, setMouth] = useState(""), [free, setFree] = useState(false), [oops, setOops] = useState(""), [ask, setAsk] = useState(""), [field] = useState(fieldOf);
  const [lang, setLang] = useSaved("talk-lang", firstTalk), [aloud, setAloud] = useSaved("talk-sound", true), [okay, setOkay] = useSaved("voice-ok", false), end = useRef(null), loop = useRef(false), alive = useRef(true), run = useRef(null), wait = useRef(null), warm = useRef(null), tongue = useRef(lang), busy = brain.state === "busy";
  const put = (f) => { kept = f(kept); if (alive.current) setList(kept); };
  // a moment later: everything below has to stand before Pip starts to answer or to listen
  useEffect(() => { alive.current = true; const go = setTimeout(() => { look().then(() => { if (alive.current && brainNow().how === "here") warm.current(); }); const w = taken(); if (w?.q) run.current(w.q); else if (w?.talk) run.current("", true); }); return () => { clearTimeout(go); alive.current = false; loop.current = false; stopListening(); quiet(); if (brainNow().state === "busy") hush(); }; }, []);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [list, half, brain.state, ask]);

  const tell = async (text) => { if (!canSpeak) return; setMouth("on"); const whole = await say(text, voiceOf(tongueOf(text, lang), lang)); if (!alive.current) return; setMouth(""); return whole; };
  /** Finds the best way to answer: at once if Pip knows it, else by writing. → what to say aloud */
  const reply = async (text, voice, k) => {
    const add = (o) => { put((l) => [...l, { id: uid(), who: "pip", ...o }]); return [o.text, ...(o.steps || [])].join(" "); }, far = k !== "en", easy = far ? plainOf(text) : text, english = k === "en" || k === "hl";
    const small = chatter(text); if (small) return add({ text: small[0] === "@" ? line(k, small.slice(1)) : small });
    const ready = k === "en" && draft(text); if (ready) return add({ text: ready, writes: true, ready: true });
    const big = bigJob(easy); if (big) { big.go(); setTimeout(() => { if (alive.current) { close(); location.hash = "#/open"; } }, 2200); return add({ text: far ? line(k, "opening", "Pip") : `I can do that in one go: ${big.say}. Choose your files on the next page.` }); }
    const w = wish(easy); if (w) { grant(w); const [n] = [toolOf(w.id).name]; setTimeout(() => { if (alive.current) { close(); location.hash = `#/t/${w.id}`; } }, 2200); return add({ text: far ? line(k, "opening", n) : `${w.say}: opening ${n}, already set. Choose your file there.`, tools: [w.id] }); }
    const writes = WRITES.test(easy), sure = !writes && answer(easy, true); if (sure) { if (sure.name) onName?.(sure.name.slice(0, 40)); return add({ text: far ? sure.say.replace(/^It is (.+?)(?: on \w+)? in (.+)\.$/, "$2: $1").replace(/ is (?=[-\d₹$€£])/, " = ") : sure.say, tools: sure.go ? [sure.go] : [] }); }
    const near = find(easy, id), named = async (x) => (!english && (await toolIn(k, x))) || [toolOf(x).name, ""];
    // "open my excel sheet": Pip opens it
    if (/^(can you |could you |please |pip )*(open|start|launch)\b/i.test(easy) || (far && /\bopen\b/.test(easy))) { const x = findTools(easy.replace(/\b(can|could|you|please|pip|open|start|launch|my|the|a|for me)\b/gi, " ").trim())[0]; if (x && x.id !== id) { const [n] = await named(x.id); setTimeout(() => { if (alive.current) { close(); location.hash = `#/t/${x.id}`; } }, 2600); return add({ text: line(k, "opening", n), tools: [x.id] }); } }
    if (far && !english && !writes && !(near[0]?.sure > 0.5)) { const l = await byName(k, text); if (l.length) { const sure = l[0][1] > 0.6, [n, what] = await named(l[0][0]); return add({ text: sure ? `${line(k, "tool", n)}${what ? ` ${what}` : ""}` : line(k, "unsure"), tools: l.slice(0, sure ? 2 : 3).map((x) => x[0]) }); } }
    if (far && !writes && near.length) { const l = [...new Set(near.map((x) => x.tool).filter(Boolean))].slice(0, near[0].sure > 0.5 ? 2 : 3); if (l.length) { const [n, what] = await named(l[0]); return add({ text: near[0].sure > 0.5 ? `${line(k, "tool", n)}${what ? ` ${what}` : ""}` : line(k, "unsure"), tools: l }); } }
    const it = !far && !writes && known(text, id); if (it) return add({ text: it.say, steps: it.steps, note: it.note, tools: it.tools, to: it.to });
    const now = brainNow(); if (now.state === "ready") return think(text, writes, voice, k);
    const tools = [...new Set(near.map((x) => x.tool).filter(Boolean))].slice(0, 3), here = now.how === "here", can = now.how === "can" || here; if (can && (writes || !near.length)) wait.current = [text, k];
    return add({ text: (writes || !tools.length) && here ? line(k, "wait") : writes && can ? press(k) : writes ? "This browser cannot run my writing part. Chrome or Edge on a newer computer or phone can. These tools may still help." : line(k, tools.length ? "unsure" : "none"), tools: tools.length ? tools : writes ? ["caption", "letters", "resume"] : [], ai: can });
  };
  const think = async (text, writes, voice, k, again) => {
    const me = uid(), mine = field?.value.trim() || "", last = kept.filter((m) => m.who === "pip" && m.writes && !m.off && m.text).at(-1)?.text || "", tongue = k === "en" ? "" : `\n\nWrite the answer in ${nameOf(k)}.`;
    // "make it shorter" is about something: words after a colon, the text in the tool, or what Pip wrote just now
    const given = text.match(/^[^:\n]{4,60}:\s*([\s\S]{3,})$/)?.[1], edit = !given && CHANGES.test(text), old = edit ? (LASTS.test(text) && last) || mine || last : "", asks = /more|ideas?/i.test(text), topic = kept.slice(0, -1).filter((m) => m.who === "me" && WRITES.test(m.text) && !CHANGES.test(m.text)).at(-1)?.text || "Write something short.";
    if (edit && !old) { const s = "Which text? Type or paste it here after a colon, for example “Make it shorter: …”."; put((l) => [...l, { id: me, who: "pip", text: s }]); return s; }
    const mails = /mail|letter|message|reply|application/i.test(text), keep = given || (old && !asks), into = /translat|in (hindi|spanish|french|german)/i.test(text) ? "" : tongue, ask = (x) => ({ role: "user", content: `${x}${into}` });
    const talk = writes ? [{ role: "system", content: keep ? ORDERS.edit : ORDERS.write }, ...(old === last && old && asks ? [{ role: "user", content: topic }, { role: "assistant", content: old.slice(0, 1500) }, ask(`${text}. Same topic, but clearly different words.`)] : [ask(old ? `${asks ? text : `Instruction: ${text}`}\n\nText: ${old.slice(0, 5000)}`   : `${text}${mails ? "\n\nLeave gaps like [name] for facts you do not know." : ""}`)])]
      : [{ role: "system", content: ORDERS.help }, ...kept.filter((m) => !m.off && !m.writes && m.text).slice(-3, -1).map((m) => ({ role: m.who === "me" ? "user" : "assistant", content: m.text.slice(0, 300) })), ask(`Facts:\n${facts(text, id).slice(0, 650)}\n\nQuestion: ${text}`)];
    const tidy = (x) => x.replace(/\*\*|__/g, "").replace(/^(Text|Instruction|Here (is|are)[^:\n]{0,60}):\s*/i, "").replace(/^"([\s\S]*)"$/, "$1"), tools = writes ? [] : [...new Set(find(text, id).filter((x) => x.sure > 0.5).map((x) => x.tool).filter(Boolean))].slice(0, 2);
    put((l) => [...l, { id: me, who: "pip", text: "", writes, live: true }]); const set = (o) => put((l) => l.map((m) => (m.id === me ? { ...m, ...o } : m)));
    try { const out = tidy(await speak(talk, (x) => { const y = tidy(x); set({ text: y }); voice?.add(y); }, { most: !writes ? 160 : mails || old || given ? 600 : 220, warm: given || (old && !asks) ? 0 : writes ? 0.7 : 0.3, copy: given || (asks ? "" : old), avoid: asks ? old : "" })); set({ text: out || "Nothing came out. Ask me again in other words.", live: false, tools, weak: writes && !["en", "es", "fr", "de", "pt"].includes(k) }); return out; }
    catch (e) {
      if (e.message !== "stopped" && !again && alive.current) { put((l) => l.filter((m) => m.id !== me)); sleep(); if (await wake(Object.values(ORDERS))) return think(text, writes, voice, k, true); }
      if (e.message !== "stopped") console.warn("Pip stopped:", e.message); put((l) => [...l.filter((m) => m.id !== me), { id: me, who: "pip", text: e.message === "stopped" ? "Stopped." : "Pip stopped. Close other tabs, then ask again.", off: true }]); return "";
    }
  };
  const send = async (words, spoke) => { const x = words.trim().slice(0, 2000); if (!x || busy) return; setQ(""); setOops(""); quiet(); put((l) => [...l, { id: uid(), who: "me", text: x }]); const k = tongueOf(x, spoke ? lang : ""), voice = canSpeak && (aloud || loop.current || spoke) ? talker(voiceOf(k, lang)) : null; if (voice) setMouth("on"); const said = await reply(x, voice, k); if (!alive.current) return; if (voice) { const whole = await voice.end(said || ""); if (alive.current) setMouth(""); return whole; } };
  /** One question by voice, or a whole conversation until somebody stops it. */
  const talk = async (more) => {
    if (!canListen) return setOops("This browser cannot listen. Chrome, Edge and Safari can."); if (!okay) return setAsk(more ? "free" : "one");
    loop.current = more; setFree(more); setOops(""); let empty = 0;
    do {
      setEars(true); setHalf(""); let words; try { words = await listen(tongue.current, setHalf); } catch (e) { setOops(e.message); loop.current = false; } if (!alive.current) return; setEars(false); setHalf("");
      if (words) { empty = 0; if (/^(stop|bye|goodbye|that'?s all|bas|ruko)\.?$/i.test(words)) break; loop.current = loop.current && more; await run.current(words, false, true); } else if (++empty > 1) break;
    } while (loop.current && alive.current);
    loop.current = false; if (alive.current) setFree(false);
  };
  const stopTalk = () => { loop.current = false; setFree(false); stopListening(); quiet(); setEars(false); setMouth(""); setHalf(""); };
  useEffect(() => { run.current = (x, mic, spoke) => (mic ? talk(true) : send(x, spoke)); });
  const turnOn = async () => { const ok = await wake(Object.values(ORDERS)); if (ok && alive.current && wait.current) { const [x, k] = wait.current; wait.current = null; const voice = canSpeak && aloud ? talker(voiceOf(k, lang)) : null; if (voice) setMouth("on"); const said = await think(x, WRITES.test(plainOf(x)), voice, k); if (voice && alive.current) { await voice.end(said || ""); setMouth(""); } } };

  useEffect(() => { warm.current = turnOn; tongue.current = lang; });

  const chips = field?.value.trim() ? EDIT : t ? questions(t.id).slice(0, 3) : START, card = (brain.how === "can" || brain.how === "here") && !["ready", "busy"].includes(brain.state), opening = brain.how === "here" && (brain.state === "open" || brain.state === "get"), state = ears ? "Listening…" : mouth ? "Speaking…" : busy ? "Thinking…" : opening ? "Waking up…" : brain.state === "ready" ? "Ready, on this device" : t ? `About ${t.name}` : "Ask me anything";
  return <Sheet label="Ask Pip" close={close} className="chat"><div className="ch-who" data-state={ears ? "ears" : mouth ? "mouth" : busy ? "busy" : ""}><Pal /><p><b>Pip</b><span role="status">{state}</span></p>{(canListen || canSpeak) && <label className="ch-lang" title="Language you speak"><Languages size={15} aria-hidden="true" /><span aria-hidden="true">{lang.slice(0, 2).toUpperCase()}</span><select aria-label="Language you speak" value={lang} onChange={(e) => { setLang(e.target.value); stopListening(); }}>{TALKS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>}{canSpeak && <button type="button" className="ib" aria-pressed={aloud} aria-label="Sound" title={aloud ? "Pip speaks. Press for silence" : "Pip is silent. Press for sound"} onClick={() => { if (aloud) { quiet(); setMouth(""); } setAloud(!aloud); }}>{aloud ? <Volume2 size={17} /> : <VolumeX size={17} />}</button>}{list.length > 0 && <button type="button" className="ib" aria-label="Start again" title="Start again" onClick={() => { hush(); stopTalk(); put(() => []); }}><RotateCcw size={16} /></button>}</div>
    <div className="ch-list" aria-live="polite">{!list.length && <><p className="ch-hi">Hi. I know every tool here, sums, dates and units, and I can write for you. Type, or press the microphone and talk.</p></>}
      {list.map((m, i) => m.who === "me" ? <p key={m.id} className="ch-me">{m.text}</p> : <div key={m.id} className="ch-pip">{m.live && !m.text ? <p className="ch-dots" aria-label="Thinking"><i /><i /><i /></p> : <p>{m.text}</p>}{m.steps && <ol>{m.steps.map((s) => <li key={s}>{s}</li>)}</ol>}{m.note && <p className="hush">{m.note}</p>}
        {!m.live && <div className="row">{m.tools?.map(toolOf).filter((x) => x && x.id !== id).map((x) => <a key={x.id} className="b" href={`/t/${x.id}/`} onClick={close}><x.Icon size={15} />{x.name}</a>)}{m.to && <a className="b" href={m.to} onClick={close}><ArrowUpRight size={15} />Open it</a>}{m.weak && <span className="hush ch-tip">Pip writes best in English. Check this before you use it.</span>}{m.ready && brain.how !== "none" && <span className="hush ch-tip">Fill the [gaps], or ask me to change it.</span>}{m.writes && !m.off && <CopyBtn text={m.text} />}{m.writes && !m.off && field?.isConnected && <button type="button" className="b deep" onClick={() => { putIn(field, m.text); close(); }}><CornerDownLeft size={15} />Put it in the tool</button>}{i === list.length - 1 && canSpeak && !mouth && !ears && <button type="button" className="ib" aria-label="Read it aloud" title="Read it aloud" onClick={() => tell([m.text, ...(m.steps || [])].join(" "))}><Volume2 size={16} /></button>}</div>}</div>)}
      {half && <p className="ch-me is-half">{half}</p>}
      {ask && <div className="ch-card"><p><b>Talk with Pip</b>Your browser listens and turns your voice into words. In Chrome that means Google hears it. Pip Lab does not. Answers use a voice on your device, or the browser’s online voice if there is none for your language. You can change the language at the top any time.</p><label className="ch-pick"><span>You speak</span><select value={lang} onChange={(e) => setLang(e.target.value)}>{TALKS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label><div className="row"><button type="button" className="b lime" onClick={() => { setOkay(true); const w = ask; setAsk(""); setTimeout(() => run.current("", w === "free"), 60); }}><Mic size={15} />Start talking</button><button type="button" className="b" onClick={() => setAsk("")}>Not now</button></div></div>}
      {card && !ask && (list.at(-1)?.ai || !list.length || brain.state || brain.error) && !(opening && !list.at(-1)?.ai) && <div className="ch-card"><p><b><Sparkles size={15} aria-hidden="true" />{brain.how === "here" ? "Pip can write here" : "Let Pip write for you"}</b>{brain.how === "here" ? "Wake Pip to write, rewrite, translate and explain. It works without internet." : `Pip writes, rewrites, translates and explains. It all happens on your own device: one download of ${BRAIN_MB} MB, best on Wi-Fi, then it is free and works offline. Nothing you type is sent.`}</p>
        {brain.state === "get" ? <><progress value={brain.p} max="1" /><div className="row"><span>{Math.round(brain.p * BRAIN_MB)} of {BRAIN_MB} MB</span><button type="button" className="b" onClick={stopWake}>Stop</button></div></> : brain.state === "open" ? <p className="hush">Pip is waking up. This takes up to a minute the first time…</p> : <div className="row"><button type="button" className="b lime" onClick={turnOn}>{brain.how === "here" ? "Wake Pip" : "Let Pip write"}</button>{brain.how === "here" && <button type="button" className="b" onClick={forget}>Remove it</button>}</div>}{brain.error && <p className="oops" role="alert">{brain.error}</p>}</div>}
      {oops && <p className="oops" role="alert">{oops}</p>}<i ref={end} /></div>
    <div className="ch-foot">{!list.length && !ask && <div className="chips">{chips.map((x) => <button type="button" key={x} onClick={() => send(x)}>{x}</button>)}</div>}
      {free || ears ? <div className="ch-talk"><span className="ch-wave" data-on={ears || !!mouth || undefined} aria-hidden="true"><i /><i /><i /><i /><i /></span><span>{ears ? "Go on, I am listening" : mouth ? "Pip is speaking" : "One moment"}</span>{mouth && free && <button type="button" className="b" onClick={quiet}>Skip</button>}<button type="button" className="b deep" onClick={stopTalk}><X size={15} />Stop</button></div>
        : <form className="quick" onSubmit={(e) => { e.preventDefault(); send(q); }}><input aria-label="Ask Pip" placeholder={field?.value.trim() ? "What should I do with your text?" : "Ask, or say what to write"} value={q} maxLength={2000} autoComplete="off" enterKeyHint="send" onChange={(e) => setQ(e.target.value)} />{canListen && !q.trim() && !busy && <><button type="button" className="is-soft" aria-label="Ask by voice" title="Ask by voice" onClick={() => talk(false)}><Mic size={17} /></button><button type="button" aria-label="Talk with Pip" title="Talk with Pip, hands-free" onClick={() => talk(true)}><AudioLines size={17} /></button></>}{mouth && !busy && <button type="button" className="is-soft" aria-label="Stop speaking" title="Stop speaking" onClick={() => { quiet(); setMouth(""); }}><VolumeX size={17} /></button>}{busy ? <button type="button" aria-label="Stop" onClick={() => { hush(); quiet(); }}><Square size={14} /></button> : (q.trim() || !canListen) && <button aria-label="Send" disabled={!q.trim()}><ArrowUp size={17} /></button>}</form>}</div></Sheet>;
}
