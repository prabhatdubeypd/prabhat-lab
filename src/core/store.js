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

const hash = async (body) => {
  const bytes = typeof body === "string" ? new TextEncoder().encode("t" + body) : body;
  const sum = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(sum)].map((b) => b.toString(16).padStart(2, "0")).join("");
};

export const listProjects = async () => (await (await db).getAll("projects")).sort((a, b) => b.changed - a.changed);
export const getProject = async (id) => (await db).get("projects", id);
export const getFiles = async (id) => (await (await db).get("files", id)) || {};

export async function createProject(name, files, extra = {}) {
  const project = { id: crypto.randomUUID(), name: (name || "Untitled").slice(0, 60), made: Date.now(), changed: Date.now(), ...extra };
  const tx = (await db).transaction(["projects", "files"], "readwrite");
  await Promise.all([tx.objectStore("projects").put(project), tx.objectStore("files").put(files, project.id), tx.done]);
  await saveVersion(project.id, files, "First version");
  return project;
}

export async function saveFiles(id, files) {
  const tx = (await db).transaction(["projects", "files"], "readwrite");
  const project = await tx.objectStore("projects").get(id);
  if (!project) return;
  await Promise.all([tx.objectStore("projects").put({ ...project, changed: Date.now() }), tx.objectStore("files").put(files, id), tx.done]);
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
  await Promise.all([...pairs.map(([, h, b]) => tx.objectStore("blobs").put(b, h)), tx.objectStore("versions").put(version), tx.done]);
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
  for (const v of versions) if (v.project === id) tx.objectStore("versions").delete(v.id);
  for (const key of await tx.objectStore("blobs").getAllKeys()) if (!kept.has(key)) tx.objectStore("blobs").delete(key);
  tx.objectStore("files").delete(id);
  tx.objectStore("projects").delete(id);
  await tx.done;
}
