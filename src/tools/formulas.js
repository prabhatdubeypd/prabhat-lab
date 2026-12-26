// [subject, chapter, name, formula]
const L = (s, c, t) => t.trim().split("\n").map((x) => { const i = x.indexOf(": "); return [s, c, x.slice(0, i).trim(), x.slice(i + 2).trim()]; });
export const FORMULAS = [
  ...L("Maths", "Algebra", `
Square of a sum: (a + b)² = a² + 2ab + b²
Square of a difference: (a − b)² = a² − 2ab + b²
Difference of squares: a² − b² = (a + b)(a − b)
Cube of a sum: (a + b)³ = a³ + b³ + 3ab(a + b)
Cube of a difference: (a − b)³ = a³ − b³ − 3ab(a − b)
Sum of cubes: a³ + b³ = (a + b)(a² − ab + b²)
Difference of cubes: a³ − b³ = (a − b)(a² + ab + b²)
Three squares: (a + b + c)² = a² + b² + c² + 2ab + 2bc + 2ca
Quadratic equation: x = (−b ± √(b² − 4ac)) / 2a
Sum and product of roots: α + β = −b/a,  αβ = c/a
Laws of powers: aᵐ × aⁿ = aᵐ⁺ⁿ,  (aᵐ)ⁿ = aᵐⁿ,  a⁰ = 1 (a ≠ 0)
Laws of logs: log(mn) = log m + log n,  log(m/n) = log m − log n,  log(mⁿ) = n log m`),
  ...L("Maths", "Sequences and counting", `
Arithmetic, nth term: aₙ = a + (n − 1)d
Arithmetic, sum: Sₙ = n/2 [2a + (n − 1)d]
Geometric, nth term: aₙ = arⁿ⁻¹
Geometric, sum: Sₙ = a(rⁿ − 1)/(r − 1), r ≠ 1
Endless geometric sum: S = a/(1 − r), when |r| < 1
First n numbers: 1 + 2 + … + n = n(n + 1)/2
First n squares: 1² + 2² + … + n² = n(n + 1)(2n + 1)/6
Permutations: ⁿPᵣ = n!/(n − r)!
Combinations: ⁿCᵣ = n!/[r!(n − r)!]
Probability: P(E) = wanted outcomes / all outcomes
One or the other: P(A ∪ B) = P(A) + P(B) − P(A ∩ B)`),
  ...L("Maths", "Trigonometry", `
Ratios: sin θ = opposite/hypotenuse,  cos θ = adjacent/hypotenuse,  tan θ = opposite/adjacent
First identity: sin²θ + cos²θ = 1
Second identity: 1 + tan²θ = sec²θ
Third identity: 1 + cot²θ = cosec²θ
Sine of a sum: sin(A ± B) = sin A cos B ± cos A sin B
Cosine of a sum: cos(A ± B) = cos A cos B ∓ sin A sin B
Tangent of a sum: tan(A + B) = (tan A + tan B)/(1 − tan A tan B)
Double angle, sine: sin 2A = 2 sin A cos A
Double angle, cosine: cos 2A = cos²A − sin²A = 1 − 2 sin²A
Sine rule: a/sin A = b/sin B = c/sin C
Cosine rule: a² = b² + c² − 2bc cos A`),
  ...L("Maths", "Shapes", `
Pythagoras: hypotenuse² = base² + height²
Triangle, area: ½ × base × height
Heron: area = √[s(s − a)(s − b)(s − c)],  s = (a + b + c)/2
Circle: area = πr²,  round the edge = 2πr
Part of a circle: arc = (θ/360) × 2πr,  sector = (θ/360) × πr²
Trapezium: area = ½ (a + b) × h
Cuboid: volume = lbh,  surface = 2(lb + bh + hl)
Cylinder: volume = πr²h,  curved = 2πrh,  whole = 2πr(r + h)
Cone: volume = ⅓πr²h,  curved = πrl,  l = √(r² + h²)
Ball: volume = 4/3 πr³,  surface = 4πr²
Distance of two points: √[(x₂ − x₁)² + (y₂ − y₁)²]
Middle point: ((x₁ + x₂)/2, (y₁ + y₂)/2)
Slope: m = (y₂ − y₁)/(x₂ − x₁),  line: y = mx + c`),
  ...L("Maths", "Calculus", `
Power, derivative: d/dx (xⁿ) = nxⁿ⁻¹
Sine and cosine, derivative: d/dx (sin x) = cos x,  d/dx (cos x) = −sin x
Exponent and log, derivative: d/dx (eˣ) = eˣ,  d/dx (ln x) = 1/x
Product rule: (uv)′ = u′v + uv′
Quotient rule: (u/v)′ = (u′v − uv′)/v²
Chain rule: dy/dx = (dy/du)(du/dx)
Power, integral: ∫xⁿ dx = xⁿ⁺¹/(n + 1) + C, n ≠ −1
One over x, integral: ∫(1/x) dx = ln|x| + C
By parts: ∫u dv = uv − ∫v du`),
  ...L("Maths", "Data and money", `
Mean: sum of all values / how many
Mean of groups: Σfx / Σf
Mode of groups: l + [(f₁ − f₀)/(2f₁ − f₀ − f₂)] × h
Spread (variance): σ² = Σ(x − mean)² / n
Simple interest: SI = PRT/100
Compound interest: A = P(1 + R/100)ᵀ
Profit percent: (profit / cost price) × 100`),
  ...L("Physics", "Motion and force", `
Speed after time: v = u + at
Distance: s = ut + ½at²
Without time: v² = u² + 2as
Second law: F = ma
Momentum: p = mv
Impulse: J = FΔt = Δp
Friction: f = μN
Turning in a circle: a = v²/r,  F = mv²/r
Flight of a throw: range = u² sin 2θ / g,  height = u² sin²θ / 2g
Turning force: τ = rF sin θ`),
  ...L("Physics", "Work, energy, gravity", `
Work: W = Fd cos θ
Moving energy: KE = ½mv²
Height energy: PE = mgh
Power: P = W/t = Fv
Gravity: F = Gm₁m₂/r²
g on a planet: g = GM/R²
Escape speed: v = √(2GM/R)
Spring: F = −kx,  energy = ½kx²`),
  ...L("Physics", "Matter and heat", `
Density: ρ = m/V
Pressure: P = F/A,  under water P = hρg
Heat: Q = mcΔT
Change of state: Q = mL
Gas law: PV = nRT
First law of heat: ΔU = Q − W (W done by the gas)
Celsius to kelvin: K = °C + 273.15`),
  ...L("Physics", "Waves and light", `
Wave speed: v = fλ
Time and frequency: T = 1/f
Pendulum: T = 2π√(l/g)
Mirror: 1/v + 1/u = 1/f
Lens: 1/v − 1/u = 1/f
Bigger or smaller: mirror m = −v/u,  lens m = v/u
Bending of light: n₁ sin i = n₂ sin r
Power of a lens: P = 1/f (f in meters)`),
  ...L("Physics", "Electricity and modern physics", `
Ohm: V = IR
In a row: R = R₁ + R₂ + …
Side by side: 1/R = 1/R₁ + 1/R₂ + …
Electric power: P = VI = I²R = V²/R
Resistance of a wire: R = ρl/A
Coulomb: F = kq₁q₂/r²
Capacitor: C = Q/V,  energy = ½CV²
Force on a charge: F = qvB sin θ
Energy of light: E = hf = hc/λ
Mass and energy: E = mc²
Half-life: N = N₀(½)^(t/T)`),
  ...L("Chemistry", "Basics", `
Moles: n = given mass / molar mass
Moles of a gas: n = volume / 22.4 L (at 0 °C and 1 atm)
Particles: N = n × 6.022 × 10²³
Molarity: M = moles / litres of solution
Molality: m = moles / kg of solvent
Diluting: M₁V₁ = M₂V₂
Mole fraction: x₁ = n₁/(n₁ + n₂)
Percent by mass: (mass of part / whole mass) × 100
Atom numbers: mass number = protons + neutrons`),
  ...L("Chemistry", "Reactions", `
pH: pH = −log[H⁺],  pH + pOH = 14 (at 25 °C)
Buffer: pH = pKa + log([salt]/[acid])
Gibbs energy: ΔG = ΔH − TΔS
Energy and balance: ΔG° = −RT ln K
Speed of a reaction: rate = k[A]ˣ[B]ʸ
First order: k = (2.303/t) log([A]₀/[A]),  half-life = 0.693/k
Arrhenius: k = Ae^(−Ea/RT)
Cell: E°cell = E°cathode − E°anode
Nernst (25 °C): E = E° − (0.0591/n) log Q
Boiling point: ΔT = iK_b m,  freezing point: ΔT = iK_f m`),
];
