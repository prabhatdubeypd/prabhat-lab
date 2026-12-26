// Maths worked out line by line, with exact fractions: sums, equations with one letter, two equations, and tidying up letters.
const big = (n) => BigInt(n), abs = (a) => (a < 0n ? -a : a), gcd = (a, b) => { a = abs(a); b = abs(b); while (b) [a, b] = [b, a % b]; return a || 1n; };
const F = (n, d = 1n) => { if (d === 0n) throw new Error("This divides by zero, and that has no answer."); if (d < 0n) { n = -n; d = -d; } const g = gcd(n, d); return { n: n / g, d: d / g }; };
const add = (a, b) => F(a.n * b.d + b.n * a.d, a.d * b.d), neg = (a) => ({ n: -a.n, d: a.d }), sub = (a, b) => add(a, neg(b)), mul = (a, b) => F(a.n * b.n, a.d * b.d), div = (a, b) => F(a.n * b.d, a.d * b.n), one = F(1n), zero = F(0n), is0 = (a) => a.n === 0n, same = (a, b) => a.n === b.n && a.d === b.d, num = (a) => Number(a.n) / Number(a.d);
const powF = (a, k) => { let r = one; for (let i = 0; i < Math.abs(k); i++) r = mul(r, a); return k < 0 ? div(one, r) : r; };
const isqrt = (n) => { if (n < 2n) return n; let x = big(Math.floor(Math.sqrt(Number(n)))); while (x * x > n) x--; while ((x + 1n) * (x + 1n) <= n) x++; return x; };
const rootOf = (a) => { if (a.n < 0n) return null; const p = isqrt(a.n), q = isqrt(a.d); return p * p === a.n && q * q === a.d ? F(p, q) : null; };
let dec = false; // the person typed decimals, so decimals come back when they are exact
const sign = (s) => s.replace("-", "−"), short = (x) => sign(String(Number(x.toPrecision(8))));
export const say = (a) => { if (a.d === 1n) return sign(String(a.n)); if (dec) { let d = a.d; while (d % 2n === 0n) d /= 2n; while (d % 5n === 0n) d /= 5n; if (d === 1n && a.d < 1000000n) return short(num(a)); } return sign(`${a.n}/${a.d}`); };
const about = (a) => (a.d === 1n || !say(a).includes("/") ? "" : ` (${Number(num(a).toPrecision(8)) === num(a) ? "" : "about "}${short(num(a))})`);

