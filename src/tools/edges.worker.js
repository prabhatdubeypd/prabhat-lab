// Makes the edge of a cut-out sharp at the photo's full size, takes the old background's colour out of hair and soft edges, and cuts out logos by their colour.

/** The mean of the square around every point. */
function box(s, w, h, r) {
  const t = new Float32Array(w * h), o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { const q = y * w; let a = 0, n = 0; for (let x = 0; x < Math.min(r, w); x++) { a += s[q + x]; n++; } for (let x = 0; x < w; x++) { if (x + r < w) { a += s[q + x + r]; n++; } if (x - r - 1 >= 0) { a -= s[q + x - r - 1]; n--; } t[q + x] = a / n; } }
  const a = new Float64Array(w); let n = 0; for (let y = 0; y < Math.min(r, h); y++) { for (let x = 0; x < w; x++) a[x] += t[y * w + x]; n++; }
  for (let y = 0; y < h; y++) { if (y + r < h) { const q = (y + r) * w; for (let x = 0; x < w; x++) a[x] += t[q + x]; n++; } if (y - r - 1 >= 0) { const q = (y - r - 1) * w; for (let x = 0; x < w; x++) a[x] -= t[q + x]; n--; } const q = y * w; for (let x = 0; x < w; x++) o[q + x] = a[x] / n; }
  return o;
}
const mul = (a, b) => { const o = new Float32Array(a.length); for (let i = 0; i < o.length; i++) o[i] = a[i] * b[i]; return o; };

