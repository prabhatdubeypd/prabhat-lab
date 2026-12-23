// Publishes to the person's own GitHub, straight from their browser. The token stays in memory and goes only to api.github.com.
import { bundle, pagesOf } from "./bundle.js";
import { sizeOf } from "./files.js";

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "my-site";
export { slug };

const isPage = (p) => /\.html?$/i.test(p);

/** Plain websites go up as they are. Anything that needs building becomes finished pages. at: the folder it will live in. */
export async function site(files, env, at = "/") {
  let pages = pagesOf(files);
  if (!pages.length) throw new Error("Add an index.html file first.");
  const app = Object.hasOwn(files, "package.json") && Object.hasOwn(files, "index.html");
  if (app) pages = pages.filter((p) => !p.includes("/")); // other html files are documents or go up from public/ as they are
  const rooted = Object.entries(files).some(([p, b]) => typeof b === "string" && /\.(html?|css)$/i.test(p) && /(?:(?:src|href|poster|action)\s*=\s*["']?|url\(\s*["']?)\/(?!\/)/i.test(b));
  const builds = app || rooted || pages.some((p) => /type\s*=\s*["']?module/i.test(String(files[p])));
  if (!builds) return { ...files, ".nojekyll": "" };
  const out = { ".nojekyll": "" };
  for (const p of pages) {
    const r = await bundle(files, { page: p, publish: at, env });
    const bad = r.problems.find((x) => x.kind !== "virtual" && x.kind !== "env");
    if (bad) throw new Error(`Fix this first: ${bad.file} ${bad.text}`);
    out[p.replace(/^public\//, "")] = r.html;
    for (const f of r.used) out[f.replace(/^public\//, "")] ??= files[f];
  }
  for (const [p, b] of Object.entries(files)) {
    if (p.startsWith("public/")) out[p.slice(7)] ??= b;
    else if (!app && !isPage(p)) out[p] ??= b;
  }
  // addresses like /about have no file of their own: GitHub shows this page for them, and the app finds its way
  if (app) out["404.html"] ??= out["index.html"];
  return out;
}

export async function publish({ token, name, known, source, env, withCode, onStep }) {
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const call = async (method, path, body, again = 0) => {
    const r = await fetch(`https://api.github.com${path}`, { method, headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" }, body: body && JSON.stringify(body) });
    const data = r.status === 204 ? null : await r.json().catch(() => null);
    // GitHub asks big uploads to slow down now and then
    if ((r.status === 429 || (r.status === 403 && (r.headers.get("retry-after") || /rate limit/i.test(data?.message || "")))) && again < 6) {
      const s = Math.min(Number(r.headers.get("retry-after")) || 60, 300);
      onStep(`GitHub asked for a short pause. Going on in ${s} seconds. Keep this page open…`); await wait(s * 1000);
      return call(method, path, body, again + 1);
    }
    if (r.status === 401) throw new Error("GitHub did not accept this token. Make a new one.");
    return { ok: r.ok, status: r.status, data };
  };
  const must = async (what, ...a) => { const r = await call(...a); if (!r.ok) throw new Error(`${what} did not work (${r.status}${r.data?.message ? `: ${r.data.message}` : ""}).`); return r.data; };

  onStep("Building your pages…");
  const pages = await site(source, env, `/${name}/`);
  onStep("Signing in to GitHub…");
  const { login } = await must("Signing in", "GET", "/user");
  const repo = `/repos/${login}/${name}`;
  const there = await call("GET", repo);
  // never write into a project the Lab did not make
  if (there.ok && known !== `${login}/${name}`) throw new Error(`You already have a GitHub project called ${name}. Choose another name.`);
  if (!there.ok) { onStep("Making the project…"); await must("Making the project", "POST", "/user/repos", { name, auto_init: true, private: false, description: "Made in the Lab at prabhatdubey.com" }); }
  // from here on the project is ours, even when a later step fails
  const id = `${login}/${name}`;
  try {
    const head = async (branch) => { for (let i = 0; i < 6; i++) { const r = await call("GET", `${repo}/git/ref/heads/${branch}`); if (r.ok) return r.data.object.sha; if (branch !== "main") return null; await new Promise((ok) => setTimeout(ok, 700)); } throw new Error("GitHub is still preparing the project. Try again in a minute."); };
    const sent = new Map(); // a file both branches need goes up once
    const push = async (branch, files) => {
      const tree = [];
      const heavy = Object.values(files).filter((b) => typeof b !== "string" || sizeOf(b) >= 200000).length; let n = 0;
      for (const [path, body] of Object.entries(files)) {
        if (typeof body === "string" && sizeOf(body) < 200000) tree.push({ path, mode: "100644", type: "blob", content: body });
        else {
          n++;
          if (!sent.has(body)) {
            onStep(`Sending file ${n} of ${heavy}…`);
            const bytes = typeof body === "string" ? new TextEncoder().encode(body) : body; let s = "";
            for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
            sent.set(body, (await must("Sending a file", "POST", `${repo}/git/blobs`, { content: btoa(s), encoding: "base64" })).sha);
          }
          tree.push({ path, mode: "100644", type: "blob", sha: sent.get(body) });
        }
      }
      const parent = await head(branch);
      const { sha } = await must("Sending the files", "POST", `${repo}/git/trees`, { tree });
      const commit = await must("Saving", "POST", `${repo}/git/commits`, { message: "Published from the Lab", tree: sha, parents: parent ? [parent] : [] });
      if (parent) await must("Saving", "PATCH", `${repo}/git/refs/heads/${branch}`, { sha: commit.sha });
      else await must("Saving", "POST", `${repo}/git/refs`, { ref: `refs/heads/${branch}`, sha: commit.sha });
    };
    if (withCode) { onStep("Sending your code…"); await push("main", source); }
    onStep("Sending your website…"); await push("gh-pages", pages);
    const on = await call("POST", `${repo}/pages`, { source: { branch: "gh-pages", path: "/" } });
    if (!on.ok && on.status !== 409) throw new Error(`The files are on GitHub, but the website could not be switched on (${on.status}).`);
    const info = await call("GET", `${repo}/pages`);
    return { id, url: info.data?.html_url || `https://${login}.github.io/${name}/` };
  } catch (e) { e.made = id; throw e; }
}