/* ---- reading ---- */
const UP = { "⁰": 0, "¹": 1, "²": 2, "³": 3, "⁴": 4, "⁵": 5, "⁶": 6, "⁷": 7, "⁸": 8, "⁹": 9 };
function cut(t) {
  const out = [], s = t.replace(/[−–—]/g, "-").replace(/[×·⋅∙]/g, "*").replace(/÷/g, "/").replace(/\*\*/g, "^").replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (m) => `^${[...m].map((c) => UP[c]).join("")}`).replace(/(\d),(?=\d{2,3}\b)/g, "$1").replace(/\bof\b/gi, "*").replace(/\bsqrt\b|√/gi, "√").replace(/(\d)\s*x\s*(?=\d)/gi, "$1*"); let i = 0;
  while (i < s.length) { const r = s.slice(i), n = /^(\d+\.?\d*|\.\d+)/.exec(r); if (/^\s/.test(r)) { i++; continue; } if (n) { const [a, b = ""] = n[0].split("."); if (b) dec = true; out.push({ k: "n", v: F(big((a || "0") + b), 10n ** big(b.length)) }); i += n[0].length; continue; } if (/^[a-z]/i.test(r)) { if (/^[a-z]{3,}/i.test(r)) throw new Error(`“${/^[a-z]+/i.exec(r)[0]}” is a word. Write only numbers, letters like x, and signs.`); out.push({ k: "x", v: r[0] }); i++; continue; } if ("+-*/^()%√".includes(r[0])) { out.push({ k: r[0] }); i++; continue; } if (r[0] === "[" || r[0] === "{") { out.push({ k: "(" }); i++; continue; } if (r[0] === "]" || r[0] === "}") { out.push({ k: ")" }); i++; continue; } throw new Error(`“${r[0]}” is not understood here.`); }
  return out;
}
function tree(text) {
  const l = cut(text); let i = 0; if (!l.length) throw new Error("One side is empty."); const at = (k) => l[i]?.k === k, eat = (k) => at(k) && !!++i;
  const sum = () => { let a = term(); for (;;) { if (eat("+")) a = { t: "+", a, b: term() }; else if (eat("-")) a = { t: "-", a, b: term() }; else return a; } };
  const term = () => { let a = minus(); for (;;) { if (eat("*")) a = { t: "*", a, b: minus() }; else if (eat("/")) a = { t: "/", a, b: minus() }; else if (at("(") || at("x") || at("√") || at("n")) { if (at("n")) throw new Error("A sign is missing between two numbers."); a = { t: "*", a, b: power(), near: true }; } else return a; } };
  const minus = () => { if (eat("-")) return { t: "neg", a: minus() }; if (eat("+")) return minus(); return power(); };
  const power = () => { let a = atom(); while (eat("%")) a = { t: "%", a }; if (eat("^")) return { t: "^", a, b: minus() }; return a; };
  const atom = () => { const t = l[i++]; if (!t) throw new Error("The end is missing."); if (t.k === "n") return { t: "n", v: t.v }; if (t.k === "x") return { t: "x", v: t.v }; if (t.k === "(") { const a = sum(); if (!eat(")") && i < l.length) throw new Error("A bracket is missing."); return a; } if (t.k === "√") return { t: "√", a: power() }; throw new Error(`“${t.k === "*" ? "×" : t.k}” is in the wrong place.`); };
  const a = sum(); if (i < l.length) throw new Error(l[i].k === ")" ? "There is one bracket too many." : "This is not understood."); return a;
}
const RANK = { "+": 1, "-": 1, "*": 2, "/": 2, neg: 2.5, "^": 3, "%": 4, "√": 4, n: 5, x: 5 }, OP = { "+": " + ", "-": " − ", "*": " × ", "/": " ÷ " };
const rank = (a) => (a.t === "n" && a.v.d !== 1n && say(a.v).includes("/") ? 2 : a.t === "n" && a.v.n < 0n ? 2.5 : RANK[a.t]);
const put = (a, r, tie) => { const s = write(a); return rank(a) < r || (tie && rank(a) === r) || (r > 1 && a.t === "n" && a.v.n < 0n) ? `(${s})` : s; };
function write(a) { if (a.t === "n") return say(a.v); if (a.t === "x") return a.v; if (a.t === "neg") return `−${put(a.a, 2.5)}`; if (a.t === "%") return `${put(a.a, 4)}%`; if (a.t === "√") return `√${a.a.t === "n" && a.a.v.n >= 0n && a.a.v.d === 1n ? "" : "("}${write(a.a)}${a.a.t === "n" && a.a.v.n >= 0n && a.a.v.d === 1n ? "" : ")"}`; if (a.t === "^") return `${put(a.a, 3, true)}${up(a.b)}`; if (a.near) { const l = put(a.a, 2), r = put(a.b, 2, true); return `${l}${r}`; } const r = RANK[a.t]; return `${put(a.a, r)}${OP[a.t]}${a.b.t === "n" && a.b.v.n < 0n ? `(${write(a.b)})` : put(a.b, r, a.t !== "+")}`; }
const TOP = "⁰¹²³⁴⁵⁶⁷⁸⁹", up = (b) => (b.t === "n" && b.v.d === 1n && b.v.n >= 0n ? [...String(b.v.n)].map((c) => TOP[c]).join("") : `^(${write(b)})`);

