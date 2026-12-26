// Finds long sentences and words written twice, and tidies a document. Only rules, nothing is sent.
const LONG = 28;
/** Every sentence, with its place in the document. */
function sentences(doc) {
  const out = []; doc.descendants((n, pos) => { if (!n.isTextblock) return true; let t = ""; const at = []; n.descendants((c, p) => { if (c.isText) { for (let i = 0; i < c.text.length; i++) at.push(pos + 1 + p + i); t += c.text; } else if (c.isLeaf) { t += " "; at.push(pos + 1 + p); } return true; }); for (const m of t.matchAll(/[^.!?।]+(?:[.!?।]+(?=\s|$)|[.!?।](?=\S)[^.!?।]*)*[.!?।]*/g)) { const s = m[0].trim(); if (!s) continue; const a = m.index + m[0].indexOf(s); out.push({ t: s, from: at[a], to: at[a + s.length - 1] + 1, at: at.slice(a, a + s.length) }); } return false; }); return out;
}
export function proof(doc) {
  const l = sentences(doc), out = []; for (const s of l) { const n = s.t.split(/\s+/).length; if (n > LONG) out.push({ kind: "long", say: `${n} words in one sentence. Two short ones are easier to read.`, ...s }); for (const m of s.t.matchAll(/(?<![\p{L}\p{N}])([\p{L}]{2,})\s+\1(?![\p{L}\p{N}])/giu)) if (!/^(had|that|bahut|dhire|alag|very|so|no|bye|ha)$/i.test(m[1])) out.push({ kind: "twice", say: `“${m[1]}” is there twice.`, t: s.t, from: s.at[m.index], to: s.at[m.index + m[0].length - 1] + 1 }); }
  return { all: l.length, words: l.reduce((a, s) => a + s.t.split(/\s+/).length, 0), out: out.slice(0, 60) };
}
/** Takes away double spaces and empty lines, and gives the plain text one letter and one size. Bold, headings, lists, tables and pictures stay. */
export function tidy({ letters }) {
  return (state, dispatch) => {
    const tr = state.tr, s = state.schema, cuts = []; let before = false;
    state.doc.forEach((n, pos) => { const empty = n.type.name === "paragraph" && !n.content.size && !n.attrs.sectionBreakType && !n.attrs.pageBreakBefore; if (empty && before) cuts.push([pos, pos + n.nodeSize]); before = empty; });
    state.doc.descendants((n, pos) => { if (!n.isTextblock) return true; n.forEach((c, p) => { if (c.isText) for (const m of c.text.matchAll(/ {2,}/g)) cuts.push([pos + 1 + p + m.index + 1, pos + 1 + p + m.index + m[0].length]); }); if (letters && n.type.name === "paragraph" && /^(Normal)?$/.test(n.attrs.styleId || "")) for (const k of ["fontFamily", "fontSize"]) if (s.marks[k]) tr.removeMark(pos, pos + n.nodeSize, s.marks[k]); return false; });
    for (const [a, b] of cuts.sort((x, y) => y[0] - x[0])) tr.delete(a, b); if (!tr.docChanged) return false; dispatch?.(tr); return true;
  };
}
