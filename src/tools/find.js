// Looks up a book by its ISBN (Open Library) or an article by its DOI (Crossref). Only that number is sent.
const ask = async (url) => { let r; try { r = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(15000) }); } catch { throw new Error("The library did not answer. Check the internet and try again."); } if (r.status === 404) return null; if (!r.ok) throw new Error("The library is busy. Try again in a minute, or type it in."); return r.json(); };
const year = (s) => String(s || "").match(/\b(1[5-9]|20)\d\d\b/)?.[0] || "", text = (s) => String(s || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
export function isbn(s) {
  const d = s.toUpperCase().replace(/[^\dX]/g, ""); if (/^\d{9}[\dX]$/.test(d)) return [...d].reduce((n, c, i) => n + (c === "X" ? 10 : Number(c)) * (10 - i), 0) % 11 ? null : d;
  return /^97[89]\d{10}$/.test(d) && [...d].reduce((n, c, i) => n + Number(c) * (i % 2 ? 3 : 1), 0) % 10 === 0 ? d : null;
}
export async function find(what) {
  const doi = what.match(/10\.\d{4,9}\/[^\s"<>]+/)?.[0].replace(/[.,;)]+$/, "");
  if (doi) {
    const m = (await ask(`https://api.crossref.org/works/${encodeURIComponent(doi)}`))?.message; if (!m) throw new Error("No article was found with that DOI. Check it, or type the details in."); const book = /book|monograph/.test(m.type) && !/chapter/.test(m.type), at = (m["published-print"] || m.published || m.issued)?.["date-parts"]?.[0]?.[0];
    return { kind: book ? "book" : "journal", who: (m.author || m.editor || []).map((a) => (a.family ? `${a.family}, ${a.given || ""}` : `${a.name},`)).join("\n"), year: at ? String(at) : "", title: text([m.title?.[0], m.subtitle?.[0]].filter(Boolean).join(": ")), where: text(book ? m.publisher : m["container-title"]?.[0] || m.publisher), vol: m.volume || "", no: m.issue || "", pages: m.page || m["article-number"] || "", url: `https://doi.org/${doi}` };
  }
  const n = isbn(what); if (!n) throw new Error("That is not a complete ISBN or DOI. An ISBN has 10 or 13 digits and is printed above the barcode. Check each digit.");
  const b = (await ask(`https://openlibrary.org/api/books?bibkeys=ISBN:${n}&format=json&jscmd=data`))?.[`ISBN:${n}`]; if (!b) throw new Error("Open Library does not know this book yet. Many Indian books are missing there. Type the details in.");
  return { kind: "book", who: (b.authors || []).map((a) => a.name).join("\n"), year: year(b.publish_date), title: text([b.title, b.subtitle].filter(Boolean).join(": ")), where: b.publishers?.[0]?.name || "", vol: "", no: "", pages: "", url: "" };
}
