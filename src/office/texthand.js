// The hand that changes a textarea, so that the browser's own undo knows about every change.
export function hands() {
  let e = null, back = null, room = null, on = {};
  const h = {
    /** The page that is written on now, the copy behind it, and what scrolls. */
    set(a, b, c) { e = a; back = b; room = c; }, link(f) { on = f; }, touch() { on.touch?.(); }, has: () => !!e, focus() { e?.focus({ preventScroll: true }); },
    sel: () => (e ? [e.selectionStart, e.selectionEnd, e.value] : [0, 0, ""]), all() { h.focus(); e?.select(); h.spot(); },
    spot() { if (!e) return; const t = e.value.slice(0, e.selectionStart), l = t.lastIndexOf("\n"); on.at?.([(t.match(/\n/g) || []).length + 1, t.length - l, Math.abs(e.selectionEnd - e.selectionStart)]); },
    /** Puts words in place of a part, then chooses a to b. */
    type(from, to, t, a = from + t.length, b = a) { if (!e) return; h.focus(); e.setSelectionRange(from, to); if (from !== to || t) { const was = e.value; document.execCommand(t ? "insertText" : "delete", false, t || undefined); if (e.value === was && t !== was.slice(from, to)) { e.setRangeText(t, from, to, "end"); on.text?.(e.value); } } e.setSelectionRange(a, b); h.spot(); },
    add(t) { const [a, b] = h.sel(); h.type(a, b, t); }, say(t) { const [a, , v] = h.sel(); h.add(/\s$|^$/.test(v.slice(0, a)) ? t.trimStart() : ` ${t.trimStart()}`); },
    /** Whole lines that are chosen, or everything. */
    over(f, all = true) { const [a, b, v] = h.sel(); let x = 0, y = v.length; if (a !== b || !all) { x = v.lastIndexOf("\n", a - 1) + 1; y = v.indexOf("\n", b > a && v[b - 1] === "\n" ? b - 1 : b); if (y < 0) y = v.length; } const was = v.slice(x, y), out = f(was); if (out === was) return on.oops?.("Nothing had to be changed."); h.type(x, y, out, x, x + out.length); },
    /** Only what is chosen, or everything. */
    part(f) { const [a, b, v] = h.sel(), x = a === b ? 0 : a, y = a === b ? v.length : b, was = v.slice(x, y), out = f(was); if (out !== was) h.type(x, y, out, x, x + out.length); },
    /** Signs around the chosen words, or off again. */
    round(m, m2 = m) { const [a, b, v] = h.sel(), s = v.slice(a, b); if (s.startsWith(m) && s.endsWith(m2) && s.length >= m.length + m2.length) return h.type(a, b, s.slice(m.length, s.length - m2.length), a, b - m.length - m2.length); if (v.slice(a - m.length, a) === m && v.slice(b, b + m2.length) === m2) return h.type(a - m.length, b + m2.length, s, a - m.length, b - m.length); h.type(a, b, m + s + m2, a + m.length, b + m.length); },
    code() { const [a, b, v] = h.sel(); if (v.slice(a, b).includes("\n")) h.round("```\n", "\n```"); else h.round("`"); },
    link2(pic) { const [a, b, v] = h.sel(), s = v.slice(a, b); if (!pic && /^https?:/.test(s)) return h.type(a, b, `[](${s})`, a + 1); const w = s || (pic ? "what it shows" : "words"); h.type(a, b, `${pic ? "!" : ""}[${w}](https://)`, a + w.length + (pic ? 12 : 11)); },
    /** The same sign in front of every chosen line, or off again. */
    starts(m, any) { h.over((t) => { const l = t.split("\n"), have = any ? /^\d+\. / : null, yes = l.every((x) => !x.trim() || (have ? have.test(x) : x.startsWith(m))) && l.some((x) => x.trim()); return l.map((x, i) => (yes ? x.replace(have || m, "") : (any ? any(i) : m) + x.replace(/^(#{1,6} |> |- \[[ x]\] |[-*] |\d+\. )/, ""))).join("\n"); }, false); },
    move(d) { const [a, b, v] = h.sel(), x = v.lastIndexOf("\n", a - 1) + 1; let y = v.indexOf("\n", b); if (y < 0) y = v.length; if (d < 0) { if (!x) return; const p = v.lastIndexOf("\n", x - 2) + 1, up = v.slice(p, x - 1); h.type(p, y, `${v.slice(x, y)}\n${up}`, a - (x - p), b - (x - p)); } else { if (y >= v.length) return; let q = v.indexOf("\n", y + 1); if (q < 0) q = v.length; const down = v.slice(y + 1, q); h.type(x, q, `${down}\n${v.slice(x, y)}`, a + down.length + 1, b + down.length + 1); } },
    twin() { const [a, , v] = h.sel(), x = v.lastIndexOf("\n", a - 1) + 1; let y = v.indexOf("\n", a); if (y < 0) y = v.length; h.type(y, y, `\n${v.slice(x, y)}`, a + y - x + 1); },
    drop() { const [a, b, v] = h.sel(), x = v.lastIndexOf("\n", a - 1) + 1; let y = v.indexOf("\n", b); const last = y < 0; y = last ? v.length : y + 1; h.type(last && x ? x - 1 : x, y, "", last ? Math.max(0, x - 1) : x); },
    async clip(k) { const [a, b, v] = h.sel(); if (k === "paste") { try { const t = await navigator.clipboard.readText(); h.type(a, b, t.replace(/\r\n?/g, "\n")); } catch { on.oops?.("The browser did not allow it. Press Ctrl+V, or hold your finger on the page and choose Paste."); } return; } if (a === b) return on.oops?.("Choose some words first."); await navigator.clipboard.writeText(v.slice(a, b)); if (k === "cut") h.type(a, b, ""); else on.oops?.("Copied."); },
    step(k) { h.focus(); document.execCommand(k); },
    /** Chooses a place and brings it into view. */
    see(p, n = 0) { if (!e) return; h.focus(); e.setSelectionRange(p, p + n); h.spot(); const line = e.value.slice(0, p).split("\n").length - 1, r = back?.children[line]?.getBoundingClientRect(), b = room?.getBoundingClientRect(); if (r && b && (r.top < b.top + 40 || r.bottom > b.bottom - 60)) room.scrollBy({ top: r.top - b.top - b.height / 3 }); },
    /** Enter goes on with a list; Enter on an empty point ends it. → true when it was done here */
    enter() { const [a, b, v] = h.sel(), x = v.lastIndexOf("\n", a - 1) + 1, l = v.slice(x, a), m = /^(\s*)(?:(- \[[ x]\] )|([-*•] )|(\d+)([.)] ))?/.exec(l); if (a !== b || !m[0]) return false; if (m[0] === l && l.trim()) { h.type(x, a, ""); return true; } h.type(a, b, `\n${m[1]}${m[2] ? "- [ ] " : m[3] || (m[4] ? `${Number(m[4]) + 1}${m[5]}` : "")}`); return true; },
  };
  return h;
}