/** px: the photo, W by H. small and mask: the photo and the rough cut-out, w by h. own: a cut-out corrected by hand, W by H. Its shape stays, only the colours are cleaned. */
function sharpen({ px, W, H, small, mask, w, h, own }) {
  const n = w * h, I = [0, 1, 2].map((c) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = small[i * 4 + c] / 255; return o; }), p = new Float32Array(n); for (let i = 0; i < n; i++) p[i] = mask[i] / 255;
  const r = Math.max(2, Math.round(Math.max(w, h) / 420)), eps = 2e-4, near = box(p, w, h, r * 2), band = new Uint8Array(n); for (let i = 0; i < n; i++) band[i] = near[i] > 0.006 && near[i] < 0.994 ? 1 : 0;
  // the edge follows the colours of the photo (guided filter)
  const mI = I.map((x) => box(x, w, h, r)), mp = box(p, w, h, r), mIp = I.map((x) => box(mul(x, p), w, h, r)), V = [[0, 0], [0, 1], [0, 2], [1, 1], [1, 2], [2, 2]].map(([a, b]) => box(mul(I[a], I[b]), w, h, r)), A = [0, 1, 2].map(() => new Float32Array(n)), b = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (!band[i]) { b[i] = p[i] > 0.5 ? 1 : 0; continue; }
    const [m0, m1, m2] = [mI[0][i], mI[1][i], mI[2][i]], c0 = mIp[0][i] - m0 * mp[i], c1 = mIp[1][i] - m1 * mp[i], c2 = mIp[2][i] - m2 * mp[i], rr = V[0][i] - m0 * m0 + eps, rg = V[1][i] - m0 * m1, rb = V[2][i] - m0 * m2, gg = V[3][i] - m1 * m1 + eps, gb = V[4][i] - m1 * m2, bb = V[5][i] - m2 * m2 + eps;
    const k0 = gg * bb - gb * gb, k1 = gb * rb - rg * bb, k2 = rg * gb - gg * rb, det = rr * k0 + rg * k1 + rb * k2, a0 = (k0 * c0 + k1 * c1 + k2 * c2) / det, a1 = (k1 * c0 + (rr * bb - rb * rb) * c1 + (rb * rg - rr * gb) * c2) / det, a2 = (k2 * c0 + (rb * rg - rr * gb) * c1 + (rr * gg - rg * rg) * c2) / det;
    A[0][i] = a0; A[1][i] = a1; A[2][i] = a2; b[i] = mp[i] - a0 * m0 - a1 * m1 - a2 * m2;
  }
  const mA = A.map((x) => box(x, w, h, r)), mb = box(b, w, h, r), tight = (v) => Math.max(0, Math.min(1, (v - 0.05) / 0.9)), q = new Float32Array(n);
  for (let i = 0; i < n; i++) q[i] = own ? p[i] : band[i] ? tight(mA[0][i] * I[0][i] + mA[1][i] * I[1][i] + mA[2][i] * I[2][i] + mb[i]) : b[i];
  // the colour of the subject and of the old background beside every edge point (blur fusion, twice)
  const inv = q.map((v) => 1 - v), wide = Math.max(8, Math.round(Math.max(w, h) / 45)), slim = Math.max(2, r); let F = I, B = I;
  for (const R of [wide, slim]) { const wf = box(q, w, h, R), wb = box(inv, w, h, R); const f2 = [], b2 = []; for (let c = 0; c < 3; c++) { const f = box(mul(F[c], q), w, h, R), g = box(mul(B[c], inv), w, h, R), of = new Float32Array(n), ob = new Float32Array(n); for (let i = 0; i < n; i++) { const x = wf[i] > 1e-4 ? f[i] / wf[i] : F[c][i], y = wb[i] > 1e-4 ? g[i] / wb[i] : B[c][i]; of[i] = R === slim ? x : Math.max(0, Math.min(1, x + q[i] * (I[c][i] - q[i] * x - (1 - q[i]) * y))); ob[i] = y; } f2.push(of); b2.push(ob); } F = f2; B = b2; }
  const alpha = new Uint8ClampedArray(W * H), kx = w / W, ky = h / H;
  for (let y = 0; y < H; y++) {
    const fy = Math.max(0, Math.min(h - 1.001, (y + 0.5) * ky - 0.5)), y0 = Math.floor(fy), ty = fy - y0;
    for (let x = 0; x < W; x++) {
      const fx = Math.max(0, Math.min(w - 1.001, (x + 0.5) * kx - 0.5)), x0 = Math.floor(fx), j = y0 * w + x0, z = y * W + x; if (!band[j] && !band[j + 1] && !band[j + w] && !band[j + w + 1]) { alpha[z] = own ? own[z] : b[j] * 255; continue; }
      const tx = fx - x0, k00 = (1 - tx) * (1 - ty), k10 = tx * (1 - ty), k01 = (1 - tx) * ty, k11 = tx * ty, at = (s) => s[j] * k00 + s[j + 1] * k10 + s[j + w] * k01 + s[j + w + 1] * k11, R = px[z * 4] / 255, G = px[z * 4 + 1] / 255, U = px[z * 4 + 2] / 255, a = own ? own[z] / 255 : tight(at(mA[0]) * R + at(mA[1]) * G + at(mA[2]) * U + at(mb)); alpha[z] = own ? own[z] : a * 255;
      if (a > 0.004 && a < 0.985) for (let c = 0; c < 3; c++) { const v = px[z * 4 + c] / 255, f = at(F[c]); px[z * 4 + c] = Math.max(0, Math.min(1, f + a * (v - a * f - (1 - a) * at(B[c])))) * 255; }
    }
  }
  return { alpha, px };
}

