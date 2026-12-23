// Values from .env files. They are used by the preview only: they never become project files,
// so they cannot end up in a link, a zip or a version.
import { secretsIn } from "./share.js";
import { settingsIn } from "./files.js";

/** The files a dev server reads, weakest first. */
const ORDER = [".env", ".env.development", ".env.local", ".env.development.local"];

export function parseEnv(text) {
  const out = {};
  for (const line of String(text).replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z_]\w*)\s*=\s*(.*)$/);
    if (!m || /^(__proto__|constructor|prototype)$/.test(m[1])) continue;
    const quoted = m[2].match(/^(["'`])(.*?)\1/);
    out[m[1]] = quoted ? quoted[2] : m[2].replace(/\s+#.*$/, "").trim();
  }
  for (const k of Object.keys(out)) out[k] = out[k].replace(/\$\{(\w+)\}/g, (all, n) => (n !== k ? out[n] ?? "" : ""));
  return out;
}

/**
 * envs: { path: text }. Keeps only what the page code asks for by name. Anything else in the file
 * (database passwords, service keys) is dropped here and never stored.
 */
export function readEnv(envs, files) {
  const paths = Object.keys(envs).filter((p) => ORDER.includes(p.split("/").pop()));
  const depth = Math.min(...paths.map((p) => p.split("/").length));
  const all = {};
  for (const name of ORDER) for (const p of paths) if (p.split("/").length === depth && p.split("/").pop() === name) Object.assign(all, parseEnv(envs[p]));
  const env = {}, refused = [];
  for (const name of settingsIn(files)) {
    if (!all[name]) continue;
    if (secretsIn({ x: all[name] }).length) refused.push(name);
    else env[name] = all[name];
  }
  return { env, refused, idle: paths.length > 0 && !Object.keys(env).length && !refused.length };
}

/** What a published page gets: public settings the page code asks for. The rest is held back. */
export function publicEnv(env = {}, files) {
  const give = {}, held = [];
  for (const name of settingsIn(files)) {
    if (!env[name]) continue;
    if (/^(VITE|REACT_APP|NEXT_PUBLIC|PUBLIC)_/.test(name) && !/SECRET|SERVICE_ROLE|PRIVATE|PASSWORD|PASSWD/.test(name) && !secretsIn({ x: env[name] }).length) give[name] = env[name];
    else held.push(name);
  }
  return { give, held };
}

export const envNote = ({ env, refused, idle }) => [
  idle && "The page asks for nothing from .env, so none of it was used or kept.",
  Object.keys(env).length > 0 && `Read ${Object.keys(env).join(", ")} from .env, so live data can load. The .env file itself is never shared.`,
  refused.length > 0 && `Did not use ${refused.join(", ")}, because it is a secret key. A web page must never hold one.`,
].filter(Boolean);
