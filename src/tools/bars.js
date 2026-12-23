// Barcodes as black and white strips. Code 128 for any short text, EAN-13 for shop numbers from GS1.
const T = "212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112".split(" ");
/** → [widths of bar, gap, bar, …] or null when a letter is not possible */
export function code128(text) {
  if (!text || !/^[ -~]{1,40}$/.test(text)) return null; const out = []; let i = 0, set = /^\d{4}/.test(text) || /^\d\d$/.test(text) ? "C" : "B"; out.push(set === "C" ? 105 : 104);
  while (i < text.length) { if (set === "C") { if (/^\d\d/.test(text.slice(i))) { out.push(Number(text.slice(i, i + 2))); i += 2; } else { out.push(100); set = "B"; } } else if (/^(\d\d){2,}(?!\d)/.test(text.slice(i))) { out.push(99); set = "C"; } else out.push(text.charCodeAt(i++) - 32); }
  out.push(out.reduce((a, v, k) => a + v * Math.max(1, k), 0) % 103, 106); return out.map((v) => T[v]).join("").split("").map(Number);
}
const L = "0001101 0011001 0010011 0111101 0100011 0110001 0101111 0111011 0110111 0001011".split(" "), PAR = "LLLLLL LLGLGG LLGGLG LLGGGL LGLLGG LGGLLG LGGGLL LGLGLG LGLGGL LGGLGL".split(" "), flip = (s) => s.replace(/./g, (c) => (c === "1" ? "0" : "1"));
export const eanEnd = (d) => String((10 - ([...d.slice(0, 12)].reduce((a, c, i) => a + Number(c) * (i % 2 ? 3 : 1), 0) % 10)) % 10);
export function ean13(d) { if (!/^\d{13}$/.test(d) || eanEnd(d) !== d[12]) return null; const p = PAR[Number(d[0])], s = `101${[...d.slice(1, 7)].map((c, i) => (p[i] === "L" ? L[c] : [...flip(L[c])].reverse().join(""))).join("")}01010${[...d.slice(7)].map((c) => flip(L[c])).join("")}101`; return s.match(/1+|0+/g).map((x) => x.length); }
/** The strip for a code: EAN when it is a right EAN number, or else Code 128. */
export const strip = (t) => ean13(t) || code128(t);
export function barPath(w) { let x = 10, d = ""; w.forEach((n, i) => { if (i % 2 === 0) d += `M${x} 0h${n}v1h-${n}z`; x += n; }); return [d, x + 10]; }