/* ---- a sum of numbers, one thing at a time ---- */
const WHY = { "+": "Add", "-": "Take away", "*": "Multiply", "/": "Divide", "^": "Power", "√": "Square root", "%": "Percent means out of 100" };
const fold = (a) => { if (a.t === "neg" && a.a.t === "n") return { t: "n", v: neg(a.a.v) }; const c = { ...a }; if (a.a) c.a = fold(a.a); if (a.b) c.b = fold(a.b); if (c.t === "/" && c.a.t === "n" && c.b.t === "n" && c.a.v.d === 1n && c.b.v.d === 1n && c.b.v.n > 1n && gcd(c.a.v.n, c.b.v.n) === 1n && !dec) return { t: "n", v: div(c.a.v, c.b.v) }; return c.t === "neg" && c.a.t === "n" ? { t: "n", v: neg(c.a.v) } : c; };
function step(a) { // → [new tree, why, "3 × 4 = 12"]
  if (a.t === "n") return null; for (const k of ["a", "b"]) if (a[k] && a[k].t !== "n") { const s = step(a[k]); return [{ ...a, [k]: s[0] }, s[1], s[2]]; }
  const x = a.a.v, y = a.b?.v; let v; if (a.t === "neg") v = neg(x); else if (a.t === "+") v = add(x, y); else if (a.t === "-") v = sub(x, y); else if (a.t === "*") v = mul(x, y); else if (a.t === "/") v = div(x, y); else if (a.t === "%") v = div(x, F(100n)); else if (a.t === "^") { if (y.d !== 1n || abs(y.n) > 60n) throw new Error("Only whole powers up to 60 can be shown in steps. The Calculate tab does the rest."); v = powF(x, Number(y.n)); } else { v = rootOf(x); if (!v) throw new Error(`√${say(x)} does not come out even. It is about ${x.n < 0n ? "not a real number" : short(Math.sqrt(num(x)))}. The Calculate tab does these.`); }
  return [{ t: "n", v }, a.t === "+" && y.n < 0n ? "Adding a minus is taking away" : a.t === "-" && y.n < 0n ? "Taking away a minus is adding" : WHY[a.t] || "Turn the sign", `${write(a)} = ${say(v)}`];
}
function sums(text) {
  let a = fold(tree(text)); const out = [{ line: write(a), why: "The sum" }]; for (let i = 0; a.t !== "n"; i++) { if (i > 60) throw new Error("This sum is too long for steps."); const s = step(a); a = fold(s[0]); out.push({ line: write(a), why: `${s[1]}: ${s[2]}` }); }
  return { kind: "Sum", steps: out, answer: `${say(a.v)}${about(a.v)}` };
}

