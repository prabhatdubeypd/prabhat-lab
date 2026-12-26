// Lists and small workers for the spreadsheet's tools.
import { LocaleService } from "@univerjs/core";
import { FunctionType, IFunctionService } from "@univerjs/engine-formula";

const T = FunctionType;
export const FAMILY = [[T.Math, "Math"], [T.Statistical, "Statistical"], [T.Text, "Text"], [T.Logical, "Logical"], [T.Lookup, "Lookup and Reference"], [T.Date, "Date and Time"], [T.Financial, "Financial"], [T.Information, "Information"], [T.Engineering, "Engineering"], [T.Database, "Database"], [T.Array, "Lists"]];
/** Every function the sheet can work out, with its help: [{ name, type, about, args: [{ name, about, like, must, again }] }] */
export function functionsOf(univer) {
  const inj = univer.__getInjector(), fs = inj.get(IFunctionService), loc = inj.get(LocaleService), say = (k) => { if (!k) return ""; const t = loc.t(k) || k; return /^[\w-]+(\.[\w-]+)+$/.test(t) ? "" : t; };
  return [...fs.getDescriptions().values()].filter((f) => fs.hasExecutor(f.functionName)).map((f) => ({ name: String(f.functionName), type: f.functionType, about: say(f.abstract), args: (f.functionParameter || []).map((p, i) => ({ name: say(p.name) || `Value ${i + 1}`, about: say(p.detail), like: String(p.example ?? "").replace(/^"(.*)"$/, "$1"), must: !!p.require, again: !!p.repeat })) }));
}
/** Paper sizes with Excel's own numbers. */
export const PAGES = [[9, "A4", 21, 29.7], [8, "A3", 29.7, 42], [11, "A5", 14.8, 21], [1, "Letter", 21.6, 27.9], [5, "Legal", 21.6, 35.6]];
export const PLAIN = { size: 9, wide: false, left: 1.8, right: 1.8, top: 1.9, bottom: 1.9, grid: false, center: false, fit: false };
const kid = (e, n) => [...(e?.children || [])].find((c) => c.localName === n), cm = (v, d) => (v ? Math.round(Number(v) * 254) / 100 : d);
/** What a sheet of the file says about its page. */
export function pageIn(z, part) {
  const b = z?.[part]; if (!b) return { ...PLAIN }; const t = new TextDecoder().decode(b), cut = Math.max(0, t.lastIndexOf("</sheetData>")), tail = (t.match(/<sheetPr\b[\s\S]*?(?:\/>|<\/sheetPr>)/)?.[0] || "") + t.slice(cut), a = (e, k) => tail.match(new RegExp(`<${e}\\b[^>]*\\b${k}="([^"]*)"`))?.[1];
  const size = Number(a("pageSetup", "paperSize")) || 9; return { size: PAGES.some((p) => p[0] === size) ? size : 9, wide: a("pageSetup", "orientation") === "landscape", left: cm(a("pageMargins", "left"), 1.8), right: cm(a("pageMargins", "right"), 1.8), top: cm(a("pageMargins", "top"), 1.9), bottom: cm(a("pageMargins", "bottom"), 1.9), grid: a("printOptions", "gridLines") === "1", center: a("printOptions", "horizontalCentered") === "1", fit: a("pageSetUpPr", "fitToPage") === "1" };
}
/** Writes the page of one sheet into the file. */
export function pageOut(d, p, setPart, M) {
  const inch = (v) => Math.round((v / 2.54) * 1000) / 1000, old = kid(d.documentElement, "pageMargins"), hf = (k) => old?.getAttribute(k) || "0.3";
  setPart(d, "pageMargins", `<pageMargins left="${inch(p.left)}" right="${inch(p.right)}" top="${inch(p.top)}" bottom="${inch(p.bottom)}" header="${hf("header")}" footer="${hf("footer")}"/>`);
  setPart(d, "pageSetup", `<pageSetup paperSize="${p.size}" orientation="${p.wide ? "landscape" : "portrait"}"${p.fit ? ' fitToWidth="1" fitToHeight="0"' : ""}/>`);
  setPart(d, "printOptions", p.grid || p.center ? `<printOptions${p.center ? ' horizontalCentered="1"' : ""}${p.grid ? ' gridLines="1"' : ""}/>` : "");
  let pr = kid(d.documentElement, "sheetPr"); if (!pr && p.fit) { setPart(d, "sheetPr", "<sheetPr/>"); pr = kid(d.documentElement, "sheetPr"); } if (pr) { kid(pr, "pageSetUpPr")?.remove(); if (p.fit) { const e = d.createElementNS(M, "pageSetUpPr"); e.setAttribute("fitToPage", "1"); pr.append(e); } }
}

export const CELLS = [["Normal", {}], ["Good", { bg: "#c6efce", cl: "#006100" }], ["Neutral", { bg: "#ffeb9c", cl: "#9c5700" }], ["Bad", { bg: "#ffc7ce", cl: "#9c0006" }], ["Input", { bg: "#ffcc99", cl: "#3f3f76" }], ["Output", { bg: "#f2f2f2", cl: "#3f3f3f", bl: 1 }], ["Calculation", { bg: "#f2f2f2", cl: "#fa7d00", bl: 1 }], ["Note", { bg: "#ffffcc" }], ["Warning", { cl: "#ff0000" }], ["Heading 1", { cl: "#44546a", bl: 1, fs: 15, line: "#4472c4" }], ["Heading 2", { cl: "#44546a", bl: 1, fs: 13, line: "#a2b8e1" }], ["Title", { cl: "#44546a", fs: 18 }], ["Total", { bl: 1, total: 1 }], ["Blue", { bg: "#4472c4", cl: "#ffffff", bl: 1 }], ["Green", { bg: "#70ad47", cl: "#ffffff", bl: 1 }], ["Orange", { bg: "#ed7d31", cl: "#ffffff", bl: 1 }], ["Light blue", { bg: "#d9e1f2" }], ["Light green", { bg: "#e2efda" }], ["Light orange", { bg: "#fce4d6" }]];
export const TABLES = [["blue", "Blue", "#4472c4", "#d9e1f2", "#8ea9db"], ["green", "Green", "#548235", "#e2efda", "#a9d08e"], ["orange", "Orange", "#c65911", "#fce4d6", "#f4b084"], ["grey", "Gray", "#525252", "#ededed", "#c9c9c9"], ["gold", "Gold", "#bf8f00", "#fff2cc", "#ffd966"], ["sky", "Sky", "#1f4e78", "#ddebf7", "#9bc2e6"], ["wine", "Wine", "#833c0c", "#f8e8e0", "#d9a78c"], ["night", "Night", "#222b35", "#e4e7ec", "#adb9ca"]];