/** The colour round the picture, as a smooth surface, so paper with uneven light works too. */
function ground(px, W, H) {
  const ring = [], e = Math.max(2, Math.round(Math.min(W, H) * 0.012)), step = Math.max(1, Math.round((W + H) / 1500)); for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) if (x < e || y < e || x >= W - e || y >= H - e) ring.push(y * W + x);
  const bins = new Map(); for (const i of ring) { const k = ((px[i * 4] >> 4) << 8) | ((px[i * 4 + 1] >> 4) << 4) | (px[i * 4 + 2] >> 4); bins.set(k, (bins.get(k) || 0) + 1); } const top = [...bins].sort((a, b) => b[1] - a[1])[0][0], c0 = [(top >> 8) * 16 + 8, ((top >> 4) & 15) * 16 + 8, (top & 15) * 16 + 8], off = (i, c) => Math.hypot(px[i * 4] - c[0], px[i * 4 + 1] - c[1], px[i * 4 + 2] - c[2]);
  const close = ring.filter((i) => off(i, c0) < 42), same = close.length / ring.length, basis = (i) => { const x = (i % W) / W - 0.5, y = Math.floor(i / W) / H - 0.5; return [1, x, y, x * x, y * y, x * y]; };
  const fit = (l, terms) => [0, 1, 2].map((c) => { const M = Array.from({ length: terms }, () => new Float64Array(terms + 1)); for (const i of l) { const v = basis(i), t = px[i * 4 + c]; for (let a = 0; a < terms; a++) { for (let d = 0; d < terms; d++) M[a][d] += v[a] * v[d]; M[a][terms] += v[a] * t; } } for (let a = 0; a < terms; a++) M[a][a] += 1e-3 * l.length; for (let a = 0; a < terms; a++) { let m = a; for (let k = a + 1; k < terms; k++) if (Math.abs(M[k][a]) > Math.abs(M[m][a])) m = k; [M[a], M[m]] = [M[m], M[a]]; for (let k = 0; k < terms; k++) if (k !== a) { const f = M[k][a] / M[a][a]; for (let d = a; d <= terms; d++) M[k][d] -= f * M[a][d]; } } return M.map((row, a) => row[terms] / row[a]); });
  const mean = [0, 1, 2].map((c) => close.reduce((s, i) => s + px[i * 4 + c], 0) / Math.max(1, close.length)); let K = null; const all = [], hop = Math.max(1, Math.round((W * H) / 30000)); for (let i = 0; i < W * H; i += hop) all.push(i);
  const see = (i, c) => { if (!K) return mean[c]; const v = basis(i); let s = 0; for (let a = 0; a < v.length; a++) s += K[c][a] * v[a]; return s; };
  if (close.length > 60) for (const lim of [34, 22, 16]) { const l = all.filter((i) => Math.hypot(px[i * 4] - see(i, 0), px[i * 4 + 1] - see(i, 1), px[i * 4 + 2] - see(i, 2)) < lim); if (l.length < 200) break; K = fit(l, 6); }
  return { same, see, flat: K };
}
function logo({ px, W, H, tol, holes }) {
  const n = W * H, { see } = ground(px, W, H), d = new Float32Array(n), G = [new Float32Array(n), new Float32Array(n), new Float32Array(n)], rows = [0, 1, 2].map(() => new Float32Array(W));
  for (let y = 0; y < H; y++) { for (let c = 0; c < 3; c++) { for (let x = 0; x < W; x += 16) { const a = see(y * W + x, c), e = Math.min(W - 1, x + 16), b = see(y * W + e, c); for (let k = x; k < Math.min(W, x + 16); k++) rows[c][k] = a + ((b - a) * (k - x)) / Math.max(1, e - x); } } for (let x = 0; x < W; x++) { const i = y * W + x; let s = 0; for (let c = 0; c < 3; c++) { const g = Math.max(0, Math.min(255, rows[c][x])); G[c][i] = g; s += (px[i * 4 + c] - g) ** 2; } d[i] = Math.sqrt(s); } }
  const gone = new Uint8Array(n); if (holes) for (let i = 0; i < n; i++) gone[i] = d[i] < tol ? 1 : 0;
  else { const q = new Int32Array(n); let a = 0, b = 0; const hit = (i) => { if (!gone[i] && d[i] < tol) { gone[i] = 1; q[b++] = i; } }; for (let x = 0; x < W; x++) { hit(x); hit(n - 1 - x); } for (let y = 0; y < H; y++) { hit(y * W); hit(y * W + W - 1); } while (a < b) { const i = q[a++], x = i % W; if (x) hit(i - 1); if (x < W - 1) hit(i + 1); if (i >= W) hit(i - W); if (i < n - W) hit(i + W); } }
  const alpha = new Uint8ClampedArray(n), R = 3;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (gone[i]) continue; let edge = false; for (let v = -2; v <= 2 && !edge; v++) for (let u = -2; u <= 2; u++) { const X = x + u, Y = y + v; if (X >= 0 && Y >= 0 && X < W && Y < H && gone[Y * W + X]) { edge = true; break; } } if (!edge) { alpha[i] = 255; continue; }
    // a soft edge point is a mix of the ground and the colour next to it that lies in the same direction
    const p = [0, 1, 2].map((c) => px[i * 4 + c] - G[c][i]); let far = d[i], loud = false; for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) { const X = x + u, Y = y + v; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const j = Y * W + X; if (d[j] > d[i] * 2.5) loud = true; if (d[j] <= far) continue; const dot = p[0] * (px[j * 4] - G[0][j]) + p[1] * (px[j * 4 + 1] - G[1][j]) + p[2] * (px[j * 4 + 2] - G[2][j]); if (dot > 0.93 * d[i] * d[j]) far = d[j]; }
    if (loud && far === d[i] && d[i] < tol * 3) continue; // a speck the photo's packing left beside a strong edge
    const a = Math.min(1, d[i] / far); if (a > 0.96) { alpha[i] = 255; continue; } alpha[i] = a * 255; for (let c = 0; c < 3; c++) px[i * 4 + c] = G[c][i] + p[c] / Math.max(0.06, a);
  }
  return { alpha, px };
}
/** A logo, stamp or signature: the same ground all round it, and few, even colours in what is left. A photo of a thing on white has shine and grain. */
function kind({ px, W, H }) {
  const { see } = ground(px, W, H), off = (i) => Math.hypot(px[i * 4] - see(i, 0), px[i * 4 + 1] - see(i, 1), px[i * 4 + 2] - see(i, 2)), e = Math.max(2, Math.round(Math.min(W, H) * 0.02)); let ring = 0, same = 0, all = 0, flat = 0, ink = 0, pairs = 0, even = 0; const bins = new Map();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, d = off(i); if (x < e || y < e || x >= W - e || y >= H - e) { ring++; if (d < 26) same++; } all++; if (d < 26) flat++; else if (d > 60) { ink++; if (x && y && off(i - 1) > 60 && off(i - W) > 60) { pairs++; let m = 0; for (let c = 0; c < 3; c++) m = Math.max(m, Math.abs(px[i * 4 + c] - px[i * 4 - 4 + c]), Math.abs(px[i * 4 + c] - px[(i - W) * 4 + c])); if (m < 5) even++; } const k = ((px[i * 4] >> 5) << 6) | ((px[i * 4 + 1] >> 5) << 3) | (px[i * 4 + 2] >> 5); bins.set(k, (bins.get(k) || 0) + 1); } }
  const few = [...bins.values()].sort((a, b) => b - a).slice(0, 6).reduce((a, b) => a + b, 0) / Math.max(1, ink), r = { same: same / ring, flat: flat / all, few, even: even / Math.max(1, pairs) };
  return { logo: r.same > 0.95 && r.flat > 0.35 && ink > all * 0.002 && few > 0.6 && (r.flat > 0.93 || r.even > 0.6), ...r };
}

self.onmessage = ({ data }) => { try { if (data.job === "kind") return self.postMessage({ id: data.id, ...kind(data) }); const r = data.job === "logo" ? logo(data) : sharpen(data); self.postMessage({ id: data.id, ...r }, [r.alpha.buffer, r.px.buffer]); } catch (e) { self.postMessage({ id: data.id, error: String(e?.message || e) }); } };
