// Projects live in this browser. Nothing leaves it unless the person shares or publishes.
import { openDB } from "idb";

const db = openDB("prabhat-lab", 1, {
  upgrade(d) {
    d.createObjectStore("projects", { keyPath: "id" });
    d.createObjectStore("files");
    d.createObjectStore("versions", { keyPath: "id" }).createIndex("project", "project");
    d.createObjectStore("blobs");
  },
});

const known = new WeakMap();
const hash = async (body) => {
  if (typeof body !== "string" && known.has(body)) return known.get(body);
  const bytes = typeof body === "string" ? new TextEncoder().encode("t" + body) : body;
  const sum = await crypto.subtle.digest("SHA-256", bytes);
  const mark = [...new Uint8Array(sum)].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (typeof body !== "string") known.set(body, mark);
  return mark;
};

const written = new Set();
/** Text is kept in the record; everything else by fingerprint. */
async function split(files) {
  const text = {}, bins = {}, fresh = [];
  for (const [p, b] of Object.entries(files)) {
    if (typeof b === "string") text[p] = b;
    else { const h = await hash(b); bins[p] = h; if (!written.has(h)) fresh.push([h, b]); }
  }
  return { record: { v: 2, text, bins }, fresh };
}

export const listProjects = async () => (await (await db).getAll("projects")).sort((a, b) => b.changed - a.changed);
export const getProject = async (id) => (await db).get("projects", id);
export async function getFiles(id) {
  const d = await db;
  const got = await d.get("files", id);
  if (!got || got.v !== 2) return got || {};
  const bins = await Promise.all(Object.entries(got.bins).map(async ([p, h]) => { const b = await d.get("blobs", h); if (b) { known.set(b, h); written.add(h); } return [p, b]; }));
  return { ...got.text, ...Object.fromEntries(bins.filter(([, b]) => b)) };
}

export async function createProject(name, files, extra = {}) {
  const project = { id: crypto.randomUUID(), name: (name || "Untitled").slice(0, 60), made: Date.now(), changed: Date.now(), ...extra };
  const { record, fresh } = await split(files);
  const tx = (await db).transaction(["projects", "files", "blobs"], "readwrite");
  await Promise.all([tx.objectStore("projects").put(project), tx.objectStore("files").put(record, project.id), ...fresh.map(([h, b]) => tx.objectStore("blobs").put(b, h)), tx.done]);
  fresh.forEach(([h]) => written.add(h));
  await saveVersion(project.id, files, "First version");
  return project;
}

export async function saveFiles(id, files) {
  const { record, fresh } = await split(files);
  const tx = (await db).transaction(["projects", "files", "blobs"], "readwrite");
  const project = await tx.objectStore("projects").get(id);
  if (!project) return;
  await Promise.all([tx.objectStore("projects").put({ ...project, changed: Date.now() }), tx.objectStore("files").put(record, id), ...fresh.map(([h, b]) => tx.objectStore("blobs").put(b, h)), tx.done]);
  fresh.forEach(([h]) => written.add(h));
}

export async function updateProject(id, patch) {
  const d = await db;
  const next = { ...(await d.get("projects", id)), ...patch, id };
  await d.put("projects", next);
  return next;
}

/** A version stores each file by its fingerprint, so unchanged files are kept once. */
export async function saveVersion(project, files, note) {
  const pairs = await Promise.all(Object.entries(files).map(async ([p, b]) => [p, await hash(b), b]));
  const version = { id: crypto.randomUUID(), project, note: (note || "Saved").slice(0, 200), at: Date.now(), tree: Object.fromEntries(pairs.map(([p, h]) => [p, h])) };
  const tx = (await db).transaction(["blobs", "versions"], "readwrite");
  await Promise.all([...pairs.filter(([, h]) => !written.has(h)).map(([, h, b]) => tx.objectStore("blobs").put(b, h)), tx.objectStore("versions").put(version), tx.done]);
  return version;
}

export const listVersions = async (id) => (await (await db).getAllFromIndex("versions", "project", id)).sort((a, b) => b.at - a.at);

export async function versionFiles(version) {
  const d = await db;
  const all = await Promise.all(Object.entries(version.tree).map(async ([p, h]) => [p, await d.get("blobs", h)]));
  return Object.fromEntries(all.filter(([, b]) => b !== undefined));
}

export async function deleteProject(id) {
  const d = await db;
  const tx = d.transaction(["projects", "files", "versions", "blobs"], "readwrite");
  const versions = await tx.objectStore("versions").getAll();
  const kept = new Set(versions.filter((v) => v.project !== id).flatMap((v) => Object.values(v.tree)));
  const records = tx.objectStore("files");
  for (const key of await records.getAllKeys()) if (key !== id) Object.values((await records.get(key))?.bins || {}).forEach((h) => kept.add(h));
  written.clear();
  for (const v of versions) if (v.project === id) tx.objectStore("versions").delete(v.id);
  for (const key of await tx.objectStore("blobs").getAllKeys()) if (!kept.has(key)) tx.objectStore("blobs").delete(key);
  tx.objectStore("files").delete(id);
  tx.objectStore("projects").delete(id);
  await tx.done;
}
