// Says in plain words what a pattern (regex) means, piece by piece.
const ESC = { d: "a digit", D: "anything but a digit", w: "a letter, digit or _", W: "anything but a letter, digit or _", s: "a space, tab or new line", S: "anything but a space", b: "the edge of a word", B: "not the edge of a word", n: "a new line", t: "a tab", r: "a return sign" };
const many = (q) => { const m = /^(?:([*+?])|\{(\d+)(,(\d*))?\})(\??)$/.exec(q); if (!m) return ""; const [, s, a, b, c, lazy] = m, t = s === "*" ? "any number of times, even none" : s === "+" ? "one or more times" : s === "?" ? "maybe, or not at all" : !b ? `exactly ${a} times` : c ? `${a} to ${c} times` : `${a} or more times`; return `, ${t}${lazy ? ", as few as possible" : ""}`; };
function set(s) { if (s === "[]" || s === "[^]") return s === "[]" ? "nothing, so this never matches" : "any character"; const no = s[1] === "^", inner = s.slice(no ? 2 : 1, -1), out = []; for (const m of inner.matchAll(/\\p\{(\w+)\}|\\(.)|(.)-([^\\])|([\s\S])/gu)) out.push(m[1] ? `the kind “${m[1]}”` : m[2] ? ESC[m[2]] || `“${m[2]}”` : m[3] ? `${m[3]} to ${m[4]}` : m[5] === " " ? "a space" : `“${m[5]}”`); return `${no ? "anything except" : "one of"} ${out.length > 1 ? `${out.slice(0, -1).join(", ")} or ${out.at(-1)}` : out[0]}`; }
/** → [[piece, meaning, depth]] */
export function explain(src, flags = "") {
  const line = flags.includes("m") ? "a line" : "the text";
  const re = /(\[\^?(?:\\.|[^\]\\])*\])|(\(\?<?[=!]|\(\?:|\(\?<[A-Za-z_]\w*>|\()|(\))|(\\p\{\w+(?:=\w+)?\}|\\k<\w+>|\\u\{?[\da-fA-F]{2,6}\}?|\\x[\da-fA-F]{2}|\\.)|([|^$.])|([^\\[\](){}|^$.*+?]+|[\s\S])/gu, q = /(?:[*+?]|\{\d+(?:,\d*)?\})\??/y, out = []; let depth = 0, group = 0, i = 0;
  while (i < src.length) {
    re.lastIndex = i; const m = re.exec(src); if (!m) break; let [t] = m; i = m.index + t.length; q.lastIndex = i; let n = q.exec(src);
    if (m[6] && t.length > 1 && n) { const l = [...t], last = l.pop(); t = l.join(""); if (t) out.push([t, `the ${l.length > 1 ? "text" : "character"} “${t}”`, depth]); t = last; } if (n) i += n[0].length; const more = n ? many(n[0]) : "", all = t + (n ? n[0] : "");
    if (m[1]) out.push([all, set(t) + more, depth]);
    else if (m[2]) { const name = /<(\w+)>/.exec(t)?.[1]; out.push([t, t === "(?=" ? "only if this comes next:" : t === "(?!" ? "only if this does not come next:" : t === "(?<=" ? "only if this came before:" : t === "(?<!" ? "only if this did not come before:" : t === "(?:" ? "these together:" : `group ${++group}${name ? `, called ${name}` : ""}, kept for later:`, depth]); depth++; if (n) i -= n[0].length; }
    else if (m[3]) { depth = Math.max(0, depth - 1); out.push([all, `end of the group${more}`, depth]); }
    else if (m[4]) { const c = t[1]; out.push([all, (/[1-9]/.test(c) ? `the same text as group ${c}` : t.startsWith("\\k") ? `the same text as ${t.slice(3, -1)}` : t.startsWith("\\p") ? `a character of the kind “${t.slice(3, -1)}”` : ESC[c] || (/[ux]/.test(c) && t.length > 2 ? `the character ${t}` : `the sign “${c}”`)) + more, depth]); }
    else if (m[5]) out.push([all, (t === "|" ? "or" : t === "^" ? `the start of ${line}` : t === "$" ? `the end of ${line}` : `any character${flags.includes("s") ? "" : " except a new line"}`) + more, depth]);
    else out.push([all, (t === " " ? "a space" : `${[...t].length > 1 ? "the text" : "the character"} “${t}”`) + more, depth]);
  } return out;
}
