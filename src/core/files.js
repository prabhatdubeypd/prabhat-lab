// Bringing files in and out. Everything here treats the input as hostile.
import { unzip, zip, strToU8 } from "fflate";

export const LIMITS = { files: 1500, one: 10 * 1024 * 1024, all: 60 * 1024 * 1024 };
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

/** Takes [path, bytes] pairs; returns the files plus what was left out and why. */
export function gather(pairs) {
  const files = {};
  const left = { secret: [], big: [], bad: [] };
  let all = 0, count = 0;
  for (const [raw, bytes] of pairs) {
    if (SKIP.test(raw)) continue;
    const path = cleanPath(raw);
    if (!path) { left.bad.push(String(raw).slice(0, 80)); continue; }
    if (SECRET.test(path)) { left.secret.push(path); continue; }
    if (bytes.byteLength > LIMITS.one || all + bytes.byteLength > LIMITS.all || count >= LIMITS.files) { left.big.push(path); continue; }
    all += bytes.byteLength; count++;
    files[path] = decode(path, bytes);
  }
  // a dropped folder or a GitHub zip wraps everything in one folder: take it off
  const names = Object.keys(files);
  const top = names[0]?.split("/")[0];
  const wrapped = names.length > 0 && names.every((n) => n.startsWith(top + "/"));
  return { files: wrapped ? Object.fromEntries(names.map((n) => [n.slice(top.length + 1), files[n]])) : files, left, name: wrapped ? top : "" };
}

export function readZip(bytes) {
  let all = 0, count = 0;
  return new Promise((done, fail) => unzip(bytes, {
    // sizes are checked before anything is unpacked, so a zip bomb never opens
    filter: (f) => {
      if (f.name.endsWith("/") || SKIP.test(f.name)) return false;
      all += f.originalSize; count++;
      return f.originalSize <= LIMITS.one && all <= LIMITS.all && count <= LIMITS.files;
    },
  }, (e, out) => (e ? fail(new Error("This zip could not be opened.")) : done(gather(Object.entries(out))))));
}

export async function readDrop(items) {
  const out = [];
  const walk = async (entry, base) => {
    if (out.length > LIMITS.files || SKIP.test(entry.name)) return;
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
    if (list[0][1].size > LIMITS.all) throw new Error("This zip is larger than 60 MB.");
    return { name: list[0][0].replace(/\.zip$/i, ""), ...(await readZip(new Uint8Array(await list[0][1].arrayBuffer()))) };
  }
  const pairs = [];
  const big = [];
  for (const [path, file] of list) {
    if (SKIP.test(path)) continue;
    if (file.size > LIMITS.one) { big.push(path); continue; }
    pairs.push([path, new Uint8Array(await file.arrayBuffer())]);
  }
  const got = gather(pairs);
  got.left.big.push(...big);
  return got;
}

export const makeZip = (files) => new Promise((ok, no) =>
  zip(Object.fromEntries(Object.entries(files).map(([p, b]) => [p, typeof b === "string" ? strToU8(b) : b])), { level: 6 }, (e, d) => (e ? no(e) : ok(d))));
