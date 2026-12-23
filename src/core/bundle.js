// Turns a project into ONE html document that runs in a sandboxed frame with no
// origin of its own: it cannot read the Lab, its storage, or anybody's sign-in.
import { transform } from "sucrase";
import { init, parse } from "es-module-lexer";
import harness from "./harness.js?raw";

const MIME = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", avif: "image/avif", svg: "image/svg+xml", ico: "image/x-icon", mp4: "video/mp4", webm: "video/webm", mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", woff: "font/woff", woff2: "font/woff2", ttf: "font/ttf", otf: "font/otf", json: "application/json", css: "text/css", pdf: "application/pdf" };
const ext = (p) => p.split(".").pop().toLowerCase();
const outside = (u) => /^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(u);

const CDN = "https://esm.sh https://cdn.jsdelivr.net https://unpkg.com https://cdnjs.cloudflare.com https://cdn.tailwindcss.com";
const FONTS = "https://fonts.googleapis.com https://fonts.gstatic.com";
/** open: your own work in the editor. locked: a page a stranger shared; nothing can leave it. */
export const POLICY = {
  open: `default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' data: blob: https:; style-src 'unsafe-inline' data: https:; img-src data: blob: https:; media-src data: blob: https:; font-src data: https:; connect-src data: blob: https:; worker-src blob: data:; form-action 'none'; base-uri 'none'; frame-src 'none'; object-src 'none'`,
  locked: `default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' data: blob: ${CDN}; style-src 'unsafe-inline' data: ${CDN} ${FONTS}; img-src data: blob:; media-src data: blob:; font-src data: ${CDN} ${FONTS}; connect-src data: blob:; worker-src blob:; form-action 'none'; base-uri 'none'; frame-src 'none'; object-src 'none'`,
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

export async function bundle(files, { page, policy = "open", publish = false } = {}) {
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

  const css = (path, text, seen = new Set([path])) => String(text)
    .replace(/@import\s+(?:url\()?\s*["']?([^"')\s;]+)["']?\s*\)?([^;]*);/g, (all, ref, media) => {
      const hit = resolve(files, path, ref);
      if (!hit || seen.has(hit)) return hit ? "" : all;
      seen.add(hit);
      const inner = css(hit, files[hit], seen);
      return media.trim() ? `@media ${media}{${inner}}` : inner;
    })
    .replace(/url\(\s*(["']?)([^"')]+)\1\s*\)/g, (all, q, ref) => {
      const hit = resolve(files, path, ref);
      return hit ? `url("${asset(hit)}")` : all;
    });

  const npm = (name) => {
    const [, pkg, sub = ""] = name.match(/^((?:@[^/]+\/)?[^/]+)(\/.*)?$/) || [];
    if (!pkg || !/^(@[a-z0-9._~-]+\/)?[a-z0-9._~-]+$/i.test(pkg)) return null;
    const version = (n) => (/^[\^~]?\d[\w.+-]*$/.test(packages[n] || "") ? `@${packages[n]}` : "");
    // one copy of React for every library, or hooks break
    const deps = ["react", "react-dom"].filter((d) => d !== pkg && version(d)).map((d) => d + version(d)).join(",");
    return `https://esm.sh/${pkg}${version(pkg)}${sub}${deps && pkg !== "react" ? `?deps=${deps}` : ""}`;
  };

  function link(path, code) {
    let list;
    try { [list] = parse(code, path); } catch (e) { problems.push({ file: path, text: `Could not read this file: ${e.message}` }); return ""; }
    let out = "", last = 0;
    for (const { specifier: n, start: s, end: e } of list) {
      if (typeof n !== "string") continue;
      const quoted = /["'`]/.test(code[s]); // import("x") counts its quotes, import "x" does not
      let to = n;
      if (!outside(n)) {
        const local = /^[./]/.test(n) || n.startsWith("@/");
        const hit = local ? resolve(files, n.startsWith("@/") ? "src/_" : path, n.startsWith("@/") ? `./${n.slice(2)}` : n) : null;
        if (hit) { const raw = /\?raw$/.test(n); to = `lab/${hit}${raw ? "?raw" : ""}`; load(hit, raw); }
        else if (local) { problems.push({ file: path, text: `Cannot find "${n}".` }); to = "lab/missing"; imports[to] = dataUrl("text/javascript", "export default undefined"); }
        else { const url = npm(n); if (url) imports[n] = url; }
      }
      out += code.slice(last, s) + (quoted ? JSON.stringify(to) : to);
      last = e;
    }
    return (out + code.slice(last))
      .replace(/new URL\(\s*(["'`])([^"'`]+)\1\s*,\s*import\.meta\.url\s*\)/g, (all, q, ref) => { const hit = resolve(files, path, ref); return hit ? `new URL(${JSON.stringify(asset(hit))})` : all; })
      .replace(/\bimport\.meta\.env\b/g, "globalThis.__env");
  }

  function compile(path, text) {
    const kind = ext(path);
    const transforms = kind === "ts" ? ["typescript"] : kind === "tsx" ? ["typescript", "jsx"] : kind === "jsx" || /<[A-Za-z>]/.test(text) ? ["jsx"] : [];
    if (!transforms.length) return text;
    try { return transform(text, { transforms, jsxRuntime: "automatic", production: true, filePath: path }).code; } catch (e) {
      if (kind === "js" || kind === "mjs") return text; // "<" was only a comparison
      problems.push({ file: path, text: e.message }); return "";
    }
  }

  function load(path, raw) {
    const key = `lab/${path}${raw ? "?raw" : ""}`;
    if (done.has(key)) return;
    done.add(key);
    const kind = ext(path);
    let code;
    if (raw) code = `export default ${JSON.stringify(String(files[path]))}`;
    else if (kind === "css") {
      const text = css(path, files[path]);
      const names = [...new Set([...text.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]))];
      code = `const s=document.createElement("style");s.textContent=${JSON.stringify(text)};document.head.append(s);export default ${path.endsWith(".module.css") ? JSON.stringify(Object.fromEntries(names.map((n) => [n, n]))) : "s.textContent"}`;
    } else if (kind === "json") {
      try { JSON.parse(files[path]); code = `export default ${files[path]}`; } catch { problems.push({ file: path, text: "This JSON is not valid." }); code = "export default null"; }
    } else if (/^(m?js|jsx|tsx?)$/.test(kind)) code = link(path, compile(path, String(files[path])));
    else code = `export default ${JSON.stringify(asset(path))}`;
    imports[key] = dataUrl("text/javascript", `${code}\n//# sourceURL=${path}`);
  }

  const at = page && Object.hasOwn(files, page) ? page : pagesOf(files)[0];
  if (!at) return { html: "", page: null, problems: [{ file: "", text: "Add an index.html file to see a preview." }] };
  const doc = new DOMParser().parseFromString(String(files[at]), "text/html");
  // the project may not loosen the rules, move the base or jump away by itself
  doc.querySelectorAll('base, meta[http-equiv="Content-Security-Policy" i], meta[http-equiv="refresh" i]').forEach((n) => n.remove());

  for (const el of doc.querySelectorAll('link[rel~="stylesheet"][href]')) {
    const hit = resolve(files, at, el.getAttribute("href"));
    if (hit) { const s = doc.createElement("style"); s.textContent = css(hit, files[hit]).replace(/<\/style/gi, "<\\/style"); if (el.media) s.media = el.media; el.replaceWith(s); }
    else if (!outside(el.getAttribute("href"))) problems.push({ file: at, text: `Cannot find "${el.getAttribute("href")}".` });
  }
  for (const el of doc.querySelectorAll("style")) el.textContent = css(at, el.textContent);
  for (const el of doc.querySelectorAll("[style]")) el.setAttribute("style", css(at, el.getAttribute("style")));
  for (const el of doc.querySelectorAll("img, source, video, audio, track, input[type=image], link[rel~=icon], image, object, embed")) {
    for (const name of ["src", "href", "poster", "data", "xlink:href"]) {
      const hit = resolve(files, at, el.getAttribute(name));
      if (hit) el.setAttribute(name, asset(hit));
    }
    if (el.hasAttribute("srcset")) el.setAttribute("srcset", el.getAttribute("srcset").split(",").map((part) => { const [u, ...size] = part.trim().split(/\s+/); const hit = resolve(files, at, u); return [hit ? asset(hit) : u, ...size].join(" "); }).join(", "));
  }
  let inline = 0;
  for (const el of doc.querySelectorAll("script")) {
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
      el.setAttribute("src", dataUrl("text/javascript", `${files[hit]}\n//# sourceURL=${hit}`));
    }
  }

  const add = (tag, set) => { const n = doc.createElement(tag); set(n); return n; };
  const map = add("script", (n) => { n.type = "importmap"; n.textContent = JSON.stringify({ imports }).replace(/</g, "\\u003c"); });
  if (publish) {
    // a finished page for a real address: no preview helpers, no preview limits
    doc.head.prepend(add("meta", (n) => n.setAttribute("charset", "utf-8")), add("script", (n) => { n.textContent = 'globalThis.__env={MODE:"production",DEV:false,PROD:true,SSR:false,BASE_URL:"./"}'; }), ...(Object.keys(imports).length ? [map] : []));
    return { html: `<!doctype html>\n${doc.documentElement.outerHTML}`, page: at, problems };
  }
  doc.head.prepend(
    add("meta", (n) => n.setAttribute("charset", "utf-8")),
    add("meta", (n) => { n.setAttribute("http-equiv", "Content-Security-Policy"); n.setAttribute("content", POLICY[policy]); }),
    add("script", (n) => { n.textContent = `window.__lab=${JSON.stringify({ page: at, locked: policy === "locked" })};\n${harness}`; }),
    map,
  );
  return { html: `<!doctype html>\n${doc.documentElement.outerHTML}`, page: at, problems };
}
