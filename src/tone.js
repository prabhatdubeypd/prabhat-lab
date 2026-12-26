import { useSyncExternalStore } from "react";
/** The color of Pip Lab. Text on it stays dark, so it can be read in each. */
export const TONES = [["lime", "Lime", "#dfff4f"], ["ocean", "Ocean", "#8fdcff"], ["rose", "Rose", "#ffb8d2"], ["sun", "Sun", "#ffd75e"], ["lilac", "Lilac", "#d3c1ff"], ["mint", "Mint", "#8ff0c0"]];
const subs = new Set(), get = () => { try { return localStorage.getItem("lab_tone") || "lime"; } catch { return "lime"; } };
/** Secret looks for the whole app. from: how many files somebody has made when it opens. */
export const SKINS = [["", "Normal", 0], ["notebook", "Notebook", 10], ["retro", "Retro", 25], ["arcade", "Arcade", 50]];
const look = (k) => { try { return localStorage.getItem(k) || ""; } catch { return ""; } }, save = (k, v) => { try { localStorage.setItem(k, v); } catch { /* for this visit only */ } }, root = document.documentElement;
let skin = look("lab_skin"); if (skin) root.dataset.skin = skin;
export const setSkin = (v) => { skin = v; save("lab_skin", v); if (v) root.dataset.skin = v; else delete root.dataset.skin; subs.forEach((f) => f()); };
export const useSkin = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => skin);
const hsl = (h, s, l) => `hsl(${Math.round(h)} ${Math.round(s)}% ${Math.round(l)}%)`, OWN = ["--lime", "--lime-2", "--lime-3", "--moss", "--olive", "--on-lime", "--desk"];
/** A color of one’s own: only the kind of color is taken, the lightness stays readable. */
function own() { const v = look("lab_own").split(",").map(Number); OWN.forEach((k) => root.style.removeProperty(k)); if (now !== "own" || v.length !== 2) return; const [h, s] = v, dark = root.dataset.dark === "1", l = [hsl(h, s, 76), hsl(h, s, 81), hsl(h, s, 89), hsl(h, s, 65), dark ? hsl(h, s, 78) : hsl(h, Math.min(70, s), 26), hsl(h, 60, 10), dark ? "" : hsl(h, Math.min(20, s * 0.3), 74)]; OWN.forEach((k, i) => l[i] && root.style.setProperty(k, l[i])); }
new MutationObserver(() => own()).observe(root, { attributes: true, attributeFilter: ["data-dark"] });
/** The strongest color of a photo becomes the color of the app. */
export async function toneFrom(file) {
  const b = await createImageBitmap(file), c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"); g.drawImage(b, 0, 0, 64, 64); b.close(); const d = g.getImageData(0, 0, 64, 64).data, bins = Array.from({ length: 24 }, () => [0, 0, 0, 0]);
  for (let i = 0; i < d.length; i += 4) { const [r, gr, bl] = [d[i] / 255, d[i + 1] / 255, d[i + 2] / 255], hi = Math.max(r, gr, bl), lo = Math.min(r, gr, bl), k = hi - lo; if (k < 0.12 || hi < 0.15) continue; const h = 60 * (hi === r ? ((gr - bl) / k + 6) % 6 : hi === gr ? (bl - r) / k + 2 : (r - gr) / k + 4), s = k / (1 - Math.abs(hi + lo - 1) + 1e-6), x = bins[Math.floor(h / 15) % 24]; x[0] += k; x[1] += h * k; x[2] += Math.min(1, s) * k; }
  const top = bins.sort((a, b) => b[0] - a[0])[0]; if (!top[0]) throw new Error("This photo has no strong color. Try one with more color in it."); save("lab_own", `${Math.round(top[1] / top[0])},${Math.round(Math.min(92, Math.max(45, (top[2] / top[0]) * 100)))}`); setTone("own");
}
let now = get(); const show = () => { if (now === "lime") delete document.documentElement.dataset.tone; else document.documentElement.dataset.tone = now; own(); }; show();
export const setTone = (v) => { now = v; try { localStorage.setItem("lab_tone", v); } catch { /* for this visit only */ } show(); subs.forEach((f) => f()); };
export const useTone = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => now);
