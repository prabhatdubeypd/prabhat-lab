// Bringing files in and out. Everything here treats the input as hostile.
import { unzip, zip, strToU8 } from "fflate";

export const LIMITS = { files: 4000, one: 25 * 1024 * 1024, all: 150 * 1024 * 1024 };
const SKIP = /(^|\/)(node_modules|\.git|__MACOSX|\.DS_Store|Thumbs\.db)(\/|$)/;
// secrets people drop by accident: never bring them in, so they can never be published
const SECRET = /(^|\/)(\.env(\.(?!example$|sample$)[^/]*)?|id_rsa|id_ed25519|[^/]+\.(pem|p12|pfx|keystore|jks))$/i;
const TEXT = /\.(html?|css|scss|less|m?js|cjs|jsx|tsx?|json|md|markdown|txt|svg|xml|csv|ya?ml|toml|py|java|c|cpp|h|go|rs|rb|php|sh|sql|vue|svelte|ini|conf|gitignore|example)$|(^|\/)(LICENSE|README|Dockerfile|Makefile)$/i;

export const isText = (path) => TEXT.test(path);
export const sizeOf = (body) => (typeof body === "string" ? new Blob([body]).size : body.byteLength);

/** One clean relative path, or null when it tries to climb out or is malformed. */
export function cleanPath(raw) {
  const parts = String(raw).replace(/\\/g, "/").split("/").filter((p) => p && p !== ".");
  if (!parts.length || parts.length > 20) return null;
  // eslint-disable-next-line no-control-regex
  if (parts.some((p) => p === ".." || p.length > 120 || /[\u0000-\u001f<>:"|?*]/.test(p) || /^(__proto__|constructor|prototype)$/.test(p))) return null;
  return parts.join("/");
}

const decode = (path, bytes) => {
  if (!isText(path)) return bytes;
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { return bytes; }
};

const ENV = /(^|\/)\.env(\.development)?(\.local)?$/;
const words = (bytes) => new TextDecoder().decode(bytes);
const BUILT = /^(dist|build|out|coverage|\.next|\.nuxt|\.output|\.svelte-kit|\.vercel|\.netlify|\.cache)\//;
const PICTURE = /\.(png|jpe?g|gif|webp|avif|ico|woff2?|ttf|otf|svg)$/i;
const rank = (p) => (isText(p) ? 0 : PICTURE.test(p) ? 1 : 2);

/** Decides from names and sizes alone, before anything is read. Code comes first, so a folder of videos can never push it out. */
export function choose(list) {
  const left = { secret: [], big: [], bad: [], built: 0 };
  let items = [];
  for (const { raw, size } of list) {
    if (SKIP.test(raw)) continue;
    const path = cleanPath(raw);
    if (path) items.push({ raw, path, size }); else left.bad.push(String(raw).slice(0, 80));
  }
  // a dropped folder or a GitHub zip wraps everything in one folder: take it off
  const top = items[0]?.path.split("/")[0];
  const wrapped = items.length > 0 && items.every((f) => f.path.startsWith(`${top}/`));
  if (wrapped) items = items.map((f) => ({ ...f, path: f.path.slice(top.length + 1) }));
  if (items.some((f) => f.path === "package.json") && items.some((f) => f.path.startsWith("src/"))) {
    const n = items.length;
    items = items.filter((f) => !BUILT.test(f.path));
    left.built = n - items.length;
  }
  const take = new Map();
  const envs = new Map(); // read for the preview, never kept as files
  let all = 0;
  for (const f of items.sort((a, b) => rank(a.path) - rank(b.path) || a.size - b.size)) {
    if (ENV.test(f.path) && f.size < 100000 && envs.size < 20) envs.set(f.raw, f.path);
    else if (SECRET.test(f.path)) left.secret.push(f.path);
    else if (f.size > LIMITS.one || all + f.size > LIMITS.all || take.size >= LIMITS.files) left.big.push(f.path);
    else { all += f.size; take.set(f.raw, f.path); }
  }
  return { take, envs, left, name: wrapped ? top : "" };
}

/** Takes [path, bytes] pairs; returns the files plus what was left out and why. */
export function gather(pairs) {
  const { take, envs, left, name } = choose(pairs.map(([raw, b]) => ({ raw, size: b.byteLength })));
  const files = {}, env = {};
  for (const [raw, bytes] of pairs) if (envs.has(raw)) env[envs.get(raw)] = words(bytes);
  for (const [raw, bytes] of pairs) if (take.has(raw)) files[take.get(raw)] = decode(take.get(raw), bytes);
  return { files, envs: env, left, name };
}

const unpackZip = (bytes, filter) => new Promise((done, fail) => unzip(bytes, { filter }, (e, out) => (e ? fail(new Error("This zip could not be opened.")) : done(out))));
export async function readZip(bytes) {
  // the first pass only reads the list, so a zip bomb never opens
  const list = [];
  await unpackZip(bytes, (f) => { if (!f.name.endsWith("/") && list.length < 60000) list.push({ raw: f.name, size: f.originalSize }); return false; });
  const { take, envs, left, name } = choose(list);
  const out = await unpackZip(bytes, (f) => take.has(f.name) || envs.has(f.name));
  const env = Object.fromEntries(Object.entries(out).filter(([raw]) => envs.has(raw)).map(([raw, b]) => [envs.get(raw), words(b)]));
  return { envs: env, files: Object.fromEntries(Object.entries(out).filter(([raw]) => take.has(raw)).map(([raw, b]) => [take.get(raw), decode(take.get(raw), b)])), left, name };
}

export async function readDrop(items) {
  const out = [];
  const walk = async (entry, base) => {
    if (out.length > 30000 || SKIP.test(entry.name)) return;
    if (entry.isFile) {
      const file = await new Promise((ok, no) => entry.file(ok, no));
      out.push([base + entry.name, file]);
    } else {
      const reader = entry.createReader();
      for (;;) {
        const some = await new Promise((ok, no) => reader.readEntries(ok, no));
        if (!some.length) break;
        for (const e of some) await walk(e, base + entry.name + "/");
      }
    }
  };
  // entries must be taken before the first await: the browser empties the list after it
  const entries = [...items].map((i) => i.webkitGetAsEntry?.()).filter(Boolean);
  for (const e of entries) await walk(e, "");
  return readFiles(out);
}

/** pairs of [path, File] from a drop or a file picker */
export async function readFiles(list) {
  if (list.length === 1 && /\.zip$/i.test(list[0][0])) {
    if (list[0][1].size > LIMITS.all) throw new Error("This zip is larger than 150 MB.");
    return { name: list[0][0].replace(/\.zip$/i, ""), ...(await readZip(new Uint8Array(await list[0][1].arrayBuffer()))) };
  }
  const { take, envs, left, name } = choose(list.map(([raw, f]) => ({ raw, size: f.size })));
  const files = {}, env = {};
  for (const [raw, file] of list) if (envs.has(raw)) env[envs.get(raw)] = await file.text();
  for (const [raw, file] of list) if (take.has(raw)) files[take.get(raw)] = decode(take.get(raw), new Uint8Array(await file.arrayBuffer()));
  return { files, envs: env, left, name };
}

export const makeZip = (files) => new Promise((ok, no) =>
  zip(Object.fromEntries(Object.entries(files).map(([p, b]) => [p, typeof b === "string" ? strToU8(b) : b])), { level: 6 }, (e, d) => (e ? no(e) : ok(d))));

/** Names a project reads from its .env file. */
export function settingsIn(files) {
  const code = Object.entries(files).filter(([p, b]) => typeof b === "string" && /\.(m?[jt]sx?|html)$/.test(p) && !/\.config\./.test(p)).map(([, b]) => b);
  const names = code.flatMap((b) => [...b.matchAll(/import\.meta\.env\.([A-Z][A-Z0-9_]*)|%(VITE_[A-Z0-9_]+)%|process\.env\.((?:REACT_APP|NEXT_PUBLIC|PUBLIC|VITE)_[A-Z0-9_]+)/g)].map((m) => m[1] || m[2] || m[3]));
  // "const env = import.meta.env" hides the names, so then every public-looking name in the code counts
  if (code.some((b) => /import\.meta\.env(?!\s*\??\.\s*[A-Z])(?![\w$])/.test(b))) names.push(...code.flatMap((b) => b.match(/\b(?:VITE|REACT_APP|NEXT_PUBLIC|PUBLIC)_[A-Z0-9_]*[A-Z0-9]\b/g) || []));
  return [...new Set(names)].filter((k) => !/^(MODE|DEV|PROD|SSR|BASE_URL)$/.test(k)).sort();
}
