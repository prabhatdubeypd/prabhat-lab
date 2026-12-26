// Makes a video fit in a size.
import { convert } from "./video.js";

export const even = (n) => Math.max(2, Math.round(n / 2) * 2);
/** How many pixels and bits fit in a size. Fewer pixels look better than many starved ones. */
export function plan(m, mb) {
  const want = Number(mb) * 1e6, rate = (want * 0.93 * 8) / m.dur, sound = m.audio ? Math.min(128e3, Math.max(32e3, rate * 0.15)) : 0, pic = rate - sound, side = [1920, 1280, 960, 640, 480].find((s) => { const k = Math.min(1, s / Math.max(m.w, m.h)); return pic / (m.w * k * m.h * k * 30) > 0.045; }) || 360, k = Math.min(1, side / Math.max(m.w, m.h)); return { want, sound, pic, w: even(m.w * k), h: even(m.h * k), small: m.file.size <= want, bad: pic < 90e3 };
}
export const lighter = (m, p, bits, t, note, trim) => convert(m, { video: { width: p.w, height: p.h, fit: "fill", bitrate: Math.round(bits), forceTranscode: true, codec: "avc" }, ...(m.audio && { audio: { bitrate: Math.round(p.sound), forceTranscode: true } }), ...(trim && { trim }), note }, t);
export async function press(m, mb, t, note = "Compressing.") { const p = plan(m, mb); let bits = p.pic, r; for (let i = 0; i < 2; i++) { r = await lighter(m, p, bits, t, i ? "Making it a little smaller." : note); if (r.blob.size <= p.want) break; bits *= (p.want / r.blob.size) * 0.92; } return { ...r, over: r.blob.size > p.want }; }
