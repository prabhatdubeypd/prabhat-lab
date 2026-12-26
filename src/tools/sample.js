// Example files, drawn here on the spot, so a tool can be tried before choosing an own file.
import { canvas, toBlob } from "./use.js";

const NOT = new Set(["passport", "background", "form-kit", "edit-photo-look", "meme"]);
/** Which kind of example fits, or nothing. */
export function kindOf(accept, tool) { if (NOT.has(tool)) return ""; if (/pdf/.test(accept)) return "pdf"; if (/video/.test(accept)) return "video"; if (/audio/.test(accept)) return "sound"; if (/image/.test(accept)) return tool === "signature" ? "sign" : ["scanner", "photo-to-text", "hide"].includes(tool) ? "paper" : "scene"; return ""; }
const LINES = ["Community library", "", "Members can borrow four books for two weeks.", "Return them on time, so that others can read them too.", "", "Open Monday to Saturday, 9 am to 7 pm.", "Phone 98765 43210", "12 Lake Road, Pune"];
function scene(n) { const c = canvas(1600, 1200), g = c.getContext("2d"), sky = g.createLinearGradient(0, 0, 0, 800); const tone = [["#ffd9a0", "#f7a072"], ["#bfe3ff", "#e9f6ff"], ["#2b3a67", "#e58f65"]][n % 3]; sky.addColorStop(0, tone[0]); sky.addColorStop(1, tone[1]); g.fillStyle = sky; g.fillRect(0, 0, 1600, 1200); g.fillStyle = "#fff6d6"; g.beginPath(); g.arc(1130 - n * 260, 330, 110, 0, 7); g.fill(); for (const [y, h, col] of [[640, 210, "#7f9b86"], [760, 160, "#54745f"], [900, 110, "#33513f"]]) { g.fillStyle = col; g.beginPath(); g.moveTo(0, 1200); for (let x = 0; x <= 1600; x += 20) g.lineTo(x, y - Math.sin(x / 190 + y + n) * h * 0.5 - Math.sin(x / 71 + n * 2) * h * 0.18); g.lineTo(1600, 1200); g.fill(); } return c; }
function paper() { const c = canvas(1240, 1600), g = c.getContext("2d"); g.fillStyle = "#6d5a48"; g.fillRect(0, 0, 1240, 1600); g.translate(620, 800); g.rotate(-0.035); g.fillStyle = "#faf8f2"; g.shadowColor = "#0007"; g.shadowBlur = 40; g.fillRect(-500, -690, 1000, 1380); g.shadowBlur = 0; g.fillStyle = "#1c1c1c"; LINES.forEach((t, i) => { g.font = i ? "34px Georgia, serif" : "700 58px Georgia, serif"; g.fillText(t, -420, -540 + i * 92, 840); }); return c; }
function sign() { const c = canvas(1200, 600), g = c.getContext("2d"), l = g.createLinearGradient(0, 0, 1200, 600); l.addColorStop(0, "#f4f1ea"); l.addColorStop(1, "#d2cdc2"); g.fillStyle = l; g.fillRect(0, 0, 1200, 600); g.strokeStyle = "#20304f"; g.lineWidth = 9; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath(); g.moveTo(250, 400); g.bezierCurveTo(330, 120, 420, 120, 400, 380); g.bezierCurveTo(395, 440, 480, 300, 520, 310); g.bezierCurveTo(560, 320, 500, 410, 560, 400); g.bezierCurveTo(640, 380, 640, 250, 700, 300); g.bezierCurveTo(740, 340, 690, 420, 780, 390); g.bezierCurveTo(850, 360, 880, 300, 960, 330); g.moveTo(230, 450); g.quadraticCurveTo(600, 480, 990, 430); g.stroke(); return c; }
/** A few seconds of a small tune, or a voice-like line with pauses. */
function tune(secs) { const R = 48000, b = new AudioBuffer({ length: secs * R, numberOfChannels: 2, sampleRate: R }), N = [261.6, 329.6, 392, 523.3, 440, 392, 329.6, 293.7]; for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) { const t = i / R, k = Math.floor(t * 2), u = t * 2 - k, f = N[k % 8], e = Math.exp(-3.2 * u) * Math.min(1, u * 60), q = (t * 2) % 1, beat = Math.sin(2 * Math.PI * 62 * q * Math.exp(-q * 5)) * Math.exp(-q * 14); d[i] = 0.24 * e * (Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(4 * Math.PI * f * t + c)) + 0.32 * beat; } } return b; }
const STILL = { signal: new AbortController().signal, step: async () => {} };
async function film() {
  const { drawn } = await import("./video.js"), W = 960, H = 540, r = await drawn({ w: W, h: H, secs: 6, fps: 25, bitrate: 2.5e6, sound: tune(6), draw: (g, t) => {
    const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, "#ffd9a0"); s.addColorStop(1, "#f7a072"); g.fillStyle = s; g.fillRect(0, 0, W, H); g.fillStyle = "#fff6d6"; g.beginPath(); g.arc(200 + t * 70, 170 - Math.sin((t / 6) * Math.PI) * 60, 52, 0, 7); g.fill();
    [["#7f9b86", 330, 24], ["#54745f", 390, 48], ["#33513f", 455, 86]].forEach(([c, y, v]) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 12) g.lineTo(x, y - Math.sin((x + t * v) / 120 + y) * 34 - Math.sin((x + t * v) / 47) * 9); g.lineTo(W, H); g.fill(); });
    const x = 130 + ((t * 120) % 760), hop = Math.abs(Math.sin(t * 5)) * 46; g.fillStyle = "#ddff3a"; g.beginPath(); g.ellipse(x, 452 - hop, 40, 36, 0, 0, 7); g.fill(); g.fillStyle = "#1b2408"; for (const k of [2, 24]) { g.beginPath(); g.ellipse(x + k, 446 - hop, 4.5, 7, 0, 0, 7); g.fill(); }
  } }, STILL); return new File([r.blob], `Example.${r.ext}`, { type: r.blob.type });
}
export async function example(kind, many) {
  if (kind === "video") return [await film()];
  if (kind === "sound") { const { writeSound } = await import("./sound.js"); return [new File([await writeSound(tune(8), "wav", 0, STILL)], "Example.wav", { type: "audio/wav" })]; }
  if (kind === "pdf") {
    const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib"), one = async (title, n) => { const d = await PDFDocument.create(), a = await d.embedFont(StandardFonts.HelveticaBold), b = await d.embedFont(StandardFonts.Helvetica); for (let i = 1; i <= n; i++) { const p = d.addPage([595, 842]); p.drawText(i === 1 ? title : `Page ${i}`, { x: 60, y: 750, size: 26, font: a }); LINES.slice(2).forEach((t, k) => p.drawText(t, { x: 60, y: 700 - k * 26, size: 13, font: b, color: rgb(0.15, 0.15, 0.15) })); } return new File([await d.save()], `${title}.pdf`, { type: "application/pdf" }); };
    return many ? [await one("Example one", 2), await one("Example two", 1)] : [await one("Example", 3)];
  }
  const made = kind === "sign" ? [sign()] : kind === "paper" ? [paper()] : (many ? [0, 1, 2] : [0]).map(scene);
  return Promise.all(made.map(async (c, i) => new File([await toBlob(c, "image/jpeg", 0.92)], `Example${made.length > 1 ? ` ${i + 1}` : ""}.jpg`, { type: "image/jpeg" })));
}
