// Pictures to share: a job that is done, or a month with Pip. Drawn here, with nothing private in them unless the person sees it first.
import { canvas, lines, toBlob } from "./tools/use.js";
const F = '"Inter Tight Variable", "Inter Variable", sans-serif', css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
/** The Pip that is on the page, as a picture. */
async function pip() { const s = document.querySelector(".pal-svg"); if (!s) return null; const c = s.cloneNode(true); c.setAttribute("xmlns", "http://www.w3.org/2000/svg"); c.setAttribute("width", 640); c.setAttribute("height", 600); c.style.setProperty("--gx", 0); const i = new Image(); i.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(c.outerHTML)}`; try { await i.decode(); return i; } catch { return null; } }
/** o: { top, big, small, list: [[big, small]] } → a PNG of 1080 × 1350 */
export async function card(o) {
  await document.fonts.load(`700 60px ${F}`, "A").catch(() => {}); const W = 1080, H = 1350, c = canvas(W, H), g = c.getContext("2d"), lime = css("--lime") || "#dfff4f", ink = css("--on-lime") || "#1b2408"; g.fillStyle = lime; g.fillRect(0, 0, W, H); g.fillStyle = ink; g.textBaseline = "alphabetic";
  g.font = `650 38px ${F}`; g.fillText(o.top, 80, 122); let s = 128; do { g.font = `750 ${s}px ${F}`; s -= 6; } while (s > 54 && (lines(g, o.big, W - 160).length > 3 || lines(g, o.big, W - 160).some((r) => g.measureText(r).width > W - 160))); s += 6; let y = 170 + s * 0.8; for (const r of lines(g, o.big, W - 160).slice(0, 4)) { g.fillText(r, 76, y); y += s * 1.02; }
  if (o.small) { g.font = `500 40px ${F}`; g.globalAlpha = 0.8; for (const r of lines(g, o.small, W - 160).slice(0, 3)) { g.fillText(r, 80, y + 4); y += 54; } g.globalAlpha = 1; } const p = await pip();
  if (o.list?.length) { y = Math.max(y + 40, 560); for (const [a, b] of o.list.slice(0, 4)) { g.fillStyle = "#ffffffb8"; g.beginPath(); g.roundRect(72, y, p ? 580 : W - 144, 122, 34); g.fill(); g.fillStyle = ink; g.font = `750 ${String(a).length > 14 ? 38 : 50}px ${F}`; g.fillText(String(a).slice(0, 26), 104, y + 58); g.font = `500 30px ${F}`; g.globalAlpha = 0.75; g.fillText(b, 104, y + 98); g.globalAlpha = 1; y += 138; } if (p) g.drawImage(p, 650, 800, 420, 394); } else if (p) g.drawImage(p, 250, 700, 580, 544);
  g.font = `650 34px ${F}`; g.fillText("Pip Lab", 80, H - 70); g.font = `500 34px ${F}`; g.textAlign = "right"; g.globalAlpha = 0.75; g.fillText("lab.prabhatdubey.com", W - 80, H - 70); return toBlob(c);
}
