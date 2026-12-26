/** Shares the jobs out: who did a job least often gets it, then who has the least to do now, then who had it longest ago. A draw decides the rest.
    past: [{ day, jobs: [[job, who]] }], newest first */
export function share(jobs, people, past, pick = (n) => Math.floor(Math.random() * n)) {
  const did = (j, p) => past.reduce((n, x) => n + x.jobs.filter(([a, b]) => a === j && b === p).length, 0), all = (p) => past.reduce((n, x) => n + x.jobs.filter(([, b]) => b === p).length, 0), last = (j, p) => { const i = past.findIndex((x) => x.jobs.some(([a, b]) => a === j && b === p)); return i < 0 ? 1e6 : i; }, now = new Map(people.map((p) => [p, 0])), order = [...jobs]; for (let i = order.length - 1; i > 0; i--) { const j = pick(i + 1); [order[i], order[j]] = [order[j], order[i]]; }
  const got = new Map(); for (const j of order) { const l = people.map((p) => ({ p, k: [now.get(p), did(j, p), all(p), -last(j, p)] })), low = l.reduce((a, b) => { for (let i = 0; i < 4; i++) if (a.k[i] !== b.k[i]) return a.k[i] < b.k[i] ? a : b; return a; }), same = l.filter((x) => x.k.every((v, i) => v === low.k[i])), w = same[pick(same.length)].p; got.set(j, w); now.set(w, now.get(w) + 1); }
  return jobs.map((j) => [j, got.get(j)]);
}
/** Dishes: "Name: thing amount, thing amount", for four people. Amounts like "400 g", "2", "1.5 cups". */
export const readDish = (l) => { const m = l.match(/^\s*(.{2,60}?)\s*:\s*(.+)$/); if (!m) return null; return { name: m[1], things: m[2].split(",").map((x) => x.trim()).filter(Boolean).map((x) => { const a = x.match(/^(.+?)\s+(\d+(?:\.\d+)?|\d+\/\d+)\s*([a-z]+)?$/i); return a ? { t: a[1].toLowerCase(), n: a[2].includes("/") ? a[2].split("/").reduce((p, q) => p / q) : Number(a[2]), u: (a[3] || "").toLowerCase() } : { t: x.toLowerCase(), n: 0, u: "" }; }) }; };
/** All the things of these dishes in one list, the same things joined. */
export function basket(dishes, people) { const m = new Map(); for (const d of dishes) for (const x of d.things) { const k = `${x.t}|${x.u}`, o = m.get(k) || { t: x.t, u: x.u, n: 0 }; o.n += (x.n * people) / 4; m.set(k, o); } return [...m.values()].sort((a, b) => a.t.localeCompare(b.t)).map((x) => { const whole = !x.u || /^(cans?|packs?|eggs?|cloves?|tins?|slices?|bunch)$/.test(x.u), n = whole ? Math.ceil(x.n - 1e-9) : x.n >= 1000 && /^(g|ml)$/.test(x.u) ? Math.round(x.n / 50) / 20 : x.n > 20 ? Math.ceil(x.n / 10) * 10 : Math.round(x.n * 4) / 4 || 0.25, u = x.n >= 1000 && /^(g|ml)$/.test(x.u) ? { g: "kg", ml: "L" }[x.u] : n === 1 ? x.u.replace(/s$/, "") : x.u; return { t: x.t, a: x.n ? `${n}${u ? ` ${u}` : ""}` : "" }; }); }
export const DISHES = `Pasta with tomato: pasta 400 g, tomatoes 6, onion 1, garlic 3 cloves, parmesan 60 g
Vegetable stir fry: rice 300 g, broccoli 1, carrots 3, bell pepper 2, soy sauce 60 ml
Bean chili: kidney beans 2 cans, tomatoes 4, onion 1, bell pepper 1, rice 300 g
Omelet and salad: eggs 8, lettuce 1, tomatoes 3, cheese 100 g, bread 1
Lentil soup: red lentils 300 g, carrots 3, onion 1, garlic 2 cloves, bread 1
Veggie tacos: tortillas 8, black beans 1 can, corn 1 can, avocado 2, cheese 100 g
Chickpea curry: chickpeas 2 cans, tomatoes 4, onion 2, coconut milk 400 ml, rice 300 g
Dal and rice: yellow lentils 250 g, rice 300 g, tomatoes 2, onion 1, garlic 3 cloves
Paneer and peas: paneer 300 g, peas 200 g, tomatoes 4, onion 2, flour 300 g
Baked potatoes: potatoes 8, cheese 150 g, corn 1 can, sour cream 200 ml
Mushroom risotto: rice 350 g, mushrooms 300 g, onion 1, parmesan 80 g, butter 40 g
Pizza at home: flour 500 g, tomatoes 4, mozzarella 250 g, bell pepper 1, mushrooms 150 g
Roast chicken: chicken 1.5 kg, potatoes 8, carrots 4, onion 2
Chicken curry: chicken 800 g, onion 2, tomatoes 4, yogurt 150 g, rice 300 g
Fish and vegetables: fish 600 g, potatoes 6, broccoli 1, lemon 1
Spaghetti bolognese: pasta 400 g, minced meat 500 g, tomatoes 6, onion 1, carrots 2`;
export const MEAT = /chicken|fish|meat|beef|pork|lamb|mutton|bacon|ham|tuna|shrimp|prawn|salmon|turkey|sausage/i;
/** Clothes for so many days. */
export const WEAR = { warm: (n) => [`T-shirts × ${Math.min(8, n + 1)}`, `Shorts or light trousers × ${Math.min(4, Math.ceil(n / 2))}`, "Sunscreen", "Sunglasses", "Cap"], cold: (n) => [`Warm tops × ${Math.min(6, Math.ceil(n / 1.5))}`, `Trousers × ${Math.min(4, Math.ceil(n / 2))}`, "Warm jacket", "Woollen cap", "Gloves", "Scarf", "Lip balm"], rain: (n) => [`Tops × ${Math.min(8, n + 1)}`, `Quick-dry trousers × ${Math.min(4, Math.ceil(n / 2))}`, "Raincoat", "Umbrella", "Waterproof shoes", "Bag cover"], snow: (n) => [`Thermal wear × ${Math.min(4, Math.ceil(n / 2))}`, `Warm tops × ${Math.min(6, Math.ceil(n / 1.5))}`, "Thick jacket", "Snow boots", "Gloves", "Woollen cap", "Sunscreen"] };
export const always = (n) => [`Underwear × ${Math.min(10, n + 1)}`, `Pairs of socks × ${Math.min(8, n + 1)}`, ...(n > 5 ? ["Washing powder"] : [])];
