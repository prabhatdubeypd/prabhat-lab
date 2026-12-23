// Puts the camera in a circle on the screen recording. It runs here because pages in the background are slowed down, and workers are not.
self.onmessage = async ({ data: { screen, cam, out, part, where } }) => {
  let a = null, b = null, over = false; const w = out.getWriter(), c = new OffscreenCanvas(2, 2), g = c.getContext("2d"), t0 = performance.now();
  const pull = async (s, set) => { const r = s.getReader(); for (;;) { const { done, value } = await r.read(); if (done) return; set(value); } };
  const tick = setInterval(async () => {
    if (!a || over || w.desiredSize <= 0) return; const W = a.displayWidth & ~1, H = a.displayHeight & ~1; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } g.drawImage(a, 0, 0, W, H);
    if (b) { const d = Math.min(W, H) * part, m = d * 0.14, x = where[1] === "l" ? m : W - d - m, y = where[0] === "t" ? m : H - d - m, bw = b.displayWidth, bh = b.displayHeight, s = Math.min(bw, bh); g.save(); g.beginPath(); g.arc(x + d / 2, y + d / 2, d / 2, 0, 7); g.clip(); g.translate(x + d, y); g.scale(-1, 1); g.drawImage(b, (bw - s) / 2, (bh - s) / 2, s, s, 0, 0, d, d); g.restore(); g.strokeStyle = "#dfff4f"; g.lineWidth = d * 0.025; g.beginPath(); g.arc(x + d / 2, y + d / 2, d / 2, 0, 7); g.stroke(); }
    try { await w.write(new VideoFrame(c, { timestamp: Math.round((performance.now() - t0) * 1000) })); } catch { over = true; }
  }, 1000 / 30);
  pull(cam, (f) => { b?.close(); b = f; }).catch(() => {}); await pull(screen, (f) => { a?.close(); a = f; }).catch(() => {});
  over = true; clearInterval(tick); a?.close(); b?.close(); w.close().catch(() => {});
};
