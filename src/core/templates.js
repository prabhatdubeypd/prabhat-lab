const page = (title, body, head = "") => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title}</title>
${head}  </head>
  <body>
${body}
  </body>
</html>
`;
const CSS = `:root { font-family: system-ui, sans-serif; color: #1d2433; background: #f6f4ef; }
body { margin: 0; min-height: 100vh; display: grid; place-content: center; padding: 24px; }
h1 { font-size: clamp(2rem, 8vw, 4.5rem); margin: 0 0 12px; letter-spacing: -0.03em; }
button { font: inherit; padding: 12px 20px; border: 0; border-radius: 10px; background: #1d2433; color: white; cursor: pointer; }
`;

export const TEMPLATES = [
  { id: "web", name: "Website", note: "HTML, CSS and JavaScript", open: "index.html", files: {
    "index.html": page("My website", `    <main>\n      <h1>Hello</h1>\n      <p>Change this text and watch all three screens.</p>\n      <button id="go">Clicked 0 times</button>\n    </main>\n    <script src="script.js"></script>`, `    <link rel="stylesheet" href="style.css" />\n`),
    "style.css": CSS,
    "script.js": `const button = document.querySelector("#go");\nlet count = 0;\n\nbutton.addEventListener("click", () => {\n  count += 1;\n  button.textContent = \`Clicked \${count} times\`;\n  console.log("count is", count);\n});\n`,
  } },
  { id: "react", name: "React", note: "Components, no setup", open: "src/App.jsx", files: {
    "index.html": page("React app", `    <div id="root"></div>\n    <script type="module" src="/src/main.jsx"></script>`),
    "package.json": `{\n  "dependencies": {\n    "react": "19.3.1",\n    "react-dom": "19.3.1"\n  }\n}\n`,
    "src/main.jsx": `import { createRoot } from "react-dom/client";\nimport App from "./App.jsx";\nimport "./style.css";\n\ncreateRoot(document.getElementById("root")).render(<App />);\n`,
    "src/App.jsx": `import { useState } from "react";\n\nexport default function App() {\n  const [count, setCount] = useState(0);\n  return (\n    <main>\n      <h1>React is running</h1>\n      <button onClick={() => setCount(count + 1)}>Clicked {count} times</button>\n    </main>\n  );\n}\n`,
    "src/style.css": CSS,
  } },
  { id: "ts", name: "React + TypeScript", note: "With types", open: "src/App.tsx", files: {
    "index.html": page("TypeScript app", `    <div id="root"></div>\n    <script type="module" src="/src/main.tsx"></script>`),
    "package.json": `{\n  "dependencies": {\n    "react": "19.3.1",\n    "react-dom": "19.3.1"\n  }\n}\n`,
    "src/main.tsx": `import { createRoot } from "react-dom/client";\nimport App from "./App";\nimport "./style.css";\n\ncreateRoot(document.getElementById("root")!).render(<App />);\n`,
    "src/App.tsx": `import { useState } from "react";\n\ntype Task = { id: number; text: string; done: boolean };\n\nexport default function App() {\n  const [tasks, setTasks] = useState<Task[]>([{ id: 1, text: "Try Pip Lab", done: false }]);\n  const flip = (id: number) => setTasks(tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));\n  return (\n    <main>\n      <h1>Tasks</h1>\n      {tasks.map((t) => (\n        <label key={t.id}>\n          <input type="checkbox" checked={t.done} onChange={() => flip(t.id)} /> {t.text}\n        </label>\n      ))}\n    </main>\n  );\n}\n`,
    "src/style.css": CSS,
  } },
  { id: "canvas", name: "Canvas game", note: "Move with the mouse or a finger", open: "game.js", files: {
    "index.html": page("Game", `    <canvas id="game"></canvas>\n    <script src="game.js"></script>`, `    <style>body { margin: 0; background: #101624; } canvas { display: block; touch-action: none; }</style>\n`),
    "game.js": `const canvas = document.querySelector("#game");\nconst ctx = canvas.getContext("2d");\nconst me = { x: 200, y: 200 };\nlet stars = [];\nlet score = 0;\n\nfunction fit() {\n  canvas.width = innerWidth;\n  canvas.height = innerHeight;\n}\naddEventListener("resize", fit);\nfit();\naddEventListener("pointermove", (e) => Object.assign(me, { x: e.clientX, y: e.clientY }));\n\nfunction frame() {\n  if (Math.random() < 0.04) stars.push({ x: Math.random() * canvas.width, y: -10 });\n  ctx.clearRect(0, 0, canvas.width, canvas.height);\n  ctx.fillStyle = "#ffd166";\n  stars = stars.filter((s) => {\n    s.y += 3;\n    if (Math.hypot(s.x - me.x, s.y - me.y) < 26) { score += 1; return false; }\n    ctx.fillRect(s.x - 5, s.y - 5, 10, 10);\n    return s.y < canvas.height;\n  });\n  ctx.fillStyle = "#ff7a45";\n  ctx.beginPath();\n  ctx.arc(me.x, me.y, 18, 0, 7);\n  ctx.fill();\n  ctx.font = "20px system-ui";\n  ctx.fillText("Score " + score, 20, 34);\n  requestAnimationFrame(frame);\n}\nframe();\n`,
  } },
];
