// A sentence with a whole job in it, on its way to the page where the files are chosen.
import { readJob, sayStep } from "./tools/doit.js";
let line = "";
/** Two or more steps in one sentence → { say } or null. The page takes the sentence with taking(). */
export function bigJob(text) { if (/^\s*(please |can you |could you |pip )*(write|draft|how|what|why|who|when|where|is|are|tell|give)\b/i.test(text) || !/\b(pdfs?|photos?|pictures?|images?|videos?|clips?|sounds?|audio|files?|pages?|documents?|these|them|this)\b/i.test(text)) return null; const s = readJob(text); if (s.length < 2) return null; return { say: s.map((x) => sayStep(x, 2)).join(", "), go: () => { line = text; } }; }
export const taking = () => { const t = line; line = ""; return t; };
