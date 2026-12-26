import { useState } from "react";
import { BookOpenCheck, Mail, Share2, ShieldCheck, ThumbsDown, ThumbsUp } from "lucide-react";
import { Sheet } from "./Bar.jsx";
import { GUIDES } from "./guides.js";
import { problem } from "./help.js";
import { answer } from "./count.js";
import { useSent } from "./sent.js";
import { Area, CopyBtn } from "./tools/kit.jsx";

const HOME = "https://lab.prabhatdubey.com";
/** Sends a tool to a friend, or puts it on another website. */
export function ShareTool({ t, close }) {
  const url = `${HOME}/t/${t.id}/`, words = `${t.name}: ${t.what} Free, and files stay on your device.`, code = `<iframe src="${url}?embed" title="${t.name}, by Pip Lab" width="100%" height="760" style="border:0;border-radius:24px" allow="clipboard-write; camera; microphone; fullscreen" loading="lazy"></iframe>`;
  return <Sheet label={`Share ${t.name}`} close={close}><p className="link-line">{url.replace("https://", "")}</p>
    <div className="row"><CopyBtn text={url} className="b lime">Copy link</CopyBtn><a className="b" href={`https://wa.me/?text=${encodeURIComponent(`${words} ${url}`)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a><a className="b" href={`mailto:?subject=${encodeURIComponent(`${t.name}, a free tool`)}&body=${encodeURIComponent(`${words}\n\n${url}`)}`}><Mail size={16} />Email</a>{!!navigator.share && <button type="button" className="b" onClick={() => navigator.share({ title: t.name, text: words, url }).catch(() => {})}><Share2 size={16} />More</button>}</div>
    <p className="hush">Only the address of the tool is shared. Nothing you typed or opened goes with it.</p>
    <details><summary>Put it on your own website</summary><div className="stack" style={{ marginTop: 10 }}><Area label="Paste this into your page" rows={4} value={code} onChange={() => {}} readOnly /><div className="row"><CopyBtn text={code}>Copy code</CopyBtn></div></div></details></Sheet>;
}

/** Under every tool: was it useful, where the files went, and guides that use this tool. */
export default function After({ t, onShare }) {
  const [said, say] = useState(""), sent = useSent(), how = GUIDES.filter((g) => g[2] === t.id);
  return <section className="after"><div>{!said ? <><b>Was this useful?</b><button type="button" className="b" onClick={() => { say("yes"); answer(t.id, true); }}><ThumbsUp size={16} />Yes</button><button type="button" className="b" onClick={() => { say("no"); answer(t.id, false); }}><ThumbsDown size={16} />No</button><small className="hush">We save only the tool and your answer.</small></> : said === "yes" ? <><b role="status">Good to hear.</b><button type="button" className="b" onClick={onShare}><Share2 size={16} />Tell a friend</button></> : <><b role="status">Sorry. What went wrong?</b><a className="b" href={problem(t.name)}><Mail size={16} />Tell us</a></>}</div>
    <p className="proof"><ShieldCheck size={16} aria-hidden="true" /><span><b>{sent}</b> {sent === 1 ? "file" : "files"} uploaded since you opened this page.{!sent && " Most tools even work with the internet off."}</span></p>
    {how.length > 0 && <div>{how.map((g) => <a key={g[0]} className="as-link" href={`/how/${g[0]}/`}><BookOpenCheck size={16} />{g[1]}</a>)}</div>}</section>;
}
