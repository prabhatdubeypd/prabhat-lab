// Ready designs for the photo editor. Words and shapes land on the photo and can all be changed.
const T = (text, x, y, size, o = {}) => ({ type: "text", text, x, y, size, font: "bold", color: "#ffffff", color2: "#14170f", back: "none", turn: 0, alpha: 100, ...o });
const B = (x, y, size, tall, color, o = {}) => ({ type: "shape", kind: "block", x, y, size, tall, color, turn: 0, alpha: 100, ...o });
const E = (text, x, y, size, turn = 0) => ({ type: "emoji", text, x, y, size, turn, alpha: 100 });
const dark = (tall, y = 1) => B(0.5, y, 1.02, tall, "#0c0e09", { kind: "shade", alpha: 88 });

export const DESIGNS = [
  { id: "sale", name: "Big sale", ratio: 1, items: [B(0.5, 0.88, 1.02, 0.26, "#e5392f"), T("SALE 50% OFF", 0.5, 0.85, 0.115), T("This week only", 0.5, 0.94, 0.042, { font: "plain" }), E("🔥", 0.88, 0.13, 0.15, 12)] },
  { id: "new", name: "New in shop", ratio: 0.8, items: [B(0.24, 0.09, 0.4, 0.26, "#dfff4f"), T("NEW", 0.24, 0.09, 0.085, { color: "#14170f" }), dark(0.4, 0.86), T("Product name", 0.5, 0.87, 0.085), T("₹499", 0.5, 0.95, 0.06, { color: "#dfff4f" })] },
  { id: "quote", name: "Quote", ratio: 1, filter: "film", items: [B(0.5, 0.5, 1.02, 1, "#0c0e09", { alpha: 46 }), T("“", 0.5, 0.27, 0.24, { font: "serif", color: "#dfff4f" }), T("Small steps\nevery day", 0.5, 0.51, 0.095, { font: "serif" }), T("your name", 0.5, 0.74, 0.04, { font: "plain" })] },
  { id: "birthday", name: "Birthday", ratio: 1, frame: { kind: "plain", size: 4, color: "#ff5fa2" }, items: [dark(0.45, 0.82), T("Happy Birthday", 0.5, 0.8, 0.125, { font: "pen" }), T("Riya", 0.5, 0.92, 0.07, { color: "#ffd21f" }), E("🎂", 0.13, 0.13, 0.16, -10), E("🎉", 0.87, 0.13, 0.16, 10)] },
  { id: "diwali", name: "Festival", ratio: 0.8, filter: "golden", frame: { kind: "plain", size: 3, color: "#c98a1b" }, items: [dark(0.5, 0.84), T("Happy Diwali", 0.5, 0.82, 0.13, { font: "hand", color: "#ffd21f" }), T("From our family to yours", 0.5, 0.92, 0.044, { font: "plain" }), E("🪔", 0.14, 0.1, 0.14), E("🪔", 0.86, 0.1, 0.14)] },
  { id: "yt", name: "YouTube cover", ratio: 1.7778, items: [B(0.24, 0.5, 0.52, 1.1, "#14170f", { alpha: 78 }), T("I TRIED\nTHIS FOR\n30 DAYS", 0.24, 0.5, 0.088, { color: "#ffd21f" }), { type: "shape", kind: "arrow", x: 0.58, y: 0.2, size: 0.16, turn: 28, color: "#e5392f", alpha: 100 }] },
  { id: "story", name: "Story", ratio: 0.5625, items: [dark(0.7, 0.9), T("Today", 0.5, 0.79, 0.2, { font: "pen" }), T("What we did and where", 0.5, 0.88, 0.052, { font: "plain" })] },
  { id: "event", name: "Event", ratio: 0.8, filter: "teal", items: [dark(0.62, 0.82), T("MUSIC NIGHT", 0.5, 0.72, 0.125), T("Saturday, 7 pm", 0.5, 0.82, 0.058, { color: "#dfff4f" }), T("Place, city", 0.5, 0.89, 0.044, { font: "plain" })] },
  { id: "travel", name: "Travel", ratio: 0.8, filter: "vivid", frame: { kind: "polaroid", size: 5, color: "#ffffff" }, items: [T("GOA", 0.5, 0.17, 0.28, { alpha: 92 }), T("December diary", 0.5, 0.285, 0.06, { font: "pen" }), E("📍", 0.12, 0.9, 0.1)] },
  { id: "open", name: "Now open", ratio: 1, items: [B(0.5, 0.5, 0.74, 0.5, "#ffffff", { alpha: 94 }), T("NOW OPEN", 0.5, 0.42, 0.11, { color: "#14170f" }), T("Shop name", 0.5, 0.54, 0.06, { color: "#e5392f" }), T("Main road, 10 am to 9 pm", 0.5, 0.63, 0.036, { font: "plain", color: "#14170f" })] },
];
