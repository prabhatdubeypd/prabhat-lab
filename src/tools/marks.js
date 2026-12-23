// Highlights and notes in the PDF reader. Places are kept as parts of the page (0..1), so they fit at every zoom.
export const INKS = { yellow: "#ffe45c", green: "#9ff0a8", pink: "#ffb0d0", blue: "#a9d4ff" };
const round = (v) => Math.round(v * 1e4) / 1e4;

/** The words that are selected now → { text, at: [{ n, r: [[x, y, w, h]] }] } or null. */
export function chosen(root) {
  const s = getSelection(); if (!s?.rangeCount || s.isCollapsed || !root) return null;
  const range = s.getRangeAt(0); if (!root.contains(range.commonAncestorContainer)) return null;
  const at = []; let text = "";
  for (const leaf of root.querySelectorAll(".leaf")) {
    const layer = leaf.querySelector(".words"); if (!layer || !range.intersectsNode(layer)) continue;
    const box = leaf.getBoundingClientRect(), r = [], walk = document.createTreeWalker(layer, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const t = walk.currentNode; if (!range.intersectsNode(t) || !t.data.trim()) continue;
      const a = t === range.startContainer ? range.startOffset : 0, b = t === range.endContainer ? range.endOffset : t.length; if (b <= a) continue;
      const one = document.createRange(); one.setStart(t, a); one.setEnd(t, b); const q = one.getBoundingClientRect(); if (q.width < 1 || q.height < 1) continue;
      text += `${text && !/\s$/.test(text) ? " " : ""}${t.data.slice(a, b)}`;
      const x = (q.left - box.left) / box.width, y = (q.top - box.top) / box.height, w = q.width / box.width, h = q.height / box.height, last = r.at(-1);
      // pieces of one line become one stripe
      if (last && Math.abs(last[1] + last[3] / 2 - y - h / 2) < h * 0.4 && x > last[0] && x - last[0] - last[2] < h * 1.5) { const top = Math.min(last[1], y), low = Math.max(last[1] + last[3], y + h); last[2] = x + w - last[0]; last[1] = top; last[3] = low - top; } else r.push([x, y, w, h]);
    }
    if (r.length) at.push({ n: Number(leaf.dataset.n), r: r.slice(0, 200).map((q) => q.map(round)) });
  }
  return at.length ? { text: text.replace(/\s+/g, " ").trim().slice(0, 2000), at } : null;
}
export const hit = (marks, n, x, y) => marks.findLast((m) => m.at.some((a) => a.n === n && a.r.some((r) => x >= r[0] && x <= r[0] + r[2] && y >= r[1] - 0.004 && y <= r[1] + r[3] + 0.004)));
