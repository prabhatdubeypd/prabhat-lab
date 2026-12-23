// Fills a painted-over part of a photo with matching pieces from around it (PatchMatch, from coarse to fine). Runs here, nothing is sent.
const R = 3;
function level(im, hole, w, h, map, rounds) {
  const n = w * h, ok = new Uint8Array(n), sum = new Int32Array((w + 1) * (h + 1)), src = [], want = [];
  for (let y = 0; y < h; y++) for (let x = 0, r = 0; x < w; x++) { r += hole[y * w + x]; sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + r; }
  const count = (x0, y0, x1, y1) => sum[y1 * (w + 1) + x1] - sum[y0 * (w + 1) + x1] - sum[y1 * (w + 1) + x0] + sum[y0 * (w + 1) + x0];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const near = count(Math.max(0, x - R), Math.max(0, y - R), Math.min(w, x + R + 1), Math.min(h, y + R + 1)); if (x >= R && y >= R && x < w - R && y < h - R && !near) { ok[y * w + x] = 1; src.push(y * w + x); } if (near) want.push(y * w + x); }
  if (!src.length) return null;
  const cost = new Float32Array(n).fill(1e12), pick = () => src[(Math.random() * src.length) | 0];
  const dist = (p, s, most) => { const px = p % w, py = (p / w) | 0, sx = s % w, sy = (s / w) | 0; let d = 0, k = 0; for (let j = -R; j <= R; j++) { const y = py + j; if (y < 0 || y >= h) continue; for (let i = -R; i <= R; i++) { const x = px + i; if (x < 0 || x >= w) continue; const a = (y * w + x) * 3, b = ((sy + j) * w + sx + i) * 3, u = im[a] - im[b], v = im[a + 1] - im[b + 1], t = im[a + 2] - im[b + 2], g = hole[y * w + x] ? 1 : 3; d += (u * u + v * v + t * t) * g; k += g; } if (d > most * 147) return 1e12; } return d / k; };
  for (const p of want) if (map[p] < 0 || !ok[map[p]]) map[p] = pick();
  for (let round = 0; round < rounds; round++) {
    for (const p of want) cost[p] = dist(p, map[p], 1e12);
    for (let pass = 0; pass < 3; pass++) { const back = pass & 1, d = back ? 1 : -1; for (let q = 0; q < want.length; q++) { const p = want[back ? want.length - 1 - q : q], x = p % w, attempt = (s) => { if (s >= 0 && s < n && ok[s] && s !== map[p]) { const c = dist(p, s, cost[p]); if (c < cost[p]) { cost[p] = c; map[p] = s; } } };
      if (x + d >= 0 && x + d < w && map[p + d] >= 0) attempt(map[p + d] - d); if (p + d * w >= 0 && p + d * w < n && map[p + d * w] >= 0) attempt(map[p + d * w] - d * w); attempt(pick());
      for (let r = Math.max(w, h) >> 1; r > 1; r >>= 1) { const sx = (map[p] % w) + (((Math.random() * 2 - 1) * r) | 0), sy = ((map[p] / w) | 0) + (((Math.random() * 2 - 1) * r) | 0); if (sx >= 0 && sy >= 0 && sx < w && sy < h) attempt(sy * w + sx); } } }
    const out = new Float32Array(n * 3), all = new Float32Array(n);
    for (const p of want) { const px = p % w, py = (p / w) | 0, s = map[p], g = 1 / (1 + cost[p] * cost[p] * 0.002); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const x = px + i, y = py + j, t = y * w + x; if (x < 0 || y < 0 || x >= w || y >= h || !hole[t]) continue; const b = (s + j * w + i) * 3, k = g * (i || j ? 0.35 : 1); out[t * 3] += im[b] * k; out[t * 3 + 1] += im[b + 1] * k; out[t * 3 + 2] += im[b + 2] * k; all[t] += k; } }
    for (let t = 0; t < n; t++) if (hole[t] && all[t]) for (let c = 0; c < 3; c++) im[t * 3 + c] = out[t * 3 + c] / all[t];
  }
  return map;
}
/** A soft first guess: the colours around the hole flow in. */
function flow(im, hole, w, h) {
  const left = new Set(); for (let i = 0; i < w * h; i++) if (hole[i]) left.add(i);
  while (left.size) { const got = []; for (const i of left) { const x = i % w; let k = 0, r = 0, g = 0, b = 0; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !left.has(j)) { k++; r += im[j * 3]; g += im[j * 3 + 1]; b += im[j * 3 + 2]; } if (k) got.push([i, r / k, g / k, b / k]); } if (!got.length) break; for (const [i, r, g, b] of got) { im[i * 3] = r; im[i * 3 + 1] = g; im[i * 3 + 2] = b; left.delete(i); } }
}
self.onmessage = ({ data: { px, mask, w, h } }) => {
  try {
    const first = new Float32Array(w * h * 3); for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) first[i * 3 + c] = px[i * 4 + c];
    const stack = [{ im: first, hole: mask, w, h }];
    while (Math.min(stack.at(-1).w, stack.at(-1).h) > 40 && stack.length < 6) { const a = stack.at(-1), W = a.w >> 1, H = a.h >> 1, im = new Float32Array(W * H * 3), hole = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let k = 0; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const s = (y * 2 + j) * a.w + x * 2 + i; if (a.hole[s]) { hole[y * W + x] = 1; continue; } k++; for (let c = 0; c < 3; c++) im[(y * W + x) * 3 + c] += a.im[s * 3 + c]; } if (k) for (let c = 0; c < 3; c++) im[(y * W + x) * 3 + c] /= k; } stack.push({ im, hole, w: W, h: H }); }
    let was = null, map = null;
    for (let l = stack.length - 1; l >= 0; l--) {
      const a = stack[l], next = new Int32Array(a.w * a.h).fill(-1);
      if (!was) flow(a.im, a.hole, a.w, a.h); else for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { const i = y * a.w + x, X = Math.min(was.w - 1, x >> 1), Y = Math.min(was.h - 1, y >> 1), j = Y * was.w + X; if (a.hole[i]) for (let c = 0; c < 3; c++) a.im[i * 3 + c] = was.im[j * 3 + c]; if (map?.[j] >= 0) { const s = map[j], sx = (s % was.w) * 2 + (x & 1), sy = ((s / was.w) | 0) * 2 + (y & 1); if (sx < a.w && sy < a.h) next[i] = sy * a.w + sx; } }
      map = level(a.im, a.hole, a.w, a.h, next, l ? 4 : 2); was = a;
    }
    const out = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) { for (let c = 0; c < 3; c++) out[i * 4 + c] = first[i * 3 + c]; out[i * 4 + 3] = 255; } self.postMessage({ out }, [out.buffer]);
  } catch (e) { self.postMessage({ error: String(e?.message || e) }); }
};
