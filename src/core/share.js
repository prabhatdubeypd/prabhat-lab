// A shared project travels inside its link (after the #), so no server ever receives or keeps it.
import { makeZip, readZip } from "./files.js";

export const MAX_LINK = 60000;

const RULES = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "a private key"],
  [/\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_[A-Za-z0-9_]{40,}/, "a GitHub token"],
  [/\bAKIA[0-9A-Z]{16}\b/, "an Amazon key"],
  [/\bsk-[A-Za-z0-9_-]{24,}/, "an AI key"],
  [/\bsk_live_[A-Za-z0-9]{16,}/, "a Stripe key"],
  [/\bsb_secret_[A-Za-z0-9_-]{16,}/, "a Supabase secret key"],
  [/\bxox[abprs]-[A-Za-z0-9-]{20,}/, "a Slack token"],
];
/** Keys that would become public with the project. */
export function secretsIn(files) {
  const out = [];
  for (const [path, body] of Object.entries(files)) {
    if (typeof body !== "string") continue;
    for (const [rule, what] of RULES) if (rule.test(body)) out.push({ path, what });
    for (const [token] of body.matchAll(/\beyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{10,}/g)) {
      try { if (JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).role === "service_role") out.push({ path, what: "a Supabase service key" }); } catch { /* not a token */ }
    }
  }
  return out;
}

export async function pack(name, files) {
  const bytes = await makeZip({ ...Object.fromEntries(Object.entries(files).map(([p, b]) => [`p/${p}`, b])), "p/.lab-name": name });
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function unpack(text) {
  if (text.length > MAX_LINK * 2) throw new Error("This link is too long.");
  let raw;
  try { raw = atob(text.replace(/-/g, "+").replace(/_/g, "/")); } catch { throw new Error("This link is damaged. Ask for it again."); }
  const { files } = await readZip(Uint8Array.from(raw, (c) => c.charCodeAt(0)));
  const label = files[".lab-name"];
  delete files[".lab-name"];
  const name = typeof label === "string" ? label : new TextDecoder().decode(label || new Uint8Array());
  return { name: name.slice(0, 60) || "Shared project", files };
}

export const fingerprint = async (text) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, "0")).join("");
