import { useEffect, useRef, useState } from "react";
import { ArrowUp, ArrowUpRight, AudioLines, CornerDownLeft, Mic, RotateCcw, Sparkles, Square, Volume2, X } from "lucide-react";
import { Sheet } from "../Bar.jsx";
import { Pal } from "../Eyes.jsx";
import { answer } from "../tools/ask.js";
import { useSaved } from "../tools/data.js";
import { CopyBtn } from "../tools/kit.jsx";
import { toolOf } from "../tools/list.js";
import { BRAIN_MB, brainNow, forget, hush, look, speak, stopWake, useBrain, wake } from "./brain.js";
import { facts, find, known, questions } from "./know.js";
import { taken } from "./open.js";
import { canListen, canSpeak, firstTalk, listen, quiet, say, stopListening, TALKS } from "./voice.js";
import "./chat.css";

const NAMES = Object.fromEntries(TALKS), uid = () => crypto.randomUUID().slice(0, 8);
let kept = []; // the talk stays while the page is open, and is not saved
/** Words to write or change are work for the AI; everything about Pip Lab, sums and dates is answered at once. */
const WRITES = /\b(re-?write|write|draft|shorten|make (it|this|that|them)|longer|shorter|improve|polish|fix (the |my |this )?(grammar|spelling|text)|translat\w*|summar\w*|ideas?|hooks?|captions? (for|about)|reply to|e-?mail (to|for|about)|explain|bio for|headlines?|titles? for|names? for|slogans?|likho|in (hindi|spanish|french|german) language)\b/i;
/** Changes to a text that is there already, and when that text is Pip's last one. */
const CHANGES = /\b(make (it|this|that|them)|re-?write|shorten|longer|shorter|friendlier|improve|polish|fix|translat\w*|summar\w*|more ideas|in (hindi|spanish|french|german))\b/i, LASTS = /\b(it|that|them|more ideas)\b/i;
/** The writing field of the tool behind this panel, when there is one. */
const fieldOf = () => [...document.querySelectorAll(".tool textarea:not([readonly])")].filter((f) => f.offsetParent).sort((a, b) => b.offsetHeight * b.offsetWidth - a.offsetHeight * a.offsetWidth)[0] || null;
const putIn = (f, text) => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(f, f.maxLength > 0 ? text.slice(0, f.maxLength) : text); f.dispatchEvent(new Event("input", { bubbles: true })); };
const START = ["Make a PDF smaller than 1 MB", "Remove the background of a photo", "Write a caption about coffee", "18% of 4500"], EDIT = ["Make it shorter", "Fix the grammar", "Make it friendlier", "Give me 3 more ideas"];

