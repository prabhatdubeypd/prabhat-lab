// Reads and removes what cameras and apps hide inside picture files.
const str = (b, a, n) => String.fromCharCode(...b.subarray(a, a + n));
function tiff(b, at, end) {
  const v = new DataView(b.buffer, b.byteOffset + at, end - at), le = v.getUint16(0) === 0x4949, u2 = (o) => v.getUint16(o, le), u4 = (o) => v.getUint32(o, le), out = {};
  const val = (o) => { const type = u2(o + 2), n = u4(o + 4), w = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8][type] || 1, p = n * w > 4 ? u4(o + 8) : o + 8; if (type === 2) return str(b, at + p, Math.min(n, 200)).split("\0")[0].trim(); const one = (q) => (type === 3 ? u2(q) : type === 4 ? u4(q) : type === 5 ? u4(q) / (u4(q + 4) || 1) : b[at + q]); return n === 1 ? one(p) : Array.from({ length: Math.min(n, 4) }, (_, i) => one(p + i * w)); };
  const read = (o, names) => { if (!o || o + 2 > v.byteLength) return; const n = u2(o); for (let i = 0; i < n && o + 2 + i * 12 + 12 <= v.byteLength; i++) { const e = o + 2 + i * 12, name = names[u2(e)]; if (name) try { out[name] = val(e); } catch { /* a broken entry */ } } };
  read(u4(4), { 271: "make", 272: "model", 274: "turn", 305: "app", 306: "changed", 315: "artist", 33432: "rights", 34665: "sub", 34853: "gps" }); if (out.sub) read(out.sub, { 36867: "taken", 42036: "lens", 42033: "serial", 37386: "focal" }); if (out.gps) read(out.gps, { 1: "ns", 2: "lat", 3: "ew", 4: "lon" }); return out;
}
/** → { kind, clean: Uint8Array | null (must be drawn again), info, removed: bytes } */
export function strip(b) {
  const keep = [], info = {}; let gone = 0;
  const drop = (a, z) => { gone += z - a; };
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2, turn = 1; const body = [];
    while (i < b.length - 3 && b[i] === 0xff) { const m = b[i + 1]; if (m === 0xff) { i++; continue; } if (m === 0xda) break; const n = (b[i + 2] << 8) | b[i + 3], end = i + 2 + n, id = str(b, i + 4, Math.min(28, n));
      if (m === 0xe1 && id.startsWith("Exif\0\0")) { try { Object.assign(info, tiff(b, i + 10, end)); turn = info.turn || 1; } catch { /* unreadable, still removed */ } drop(i, end); }
      else if ((m >= 0xe1 && m <= 0xef && !(m === 0xe2 && id.startsWith("ICC_PROFILE")) && m !== 0xee) || m === 0xfe) { if (id.includes("ns.adobe.com/xap")) info.xmp = true; drop(i, end); } else body.push(b.subarray(i, end)); i = end; }
    // cut anything after the picture ends, such as a hidden second photo or a motion clip
    let z = i + 2; for (;;) { while (z < b.length - 1 && !(b[z] === 0xff && b[z + 1] !== 0 && !(b[z + 1] >= 0xd0 && b[z + 1] <= 0xd7) && b[z + 1] !== 0xff)) z++; if (z >= b.length - 1 || b[z + 1] === 0xd9) { z = Math.min(b.length, z + 2); break; } z += 2 + ((b[z + 2] << 8) | b[z + 3]); } if (z < b.length) { drop(z, b.length); info.extra = true; }
    keep.push(b.subarray(0, 2)); if (turn > 1) keep.push(new Uint8Array([0xff, 0xe1, 0, 34, 69, 120, 105, 102, 0, 0, 0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, turn, 0, 0, 0, 0, 0, 0])); keep.push(...body, b.subarray(i, z));
  } else if (b[0] === 0x89 && str(b, 1, 3) === "PNG") {
    keep.push(b.subarray(0, 8)); let i = 8; const v = new DataView(b.buffer, b.byteOffset); while (i + 8 <= b.length) { const end = i + 12 + v.getUint32(i), id = str(b, i + 4, 4); if (["tEXt", "zTXt", "iTXt", "eXIf", "tIME"].includes(id)) { if (id === "eXIf") try { Object.assign(info, tiff(b, i + 8, end - 4)); } catch { /* unreadable */ } else info.text = true; drop(i, end); } else keep.push(b.subarray(i, end)); i = end; if (id === "IEND") break; }
  } else if (str(b, 0, 4) === "RIFF" && str(b, 8, 4) === "WEBP") {
    const v = new DataView(b.buffer, b.byteOffset); let i = 12; const parts = []; while (i + 8 <= b.length) { const n = v.getUint32(i + 4, true), end = Math.min(b.length, i + 8 + n + (n & 1)), id = str(b, i, 4); if (id === "EXIF" || id === "XMP ") { if (id === "EXIF") try { const s = str(b, i + 8, 4) === "Exif" ? 14 : 8; Object.assign(info, tiff(b, i + s, end)); } catch { /* unreadable */ } drop(i, end); } else { const c = b.slice(i, end); if (id === "VP8X") c[8] &= ~0x0c; parts.push(c); } i = end; }
    const h = b.slice(0, 12), len = parts.reduce((a, p) => a + p.length, 4); new DataView(h.buffer).setUint32(4, len, true); keep.push(h, ...parts);
  } else return { clean: null, info, removed: 0 };
  const out = new Uint8Array(keep.reduce((a, p) => a + p.length, 0)); let o = 0; for (const p of keep) { out.set(p, o); o += p.length; }
  return { clean: out, info, removed: gone };
}
export function place(info) { const d = (x) => (Array.isArray(x) ? x[0] + x[1] / 60 + (x[2] || 0) / 3600 : NaN); const la = d(info.lat) * (info.ns === "S" ? -1 : 1), lo = d(info.lon) * (info.ew === "W" ? -1 : 1); return Number.isFinite(la) && Number.isFinite(lo) && (la || lo) ? [la.toFixed(5), lo.toFixed(5)] : null; }
/** Writes the print size into a JPG, so a printer gets the right centimetres. */
export async function withDpi(blob, dpi) { const b = new Uint8Array(await blob.arrayBuffer()); if (b[2] === 0xff && b[3] === 0xe0 && str(b, 6, 4) === "JFIF") { b[13] = 1; b[14] = b[16] = dpi >> 8; b[15] = b[17] = dpi & 255; } return new Blob([b], { type: "image/jpeg" }); }