/* ---- letters ---- */
const key = (m) => Object.keys(m).sort().filter((k) => m[k]).map((k) => `${k}:${m[k]}`).join(","), back = (k) => Object.fromEntries(k ? k.split(",").map((x) => { const [a, b] = x.split(":"); return [a, Number(b)]; }) : []);
const P = (o = {}) => { const r = {}; for (const [k, v] of Object.entries(o)) if (!is0(v)) r[k] = v; return r; }, pAdd = (a, b, s = one) => { const r = { ...a }; for (const [k, v] of Object.entries(b)) r[k] = add(r[k] || zero, mul(v, s)); return P(r); }, pScale = (a, s) => P(Object.fromEntries(Object.entries(a).map(([k, v]) => [k, mul(v, s)])));
const pMul = (a, b) => { const r = {}; for (const [i, x] of Object.entries(a)) for (const [j, y] of Object.entries(b)) { const m = back(i); for (const [k, n] of Object.entries(back(j))) m[k] = (m[k] || 0) + n; const q = key(m); r[q] = add(r[q] || zero, mul(x, y)); } return P(r); };
const deg = (k) => Object.values(back(k)).reduce((a, b) => a + b, 0), MINUS = F(-1n);
function poly(a) {
  if (a.t === "n") return P({ "": a.v }); if (a.t === "x") return { [`${a.v}:1`]: one }; if (a.t === "neg") return pScale(poly(a.a), MINUS); if (a.t === "%") return pScale(poly(a.a), F(1n, 100n)); const x = poly(a.a);
  if (a.t === "√") { const v = Object.keys(x).some(Boolean) ? null : rootOf(x[""] || zero); if (!v) throw new Error("Roots with letters are not done in steps yet."); return P({ "": v }); }
  const y = poly(a.b), flat = !Object.keys(y).some(Boolean), c = y[""] || zero; if (a.t === "+") return pAdd(x, y); if (a.t === "-") return pAdd(x, y, MINUS); if (a.t === "*") return pMul(x, y);
  if (a.t === "/") { if (!flat) throw new Error("A letter under the line is not done in steps yet. Multiply both sides by it first."); return pScale(x, div(one, c)); }
  if (!flat || c.d !== 1n || c.n < 0n || c.n > 8n) throw new Error("Only whole powers up to 8 work with letters."); let r = P({ "": one }); for (let i = 0n; i < c.n; i++) r = pMul(r, x); return r;
}
const long = (k) => Object.entries(back(k)).map(([l, n]) => l.repeat(n)).join("");
const part = (k, v, first) => { const m = back(k), t = Object.keys(m).map((l) => `${l}${m[l] > 1 ? up({ t: "n", v: F(big(m[l])) }) : ""}`).join(""), a = { n: abs(v.n), d: v.d }, s = say(a), c = t && same(a, one) ? "" : t && s.includes("/") ? `(${s})` : s; return `${first ? (v.n < 0n ? "−" : "") : v.n < 0n ? " − " : " + "}${c}${t}`; };
const order = (p) => Object.entries(p).sort(([a], [b]) => deg(b) - deg(a) || (long(a) < long(b) ? -1 : 1)), text = (p) => order(p).map(([k, v], i) => part(k, v, !i)).join("") || "0";
const lcm = (l) => l.reduce((a, b) => (a / gcd(a, b)) * b, 1n), put2 = (p, x, v) => Object.entries(p).reduce((a, [k, c]) => add(a, mul(c, powF(v, back(k)[x] || 0))), zero);