export default function Chat({ close, id, onName }) {
  const brain = useBrain(), t = id ? toolOf(id) : null, [list, setList] = useState(kept), [q, setQ] = useState(""), [ears, setEars] = useState(false), [half, setHalf] = useState(""), [mouth, setMouth] = useState(""), [free, setFree] = useState(false), [oops, setOops] = useState(""), [ask, setAsk] = useState(""), [field] = useState(fieldOf);
  const [lang, setLang] = useSaved("talk-lang", firstTalk), [aloud, setAloud] = useSaved("talk-aloud", false), [okay, setOkay] = useSaved("voice-ok", false), end = useRef(null), loop = useRef(false), alive = useRef(true), run = useRef(null), wait = useRef(null), busy = brain.state === "busy";
  const put = (f) => { kept = f(kept); if (alive.current) setList(kept); };
  useEffect(() => { alive.current = true; look(); const w = taken(); if (w?.q) run.current(w.q); else if (w?.talk) run.current("", true); return () => { alive.current = false; loop.current = false; stopListening(); quiet(); hush(); }; }, []);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [list, half, brain.state, ask]);

  const tell = async (text) => { if (!canSpeak) return; setMouth("on"); const whole = await say(text, lang); if (!alive.current) return; setMouth(""); return whole; };
  /** Finds the best way to answer: at once if Pip knows it, else with the AI. → what to say aloud */
  const reply = async (text) => {
    const writes = WRITES.test(text), sure = !writes && answer(text, true); if (sure) { if (sure.name) onName?.(sure.name.slice(0, 40)); put((l) => [...l, { id: uid(), who: "pip", text: sure.say, tools: sure.go ? [sure.go] : [] }]); return sure.say; }
    const k = !writes && known(text, id); if (k) { put((l) => [...l, { id: uid(), who: "pip", text: k.say, steps: k.steps, note: k.note, tools: k.tools, to: k.to }]); return [k.say, ...(k.steps || [])].join(" "); }
    const now = brainNow(); if (now.state === "ready") return think(text, writes);
    const near = find(text, id), tools = [...new Set(near.map((x) => x.tool).filter(Boolean))].slice(0, 3), can = now.how === "can" || now.how === "here", s = writes && can ? "I can do that with my AI. Turn it on below, then I write it right away." : writes ? "Writing needs the AI, and this browser cannot run it. A newer computer or phone with Chrome or Edge can. These tools may still help." : tools.length ? "I am not sure, but one of these should help." : "I do not know that one yet. Try other words, or ask about a file, a photo, a video or a sum.";
    if (can && (writes || !near.length)) wait.current = text; put((l) => [...l, { id: uid(), who: "pip", text: s, tools: tools.length ? tools : writes ? ["caption", "letters", "resume"] : [], ai: can }]); return s;
  };
  const think = async (text, writes) => {
    const me = uid(), mine = field?.value.trim() || "", last = kept.filter((m) => m.who === "pip" && m.writes && !m.off && m.text).at(-1)?.text || "", tongue = lang.startsWith("en") ? "" : ` Answer in ${NAMES[lang]}.`;
    // "make it shorter" is about something: words after a colon, the text in the tool, or what Pip wrote just now
    const given = text.match(/^[^:\n]{4,60}:\s*([\s\S]{3,})$/)?.[1], edit = !given && CHANGES.test(text), old = edit ? (LASTS.test(text) && last) || mine || last : "", asks = /more|ideas?/i.test(text), topic = kept.slice(0, -1).filter((m) => m.who === "me" && WRITES.test(m.text) && !CHANGES.test(m.text)).at(-1)?.text || "Write something short.";
    if (edit && !old) { const s = "Which text? Type or paste it here after a colon, for example “Make it shorter: …”."; put((l) => [...l, { id: me, who: "pip", text: s }]); return s; }
    const talk = writes
      ? [{ role: "system", content: given || (old && !asks) ? `You are a careful editor. Do only what the instruction says. Keep every fact, name, place, date and number of the text. Reply with the finished text only.${/translat|in (hindi|spanish|french|german)/i.test(text) ? "" : tongue}` : `You are a skilled writer. Write exactly what is asked, complete and ready to use, in plain, natural words. ${/mail|letter|message|reply/i.test(text) ? "Leave gaps like [name] for facts you do not know." : "Do not invent prices or dates."} Reply with the finished text only.${tongue}` }, ...(old === last && old && asks ? [{ role: "user", content: topic }, { role: "assistant", content: old.slice(0, 1500) }, { role: "user", content: `${text}. Same topic, but clearly different words.` }] : [{ role: "user", content: old ? `${asks ? text : `Instruction: ${text}`}\n\nText: ${old.slice(0, 5000)}` : text }])]
      : [{ role: "system", content: `You are Pip, the friendly helper of Pip Lab, a free set of online tools. Answer the question in one to three short sentences with simple words. Name a tool only if it is in the facts. If you are not sure, say so.${tongue}\n\nFacts:\n${facts(text, id)}` }, ...kept.filter((m) => !m.off && !m.writes && m.text).slice(-3, -1).map((m) => ({ role: m.who === "me" ? "user" : "assistant", content: m.text.slice(0, 400) })), { role: "user", content: text }];
    const tidy = (x) => x.replace(/\*\*|__/g, "").replace(/^(Text|Instruction|Here (is|are)[^:\n]{0,60}):\s*/i, "").replace(/^"([\s\S]*)"$/, "$1"), tools = writes ? [] : [...new Set(find(text, id).filter((x) => x.sure > 0.5).map((x) => x.tool).filter(Boolean))].slice(0, 2);
    put((l) => [...l, { id: me, who: "pip", text: "", writes, live: true }]); const set = (o) => put((l) => l.map((m) => (m.id === me ? { ...m, ...o } : m)));
    try { const out = tidy(await speak(talk, (x) => set({ text: tidy(x) }), { most: writes ? 600 : 200, warm: given || (old && !asks) ? 0 : writes ? 0.7 : 0.3, copy: given || (asks ? "" : old) })); set({ text: out || "Nothing came out. Ask me again in other words.", live: false, tools }); return out; }
    catch (e) { set({ text: e.message === "stopped" ? "Stopped." : "The AI stopped. Close other tabs, then try again.", live: false, off: true }); return ""; }
  };
  const send = async (words) => { const x = words.trim().slice(0, 2000); if (!x || busy) return; setQ(""); setOops(""); quiet(); put((l) => [...l, { id: uid(), who: "me", text: x }]); const said = await reply(x); if (alive.current && said && (aloud || loop.current)) return tell(said); };
  /** One question by voice, or a whole conversation until somebody stops it. */
  const talk = async (more) => {
    if (!canListen) return setOops("This browser cannot listen. Chrome, Edge and Safari can."); if (!okay) return setAsk(more ? "free" : "one");
    loop.current = more; setFree(more); setOops(""); let empty = 0;
    do {
      setEars(true); setHalf(""); let words; try { words = await listen(lang, setHalf); } catch (e) { setOops(e.message); loop.current = false; } if (!alive.current) return; setEars(false); setHalf("");
      if (words) { empty = 0; if (/^(stop|bye|goodbye|that'?s all|bas|ruko)\.?$/i.test(words)) break; loop.current = loop.current && more; const quietly = !loop.current && !aloud; const said = run.current(words); if (quietly) { await said; const m = kept.at(-1); if (m?.who === "pip" && m.text) await tell([m.text, ...(m.steps || [])].join(" ")); } else await said; } else if (++empty > 1) break;
    } while (loop.current && alive.current);
    loop.current = false; if (alive.current) setFree(false);
  };
  const stopTalk = () => { loop.current = false; setFree(false); stopListening(); quiet(); setEars(false); setMouth(""); setHalf(""); };
  useEffect(() => { run.current = (x, mic) => (mic ? talk(true) : send(x)); });
  const turnOn = async () => { const ok = await wake(); if (ok && alive.current && wait.current) { const x = wait.current; wait.current = null; const said = await think(x, WRITES.test(x)); if (aloud && said) tell(said); } };

  const chips = field?.value.trim() ? EDIT : t ? questions(t.id).slice(0, 3) : START, card = (brain.how === "can" || brain.how === "here") && !["ready", "busy"].includes(brain.state), state = ears ? "Listening…" : mouth ? "Speaking…" : busy ? "Thinking…" : brain.state === "ready" ? "AI is on, on this device" : t ? `About ${t.name}` : "Ask me anything";
  return <Sheet label="Ask Pip" close={close} className="chat"><div className="ch-who" data-state={ears ? "ears" : mouth ? "mouth" : busy ? "busy" : ""}><Pal /><p><b>Pip</b><span role="status">{state}</span></p>{canSpeak && <button type="button" className="ib" aria-pressed={aloud} aria-label="Read every answer aloud" title="Read every answer aloud" onClick={() => { if (aloud) { quiet(); setMouth(""); } setAloud(!aloud); }}><Volume2 size={17} /></button>}{list.length > 0 && <button type="button" className="ib" aria-label="Start again" title="Start again" onClick={() => { hush(); stopTalk(); put(() => []); }}><RotateCcw size={16} /></button>}</div>
    <div className="ch-list" aria-live="polite">{!list.length && <><p className="ch-hi">Hi. I know every tool here, sums, dates and units, and I can write for you. Type, or press the microphone and talk.</p></>}
      {list.map((m, i) => m.who === "me" ? <p key={m.id} className="ch-me">{m.text}</p> : <div key={m.id} className="ch-pip">{m.live && !m.text ? <p className="ch-dots" aria-label="Thinking"><i /><i /><i /></p> : <p>{m.text}</p>}{m.steps && <ol>{m.steps.map((s) => <li key={s}>{s}</li>)}</ol>}{m.note && <p className="hush">{m.note}</p>}
        {!m.live && <div className="row">{m.tools?.map(toolOf).filter((x) => x && x.id !== id).map((x) => <a key={x.id} className="b" href={`/t/${x.id}/`} onClick={close}><x.Icon size={15} />{x.name}</a>)}{m.to && <a className="b" href={m.to} onClick={close}><ArrowUpRight size={15} />Open it</a>}{m.writes && !m.off && <CopyBtn text={m.text} />}{m.writes && !m.off && field?.isConnected && <button type="button" className="b deep" onClick={() => { putIn(field, m.text); close(); }}><CornerDownLeft size={15} />Put it in the tool</button>}{i === list.length - 1 && canSpeak && !mouth && !ears && <button type="button" className="ib" aria-label="Read it aloud" title="Read it aloud" onClick={() => tell([m.text, ...(m.steps || [])].join(" "))}><Volume2 size={16} /></button>}</div>}</div>)}
      {half && <p className="ch-me is-half">{half}</p>}
      {ask && <div className="ch-card"><p><b>Talk with Pip</b>Your browser listens and turns your voice into words. In Chrome that means Google hears it. Pip Lab does not. Answers use a voice on your device, or the browser’s online voice if there is none for your language.</p><div className="opts" role="group" aria-label="Language you speak">{TALKS.map(([v, n]) => <button type="button" key={v} aria-pressed={lang === v} onClick={() => setLang(v)}>{n}</button>)}</div><div className="row"><button type="button" className="b lime" onClick={() => { setOkay(true); const w = ask; setAsk(""); wait.current = null; setTimeout(() => run.current("", w === "free"), 60); }}><Mic size={15} />Start talking</button><button type="button" className="b" onClick={() => setAsk("")}>Not now</button></div></div>}
      {card && !ask && (list.at(-1)?.ai || !list.length || brain.state || brain.error) && <div className="ch-card"><p><b><Sparkles size={15} aria-hidden="true" />{brain.how === "here" ? "Pip’s AI is on this device" : "Turn on Pip’s AI"}</b>{brain.how === "here" ? "Open it to write, rewrite, translate and explain. It works without internet." : `It writes, rewrites, translates and explains. It runs on your own device: one download of ${BRAIN_MB} MB, best on Wi-Fi, then it is free and works offline. Nothing you type is sent.`}</p>
        {brain.state === "get" ? <><progress value={brain.p} max="1" /><div className="row"><span>{Math.round(brain.p * BRAIN_MB)} of {BRAIN_MB} MB</span><button type="button" className="b" onClick={stopWake}>Stop</button></div></> : brain.state === "open" ? <p className="hush">Opening the AI. This takes up to a minute the first time…</p> : <div className="row"><button type="button" className="b lime" onClick={turnOn}>{brain.how === "here" ? "Open the AI" : "Turn it on"}</button>{brain.how === "here" && <button type="button" className="b" onClick={forget}>Remove it</button>}</div>}{brain.error && <p className="oops" role="alert">{brain.error}</p>}</div>}
      {oops && <p className="oops" role="alert">{oops}</p>}<i ref={end} /></div>
    <div className="ch-foot">{!list.length && !ask && <div className="chips">{chips.map((x) => <button type="button" key={x} onClick={() => send(x)}>{x}</button>)}</div>}
      {free || ears || mouth ? <div className="ch-talk"><span className="ch-wave" data-on={ears || !!mouth || undefined} aria-hidden="true"><i /><i /><i /><i /><i /></span><span>{ears ? "Go on, I am listening" : mouth ? "Pip is speaking" : "One moment"}</span>{mouth && free && <button type="button" className="b" onClick={quiet}>Skip</button>}<button type="button" className="b deep" onClick={stopTalk}><X size={15} />Stop</button></div>
        : <form className="quick" onSubmit={(e) => { e.preventDefault(); send(q); }}><input aria-label="Ask Pip" placeholder={field?.value.trim() ? "What should I do with your text?" : "Ask, or say what to write"} value={q} maxLength={2000} autoComplete="off" enterKeyHint="send" onChange={(e) => setQ(e.target.value)} />{canListen && !q.trim() && !busy && <><button type="button" className="is-soft" aria-label="Ask by voice" title="Ask by voice" onClick={() => talk(false)}><Mic size={17} /></button><button type="button" aria-label="Talk with Pip" title="Talk with Pip, hands-free" onClick={() => talk(true)}><AudioLines size={17} /></button></>}{busy ? <button type="button" aria-label="Stop" onClick={hush}><Square size={14} /></button> : (q.trim() || !canListen) && <button aria-label="Send" disabled={!q.trim()}><ArrowUp size={17} /></button>}</form>}</div></Sheet>;
}
