// The rolling words as a small silent video. iPhones let only a video stay above other apps, and it goes on when this page sleeps.
import { BufferTarget, CanvasSource, Mp4OutputFormat, Output, WebMOutputFormat, canEncodeVideo } from "mediabunny";
import { lines } from "./use.js";

const W = 640, H = 360, FPS = 24, MARK = 0.36;
/** list: lines with { text, cue, secs } → Blob */
export async function wordsFilm(list, o, { step, signal }) {
  const c = new OffscreenCanvas(W, H), g = c.getContext("2d"), size = Math.max(26, Math.min(64, o.size * 1.25)), gap = size * 1.25, font = `700 ${size}px "Inter Variable", Inter, "Noto Sans Devanagari", sans-serif`; g.font = font;
  let y = 0; const rows = list.map((x) => { const l = lines(g, x.cue ? `[${x.text}]` : x.text, W - 56), r = { ...x, l, y, h: l.length * gap + size * 0.4 }; y += r.h; return r; });
  const ink = o.color === "#111111" ? "#ffffff" : o.color, all = 2 + rows.reduce((a, x) => a + x.secs, 0) + 1.5, n = Math.ceil(all * FPS), bitrate = 7e5, mp4 = await canEncodeVideo("avc", { width: W, height: H, bitrate });
  if (!mp4 && !(await canEncodeVideo("vp9", { width: W, height: H, bitrate }))) throw new Error("This browser cannot make the small window. Update it, or use “Open the camera” here.");
  const out = new Output({ format: mp4 ? new Mp4OutputFormat({ fastStart: "in-memory" }) : new WebMOutputFormat(), target: new BufferTarget() }), src = new CanvasSource(c, { codec: mp4 ? "avc" : "vp9", bitrate }); out.addVideoTrack(src, { frameRate: FPS }); await out.start();
  let i = 0, from = 2;
  for (let f = 0; f < n; f++) {
    if (signal.aborted) { await out.cancel(); throw new Error("stopped"); }
    const t = f / FPS; while (i < rows.length - 1 && t >= from + rows[i].secs) { from += rows[i].secs; i++; }
    const r = rows[i], p = Math.max(0, Math.min(1, (t - from) / r.secs)), up = H * MARK - (r.y + r.h * p); g.fillStyle = "#000"; g.fillRect(0, 0, W, H); g.font = font; g.textBaseline = "top";
    for (const x of rows) { if (x.y + x.h + up < 0 || x.y + up > H) continue; g.globalAlpha = x === r ? 1 : 0.6; g.fillStyle = x.cue ? "#dfff4f" : ink; x.l.forEach((s, k) => g.fillText(s, 28, x.y + up + k * gap)); } g.globalAlpha = 1;
    await src.add(t, 1 / FPS); if (f % 48 === 0) await step(f / n, "Making the small window…");
  }
  await out.finalize(); return new Blob([out.target.buffer], { type: mp4 ? "video/mp4" : "video/webm" });
}