/** a·x² + b·x + c as (x + p)(x + q) work, or null */
function quad(a, b, c, x, out) {
  const m = lcm([a.d, b.d, c.d]), g = [a, b, c].map((v) => (v.n * m) / v.d), all = g.reduce((p, q) => gcd(p, q), 0n) * (g[0] < 0n ? -1n : 1n), [A, B, C] = g.map((v) => v / all), D = B * B - 4n * A * C, p2 = (i, j, k) => text(P({ [`${x}:2`]: F(i), [`${x}:1`]: F(j), "": F(k) }));
  if (m !== 1n || all !== 1n) out.push({ line: `${p2(A, B, C)} = 0`, why: `${m !== 1n ? "Lose the fractions" : "Make the numbers small"}: ${m !== 1n ? `multiply by ${m}` : ""}${m !== 1n && all !== 1n ? ", then " : ""}${all !== 1n ? `divide by ${sign(String(all))}` : ""}` });
  const r = D >= 0n ? isqrt(D) : -1n, whole = r * r === D && D >= 0n, X = F(-B, 2n * A);
  if (whole) { const r1 = F(-B + r, 2n * A), r2 = F(-B - r, 2n * A), br = (q) => `(${text(P({ [`${x}:1`]: F(q.d), "": F(-q.n) }))})`; if (B && C) out.push({ line: `${sign(String((B + r) / 2n * 1n))}, ${sign(String((B - r) / 2n * 1n))}`, why: `Find two numbers that add up to ${sign(String(B))} and multiply to ${sign(String(A * C))}` });
    out.push({ line: `${same(r1, r2) ? `${br(r1)}²` : is0(r2) ? `${x}${br(r1)}` : is0(r1) ? `${x}${br(r2)}` : `${br(r1)}${br(r2)}`} = 0`, why: "Write it as two brackets" }); out.push({ line: same(r1, r2) ? `${x} = ${say(r1)}` : `${x} = ${say(r1)}  or  ${x} = ${say(r2)}`, why: "One bracket must be zero" }); return { roots: same(r1, r2) ? [r1] : [r1, r2] }; }
  out.push({ line: `${x} = (−b ± √(b² − 4ac)) ÷ 2a`, why: `Two whole numbers do not fit, so use the formula, with a = ${A}, b = ${sign(String(B))}, c = ${sign(String(C))}` }); out.push({ line: `b² − 4ac = ${sign(String(D))}`, why: `${B < 0n ? `(${sign(String(B))})` : B}² − 4 × ${A} × ${C < 0n ? `(${sign(String(C))})` : C}` });
  if (D < 0n) return { none: "No real answer. The part under the root is below zero." };
  let o = 1n, rest = D; for (let k = 2n; k * k <= rest && k < 2000n; k++) while (rest % (k * k) === 0n) { rest /= k * k; o *= k; } const q = F(o, 2n * A), half = X; if (o > 1n) out.push({ line: `√${D} = ${o}√${rest}`, why: "Take the square part out of the root" }); const tail = `${q.n === 1n ? "" : q.n}√${rest}${q.d === 1n ? "" : `/${q.d}`}`, line = `${x} = ${is0(half) ? "±" : `${say(half)} ± `}${tail}`; out.push({ line, why: "Put the numbers in" });
  const s = Number(o) * Math.sqrt(Number(rest)) / Number(2n * A), h = num(half); return { text: `${line}, which is about ${short(h + s)} and ${short(h - s)}` };
}
function equation(l, r, x) {
  const A = tree(l), B = tree(r); let a = poly(A), b = poly(B); const out = [{ line: `${write(fold(A))} = ${write(fold(B))}`, why: "The equation" }], eq = () => `${text(a)} = ${text(b)}`; const was = { a, b }, push = (why) => { const line = eq(); if (out.at(-1).line !== line) out.push({ line, why }); };
  push("Open the brackets and join what is alike"); const X = `${x}:1`, d = Math.max(...Object.keys({ ...pAdd(a, b, MINUS) }).map(deg), 0);
  const check = (v) => out.push({ line: `${say(put2(was.a, x, v))} = ${say(put2(was.b, x, v))}`, why: `Check: put ${x} = ${say(v)} into the first line. Both sides must be the same`, ok: true });
  if (d === 0) { const yes = !Object.keys(pAdd(a, b, MINUS)).length; return { kind: "Equation", steps: out, answer: yes ? `Every number works for ${x}. Both sides are always the same.` : `No answer. The ${x} goes away and ${text(pAdd(a, b, MINUS))} is not 0.` }; }
  if (d === 1) {
    const m = lcm([...Object.values(a), ...Object.values(b)].map((v) => v.d)); if (m > 1n && !dec) { a = pScale(a, F(m)); b = pScale(b, F(m)); push(`Multiply both sides by ${m} to lose the fractions`); }
    if ([a, b].some((p) => Object.keys(p).some((k) => deg(k) > 1))) { const k = Object.fromEntries(Object.entries(b).filter(([q]) => deg(q) > 1)); a = pAdd(a, k, MINUS); b = pAdd(b, k, MINUS); push("The squares are the same on both sides, so they go away"); }
    if (b[X]) { const c = b[X], t = { [X]: c }; a = pAdd(a, t, MINUS); b = pAdd(b, t, MINUS); push(`${c.n < 0n ? "Add" : "Take away"} ${part(X, { n: abs(c.n), d: c.d }, true)} ${c.n < 0n ? "to" : "from"} both sides`); }
    if (a[""]) { const c = a[""], t = { "": c }; a = pAdd(a, t, MINUS); b = pAdd(b, t, MINUS); push(`${c.n < 0n ? "Add" : "Take away"} ${say({ n: abs(c.n), d: c.d })} ${c.n < 0n ? "to" : "from"} both sides`); }
    const c = a[X]; if (!same(c, one)) { a = pScale(a, div(one, c)); b = pScale(b, div(one, c)); push(`Divide both sides by ${say(c)}`); } const v = b[""] || zero; check(v); return { kind: "Equation", steps: out, answer: `${x} = ${say(v)}${about(v)}` };
  }
  if (d > 2) throw new Error("Steps work up to a square. For x³ and x⁴ use the Equations tab."); const p = pAdd(a, b, MINUS); if (Object.keys(b).length) { a = p; b = {}; push("Bring everything to one side"); }
  const res = quad(p[`${x}:2`], p[X] || zero, p[""] || zero, x, out); if (res.roots) { res.roots.forEach(check); return { kind: "Quadratic", steps: out, answer: res.roots.map((v) => `${x} = ${say(v)}${about(v)}`).join("  or  ") }; } return { kind: "Quadratic", steps: out, answer: res.none || res.text };
}
function pair(l, letters) {
  const [x, y] = letters, X = `${x}:1`, Y = `${y}:1`, raw = l.map((e) => { const [a, b] = e.split("="); return pAdd(poly(tree(a)), poly(tree(b)), MINUS); }); if (raw.some((p) => Object.keys(p).some((k) => ![X, Y, ""].includes(k)))) throw new Error("Two equations must be straight ones, without squares or x times y.");
  const show2 = (p) => { const { "": c = zero, ...r } = p; return `${text(r)} = ${say(neg(c))}`; }, out = [{ line: raw.map(show2).join("\n"), why: "Letters on the left, numbers on the right" }]; let [p, q] = raw; const g = (o, k) => o[k] || zero, D = sub(mul(g(p, X), g(q, Y)), mul(g(q, X), g(p, Y)));
  if (is0(D)) return { kind: "Two equations", steps: out, answer: is0(sub(mul(g(p, X), g(q, "")), mul(g(q, X), g(p, "")))) && is0(sub(mul(g(p, Y), g(q, "")), mul(g(q, Y), g(p, "")))) ? "Both say the same thing, so there are endless answers." : "No answer. The two lines never meet." };
  let v, w, L = y, K = Y; const solo = [p, q].find((o) => is0(g(o, X)) || is0(g(o, Y)));
  if (solo) { const k = is0(g(solo, X)) ? Y : X; L = k === X ? x : y; K = k; } else { const a = g(p, X), b = g(q, X), m = same(a, b) || same(a, neg(b)) ? [one, one] : [b, a]; const t = [pScale(p, { n: abs(m[0].n), d: m[0].d }), pScale(q, { n: abs(m[1].n), d: m[1].d })]; if (!same(m[0], one) || !same(m[1], one)) out.push({ line: t.map(show2).join("\n"), why: `Make the ${x} parts alike: the first line times ${say({ n: abs(m[0].n), d: m[0].d })}, the second times ${say({ n: abs(m[1].n), d: m[1].d })}` }); const plus = same(g(t[0], X), neg(g(t[1], X))); q = pAdd(t[0], t[1], plus ? one : MINUS); out.push({ line: show2(q), why: plus ? `Add the two lines, and the ${x} goes away` : `Take the second line away from the first, and the ${x} goes away` }); }
  const s = solo || q; v = div(neg(g(s, "")), g(s, K)); out.push({ line: `${L} = ${say(v)}`, why: same(g(s, K), one) ? "One letter is known" : `Divide by ${say(g(s, K))}` }); const other = raw.find((o) => o !== solo && !is0(g(o, K === X ? Y : X))), O = K === X ? Y : X, N = K === X ? y : x; w = div(neg(add(g(other, ""), mul(g(other, K), v))), g(other, O)); out.push({ line: `${N} = ${say(w)}`, why: `Put ${L} = ${say(v)} into ${show2(other)}` });
  const val = { [x]: L === x ? v : w, [y]: L === y ? v : w }; out.push({ line: raw.map((o) => { const { "": c = zero } = o; return `${say(add(mul(g(o, X), val[x]), mul(g(o, Y), val[y])))} = ${say(neg(c))}`; }).join("\n"), why: "Check: put both into the two equations", ok: true }); return { kind: "Two equations", steps: out, answer: letters.map((k) => `${k} = ${say(val[k])}${about(val[k])}`).join(", ") };
}
function tidyUp(t, letters) {
  const a = tree(t), p = poly(a), out = [{ line: write(fold(a)), why: "What you wrote" }], line = text(p); if (out[0].line !== line) out.push({ line, why: "Open the brackets and join what is alike" }); let answer = line; const x = letters[0];
  if (letters.length === 1 && Object.keys(p).some((k) => deg(k) === 2) && !Object.keys(p).some((k) => deg(k) > 2)) { const v = [p[`${x}:2`], p[`${x}:1`] || zero, p[""] || zero], D = sub(mul(v[1], v[1]), mul(F(4n), mul(v[0], v[2]))), r = rootOf(D); if (r && v.every((c) => c.d === 1n)) { const two = mul(F(2n), v[0]), rs = [div(add(neg(v[1]), r), two), div(sub(neg(v[1]), r), two)], lead = div(v[0], F(rs[0].d * rs[1].d)), br = (q) => (is0(q) ? x : `(${text(P({ [`${x}:1`]: F(q.d), "": F(-q.n) }))})`), s = `${same(lead, one) ? "" : same(lead, MINUS) ? "−" : say(lead)}${same(rs[0], rs[1]) ? `${br(rs[0])}²` : `${br(is0(rs[1]) ? rs[1] : rs[0])}${br(is0(rs[1]) ? rs[0] : rs[1])}`}`; if (s !== line) { out.push({ line: s, why: "It can also be written as brackets" }); answer = `${line} = ${s}`; } } }
  return { kind: "Tidy up", steps: out, answer };
}
/** What someone typed → { kind, steps: [{ line, why, ok }], answer } or throws a sentence. */
export function solveSteps(q) {
  dec = false; const t = q.trim().replace(/^(?:solve|find|simplify|expand|factor(?:ise|ize)?|what is|calculate|work out)\b:?\s*/i, "").replace(/\?\s*$/, ""), l = t.split(/\n|;|\band\b|,(?=[^=]*=)/i).map((x) => x.trim()).filter(Boolean); if (!l.length) throw new Error("Type a sum or an equation."); if (l.length > 2) throw new Error("Two equations at most.");
  const eq = l.filter((x) => x.includes("=")), letters = [...new Set(l.join(" ").replace(/\bof\b|\bsqrt\b/gi, " ").replace(/(\d)\s*x\s*(?=\d)/gi, "$1*").match(/[a-z]/gi) || [])].sort(); if (eq.some((x) => x.split("=").length > 2)) throw new Error("Only one = in each equation.");
  if (l.length === 2) { if (eq.length < 2 || letters.length !== 2) throw new Error("Two lines need to be two equations with the same two letters, like 2x + y = 7 and x − y = 2."); return pair(l, letters); }
  if (eq.length) { const [a, b] = l[0].split("="); if (!b.trim() && !letters.length) return sums(a); if (letters.length === 1) return equation(a, b, letters[0]); if (!letters.length) { const u = sums(a), v = sums(b); return { kind: "Is it true?", steps: [...u.steps, ...v.steps], answer: u.answer === v.answer ? "Yes, both sides are the same." : `No, ${u.answer} is not ${v.answer}.` }; } throw new Error(`There are ${letters.length} letters (${letters.join(", ")}) and one equation. Write the second equation on the next line.`); }
  return letters.length ? tidyUp(l[0], letters) : sums(l[0]);
}
