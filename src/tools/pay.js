// UPI payment links and their QR codes. The money goes straight to the UPI ID; nothing passes through here.
import { encode } from "uqr";
export const upiOk = (id) => /^[\w.-]{2,}@[\w.-]{2,}$/.test((id || "").trim());
export const upiLink = (id, name = "", amount = 0, note = "") => (upiOk(id) ? `upi://pay?pa=${encodeURIComponent(id.trim()).replace("%40", "@")}${name ? `&pn=${encodeURIComponent(name)}` : ""}${amount > 0 ? `&am=${amount.toFixed(2)}` : ""}&cu=INR${note ? `&tn=${encodeURIComponent(note.slice(0, 60))}` : ""}` : "");
/** One SVG path for a QR code, and how many squares wide it is with its white edge. */
export function qrPath(text) { const q = encode(text, { ecc: "M", border: 0 }), n = q.size + 8; let d = ""; q.data.forEach((r, y) => r.forEach((on, x) => { if (on) d += `M${x + 4} ${y + 4}h1v1h-1z`; })); return [d, n]; }
/** Whole rupees in Indian words. */
export function inWords(n) {
  const a = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"], b = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
  const two = (x) => (x < 20 ? a[x] : `${b[Math.floor(x / 10)]}${x % 10 ? ` ${a[x % 10]}` : ""}`), up = (x) => { const o = []; if (x >= 1e7) { o.push(up(Math.floor(x / 1e7)), "crore"); x %= 1e7; } if (x >= 1e5) { o.push(two(Math.floor(x / 1e5)), "lakh"); x %= 1e5; } if (x >= 1000) { o.push(two(Math.floor(x / 1000)), "thousand"); x %= 1000; } if (x >= 100) { o.push(a[Math.floor(x / 100)], "hundred"); x %= 100; } if (x) o.push(two(x)); return o.join(" "); };
  const paise = Math.round(n * 100), r = Math.floor(paise / 100), p = paise % 100, s = `${r ? up(r) : "zero"} rupees${p ? ` and ${two(p)} paise` : ""} only`; return s[0].toUpperCase() + s.slice(1);
}
