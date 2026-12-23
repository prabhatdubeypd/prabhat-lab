import { choose, useCount } from "./count.js";

/** One small question, once. Nothing is counted until the answer is yes. */
export default function Ask() {
  if (useCount()) return null;
  return <section className="may" aria-label="Counting visits"><p><b>May we count your visit?</b> <span>Only the pages you open. Never your files or what you type. </span><a href="#/privacy">See how</a></p><div><button type="button" className="b" onClick={() => choose("no")}>No</button><button type="button" className="b" onClick={() => choose("yes")}>Yes</button></div></section>;
}
