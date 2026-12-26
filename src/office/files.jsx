// One place for every document made or changed here, whatever kind it is, and for opening any file.
import { ENGLISH } from "../region.js";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { Beam } from "../tools/Beam.jsx";
import { Drop } from "../tools/kit.jsx";
import { hand, homeOf, receive } from "../tools/inbox.js";
import { size } from "../tools/use.js";
import { Docs } from "./Start.jsx";
import { fileOf, useDocs } from "./store.js";
import { goTab, openTab } from "./tabs.js";
import { Ic } from "./frame.jsx";
import "./office.css";

const KINDS = [["", "All"], ["word", "Word"], ["excel", "Excel"], ["slides", "PowerPoint"], ["pdf", "PDF"], ["text", "Text"]], NEW = [["word", "Word", "word"], ["excel", "Excel", "excel"], ["slides", "PowerPoint", "powerpoint"], ["pdf", "PDF", "read-pdf"], ["text", "Text", "text"]], SORT = [["at", "Newest"], ["name", "Name"], ["size", "Biggest"]];
export function MyDocs() {
  const all = useDocs(), [kind, setKind] = useState(""), [q, setQ] = useState(""), [by, setBy] = useState("at"), [room, setRoom] = useState(null);
  useEffect(() => { navigator.storage?.estimate?.().then((e) => setRoom(e), () => {}); }, [all.length]);
  const open = (l) => { const to = l.length === 1 && homeOf(l[0]); if (to) { hand(l); location.hash = `#/t/${to}`; } else { receive(l); location.hash = "#/open"; } };
  const pick = (d) => { openTab({ id: d.id, kind: d.kind, name: d.name, file: fileOf(d) }); goTab({ id: d.id, kind: d.kind, name: d.name }); };
  const sum = all.reduce((a, d) => a + d.size, 0), show = (d) => (!kind || d.kind === kind) && d.name.toLowerCase().includes(q.trim().toLowerCase()), order = (a, b) => (by === "name" ? a.name.localeCompare(b.name, ENGLISH, { numeric: true }) : by === "size" ? b.size - a.size : b.at - a.at), n = all.filter(show).length;
  return <div className="of-start of-files"><div className="c pane"><Drop many accept="*/*" title="Open any file" hint="Word, Excel, PowerPoint, PDF, text, photo, video or sound" onFiles={open} /><h2>Start a new one</h2><div className="of-kindrow">{NEW.map(([k, l, id]) => <a key={k} href={`/t/${id}/`} data-kind={k}><span><Ic n={k} s={26} /></span>{l}</a>)}</div></div><Beam />
    <div className="c pane"><h2>Your documents</h2><p className="hush">{all.length ? `${all.length} ${all.length === 1 ? "document" : "documents"}, ${size(sum)}. ` : ""}Kept in this browser only. Clearing the browser removes them, so save a copy of what matters.</p>
      {all.length > 0 && <><label className="of-seek"><Search size={17} aria-hidden="true" /><input type="search" aria-label="Look for a document" placeholder="Look for a document" value={q} onChange={(e) => setQ(e.target.value)} /></label><div className="of-chips" role="group" aria-label="Kind">{KINDS.map(([k, l]) => <button type="button" className="b" key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{l}</button>)}</div><div className="of-chips" role="group" aria-label="Order">{SORT.map(([k, l]) => <button type="button" className="b" key={k} aria-pressed={by === k} onClick={() => setBy(k)}>{l}</button>)}</div></>}
      <Docs open={pick} show={show} order={order} icon />{all.length === 0 ? <p>Nothing here yet. Open a file or start a new one, change something, and it shows up here by itself.</p> : n === 0 ? <p>No document has this name.</p> : null}
      {room?.quota > 0 && all.length > 0 && <p className="hush">Pip Lab uses {size(room.usage || 0)} on this device, with everything that makes it work without internet.</p>}</div></div>;
}
