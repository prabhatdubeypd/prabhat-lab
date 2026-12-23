// Turns a project into ONE html document that runs in a sandboxed frame with no
// origin of its own: it cannot read the Lab, its storage, or anybody's sign-in.
import { transform } from "sucrase";
import { init, parse } from "es-module-lexer";
import harness from "./harness.js?raw";
import live from "./live.js?raw";
import { settingsIn } from "./files.js";

export const MIME = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", avif: "image/avif", svg: "image/svg+xml", ico: "image/x-icon", mp4: "video/mp4", webm: "video/webm", mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", woff: "font/woff", woff2: "font/woff2", ttf: "font/ttf", otf: "font/otf", json: "application/json", wasm: "application/wasm", glb: "model/gltf-binary", gltf: "model/gltf+json", txt: "text/plain", csv: "text/csv", css: "text/css", pdf: "application/pdf" };
const ext = (p) => p.split(".").pop().toLowerCase();
/** Local files the page asks for while it runs get this address; the harness hands them over. */
const HOME = "https://preview.lab/";
// libraries that break when two copies of them load
const SINGLE = ["react", "react-dom", "three", "@react-three/fiber", "vue", "preact", "@emotion/react", "styled-components"];
const TAILWIND = /@import\s+["']tailwindcss["'/]|@theme\b|@apply\b|@tailwind\s/;
const made = new Map(); // compiled files by content, so an edit only compiles what changed
const outside = (u) => /^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(u);

const CDN = "https://esm.sh https://cdn.jsdelivr.net https://unpkg.com https://cdnjs.cloudflare.com https://cdn.tailwindcss.com";
const FONTS = "https://fonts.googleapis.com https://fonts.gstatic.com";
/** open: your own work in the editor. locked: a page a stranger shared; nothing can leave it. */
export const POLICY = {
  open: `default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' data: blob: https:; style-src 'unsafe-inline' data: https:; img-src data: blob: https:; media-src data: blob: https:; font-src data: blob: https:; connect-src data: blob: https: wss:; worker-src blob: data:; form-action 'none'; base-uri 'none'; frame-src 'none'; object-src 'none'`,
  locked: `default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' data: blob: ${CDN}; style-src 'unsafe-inline' data: ${CDN} ${FONTS}; img-src data: blob:; media-src data: blob:; font-src data: blob: ${CDN} ${FONTS}; connect-src data: blob:; worker-src blob:; form-action 'none'; base-uri 'none'; frame-src 'none'; object-src 'none'`,
};

function base64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
const toBytes = (b) => (typeof b === "string" ? new TextEncoder().encode(b) : b);
const dataUrl = (type, body) => `data:${type};base64,${base64(toBytes(body))}`;

export function resolve(files, from, ref) {
  if (!ref || outside(ref)) return null;
  let clean = ref.split(/[?#]/)[0];
  try { clean = decodeURIComponent(clean); } catch { /* keep it as written */ }
  const parts = clean.startsWith("/") ? [] : from.split("/").slice(0, -1);
  for (const p of clean.split("/")) {
    if (p === "..") parts.pop();
    else if (p && p !== ".") parts.push(p);
  }
  const at = parts.join("/");
  const tries = [at, ...["js", "jsx", "ts", "tsx", "mjs", "json"].map((e) => `${at}.${e}`), ...["html", "js", "jsx", "ts", "tsx"].map((e) => (at ? `${at}/index.${e}` : `index.${e}`)), `public/${at}`];
  return tries.find((t) => Object.hasOwn(files, t)) ?? null;
}

export const pagesOf = (files) => Object.keys(files).filter((p) => /\.html?$/i.test(p) && !/^(dist|build)\//.test(p)).sort((a, b) => a.split("/").length - b.split("/").length || a.localeCompare(b));

/** The html file behind an address, the way a normal web host finds it. */
export function pageAt(files, path) {
  let p = path.replace(/^\/+|\/+$/g, ""); try { p = decodeURIComponent(p); } catch { /* as written */ }
  return [p, `${p}.html`, p ? `${p}/index.html` : "index.html"].flatMap((x) => [x, `public/${x}`]).find((x) => /\.html?$/i.test(x) && Object.hasOwn(files, x)) || null;
}

export async function bundle(files, { page, policy = "open", publish = "", env = {}, start: first = "/", store, turn } = {}) {
  // publish: the folder the website will live in, like "/my-site/"
  const used = new Set();
  await init;
  const problems = [];
  const imports = {};
  const done = new Set();
  const assets = new Map();
  let packages = {};
  try { const p = JSON.parse(files["package.json"] || "{}"); packages = { ...p.devDependencies, ...p.dependencies }; } catch { problems.push({ file: "package.json", text: "package.json is not valid JSON." }); }

  const asset = (path) => {
    if (!assets.has(path)) assets.set(path, dataUrl(MIME[ext(path)] || "application/octet-stream", files[path]));
    return assets.get(path);
  };

  const big = (path) => files[path].length > (publish ? 4000 : 40000);
  const address = (path, always) => {
    if (!always && !big(path)) return asset(path);
    if (!publish) return HOME + path;
    used.add(path); return publish + encodeURI(path.replace(/^public\//, "")).replace(/[?#]/g, encodeURIComponent);
  };
  let tailwind = 0;

  const css = (path, text, seen = new Set([path])) => String(text)
    .replace(/@import\s+["']tailwindcss["'][^;]*;/g, (all) => all.replace(/\s+source\([^)]*\)/, ""))
    .replace(/@import\s+(?:url\()?\s*["']?([^"')\s;]+)["']?\s*\)?([^;]*);/g, (all, ref, media) => {
      const hit = resolve(files, path, ref);
      if (!hit || seen.has(hit)) return hit ? "" : all;
      seen.add(hit);
      const inner = css(hit, files[hit], seen);
      return media.trim() ? `@media ${media}{${inner}}` : inner;
    })
    .replace(/url\(\s*(["']?)([^"')]+)\1\s*\)/g, (all, q, ref) => {
      const hit = resolve(files, path, ref);
      return hit ? `url("${publish ? address(hit) : asset(hit)}")` : all;
    });

  const npm = (name) => {
    const [, pkg, sub = ""] = name.match(/^((?:@[^/]+\/)?[^/]+)(\/.*)?$/) || [];
    if (!pkg || !/^(@[a-z0-9._~-]+\/)?[a-z0-9._~-]+$/i.test(pkg)) return null;
    const version = (n) => (/^[\^~]?\d[\w.+-]*$/.test(packages[n] || "") ? `@${packages[n]}` : "");
    // these stay out of every other library and are found through the import map instead
    const shared = SINGLE.filter((d) => d !== pkg && packages[d]);
    for (const d of shared) if (!imports[d]) { imports[d] = "pending"; imports[d] = npm(d); }
    return `https://esm.sh/${pkg}${version(pkg)}${sub}${shared.length ? `?external=${shared.join(",")}` : ""}`;
  };
  const single = (d) => { const url = npm(d); const [base, query = ""] = url.split("?"); return { url, sub: (rest) => `${base}${rest}${query && `?${query}`}` }; };

  /** A file that is missing or made by a build tool: the names are there but empty, so the rest of the app still starts. */
  const empty = (key, clause) => {
    const names = [...clause.matchAll(/\{([^}]*)\}/g)].flatMap((m) => m[1].split(",")).map((x) => x.trim().replace(/^type\s+/, "").split(/\s+as\s+/)[0]).filter((x) => /^[\w$]+$/.test(x) && x !== "default");
    blanks[key] = [...new Set([...(blanks[key] || []), ...names])];
    imports[key] = dataUrl("text/javascript", `const n=undefined;export default n;${blanks[key].map((x) => `export const ${x}=n;`).join("")}`);
  };
  const blanks = {};

  // a frame without an address has no location: project code gets a stand-in
  const place = (code) => {
    const out = code.replace(/\b(window|document|self|globalThis)\.location\b/g, "window.__loc");
    return /\b(const|let|var|function|import)\b[^;=\n]*[\s{,(]location\b\s*[,}=)]|\(\s*\{?[^()]*\blocation\b[^()]*\}?\s*\)\s*=>/.test(out) ? out
      : out.replace(/(^|[^.\w$"'`/-])location(?=\s*\.\s*(pathname|search|hash|href|origin|host|hostname|protocol|port|replace|assign|reload)\b|\s*=\s*[^=])/g, "$1window.__loc");
  };

  function link(path, code) {
    let list;
    try { [list] = parse(code, path); } catch (e) { problems.push({ kind: "syntax", file: path, text: e.message }); return ""; }
    let out = "", last = 0;
    for (const { specifier: n, start: s, end: e, importStart: ss } of list) {
      if (typeof n !== "string") continue;
      const quoted = /["'`]/.test(code[s]); // import("x") counts its quotes, import "x" does not
      let to = n;
      const [name, query = ""] = n.split("?");
      if (/^(virtual:|~|\0)/.test(n)) { to = `lab/built/${n.replace(/\W/g, "_")}`; empty(to, code.slice(ss, e)); problems.push({ kind: "virtual", file: path, name: n, text: `"${n}" is made by a build tool.` }); }
      else if (!outside(n)) {
        const alias = /^[@~]\//.test(name) ? (Object.keys(files).some((f) => f.startsWith("src/")) ? "src/" : "") + name.slice(2) : null;
        const local = /^[./]/.test(name) || alias !== null;
        const hit = local ? resolve(files, alias !== null ? "_" : path, alias ?? name) : null;
        if (hit) { const as = query === "raw" || query === "url" ? query : ""; to = `lab/${hit}${as && `?${as}`}`; load(hit, as); }
        else if (local) { to = `lab/missing/${path}/${name}`; empty(to, code.slice(ss, e)); problems.push({ kind: "missing", file: path, name: n, text: `Cannot find "${n}".` }); }
        else if (/\burl\b/.test(query)) { to = `lab/url/${name}`; imports[to] = dataUrl("text/javascript", `export default ${JSON.stringify(npm(name)?.split("?")[0].replace("https://esm.sh/", "https://cdn.jsdelivr.net/npm/"))}`); }
        else if (/^node:|^(fs|path|os|child_process|crypto|http|https|net|express)$/.test(name)) { to = `lab/node/${name}`; empty(to, code.slice(ss, e)); problems.push({ kind: "node", file: path, name, text: `"${name}" only exists on a server.` }); }
        else {
          const url = npm(name);
          if (url && /^react-router(-dom)?$/.test(name) && !publish) { to = `lab/router/${name}`; imports[to] = dataUrl("text/javascript", `export * from ${JSON.stringify(url)};import * as r from ${JSON.stringify(url)};import {createElement as h} from "react";const l=window.__loc,s={initialEntries:[l.pathname+l.search+l.hash]};export const BrowserRouter=(p)=>h(r.MemoryRouter,{...s,...p}),HashRouter=BrowserRouter,createBrowserRouter=(x,o)=>r.createMemoryRouter(x,{...s,...o}),createHashRouter=createBrowserRouter;`); }
          else if (url && /^react-router(-dom)?$/.test(name)) { to = `lab/router/${name}`; imports[to] = dataUrl("text/javascript", `export * from ${JSON.stringify(url)};import * as r from ${JSON.stringify(url)};import {createElement as h} from "react";const b=globalThis.__base;export const BrowserRouter=(p)=>h(r.BrowserRouter,{basename:b,...p}),createBrowserRouter=(x,o)=>r.createBrowserRouter(x,{basename:b,...o});`); }
          else if (url && imports[name] === undefined) imports[name] = url;
          if (/\.css$/.test(name)) { to = `lab/css/${name}`; imports[to] = dataUrl("text/javascript", `const l=document.createElement("link");l.rel="stylesheet";l.href=${JSON.stringify(url.split("?")[0].replace("https://esm.sh/", "https://cdn.jsdelivr.net/npm/"))};document.head.append(l);export default ""`); delete imports[name]; }
        }
      }
      out += code.slice(last, s) + (quoted ? JSON.stringify(to) : to);
      last = e;
    }
    return place(out + code.slice(last))
      .replace(/new URL\(\s*(["'`])([^"'`]+)\1\s*,\s*import\.meta\.url\s*\)/g, (all, q, ref) => { const hit = resolve(files, path, ref); return hit ? `new URL(${JSON.stringify(address(hit))},globalThis.location.href)` : all; })
      .replace(/\bimport\.meta\.hot\b/g, "undefined")
      .replace(/\bimport\.meta\.env\b/g, "globalThis.__env");
  }

  const globs = (path, text) => {
    let n = 0, head = "";
    const out = text.replace(/import\.meta\.glob(?:<[^>]*>)?\(\s*(["'`])([^"'`]+)\1\s*(,\s*\{[^}]*\})?\s*\)/g, (all, q, pattern, opts = "") => {
      const from = pattern.startsWith("/") ? "" : path.split("/").slice(0, -1).join("/");
      const full = []; for (const part of `${from}/${pattern}`.split("/")) { if (part === "..") full.pop(); else if (part && part !== ".") full.push(part); }
      const rule = new RegExp(`^${full.join("/").replace(/[.+^$()|[\]\\]/g, "\\$&").replace(/\{([^}]*)\}/g, (x, y) => `(${y.split(",").join("|")})`).replace(/\*\*\//g, "<any>").replace(/\*/g, "[^/]*").replace(/<any>/g, "(.*/)?")}$`);
      const eager = /eager\s*:\s*true/.test(opts), only = /import\s*:\s*["']default["']/.test(opts), raw = /raw/.test(opts) ? "?raw" : /["']\??url["']/.test(opts) ? "?url" : "";
      const key = (f) => (pattern.startsWith("/") ? `/${f}` : from && f.startsWith(`${from}/`) ? `./${f.slice(from.length + 1)}` : `/${f}`);
      return `({${Object.keys(files).filter((f) => rule.test(f) && f !== path).map((f) => {
        if (!eager) return `${JSON.stringify(key(f))}:()=>import(${JSON.stringify(`/${f}${raw}`)})${only ? ".then(m=>m.default)" : ""}`;
        head += `import * as __g${++n} from ${JSON.stringify(`/${f}${raw}`)};`; return `${JSON.stringify(key(f))}:__g${n}${only ? ".default" : ""}`;
      }).join(",")}})`;
    });
    return head + out;
  };

  function compile(path, source) {
    const text = source.includes("import.meta.glob") ? globs(path, source) : source;
    const seen = `${path}\n${text}`;
    if (made.has(seen)) return made.get(seen);
    const code = build(path, text);
    if (made.size > 3000) made.clear();
    if (code) made.set(seen, code);
    return code;
  }
  function build(path, text) {
    const kind = ext(path);
    const transforms = kind === "ts" ? ["typescript"] : kind === "tsx" ? ["typescript", "jsx"] : kind === "jsx" || /<[A-Za-z>]/.test(text) ? ["jsx"] : [];
    if (!transforms.length) return text;
    try { return transform(text, { transforms, jsxRuntime: "automatic", production: true, filePath: path }).code; } catch (e) {
      if (kind === "js" || kind === "mjs") return text; // "<" was only a comparison
      problems.push({ kind: "syntax", file: path, line: e.loc?.line, text: e.message }); return "";
    }
  }

  function load(path, as) {
    const key = `lab/${path}${as ? `?${as}` : ""}`;
    if (done.has(key)) return;
    done.add(key);
    const kind = ext(path);
    let code;
    if (as === "raw") code = `export default ${JSON.stringify(String(files[path]))}`;
    else if (as === "url") code = `export default ${JSON.stringify(address(path))}`;
    else if (/^(vue|svelte|astro)$/.test(kind)) { problems.push({ kind: "framework", file: path, name: { vue: "Vue", svelte: "Svelte", astro: "Astro" }[kind], text: `.${kind} files need a build step.` }); code = "export default null"; }
    else if (kind === "css") {
      const text = css(path, files[path]);
      const tw = TAILWIND.test(text); if (tw) tailwind = /@tailwind\s/.test(text) ? 3 : 4;
      const names = [...new Set([...text.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]))];
      code = `const s=document.createElement("style");${tw ? 's.type="text/tailwindcss";' : ""}s.textContent=${JSON.stringify(text)};document.head.append(s);export default ${path.endsWith(".module.css") ? JSON.stringify(Object.fromEntries(names.map((n) => [n, n]))) : "s.textContent"}`;
    } else if (kind === "json") {
      try { JSON.parse(files[path]); code = `export default ${files[path]}`; } catch { problems.push({ file: path, text: "This JSON is not valid." }); code = "export default null"; }
    } else if (/^(m?js|jsx|tsx?)$/.test(kind)) code = link(path, compile(path, String(files[path])));
    else code = `export default ${JSON.stringify(address(path))}`;
    imports[key] = dataUrl("text/javascript", `${code}\n//# sourceURL=${path}`);
  }

  const at = page && Object.hasOwn(files, page) ? page : pagesOf(files)[0];
  if (!at) return { html: "", page: null, problems: [{ kind: "nopage", file: "", text: "There is no index.html file." }] };
  const doc = new DOMParser().parseFromString(String(files[at]).replace(/%([A-Z][A-Z0-9_]*)%/g, (all, k) => env[k] ?? ""), "text/html");
  // the project may not loosen the rules, move the base or jump away by itself
  doc.querySelectorAll('base, meta[http-equiv="Content-Security-Policy" i], meta[http-equiv="refresh" i]').forEach((n) => n.remove());

  for (const el of doc.querySelectorAll('link[rel~="stylesheet"][href]')) {
    const hit = resolve(files, at, el.getAttribute("href"));
    if (hit) { const s = doc.createElement("style"); s.textContent = css(hit, files[hit]).replace(/<\/style/gi, "<\\/style"); if (TAILWIND.test(s.textContent)) { s.type = "text/tailwindcss"; tailwind = /@tailwind\s/.test(s.textContent) ? 3 : 4; } if (el.media) s.media = el.media; el.replaceWith(s); }
    else if (!outside(el.getAttribute("href"))) problems.push({ file: at, text: `Cannot find "${el.getAttribute("href")}".` });
  }
  for (const el of doc.querySelectorAll("style")) el.textContent = css(at, el.textContent);
  for (const el of doc.querySelectorAll("[style]")) el.setAttribute("style", css(at, el.getAttribute("style")));
  for (const el of doc.querySelectorAll("img, source, video, audio, track, input[type=image], link[rel~=icon], link[rel=apple-touch-icon], link[rel=manifest], link[rel=preload], image, object, embed")) {
    for (const name of ["src", "href", "poster", "data", "xlink:href"]) {
      const hit = resolve(files, at, el.getAttribute(name));
      if (hit) el.setAttribute(name, address(hit, publish && el.localName === "link"));
    }
    if (el.hasAttribute("srcset")) el.setAttribute("srcset", el.getAttribute("srcset").split(",").map((part) => { const [u, ...size] = part.trim().split(/\s+/); const hit = resolve(files, at, u); return [hit ? address(hit) : u, ...size].join(" "); }).join(", "));
  }
  let inline = 0;
  for (const el of doc.querySelectorAll("script")) {
    if (!el.src && /^(|text\/javascript|module)$/.test(el.type)) el.textContent = place(el.textContent);
    const src = el.getAttribute("src");
    const hit = src && resolve(files, at, src);
    if (src && !hit) { if (!outside(src)) problems.push({ file: at, text: `Cannot find "${src}".` }); continue; }
    if (el.type === "module") {
      let key;
      if (hit) { load(hit); key = `lab/${hit}`; }
      else { key = `lab/inline-${inline++}`; imports[key] = dataUrl("text/javascript", link(at, compile("inline.js", el.textContent))); }
      el.removeAttribute("src");
      el.textContent = `import ${JSON.stringify(key)}`;
    } else if (hit) {
      // a data: address keeps defer and async working, which inline scripts ignore
      el.setAttribute("src", dataUrl("text/javascript", `${place(String(files[hit]))}\n//# sourceURL=${hit}`));
    }
  }

  // short names (react/jsx-runtime, three/addons/...) that libraries ask for by themselves
  if (Object.values(imports).some((u) => u.startsWith("https://esm.sh/"))) for (const d of SINGLE.filter((x) => packages[x])) {
    const one = single(d); imports[d] ??= one.url;
    for (const rest of { react: ["/jsx-runtime", "/jsx-dev-runtime"], "react-dom": ["/client", "/server"], three: ["/webgpu", "/tsl"] }[d] || []) imports[d + rest] ??= one.sub(rest);
    if (d === "three") { imports["three/examples/"] ??= `${one.url.split("?")[0]}/examples/`; imports["three/addons/"] ??= `${one.url.split("?")[0]}/examples/jsm/`; }
  }
  const config = String(files["vite.config.ts"] || files["vite.config.js"] || files["vite.config.mjs"] || "");
  const defines = [...(config.match(/\bdefine\s*:\s*\{([\s\S]*?)\}\s*,?\n/)?.[1] || "").matchAll(/["']?([A-Za-z_$][\w$]*)["']?\s*:/g)].map((m) => m[1]);
  const uses = settingsIn(files);
  const start = `globalThis.process??={env:${JSON.stringify({ ...env, NODE_ENV: publish ? "production" : "development" }).replace(/</g, "\\u003c")}};${defines.map((d) => `globalThis[${JSON.stringify(d)}]??={};`).join("")}`;

  const add = (tag, set) => { const n = doc.createElement(tag); set(n); return n; };
  const map = add("script", (n) => { n.type = "importmap"; n.textContent = JSON.stringify({ imports }).replace(/</g, "\\u003c"); });
  const tw = tailwind ? [add("script", (n) => { n.src = tailwind === 4 ? "https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4" : "https://cdn.tailwindcss.com"; })] : [];
  if (publish) {
    // a finished page for a real address: no preview helpers, no preview limits
    doc.head.prepend(add("meta", (n) => n.setAttribute("charset", "utf-8")), add("script", (n) => { n.textContent = `window.__at=${JSON.stringify(publish)};\n${live}\n` + 'globalThis.__env={MODE:"production",DEV:false,PROD:true,SSR:false,BASE_URL:"/",' + JSON.stringify(env).slice(1).replace(/</g, "\\u003c") + ";" + start; }), ...(Object.keys(imports).length ? [map] : []), ...tw);
    return { html: `<!doctype html>\n${doc.documentElement.outerHTML}`, page: at, problems, used: [...used] };
  }
  doc.head.prepend(
    add("meta", (n) => n.setAttribute("charset", "utf-8")),
    add("meta", (n) => { n.setAttribute("http-equiv", "Content-Security-Policy"); n.setAttribute("content", POLICY[policy]); }),
    add("script", (n) => { n.textContent = `window.__lab=${JSON.stringify({ start: first, store, turn, page: at, locked: policy === "locked", env, files: Object.keys(files).filter((p) => !/\.(m?[jt]sx?|css|html?|md)$/i.test(p) && !p.includes("package")) }).replace(/</g, "\\u003c")};\n${harness}\n${start}`; }),
    map,
    ...tw,
  );
  const gone = uses.filter((k) => !env[k]);
  if (gone.length) problems.push({ kind: "env", file: ".env", names: gone, text: `Missing values: ${gone.join(", ")}.` });
  return { html: `<!doctype html>\n${doc.documentElement.outerHTML}`, page: at, problems, uses };
}
