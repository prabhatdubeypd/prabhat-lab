/** What was taken away and what was added → [[" " | "-" | "+", part], …] */
export function diff(A, B) {
  let s = 0, e = 0; while (s < A.length && s < B.length && A[s] === B[s]) s++; while (e < A.length - s && e < B.length - s && A[A.length - 1 - e] === B[B.length - 1 - e]) e++;
  const a = A.slice(s, A.length - e), b = B.slice(s, B.length - e), out = A.slice(0, s).map((t) => [" ", t]), n = a.length, m = b.length, w = m + 1;
  if (n * m > 9e6) out.push(...a.map((t) => ["-", t]), ...b.map((t) => ["+", t]));
  else { const T = new Uint16Array((n + 1) * w); for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i * w + j] = a[i] === b[j] ? T[(i + 1) * w + j + 1] + 1 : Math.max(T[(i + 1) * w + j], T[i * w + j + 1]); let i = 0, j = 0; while (i < n || j < m) if (i < n && j < m && a[i] === b[j]) { out.push([" ", a[i++]]); j++; } else if (j >= m || (i < n && T[(i + 1) * w + j] >= T[i * w + j + 1])) out.push(["-", a[i++]]); else out.push(["+", b[j++]]); }
  for (const t of A.slice(A.length - e)) out.push([" ", t]); return out;
}
