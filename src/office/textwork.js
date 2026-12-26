// Plain text, Markdown and CSV: how a file was saved, and what can be done with its lines. Nothing here draws.
import { ENGLISH } from "../region.js";
import { decode, mdHtml } from "./old.js";
import { convert } from "../tools/office.js";
import { printOut, safe } from "../tools/pageup.js";

export const TEXTS = ".txt,.md,.markdown,.csv,.tsv,.log,.json,.xml,.html,.htm,.css,.js,.jsx,.ts,.py,.java,.c,.cpp,.h,.cs,.php,.rb,.go,.rs,.kt,.sql,.sh,.bat,.ini,.cfg,.conf,.yml,.yaml,.toml,.env,.srt,.vtt,.tex,.ics,.vcf,text/*,application/json,application/xml";
export const WAYS = [["utf-8", "UTF-8 (the usual one)"], ["utf-8-bom", "UTF-8 with a mark, for old Excel"], ["utf-16le", "UTF-16"], ["windows-1252", "Old Windows (ANSI)"]];
/** → { text, way, ends, note } */
export function readText(b) {
  const way = b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf ? "utf-8-bom" : b[0] === 0xff && b[1] === 0xfe ? "utf-16le" : b[0] === 0xfe && b[1] === 0xff ? "utf-16le" : (() => { try { new TextDecoder("utf-8", { fatal: true }).decode(b); return "utf-8"; } catch { return "windows-1252"; } })();
  if (way.startsWith("utf-8") || way === "windows-1252") { let odd = 0; const n = Math.min(b.length, 8000); for (let i = 0; i < n; i++) if (b[i] === 0) odd++; if (odd > 2) throw new Error("This is not a text file. Open it from My documents, and Pip picks the right tool."); }
  const raw = decode(b).replace(/^\ufeff/, ""), ends = /\r\n/.test(raw) ? "\r\n" : /\r/.test(raw) && !/\n/.test(raw) ? "\r" : "\n"; return { text: raw.replace(/\r\n?/g, "\n"), way, ends };
}
const ansi = (t) => { const back = new Map(), d = new TextDecoder("windows-1252"); for (let i = 0; i < 256; i++) back.set(d.decode(Uint8Array.of(i)), i); let lost = 0; const o = Uint8Array.from(t, (c) => { const v = back.get(c); if (v === undefined) lost++; return v ?? 63; }); return [o, lost]; };
export function textBlob(t, way = "utf-8", ends = "\n", type = "text/plain") {
  const s = ends === "\n" ? t : t.replaceAll("\n", ends); if (way === "utf-16le") { const u = new Uint16Array(s.length + 1); u[0] = 0xfeff; for (let i = 0; i < s.length; i++) u[i + 1] = s.charCodeAt(i); return new Blob([u], { type }); }
  if (way === "windows-1252") { const [o, lost] = ansi(s); if (lost) throw new Error(`${lost} ${lost === 1 ? "letter does" : "letters do"} not exist in old Windows text, for example Hindi or emoji. Choose UTF-8 under Document, Saved as.`); return new Blob([o], { type }); }
  return new Blob([way === "utf-8-bom" ? "\ufeff" : "", s], { type });
}
export const count = (t) => ({ words: (t.match(/\S+/g) || []).length, letters: [...t].length, bare: t.replace(/\s/g, "").length, lines: t.split("\n").length, paras: t.split(/\n\s*\n/).filter((x) => x.trim()).length });
const mins = (n) => (n < 1 ? "under a minute" : `about ${Math.round(n)} ${Math.round(n) === 1 ? "minute" : "minutes"}`);
export const facts = (t) => { const c = count(t); return [["Words", c.words.toLocaleString(ENGLISH)], ["Letters", c.letters.toLocaleString(ENGLISH)], ["Letters without spaces", c.bare.toLocaleString(ENGLISH)], ["Lines", c.lines.toLocaleString(ENGLISH)], ["Paragraphs", c.paras.toLocaleString(ENGLISH)], ["To read", mins(c.words / 200)], ["To speak", mins(c.words / 130)]]; };

