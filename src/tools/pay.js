// UPI payment links and their QR codes. The money goes straight to the UPI ID; nothing passes through here.
import { encode } from "uqr";
export const upiOk = (id) => /^[\w.-]{2,}@[\w.-]{2,}$/.test((id || "").trim());
export const upiLink = (id, name = "", amount = 0, note = "") => (upiOk(id) ? `upi://pay?pa=${encodeURIComponent(id.trim()).replace("%40", "@")}${name ? `&pn=${encodeURIComponent(name)}` : ""}${amount > 0 ? `&am=${amount.toFixed(2)}` : ""}&cu=INR${note ? `&tn=${encodeURIComponent(note.slice(0, 60))}` : ""}` : "");
/** One SVG path for a QR code, and how many squares wide it is with its white edge. */
export function qrPath(text) { const q = encode(text, { ecc: "M", border: 0 }), n = q.size + 8; let d = ""; q.data.forEach((r, y) => r.forEach((on, x) => { if (on) d += `M${x + 4} ${y + 4}h1v1h-1z`; })); return [d, n]; }
