/** Reads questions as people paste them. */
export function readTest(t) {
  const out = []; let q = null; const push = () => { if (q && q.text) out.push(q); q = null; };
  for (const raw of t.replace(/\r/g, "").split("\n")) { const l = raw.trim(); if (!l) continue; const o = l.match(/^\(?([A-Ha-h])[).:]\s*(.+)$/), a = l.match(/^(?:ans(?:wer)?|correct(?: answer)?|उत्तर)\s*[:.\-–]?\s*\(?([A-Ha-h])\b\)?/i), w = l.match(/^(?:why|explanation|reason|solution)\s*[:.\-–]\s*(.+)$/i), n = l.match(/^(?:q(?:uestion)?\s*)?\.?\s*\d{1,3}\s*[).:]\s*(.+)$/i); if (a && q) q.right = a[1].toUpperCase().charCodeAt(0) - 65; else if (w && q) q.why = w[1]; else if (o && q) q.opts.push(o[2].replace(/\s*\*$/, () => { q.right = q.opts.length; return ""; })); else if (n || !q || q.opts.length) { push(); q = { text: n ? n[1] : l, opts: [], right: -1, why: "" }; } else q.text += `\n${l}`; } push(); return out;
}
