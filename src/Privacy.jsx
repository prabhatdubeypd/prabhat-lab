import { useEffect } from "react";
import { ShieldCheck } from "lucide-react";
import { MAIL, mail } from "./help.js";

const YES = [
  ["We do not take your data.", "No account, no ads and no tracking. We cannot see your name, your files or what you type."],
  ["Your files are never uploaded.", "PDFs, photos and videos are opened and changed on your own phone or computer."],
  ["What you save stays on this device.", "Notes, tasks, invoices and website projects are kept in this browser only. If you clear its data they are gone, so download a backup of what matters."],
];
const NET = [
  "The site itself comes from GitHub Pages. Like any web host, it sees that your device asked for a page.",
  "The background remover downloads its helper from Hugging Face the first time. Your photo is not sent.",
  "The website editor loads the code libraries, fonts and pictures that your own project asks for, from the sites that host them.",
  "If you publish a website, open a GitHub project, share a link or write to us, that part goes where you send it. Only when you choose to.",
];
export default function Privacy() {
  useEffect(() => { document.title = "Your data | Pip Lab"; scrollTo(0, 0); }, []);
  return <main className="tool"><header><span className="ic"><ShieldCheck size={24} /></span><div><h1>Your data stays with you</h1><p>What Pip Lab keeps, and where.</p></div></header>
    <div className="c pane">{YES.map(([a, b]) => <div key={a}><h2>{a}</h2><p>{b}</p></div>)}</div>
    <div className="c pane"><h2>When the internet is used</h2><ul className="points">{NET.map((x) => <li key={x}>{x}</li>)}</ul></div>
    <div className="c pane"><h2>Delete everything</h2><p>Press the settings button at the top, then “Delete it all”. It removes what the tools saved. Website projects are deleted from the Code page. Clearing this site’s data in your browser removes all of it at once.</p><p>Questions? Write to <a className="as-link" href={mail("A question about my data")}>{MAIL}</a></p></div></main>;
}
