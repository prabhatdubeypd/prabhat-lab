// Makes question cards out of notes or a PDF, without sending anything anywhere. It looks for how books explain things: "X is ...", "X: ...", questions with answers, dates and numbers.
const LOW = /^(?:it|this|that|these|those|they|there|here|he|she|we|you|i|which|who|what|when|where|why|how|if|but|and|so|because|also|however|then|thus|one|some|many|most|such|other|another|each|both|its|their|his|her|our|my|your|in|on|at|for|with|as|by|from|to|after|before|while|figure|fig|table|example|note|chapter|page)\b/i;
const clean = (t) => t.replace(/\s+/g, " ").replace(/^[\s•▪●–—*-]+/, "").replace(/\s+([.,;:])/g, "$1").trim(), many = (t) => t.split(/\s+/).filter(Boolean).length, cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
export function makeCards(text, most = 80) {
  const flat = text.replace(/\r/g, "").replace(/(\p{L})-\n(\p{Ll})/gu, "$1$2"), lines = flat.split("\n").map(clean).filter(Boolean), out = [], had = new Set(), used = new Set();
  const add = (q, a, why, from) => { q = clean(q); a = clean(a).replace(/^[,;:]\s*/, ""); const k = q.toLowerCase(); if (!q || !a || a.length > 420 || had.has(k)) return; had.add(k); if (from) used.add(from); out.push({ q, a: cap(a), why }); };
  // a question with its answer below, or after it
  lines.forEach((l, i) => { const m = l.match(/^(?:q(?:uestion)?\s*\d*\s*[.):-]\s*|\d+\s*[.)]\s*)?(.{6,200}\?)\s*(.*)$/i); if (!m) return; const a = (m[2] || lines[i + 1] || "").replace(/^a(?:ns(?:wer)?)?\s*[.):-]\s*/i, ""); if (a && !/\?$/.test(a)) { add(m[1], a, "q", a); used.add(l); } });
  // a word, then what it means
  for (const l of lines) { const m = l.match(/^(?:\d+[.)]\s*)?(.{2,60}?)\s*(?::|\s[-–—=]\s)\s*(.{8,400})$/); if (!m || used.has(l) || /\?/.test(l) || many(m[1]) > 6 || many(m[2]) < 3 || LOW.test(m[1]) || /https?$|\d$/.test(m[1])) continue; add(m[1], m[2], "word", l); }
  // whole sentences, also those that go over several lines
  const say = flat.split(/\n\s*\n/).flatMap((p) => clean(p.split("\n").filter((l) => !used.has(clean(l))).join(" ")).match(/[^.!?।]+(?:[.!?।](?=\s|$)|$|[.!?।](?=\S)[^.!?।]*)+/g) || []).map(clean).filter((s) => many(s) > 4 && many(s) < 46);
  for (const s of say) {
    if (used.has(s) || /\?$/.test(s)) continue; const end = s.replace(/[.।]$/, "");
    const m = end.match(/^((?:(?:the|a|an)\s+)?[\p{L}\p{N}'’()-]+(?:\s+[\p{L}\p{N}'’()-]+){0,5}?)\s+(is|are|was|were|means|refers to|is called|is known as|consists of|contains)\s+(.+)$/iu);
    if (m && !LOW.test(m[1]) && many(m[3]) > 2 && !/^(?:not|also|very|so|then|now|first|last|often|usually|[a-z]+ed|seen|made|found|built|born|known|given|taken|written)\s/i.test(m[3])) { const x = /^(the|a|an)\s/i.test(m[1]) ? m[1].charAt(0).toLowerCase() + m[1].slice(1) : m[1], v = m[2].toLowerCase(); add(v === "consists of" ? `What does ${x} consist of?` : v === "contains" ? `What does ${x} contain?` : v === "means" ? `What does ${x} mean?` : v === "refers to" ? `What does ${x} refer to?` : /^(is called|is known as)$/.test(v) ? `What is ${x} called?` : `What ${v} ${x}?`, m[3], "is", s); continue; }
    // a year, a number or a name goes missing
    const g = end.match(/\b(1[0-9]{3}|20[0-9]{2})\b/) || end.match(/(?<![\w.])\d[\d,.]*\d?\s?(?:%|percent|°C|km|kg|m|cm|million|billion|crore|lakh|years?|days?|hours?|minutes?)?(?![\w])/) || end.slice(1).match(/(?<=[\p{Ll},] )\p{Lu}[\p{L}]{2,}(?:\s\p{Lu}[\p{L}]+){0,2}/u);
    if (g?.[0].trim().length > 1 && many(end) > 6) add(end.replace(g[0].trim(), "_____"), g[0].trim(), "gap", s);
  }
  const rank = { q: 0, word: 1, is: 2, gap: 3 }; return out.map((x, i) => [x, i]).sort((a, b) => rank[a[0].why] - rank[b[0].why] || a[1] - b[1]).slice(0, most).map((x) => x[0]);
}
const mix = (l) => { const x = [...l]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; }, line = (t) => clean(t).slice(0, 170), kind = (t) => (/^\D{0,3}\d/.test(t) ? "n" : many(t) > 6 ? "long" : "short");
/** Cards → a test to paste in the mock test. The wrong choices are the answers of the other cards, the most alike ones first. */
export function quiz(cards, topic = "") {
  const l = cards.filter((c) => c.q.trim() && c.a.trim()).map((c) => ({ q: line(c.q), a: line(c.a) })), answers = [...new Set(l.map((c) => c.a))]; if (answers.length < 4) return "";
  return `${topic ? `Topic: ${line(topic)}\n\n` : ""}${l.map((c, i) => { const near = mix(answers.filter((a) => a.toLowerCase() !== c.a.toLowerCase())).sort((a, b) => (kind(b) === kind(c.a)) - (kind(a) === kind(c.a)) || Math.abs(a.length - c.a.length) - Math.abs(b.length - c.a.length)).slice(0, 3), opts = mix([c.a, ...near]); return `${i + 1}. ${c.q}\n${opts.map((o, k) => `${"ABCD"[k]}) ${o}`).join("\n")}\nAnswer: ${"ABCD"[opts.indexOf(c.a)]}`; }).join("\n\n")}`;
}
/** The words of a PDF, a Word file or a text file. */
export async function wordsOf(file, { step, signal } = {}) {
  if (/\.docx$/i.test(file.name)) { const { unzipSync } = await import("fflate"); let x; try { x = unzipSync(new Uint8Array(await file.arrayBuffer()))["word/document.xml"]; } catch { x = null; } if (!x) throw new Error("This Word file could not be read."); return [...new DOMParser().parseFromString(new TextDecoder().decode(x), "text/xml").getElementsByTagName("w:p")].map((p) => [...p.getElementsByTagName("w:t")].map((t) => t.textContent).join("")).join("\n\n"); }
  if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") return file.text();
  const { openPdf } = await import("./pdf.js"), pdf = await openPdf(file); let out = "";
  try { for (let n = 1; n <= Math.min(pdf.n, 300); n++) { signal?.throwIfAborted(); await step?.(n / pdf.n, `Page ${n} of ${pdf.n}`); const p = await pdf.doc.getPage(n), { items } = await p.getTextContent(); let y = null, high = 10; for (const t of items) { if (t.str === undefined) continue; const now = t.transform[5], h = t.height || high; if (y !== null && Math.abs(now - y) > h * 0.4) out += Math.abs(now - y) > high * 2 || h > high * 1.25 ? "\n\n" : "\n"; else if (y !== null && t.str && !/\s$/.test(out) && !/^\s/.test(t.str) && t.hasEOL === undefined) out += " "; out += t.str; if (t.str.trim()) { y = now; high = h; } } out += "\n\n"; p.cleanup(); } } finally { pdf.close(); }
  if (out.replace(/\s/g, "").length < 40) throw new Error("This PDF holds pictures of pages, not words. Open it in Text from a photo first, then paste the words here."); return out;
}
