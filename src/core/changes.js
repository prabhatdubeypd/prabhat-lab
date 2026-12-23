const same = (a, b) => a === b || (a instanceof Uint8Array && b instanceof Uint8Array && a.length === b.length && a.every((v, i) => v === b[i]));
export function changes(before, after) {
  const all = [...new Set([...Object.keys(before), ...Object.keys(after)])].sort();
  return all.filter((p) => !same(before[p], after[p])).map((p) => ({ path: p, kind: !(p in before) ? "new" : !(p in after) ? "gone" : "changed" }));
}
