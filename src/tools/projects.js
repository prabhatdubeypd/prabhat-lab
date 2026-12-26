// Photos somebody was still working on. They have their own place, so the rest of the site does not have to load them.
import { openDB } from "idb";
import { canvas, toBlob } from "./use.js";

const MOST = 12, db = () => openDB("lab-projects", 1, { upgrade(d) { d.createObjectStore("meta", { keyPath: "id" }); d.createObjectStore("data"); } });
let open; const store = () => (open ??= db().catch((e) => { open = null; throw e; }));
const packed = new WeakMap();
/** A canvas becomes a file only once, however often the project is saved. */
const pack = (c, type) => { let b = packed.get(c); if (!b) { b = toBlob(c, type, 0.95); packed.set(c, b); } return b; };
const unpack = async (b) => { const i = await createImageBitmap(b), c = canvas(i.width, i.height); c.getContext("2d").drawImage(i, 0, 0); i.close(); packed.set(c, Promise.resolve(b)); return c; };

export async function keep({ id, name, png }, d, thumb) {
  const data = { ...d, orig: undefined, img: await pack(d.img, png ? "image/png" : "image/jpeg"), base: d.base ? await pack(d.base, png ? "image/png" : "image/jpeg") : null, mask: d.mask ? await pack(d.mask, "image/png") : null, items: await Promise.all(d.items.map(async (o) => (o.type === "pic" ? { ...o, img: await pack(o.img, "image/png") } : o))) };
  const t = (await store()).transaction(["meta", "data"], "readwrite"); t.objectStore("meta").put({ id, name, png, thumb, at: Date.now() }); t.objectStore("data").put(data, id);
  const all = (await t.objectStore("meta").getAll()).sort((a, b) => b.at - a.at); for (const x of all.slice(MOST)) { t.objectStore("meta").delete(x.id); t.objectStore("data").delete(x.id); } await t.done;
}
export const projects = async () => { try { return (await (await store()).getAll("meta")).sort((a, b) => b.at - a.at); } catch { return []; } };
export async function reopen(id) { const d = await (await store()).get("data", id); if (!d) throw new Error("That project is gone."); return { ...d, img: await unpack(d.img), base: d.base ? await unpack(d.base) : null, mask: d.mask ? await unpack(d.mask) : null, items: await Promise.all(d.items.map(async (o) => (o.type === "pic" ? { ...o, img: await unpack(o.img) } : o))) }; }
export async function forget(id) { const t = (await store()).transaction(["meta", "data"], "readwrite"); t.objectStore("meta").delete(id); t.objectStore("data").delete(id); await t.done; }
export async function forgetAll() { const t = (await store()).transaction(["meta", "data"], "readwrite"); t.objectStore("meta").clear(); t.objectStore("data").clear(); await t.done; }
