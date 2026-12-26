import { gzipSync } from "node:zlib";
import { Buffer } from "node:buffer";
import process from "node:process";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { createReadStream, existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { GUIDES } from "./src/guides.js";
import { NEWS } from "./src/news.js";
import { parse } from "./src/about/parse.js";
import { licences } from "./licences.js";
import { VERSION } from "./name.js";

// The Lab's own rules. Previews carry stricter ones of their own (src/core/bundle.js).
// frame-src 'none' is what stops a previewed page from sending its frame to another site.
const CSP = [
  "default-src 'self'", "script-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob: https:", "style-src 'self' 'unsafe-inline' https: data:",
  "img-src 'self' data: blob: https:", "media-src 'self' data: blob: https:", "font-src 'self' data: https:", "connect-src 'self' data: blob: https: wss:",
  "worker-src 'self' blob: data:", "frame-src 'none'", "object-src 'none'", "base-uri 'self'", "form-action 'self'",
].join("; ");

// Files the tools fetch by name while they work: fonts for PDFs and the text reader. Served from here, never from another site.
const HELPERS = Object.fromEntries([
  ...[["pdf/cmaps", "pdfjs-dist/cmaps", /./], ["pdf/fonts", "pdfjs-dist/standard_fonts", /./], ["pdf/wasm", "pdfjs-dist/wasm", /\.(wasm|js)$/], ["pdf/iccs", "pdfjs-dist/iccs", /./], ["ocr", "tesseract.js/dist", /^worker\.min\.js$/], ["ocr", "tesseract.js-core", /-lstm\.wasm\.js$/], ["ocr", "@tesseract.js-data/eng/4.0.0_best_int", /\.gz$/], ["ocr", "@tesseract.js-data/hin/4.0.0_best_int", /\.gz$/]]
    .flatMap(([to, from, only]) => readdirSync(join("node_modules", from)).filter((f) => only.test(f)).map((f) => [`helpers/${to}/${f}`, join("node_modules", from, f)])),
]);
const helpers = {
  name: "helpers",
  configureServer(s) { s.middlewares.use((q, r, next) => { const f = HELPERS[q.url.split("?")[0].slice(1)]; if (!f) return next(); r.setHeader("Content-Type", /\.js$/.test(f) ? "text/javascript" : /\.wasm$/.test(f) ? "application/wasm" : "application/octet-stream"); createReadStream(f).pipe(r); }); },
  generateBundle() { for (const [fileName, f] of Object.entries(HELPERS)) this.emitFile({ type: "asset", fileName, source: readFileSync(f) }); },
};

// Makes the Lab work without internet. First the page itself, then quietly every tool. The website editor and the big readers are kept once used.
const HELPNAME = (h) => `lab-help-${h}`;
// word-breaking rules for languages that nobody asked for here
const STRANGE = /\/(?!(?:en|hi|bn|gu|mr|pa|ta|te|ml|kn|or|as|sa)-)[a-z]{2,3}(?:-[a-z0-9]+)*-[\w-]{8}-[\w-]{8}\.js$/;
const offline = {
  name: "offline", apply: "build", enforce: "post",
  generateBundle(_, bundle) {
    const files = Object.values(bundle), html = files.find((f) => f.fileName === "index.html"), entry = files.find((f) => f.type === "chunk" && f.isEntry), css = [...(entry.viteMetadata?.importedCss || [])];
    const now = [entry.fileName, ...entry.imports, ...css, ...files.map((f) => f.fileName).filter((n) => /\/(inter|inter-tight)-latin-wght.*\.woff2$/.test(n))];
    // everything the pages can reach, except through the code editor
    const seen = new Set(), later = [], walk = (n) => { const f = bundle[n]; if (!f || seen.has(n) || /\/(Code|WordEdit|ExcelEdit|SlideEdit|xlsx)-/.test(n)) return; seen.add(n); if (f.type === "chunk") { later.push(n, ...(f.viteMetadata?.importedCss || [])); [...f.imports, ...f.dynamicImports].forEach(walk); } }; walk(entry.fileName);
    later.push(...files.map((f) => f.fileName).filter((n) => /(pdf|cut)\.worker|\/(jetbrains-mono|fraunces|kalam|caveat)-(latin|devanagari)-(?!ext).*\.woff2$/.test(n)));
    // read by src/fresh.js: which build is the newest, and one line about it
    this.emitFile({ type: "asset", fileName: "version.json", source: JSON.stringify({ build: entry.fileName.split("/").pop(), what: NEWS[0][1][0][0], name: VERSION }) });
    const code = readFileSync("src/sw.js", "utf8").replace(/^\/\* global.*\r?\n/, ""), sum = (l) => createHash("sha256").update(l.join()).digest("hex").slice(0, 10);
    // the parts a person can keep on the device, with the size they have on the way (src/ready.js)
    const names = files.map((f) => f.fileName), body = (n) => bundle[n]?.code ?? bundle[n]?.source ?? "", way = (l) => [...new Set(l)].filter((n) => bundle[n]).map((n) => [n, /\.(js|mjs|css|json|txt)$/.test(n) ? gzipSync(body(n), { level: 6 }).length : Buffer.byteLength(body(n))]);
    const reach = (...starts) => { const got = new Set(), go = (n) => { const f = bundle[n]; if (!f || got.has(n) || STRANGE.test(n)) return; got.add(n); if (f.type === "chunk") { (f.viteMetadata?.importedCss || []).forEach((c) => got.add(c)); [...f.imports, ...f.dynamicImports].forEach(go); } }; starts.forEach(go); return [...got]; }, starts = (re) => names.filter((n) => re.test(n));
    const small = [...now, ...later, ...starts(/(?<!\/(?:ts|css|html|json|editor))\.worker[.-]|(qpdf|zxing_reader)-[^/]*\.wasm$|-(latin|devanagari)-(?!ext)[^/]*\.woff2$|\/sound-[^/]*\.js$/), ...Object.keys(HELPERS).filter((n) => n.startsWith("helpers/pdf/"))], has = new Set(small), extra = (l) => l.filter((n) => !has.has(n));
    this.emitFile({ type: "asset", fileName: "offline.json", source: JSON.stringify({ help: HELPNAME(sum(Object.values(HELPERS).map((f) => f + readFileSync(f).length))), parts: { tools: way(small), office: way(extra(reach(...starts(/\/(WordEdit|ExcelEdit|SlideEdit|xlsx)-[^/]*\.js$/)))), read: way(Object.keys(HELPERS).filter((n) => n.startsWith("helpers/ocr/"))), hand: [["helpers/hand/words.txt", gzipSync(readFileSync("public/helpers/hand/words.txt"), { level: 6 }).length]], code: way([...extra(reach(...starts(/\/(Code|Preview)-[^/]*\.js$/))), ...starts(/(ts|css|html|json|editor)\.worker-|\/codicon-/)]), brain: way(starts(/ort-wasm-simd-threaded-[^/]*\.(wasm|js)$/)), strong: way(starts(/ort-wasm-simd-threaded\.asyncify-/)) } }) });
    this.emitFile({ type: "asset", fileName: "sw.js", source: code.replace("__NOW__", JSON.stringify(["./", ...now])).replace("__LATER__", JSON.stringify([...new Set(later)].filter((n) => !now.includes(n) && !/\/(Code|WordEdit|ExcelEdit|SlideEdit|xlsx)-/.test(n)))).replace("__READER__", JSON.stringify(Object.keys(HELPERS).filter((n) => n.startsWith("helpers/pdf/")))).replace("__ALL__", JSON.stringify(files.map((f) => f.fileName).filter((n) => n.startsWith("assets/")))).replace("__HELP__", sum(Object.values(HELPERS).map((f) => f + readFileSync(f).length))).replace("__BUILD__", sum([String(html?.source), ...files.map((f) => f.fileName)])) });
  },
};
// Facts about this build for the owner's admin page: the tools, their sizes and what is done. Nothing about visitors.
const facts = {
  name: "facts", apply: "build", enforce: "post",
  generateBundle(_, bundle) {
    const list = readFileSync("src/tools/list.js", "utf8"), str = '"((?:[^"\\\\]|\\\\.)*)"', files = Object.values(bundle), size = (f) => Buffer.byteLength(f.code ?? f.source ?? "");
    const groups = JSON.parse(list.match(/GROUPS = (\[\[.*?\]\]);/)[1]), from = Object.fromEntries([...list.matchAll(/(\w+): \(\) => import\("\.(?:\.(\/\w+))?\/([\w-]+\.jsx)"\)/g)].map((m) => [m[1], `${m[2] || "/tools"}/${m[3]}`]));
    const tools = [...list.matchAll(new RegExp(`\\bt\\(${str}, ${str}, ${str}, ${str}, ${str}, \\w+, ${str}(?:, ${str})?\\)`, "g"))].map((m) => { const file = from[m[7] || m[1]], code = files.find((f) => f.type === "chunk" && f.facadeModuleId?.endsWith(file)); return { group: m[1], id: m[2], name: m[4], what: m[5], file: file?.split("/").pop(), bytes: code ? size(code) : null }; });
    if (tools.length !== (list.match(/^ *t\("/gm) || []).length) this.error("facts: some tools were not read from list.js");
    this.emitFile({ type: "asset", fileName: "facts.json", source: JSON.stringify({ built: new Date().toISOString(), version: VERSION, commit: (process.env.GITHUB_SHA || "").slice(0, 7), files: files.length, bytes: files.reduce((n, f) => n + size(f), 0), groups, tools, progress: JSON.parse(readFileSync("progress.json", "utf8")) }) });
  },
};
// A page of its own for every tool and guide: the same app, with its own title, words for search engines and a card for WhatsApp.
// Pip Lab stands on its own on search engines: its pages do not name the portfolio.
// The words stand in the page itself, below the gray shapes, because many search engines and assistants do not run scripts. The app shows the same words (src/About.jsx).
const WRITTEN = "2026-12-26"; // the day the words below were last changed
const pages = {
  name: "pages", apply: "build", enforce: "post",
  generateBundle(_, bundle) {
    const html = String(Object.values(bundle).find((f) => f.fileName === "index.html").source), home = "https://lab.prabhatdubey.com/", list = readFileSync("src/tools/list.js", "utf8"), str = '"((?:[^"\\\\]|\\\\.)*)"', safe = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
    const tools = [...list.matchAll(new RegExp(`^ *t\\(${str}, ${str}, ${str}, ${str}, ${str}, \\w+, ${str}(?:, ${str})?\\)`, "gm"))].map((m) => ({ group: m[1], id: m[2], name: m[4], what: m[5] })), groups = JSON.parse(list.match(/GROUPS = (\[\[.*?\]\]);/)[1]), about = parse(["one", "two"].map((f) => readFileSync(`src/about/${f}.txt`, "utf8")).join("\n")), urls = [], swap = (h, re, to) => { if (!re.test(h)) this.error(`pages: ${re} is not in index.html`); return h.replace(re, () => to); };
    const li = (l) => `<ul>${l.join("")}</ul>`, link = (t) => `<li><a href="/t/${t.id}/">${safe(t.name)}</a>: ${safe(t.what)}</li>`, all = groups.map(([g, name]) => `<h2>${safe(name)}</h2>${li(tools.filter((t) => t.group === g).map(link))}`).join(""), how = li(GUIDES.map((g) => `<li><a href="/how/${g[0]}/">${safe(g[1])}</a></li>`)), data = (l) => `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": l }).replace(/</g, "\\u003c")}</script>`;
    const by = { "@type": "Organization", "@id": `${home}#pip`, name: "Pip Lab", url: home, logo: `${home}icon-512.png` }, site = { "@type": "WebSite", "@id": `${home}#site`, name: "Pip Lab", alternateName: ["PipLab", "Pip Lab tools"], url: home, inLanguage: "en", publisher: { "@id": by["@id"] } }, path2 = (...l) => ({ "@type": "BreadcrumbList", itemListElement: [["Pip Lab", home], ...l].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) });
    const app = (name, description, url) => ({ "@type": "WebApplication", name, description, url, applicationCategory: "UtilitiesApplication", operatingSystem: "Any", browserRequirements: "Needs JavaScript", isAccessibleForFree: true, offers: { "@type": "Offer", price: 0, priceCurrency: "INR" }, creator: { "@id": by["@id"] }, isPartOf: { "@id": site["@id"] } });
    // The letters are asked for at once, not only after the app has started. Not the tool's own code: measured on a slow phone, that made big tools start 1.7 seconds later.
    const files = Object.values(bundle);
    const letters = files.filter((f) => /\/(inter|inter-tight)-latin-wght.*\.woff2$/.test(f.fileName)).map((f) => `<link rel="preload" as="font" type="font/woff2" crossorigin href="/${f.fileName}">`).join("");
    const make = (path, title, what, body, facts) => {
      const url = home + path; let h = html; urls.push(url);
      if (path) { h = swap(h, /<title>[^<]*<\/title>/, `<title>${safe(title)} | Pip Lab</title>`); h = swap(h, /<meta name="description"[^>]*>/, `<meta name="description" content="${safe(what)}" />`); h = swap(h, /<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${safe(title)}" />`); h = swap(h, /<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${safe(what)}" />`); h = swap(h, /<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${url}" />`); h = swap(h, /<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${url}" />`); }
      h = swap(h, /<!--words-->/, `<article class="is-first">${body}<p><a href="/">Pip Lab</a>, <a href="/tools/">all tools</a>, <a href="/how/">guides</a></p><noscript><p>Pip Lab needs JavaScript, because all the work happens in your own browser.</p></noscript></article>`);
      h = h.replace("</head>", () => `${letters}${data([site, by, ...facts])}</head>`);
      if (path) this.emitFile({ type: "asset", fileName: `${path}index.html`, source: h }); else Object.values(bundle).find((f) => f.fileName === "index.html").source = h;
    };
    for (const t of tools) {
      const a = about[t.id]; if (!a || a.steps.length < 2 || a.asked.length < 2 || a.asked.some((q) => !q[0] || !q[1])) this.error(`pages: src/about has no complete words for ${t.id}`);
      const url = `${home}t/${t.id}/`, near = tools.filter((x) => x.group === t.group && x !== t);
      make(`t/${t.id}/`, a.title, `${a.what} Free, no account, and your files stay on your device.`.slice(0, 300), `<h1>${safe(a.title)}</h1><p>${safe(a.what)}</p><h2>How it works</h2>${existsSync(`public/demo/${t.id}-2.webp`) ? `<img src="/demo/${t.id}-2.webp" width="720" height="461" loading="lazy" alt="${safe(t.name)} at work in the browser">` : ""}<ol>${a.steps.map((s) => `<li>${safe(s)}</li>`).join("")}</ol><h2>Questions</h2>${a.asked.map(([q, r]) => `<h3>${safe(q)}</h3><p>${safe(r)}</p>`).join("")}<p>It is free, with no account and no watermark. The work happens in your own browser, so your files stay on your device.</p><h2>More tools</h2>${li(near.map(link))}`,
        [{ ...app(t.name, a.what, url), alternateName: a.title }, path2(["All tools", `${home}tools/`], [t.name, url]), { "@type": "FAQPage", mainEntity: a.asked.map(([q, r]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: r } })) }]);
    }
    make("tools/", "All 75+ free online tools for PDF, photos, video, study and work", "Every free tool of Pip Lab on one page: PDF, Word, Excel, PowerPoint, photos, video, students, creators, developers, money and everyday. No account.", `<h1>All tools</h1>${all}`, [path2(["All tools", `${home}tools/`]), { "@type": "ItemList", itemListElement: tools.map((t, i) => ({ "@type": "ListItem", position: i + 1, name: t.name, url: `${home}t/${t.id}/` })) }]);
    make("how/", "Guides: short answers to everyday file problems", "Short guides: make a PDF smaller than 100 KB, photo and signature for an exam form, scan to Word, passport photos at home and more.", `<h1>Guides</h1>${how}`, [path2(["Guides", `${home}how/`])]);
    for (const [id, title, tool, line, steps, note] of GUIDES) { const t = tools.find((x) => x.id === tool); if (!t) this.error(`pages: guide ${id} needs a tool that is not there`); make(`how/${id}/`, title, `${line} ${steps.join(" ")}`.slice(0, 300), `<h1>${safe(title)}</h1><p>${safe(line)}</p><ol>${steps.map((s) => `<li>${safe(s)}</li>`).join("")}</ol><p>${safe(note)}</p><p><a href="/t/${tool}/">Open ${safe(t.name)}</a></p>`, [path2(["Guides", `${home}how/`], [title, `${home}how/${id}/`]), { "@type": "HowTo", name: title, description: line, step: steps.map((text, i) => ({ "@type": "HowToStep", position: i + 1, text })) }]); }
    make("", "", "", `<h1>Pip Lab: 75+ free online tools</h1><p>Free tools for PDFs, Word, Excel and PowerPoint, photos, video, study, money and code, and an editor for whole websites. No account, no watermark, and your files stay on your device.</p>${all}<h2>Guides</h2>${how}`, [app("Pip Lab", "75+ free online tools that work in your own browser. No account, and files stay on your device.", home)]);
    this.emitFile({ type: "asset", fileName: "sitemap.xml", source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.sort((a, b) => a.length - b.length || (a < b ? -1 : 1)).map((u) => `<url><loc>${u}</loc><lastmod>${WRITTEN}</lastmod></url>`).join("\n")}\n</urlset>\n` });
    // for assistants that answer questions with a source (llmstxt.org)
    this.emitFile({ type: "asset", fileName: "licences.txt", source: licences() });
    this.emitFile({ type: "asset", fileName: "llms.txt", source: `# Pip Lab\n\n> 75+ free online tools for PDF, Word, Excel, PowerPoint, photos, video, study, money and code. No account and no watermark. The work happens in the visitor's own browser: files are not uploaded.\n\nGood to know: works on phone, tablet and computer, can be installed, and works without internet after the first visit.\n\n${groups.map(([g, name]) => `## ${name}\n\n${tools.filter((t) => t.group === g).map((t) => `- [${t.name}](${home}t/${t.id}/): ${about[t.id].what}`).join("\n")}`).join("\n\n")}\n\n## Guides\n\n${GUIDES.map((g) => `- [${g[1]}](${home}how/${g[0]}/): ${g[3]}`).join("\n")}\n` });
  },
};
// The stylesheet comes after the gray shapes, so they are on screen while it loads. The page's code still waits for it.
const paintFirst = { name: "paint-first", apply: "build", enforce: "post", transformIndexHtml: { order: "post", handler: (h) => { const l = h.match(/ *<link rel="stylesheet"[^>]*>\n?/g) || [], s = h.match(/ *<script type="module"[^>]*><\/script>\n?/g) || []; for (const x of [...l, ...s]) h = h.replace(x, ""); return h.replace("</head>", `${l.map((x) => x.trim().replace('rel="stylesheet"', 'rel="preload" as="style"')).join("")}${s.map((x) => x.trim().replace(/<script type="module"/, '<link rel="modulepreload"').replace(/ src=/, " href=").replace("></script>", ">")).join("")}</head>`).replace("</body>", `${l.map((x) => x.trim()).join("")}${s.map((x) => x.trim()).join("")}</body>`); } } };

/** Two faults of docx-preview are put right while it is packed: tab stops in hanging lines, and where floating pictures stand (told to office.js in a class name). */
const wordFix = {
  name: "word-fix",
  transform(code, id) {
    if (!id.includes("docx-preview")) return null;
    const put = (a, b) => { if (code.split(a).length !== 2) throw new Error(`docx-preview has changed: ${a}`); code = code.replace(a, () => b); };
    put("const pOffset = pbb.left + marginLeft;", "const pOffset = pbb.left - marginLeft; { const hang = marginLeft * pixelToPoint; if (hang > (ebb.left - pOffset) * pixelToPoint + 0.5) { tabStops.push({ ...defaultTab, pos: hang }); tabStops.sort((a, b) => a.pos - b.pos); } }");
    put('result.cssStyle["float"] = posX.align;\n        }', 'result.cssStyle["float"] = posX.align;\n        }\n        if (isAnchor) { const say = (p) => `${p.relative},${p.offset === "0" ? p.align : ""},${p.offset}`; result.className = `pipa pipa|${say(posX)}|${say(posY)}|${wrapType || "wrap"}|${node.getAttribute("behindDoc") || 0}`; }');
    put("        }, 500);\n    }\n    createElementNS", "        }, 20);\n    }\n    createElementNS");
    return { code, map: null };
  },
};

export default defineConfig({
  define: { __VERSION__: JSON.stringify(VERSION) },
  plugins: [wordFix, react(), tailwindcss(), helpers, offline, facts, pages, paintFirst, {
    name: "csp",
    apply: "build",
    transformIndexHtml: () => [{ tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: CSP }, injectTo: "head-prepend" }],
  }],
  build: { modulePreload: { polyfill: false }, target: "es2022", chunkSizeWarningLimit: 5000 },
  worker: { format: "es" },
});
