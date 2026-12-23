// Reads the first sheet of a spreadsheet: XLSX, CSV or TSV → [[cell, …], …]
const words = (u) => { if (u[0] === 0xff && u[1] === 0xfe) return new TextDecoder("utf-16le").decode(u); try { return new TextDecoder("utf-8", { fatal: true }).decode(u); } catch { return new TextDecoder("windows-1252").decode(u); } };
export function parse(text) {
  const t = text.replace(/^\uFEFF/, ""), first = t.split("\n")[0], sep = ["\t", ";", ","].sort((a, b) => first.split(b).length - first.split(a).length)[0], rows = [[""]]; let quoted = false;
  for (let i = 0; i < t.length; i++) { const c = t[i], r = rows.at(-1); if (quoted) { if (c !== '"') r[r.length - 1] += c; else if (t[i + 1] === '"') { r[r.length - 1] += c; i++; } else quoted = false; } else if (c === '"' && !r.at(-1)) quoted = true; else if (c === sep) r.push(""); else if (c === "\n") rows.push([""]); else if (c !== "\r") r[r.length - 1] += c; }
  return rows;
}
async function excel(u) {
  const { unzipSync } = await import("fflate"); let z; try { z = unzipSync(u, { filter: (f) => /^xl\/(workbook\.xml|sharedStrings\.xml|_rels\/workbook\.xml\.rels|worksheets\/[^/]+\.xml)$/.test(f.name) }); } catch { throw new Error("This spreadsheet could not be opened. Save it as CSV and try that."); }
  const xml = (n) => (z[n] ? new DOMParser().parseFromString(new TextDecoder().decode(z[n]), "text/xml") : null), all = (d, n) => [...(d?.getElementsByTagNameNS("*", n) || [])], said = (e) => all(e, "t").filter((t) => t.parentNode.localName !== "rPh").map((t) => t.textContent).join("");
  const id = [...(all(xml("xl/workbook.xml"), "sheet")[0]?.attributes || [])].find((a) => a.localName === "id" && a.prefix)?.value, to = all(xml("xl/_rels/workbook.xml.rels"), "Relationship").find((r) => r.getAttribute("Id") === id)?.getAttribute("Target")?.replace(/^\/?(xl\/)?/, "xl/"), sheet = xml(to) || xml(Object.keys(z).find((n) => /worksheets/.test(n))), shared = all(xml("xl/sharedStrings.xml"), "si").map(said);
  if (!sheet) throw new Error("There is no sheet in this file.");
  return all(sheet, "row").map((r) => { const out = []; for (const c of all(r, "c")) { const at = [...(c.getAttribute("r") || "").replace(/\d/g, "")].reduce((n, x) => n * 26 + x.charCodeAt(0) - 64, 0) - 1, v = all(c, "v")[0]?.textContent ?? "", t = c.getAttribute("t"); out[at < 0 ? out.length : at] = t === "s" ? shared[v] ?? "" : t === "inlineStr" ? said(c) : t === "b" ? (v === "1" ? "TRUE" : "FALSE") : v; } return Array.from(out, (x) => x ?? ""); });
}
export async function sheet(file) {
  const u = new Uint8Array(await file.arrayBuffer()); if (u[0] === 0xd0 && u[1] === 0xcf) throw new Error("This is an old Excel file. Save it as XLSX or CSV first.");
  const rows = (u[0] === 0x50 && u[1] === 0x4b ? await excel(u) : parse(words(u))).map((r) => r.map((c) => String(c).trim())).filter((r) => r.some(Boolean)); if (!rows.length) throw new Error("This spreadsheet is empty."); return rows;
}
