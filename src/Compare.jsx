import { useEffect } from "react";
import { Scale } from "lucide-react";

const ROWS = [["Price", "Free, every tool", "Free to try, then monthly or yearly"], ["Account", "None", "Usually needed"], ["Where files go", "They stay on your device", "Usually to the company’s computers"], ["Watermark on your work", "Never", "Often in the free version"], ["Limits", "Only the memory of your device", "Often files, size or uses per day"], ["Without internet", "Most tools, after the first time", "Rarely in a browser"]];
const BETTER = ["Very big files, such as hour-long 4K videos or PDFs with thousands of pages.", "Working on one file with a team at the same time.", "Large libraries of ready photos, fonts and templates.", "Signatures with a legal certificate and a record of who signed.", "The same speed on an old phone, because their computers do the work."];
/** An honest page: where Pip Lab wins, and where a paid program is the better choice. */
export default function Compare() {
  useEffect(() => { document.title = "Pip Lab and paid tools | Pip Lab"; scrollTo(0, 0); }, []);
  return <main className="tool"><header><span className="ic"><Scale size={24} /></span><div><h1>Pip Lab and paid tools</h1><p>Where we are the better choice, and where we are not.</p></div></header>
    <div className="c pane"><div className="vs" role="table" aria-label="Pip Lab and paid tools"><div role="row"><span role="columnheader" /><b role="columnheader">Pip Lab</b><b role="columnheader">Most paid tools</b></div>{ROWS.map(([a, b, c]) => <div role="row" key={a}><span role="rowheader">{a}</span><span role="cell">{b}</span><span role="cell">{c}</span></div>)}</div></div>
    <div className="c pane"><h2>When a paid program is better</h2><ul className="points">{BETTER.map((x) => <li key={x}>{x}</li>)}</ul><p>Use what fits the job. For everyday files, you may never need to pay.</p></div></main>;
}
