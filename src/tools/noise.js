// Calm sounds for studying, worked out here: there is nothing to download.
export const SOUNDS = [["off", "None"], ["rain", "Rain"], ["cafe", "Café"], ["waves", "Waves"], ["deep", "Deep hum"]];
const made = new Map(); let ctx = null, now = null, want = "off", loud = 0;
const sound = (kind) => { if (!made.has(kind)) made.set(kind, new Promise((ok, no) => { const w = new Worker(new URL("./noise.worker.js", import.meta.url), { type: "module" }); w.onmessage = ({ data }) => { w.terminate(); const b = ctx.createBuffer(2, data[0].length, 32000); data.forEach((d, i) => b.copyToChannel(d, i)); ok(b); }; w.onerror = (e) => { w.terminate(); made.delete(kind); no(e); }; w.postMessage(kind); })); return made.get(kind); };
const wake = () => ctx?.resume();
export async function calm(kind, vol) {
  loud = (vol / 100) ** 1.6 * 2; want = kind; if (now && now.kind === kind) { now.g.gain.setTargetAtTime(loud, ctx.currentTime, 0.1); return; }
  stop(); if (kind === "off") return;
  try {
    ctx ??= new AudioContext(); wake(); if (ctx.state === "suspended") addEventListener("pointerdown", wake, { once: true }); const buffer = await sound(kind); if (want !== kind || now) return; // another was chosen meanwhile
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buffer; s.loop = true; g.gain.setValueAtTime(0, ctx.currentTime); g.gain.linearRampToValueAtTime(loud, ctx.currentTime + 1.2); s.connect(g).connect(ctx.destination); s.start(); now = { kind, s, g };
  } catch { /* no sound on this device */ }
}
function stop() { if (!now) return; const { s, g } = now, t = ctx.currentTime; now = null; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.25); s.stop(t + 1.5); }
export function hush() { want = "off"; stop(); }
