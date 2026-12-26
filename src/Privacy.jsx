import { useEffect } from "react";
import { ShieldCheck } from "lucide-react";
import { MAIL, mail } from "./help.js";
import { choose, useCount } from "./count.js";

const YES = [
  ["We cannot see your work.", "No account and no ads. We cannot see your name, your files or what you type."],
  ["Your files are never uploaded.", "PDFs, photos and videos are opened and changed on your own phone or computer."],
  ["What you save stays on this device.", "Notes, tasks, invoices and website projects are kept in this browser only. So are the last files you opened, if you turn that on. A file you open from another app, such as WhatsApp, waits here too and is removed soon after a tool has opened it. If you clear its data they are gone, so download a backup of what matters."],
];
const NET = [
  "If you say yes to counting visits, Google Analytics and our own database are told which pages and tools you open.",
  "The site itself comes from GitHub Pages. Like any web host, it sees that your device asked for a page.",
  "The background remover, the face finder, the handwriting reader, the automatic subtitles, the coloring of old photos, “Tap a thing”, photos in 3D, the splitting of songs and the voice for “Notes to listen to” download their helpers from Hugging Face the first time. Your photo, video or voice is not sent.",
  "Pip’s writing part, a small language model, is one download from Hugging Face, and only if you turn it on. It then runs on your device, so what you ask and what Pip writes are not sent. If your browser has a language model of its own, Pip uses that one, on your device too.",
  "The API tester sends your request straight from your browser to the address you typed. Tokens and passwords are not saved.",
  "If you answer “Was this useful?” under a tool, the name of the tool and your yes or no are added to a count for that day in our own database at Supabase. Nothing about you, your device or your files is saved with it.",
  "If you connect a phone as the teleprompter’s remote, the button presses go between your two devices through our own small server at Supabase. The script, the sound and the video do not. For a slide show, the notes of the open slide go the same way, so your phone can show them. Nothing of it is kept.",
  "If you quiz with a friend on two phones, one question at a time, the answers and the name your friend types go between you through that server too, and are not kept.",
  "If you send files between your phone and your computer in My documents, that same server helps the two find each other: it passes on the technical details of the connection, such as local network addresses, and does not keep them. The files go straight from one device to the other over your Wi-Fi, encrypted, and never through a server.",
  "Citations sends only the ISBN or DOI you typed to Open Library or Crossref, when you press Find.",
  "If you press the microphone to speak instead of typing, your browser does the listening. In Chrome that means Google hears it. We do not. The same is true when you talk with Pip. Its answers use a voice on your device. If your device has none for your language, the browser may use its own online voice.",
  "While a page is open, it now and then asks this site for the name of the newest version, so it can offer the update. Nothing about you goes with it.",
  "The website editor loads the code libraries, fonts and pictures that your own project asks for, from the sites that host them.",
  "If you publish a website, open a GitHub project, share a link or write to us, that part goes where you send it. Only when you choose to.",
];
export default function Privacy() {
  const count = useCount();
  useEffect(() => { document.title = "Your data | Pip Lab"; scrollTo(0, 0); }, []);
  return <main className="tool"><header><span className="ic"><ShieldCheck size={24} /></span><div><h1>Your data stays with you</h1><p>What Pip Lab keeps, and where.</p></div></header>
    <div className="c pane">{YES.map(([a, b]) => <div key={a}><h2>{a}</h2><p>{b}</p></div>)}</div>
    <div className="c pane"><div><h2>Counting visits</h2><p>We count visits to see how many people come and which tools help them, and only if you say yes. We then save the pages and tools you opened, the website you came from, your type of device and browser, your screen size, language, time zone and country, and how long you stayed. This goes to Google Analytics and to our own database, which is kept at Supabase. Our database does not keep your IP address, and old visits are deleted after about 13 months.</p><p>Two random numbers are kept on this device so that a second visit is not counted as a new person; “Do not count” deletes them. Nobody gets your files, their names, your projects or what you type. Google’s own script is not used here, there are no Google cookies, and we do not use this for ads.</p></div>
      <div className="row" role="group" aria-label="Counting my visits"><button type="button" className="b" aria-pressed={count === "yes"} onClick={() => choose("yes")}>Count my visits</button><button type="button" className="b" aria-pressed={count === "no"} onClick={() => choose("no")}>Do not count</button></div></div>
    <div className="c pane"><h2>When the internet is used</h2><ul className="points">{NET.map((x) => <li key={x}>{x}</li>)}</ul></div>
    <div className="c pane"><h2>Delete everything</h2><p>Open Me, then “Backup and saved data”, then “Delete it all”. It removes what the tools saved. Website projects are deleted from the Code page. Clearing this site’s data in your browser removes all of it at once.</p><p>Questions? Write to <a className="as-link" href={mail("A question about my data")}>{MAIL}</a></p></div>
    <div className="c pane"><h2>What Pip Lab is made of</h2><p>Many people gave their work for free: icons, fonts, readers and small models. <a className="as-link" href="/licences.txt" target="_blank" rel="noopener">Their names and licences</a></p></div></main>;
}
