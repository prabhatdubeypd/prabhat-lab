// Works out one calm sound, away from the page so that nothing freezes.
const R = 32000, S = 18, N = R * S, X = R * 2, rnd = () => Math.random() * 2 - 1;
function pink() { const o = new Float32Array(N + X); let a = 0, b = 0, c = 0; for (let i = 0; i < o.length; i++) { const w = rnd(); a = 0.99765 * a + w * 0.099; b = 0.963 * b + w * 0.2965; c = 0.57 * c + w * 1.0527; o[i] = (a + b + c + w * 0.1848) * 0.16; } return o; }
function brown() { const o = new Float32Array(N + X); let a = 0; for (let i = 0; i < o.length; i++) { a = 0.996 * a + rnd() * 0.05; o[i] = a * 1.5; } return o; }
/** A short sound added at a place. f(seconds) → loudness */
const drop = (o, at, secs, f) => { const n = Math.min(o.length - at, Math.floor(secs * R)); for (let i = 0; i < n; i++) o[at + i] += f(i / R); };
const swell = (t, ...l) => l.reduce((s, [per, ph]) => s + Math.sin((2 * Math.PI * t) / per + ph), 0) / l.length;
const MAKE = {
  deep: () => [brown(), brown()],
  waves: () => { const env = (t) => 0.16 + 0.84 * Math.max(0, swell(t, [9, 0], [6, 1.3])) ** 1.6; return [0, 1].map((c) => { const o = pink(), b = brown(); for (let i = 0; i < o.length; i++) { const e = env((i / R) % S + c * 0.25); o[i] = o[i] * e * 0.9 + b[i] * 0.45 * (0.4 + e); } return o; }); },
  rain: () => [0, 1].map(() => { const o = pink(), b = brown(); let p = 0; for (let i = 0; i < o.length; i++) { const hi = o[i] - p; p += hi * 0.12; o[i] = hi * 0.75 * (1 + 0.12 * swell(i / R, [9, 1], [4.5, 2])) + b[i] * 0.22; } for (let k = 0; k < S * 34; k++) { const f = 900 + Math.random() * 3800, g = 0.02 + Math.random() ** 3 * 0.12, d = 90 + Math.random() * 160; drop(o, Math.floor(Math.random() * (o.length - 3000)), 0.05, (t) => Math.sin(2 * Math.PI * f * (1 + t * 3) * t) * Math.exp(-t * d) * g); } return o; }),
  // many people talking at once: each has a voice, vowels that change, and pauses. No real words.
  cafe: () => {
    const L = brown(), Q = brown(); for (let i = 0; i < L.length; i++) { L[i] *= 0.3; Q[i] *= 0.3; }
    const vowels = [[730, 1090], [530, 1840], [390, 1990], [570, 840], [440, 1020], [660, 1720]];
    for (let v = 0; v < 11; v++) {
      const base = v % 2 ? 175 + Math.random() * 55 : 95 + Math.random() * 40, pan = Math.random(), far = 0.35 + Math.random() * 0.65, s = [0, 0, 0, 0]; let ph = 0, left = 0, len = 1, on = false, f = base, c = [0, 0, 0, 0];
      for (let i = 0; i < L.length; i++) {
        if (left-- <= 0) { on = Math.random() < (on ? 0.86 : 0.5); len = left = Math.floor(R * (on ? 0.11 + Math.random() * 0.16 : 0.2 + Math.random() * 0.8)); f = base * (0.88 + Math.random() * 0.3); c = vowels[Math.floor(Math.random() * 6)].flatMap((q) => { const r = Math.exp((-Math.PI * 110) / R); return [2 * r * Math.cos((2 * Math.PI * q) / R), -r * r]; }); }
        ph += f / R; if (ph > 1) ph -= 1; const e = on ? Math.sin(Math.PI * (1 - left / len)) : 0, x = ((ph * 2 - 1) * 0.8 + rnd() * 0.2) * e * 0.02, a = x + c[0] * s[0] + c[1] * s[1], b = x + c[2] * s[2] + c[3] * s[3]; s[1] = s[0]; s[0] = a; s[3] = s[2]; s[2] = b; const y = (a + b * 0.6) * far * 0.16; L[i] += y * (1 - pan * 0.7); Q[i] += y * (0.3 + pan * 0.7);
      }
    }
    for (let k = 0; k < S * 0.9; k++) { const at = Math.floor(Math.random() * (N - R)), f = 2300 + Math.random() * 2600, g = 0.012 + Math.random() * 0.03, p = Math.random(); [L, Q].forEach((o, i) => drop(o, at, 0.35, (t) => (Math.sin(2 * Math.PI * f * t) + 0.5 * Math.sin(2 * Math.PI * f * 2.63 * t)) * Math.exp(-t * 22) * g * (i ? p : 1 - p))); }
    return [L, Q];
  },
};
onmessage = ({ data: kind }) => {
  const two = MAKE[kind](); let sum = 0; for (const o of two) for (let i = 0; i < N; i += 7) sum += o[i] * o[i]; const k = 0.11 / Math.sqrt(sum / ((N / 7) * 2)); // the same loudness for all
  const out = two.map((o) => { const d = new Float32Array(N); for (let i = 0; i < N; i++) { const x = i < X ? o[i] * Math.sqrt(i / X) + o[N + i] * Math.sqrt(1 - i / X) : o[i]; d[i] = Math.max(-1, Math.min(1, x * k)); } return d; }); postMessage(out, out.map((d) => d.buffer));
};
