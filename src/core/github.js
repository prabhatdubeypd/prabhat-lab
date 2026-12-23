// Public repositories can be opened without signing in. Nothing is sent but the address.
import { gather, LIMITS } from "./files.js";

export function readLink(text) {
  const m = String(text).trim().match(/^(?:https?:\/\/)?(?:www\.)?(?:github\.com\/)?([\w-]{1,39})\/([\w.-]{1,100}?)(?:\.git)?(?:\/tree\/([\w./-]{1,100}))?\/?$/);
  return m && !/^\.+$/.test(m[2]) ? { owner: m[1], repo: m[2], branch: m[3] } : null;
}

export async function openRepo(link, onStep = () => {}) {
  const at = readLink(link);
  if (!at) throw new Error("Paste a link like github.com/name/project.");
  const api = async (path) => {
    const r = await fetch(`https://api.github.com/repos/${at.owner}/${at.repo}${path}`);
    if (r.status === 404) throw new Error("GitHub has no public project at that address.");
    if (r.status === 403 || r.status === 429) throw new Error("GitHub allows 60 of these an hour from one connection. Try again later.");
    if (!r.ok) throw new Error(`GitHub answered with an error (${r.status}).`);
    return r.json();
  };
  const branch = at.branch || (await api("")).default_branch;
  const { tree, truncated } = await api(`/git/trees/${encodeURIComponent(branch)}?recursive=1`);
  const list = tree.filter((f) => f.type === "blob" && !/(^|\/)node_modules\//.test(f.path));
  if (truncated || list.length > 600) throw new Error("This project has more than 600 files. Download its zip and drop that instead.");
  if (list.reduce((n, f) => n + f.size, 0) > LIMITS.all) throw new Error("This project is larger than 150 MB.");
  const pairs = [];
  const queue = [...list];
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let f = queue.shift(); f; f = queue.shift()) {
      const path = f.path.split("/").map(encodeURIComponent).join("/");
      const r = await fetch(`https://raw.githubusercontent.com/${at.owner}/${at.repo}/${branch.split("/").map(encodeURIComponent).join("/")}/${path}`);
      if (!r.ok) throw new Error(`Could not fetch ${f.path}.`);
      pairs.push([`${at.repo}/${f.path}`, new Uint8Array(await r.arrayBuffer())]);
      onStep(pairs.length, list.length);
    }
  }));
  return { ...gather(pairs), name: at.repo };
}
