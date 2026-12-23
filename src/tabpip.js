// Pip in the browser tab. Browsers do not play moving icons, so it is drawn again whenever something changes, and only then.
const S = 64, BODY = "M32 11C46 11 56 21 56 34C56 46 48 51.5 32 51.5S8 46 8 34C8 21 18 11 32 11Z";

export function livePip() {
  const link = document.querySelector('link[rel="icon"]');
  if (!link || !matchMedia("(hover: hover)").matches || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const c = document.createElement("canvas"); c.width = c.height = S;
  const g = c.getContext("2d", { willReadFrequently: true }), body = new Path2D(BODY); if (!g) return;
  const skin = g.createLinearGradient(24, 11, 38, 51.5); skin.addColorStop(0.45, "#fff"); skin.addColorStop(0.8, "#d9d0ca"); skin.addColorStop(1, "#8d827c");
  const want = { x: 0, y: 0 }, now = { x: 0, y: 0 };
  let lid = 1, hop = 0, asleep = false, seen = "", timer = 0, blinkAt = 0, blink = 0, quiet = performance.now();

  const draw = () => {
    const key = [now.x.toFixed(1), now.y.toFixed(1), lid, hop, asleep].join(); if (key === seen) return; seen = key;
    g.clearRect(0, 0, S, S); g.fillStyle = "#dfff4f"; g.beginPath(); g.roundRect(0, 0, S, S, 16); g.fill();
    g.fillStyle = "#8fa52c8c"; g.beginPath(); g.ellipse(32, 51, 24 - hop, 3.6, 0, 0, 7); g.fill();
    // a hop goes up; a nap sinks a little
    const up = [0, 5, 8, 4][hop], flat = asleep ? 0.92 : hop === 3 ? 0.95 : 1;
    g.save(); g.translate(32, 51.5 - up); g.scale(2 - flat, flat); g.translate(-32, -51.5); g.fillStyle = skin; g.fill(body);
    for (const x of [23.5, 40.5]) {
      const ex = x + now.x * 7, ey = 31 + now.y * 6;
      if (lid < 0.5) { g.strokeStyle = "#171b12"; g.lineWidth = 2.6; g.lineCap = "round"; g.beginPath(); g.arc(ex, ey - 1, 4.2, 0.35, Math.PI - 0.35); g.stroke(); }
      else { g.fillStyle = "#171b12"; g.beginPath(); g.ellipse(ex, ey, 4.2, 4.8, 0, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(ex - 1.3, ey - 1.8, 1.4, 0, 7); g.fill(); }
    }
    g.restore(); link.type = "image/png"; link.href = c.toDataURL("image/png");
  };
  const step = () => {
    timer = 0; const t = performance.now();
    now.x += (want.x - now.x) * 0.45; now.y += (want.y - now.y) * 0.45;
    if (Math.abs(want.x - now.x) + Math.abs(want.y - now.y) < 0.06) { now.x = want.x; now.y = want.y; }
    if (hop) hop = (hop + 1) % 4;
    if (!asleep && t - quiet > 40000) asleep = true;
    if (t > blinkAt) { if (blinkAt && !asleep) blink = 2; blinkAt = t + 2600 + Math.random() * 3200; }
    lid = asleep || blink > 0 ? 0 : 1; if (blink) blink--;
    draw();
    if (document.hidden || asleep) return; // still until somebody comes back
    const busy = hop || blink || !lid || now.x !== want.x || now.y !== want.y;
    timer = setTimeout(step, busy ? 90 : Math.max(90, Math.min(blinkAt, quiet + 40000) - t + 5));
  };
  const go = () => { clearTimeout(timer); timer = setTimeout(step, 40); };
  const wake = () => { quiet = performance.now(); if (asleep) { asleep = false; hop = 1; go(); } };
  // the tab is above the page, so Pip looks down at the pointer
  const round = (n) => Math.round(n * 5) / 5;
  addEventListener("pointermove", (e) => { wake(); const x = round((e.clientX / innerWidth) * 2 - 1), y = round((e.clientY / innerHeight) * 1.5 - 0.5); if (x === want.x && y === want.y) return; const still = now.x === want.x && now.y === want.y; want.x = x; want.y = y; if (still) go(); }, { passive: true });
  addEventListener("pointerdown", () => { wake(); if (!hop) { hop = 1; go(); } }, { passive: true });
  addEventListener("keydown", wake, { passive: true });
  document.addEventListener("visibilitychange", () => { if (document.hidden) { asleep = true; hop = 0; want.x = now.x = 0; want.y = now.y = 0.2; clearTimeout(timer); step(); } else wake(); });
  step();
}
