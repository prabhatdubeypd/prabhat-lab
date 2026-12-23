import { hand, toolsFor } from "./inbox.js";
import { toolOf } from "./list.js";

/** Every tool that can work with these files. The file goes along. */
export default function Ways({ files, skip }) {
  const list = toolsFor(files).filter((id) => id !== skip).map(toolOf);
  return <ul className="ways">{list.map((t, i) => <li key={t.id}><a href={`#/t/${t.id}`} className={!skip && !i ? "is-first" : ""} onPointerEnter={() => t.load().catch(() => {})} onClick={() => hand(files)}><span className="ic"><t.Icon size={19} /></span><span><b>{t.name}</b><small>{t.what}</small></span></a></li>)}</ul>;
}