/* ---- lines ---- */
const byName = new Intl.Collator(ENGLISH, { numeric: true, sensitivity: "base" }).compare, each = (f) => (t) => t.split("\n").map(f).join("\n");
const last = (f) => (a, b) => !a.trim() - !b.trim() || f(a, b);
export const LINES = { az: (t) => t.split("\n").sort(last(byName)).join("\n"), za: (t) => t.split("\n").sort(last((a, b) => byName(b, a))).join("\n"), long: (t) => t.split("\n").sort((a, b) => a.length - b.length).join("\n"), flip: (t) => t.split("\n").reverse().join("\n"), mix: (t) => { const l = t.split("\n"); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l.join("\n"); },
  once: (t) => [...new Set(t.split("\n"))].join("\n"), full: (t) => t.split("\n").filter((l) => l.trim()).join("\n"), trim: each((l) => l.trim()), spaces: each((l) => l.replace(/[ \t]{2,}/g, " ")), join: (t) => t.split("\n").map((l) => l.trim()).filter(Boolean).join(" "), number: (t) => { let n = 0; return each((l) => (l.trim() ? `${++n}. ${l}` : l))(t); }, bare: each((l) => l.replace(/^\s*(?:\d+[.)]|[-*•])\s+/, "")), into: each((l) => `  ${l}`), out: each((l) => l.replace(/^(\t| {1,2})/, "")), tabs: each((l) => l.replace(/\t/g, "  ")) };
export const CASES = { up: (t) => t.toLocaleUpperCase(), down: (t) => t.toLocaleLowerCase(), title: (t) => t.toLocaleLowerCase().replace(/(^|[\s"'([{-])(\p{L})/gu, (_, a, b) => a + b.toLocaleUpperCase()), line: (t) => t.toLocaleLowerCase().replace(/(^\s*|[.!?।]\s+|\n\s*)(\p{L})/gu, (_, a, b) => a + b.toLocaleUpperCase()), flip: (t) => [...t].map((c) => (c === c.toLocaleUpperCase() ? c.toLocaleLowerCase() : c.toLocaleUpperCase())).join("") };

/* ---- as other files ---- */
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export const READ = "body,.md{font:16px/1.65 Arimo,Arial,'Noto Sans','Noto Sans Devanagari',sans-serif;color:#1b1c1a;margin:0;overflow-wrap:anywhere} h1,h2,h3,h4{line-height:1.25;margin:1.3em 0 .5em} h1{font-size:2em;margin-top:0} h2{font-size:1.5em} h3{font-size:1.2em} p,ul,ol,blockquote,table,pre{margin:0 0 1em} ul,ol{padding-left:1.6em} li{margin:.25em 0} a{color:#1c5fd0} code{font:.9em/1.5 Cousine,Consolas,monospace;background:#eef0ee;padding:.1em .35em;border-radius:4px} pre{background:#eef0ee;padding:14px 16px;border-radius:8px;white-space:pre-wrap} pre code{padding:0;background:none} blockquote{border-left:4px solid #c9cdc6;padding:2px 0 2px 16px;color:#555a52} table{border-collapse:collapse} th,td{border:1px solid #c9cdc6;padding:6px 10px;text-align:left} th{background:#eef0ee} hr{border:0;border-top:1px solid #c9cdc6;margin:1.6em 0} img{max-width:100%}";
const plainCss = (o) => `body{margin:0} pre{margin:0;font:${o.size}px/1.5 ${o.font};color:#111;white-space:pre-wrap;overflow-wrap:anywhere;tab-size:4}`;
export const pageOf = (t, o) => (o.md ? `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(o.name)}</title><style>${READ} body{max-width:760px;margin:40px auto;padding:0 20px}</style></head><body>${safe(mdHtml(t)).body.innerHTML}</body></html>` : `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(o.name)}</title><style>${plainCss(o)}</style></head><body><pre>${esc(t)}</pre></body></html>`);
export async function pdfOf(t, o, task) { const r = await convert("web", new File([pageOf(t, o).replace("max-width:760px;margin:40px auto;padding:0 20px", "")], `${o.name}.html`, { type: "text/html" }), task, { paper: o.paper || "a4", turn: "tall", edge: 56, screen: "page" }, o.name); r.close(); return r.blob; }
export function printText(t, o) { const e = document.createElement("div"); e.className = "md"; if (o.md) e.innerHTML = safe(mdHtml(t)).body.innerHTML; else { const p = document.createElement("pre"); p.textContent = t; e.append(p); } printOut([e], o.md ? READ : plainCss(o), { w: 794, h: 1123, m: 56 }, o.name); }
export async function wordOf(t, o) { const { toWord } = await import("./old.js"), r = await toWord(new File([t], `${o.name}.${o.md ? "md" : "txt"}`)); return new Blob([r.bytes], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }); }
/** Neat JSON, with the place of the first mistake in words. */
export function neat(t) { try { return JSON.stringify(JSON.parse(t), null, 2); } catch (e) { const m = /position (\d+)/.exec(e.message), at = m ? t.slice(0, Number(m[1])).split("\n").length : 0; throw new Error(`This is not right JSON yet${at ? `. Look at line ${at}` : ""}.`, { cause: e }); } }
export { mdHtml, safe };
