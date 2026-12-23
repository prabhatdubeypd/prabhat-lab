import { useSyncExternalStore } from "react";
// Counts files that this page itself sends anywhere, so “nothing is uploaded” is a number that can be checked. It looks only at whether there is a file, never at what is in it.
let n = 0; const subs = new Set(), files = (b) => (b instanceof Blob || b instanceof ArrayBuffer || ArrayBuffer.isView(b) || b instanceof ReadableStream ? 1 : b instanceof FormData ? [...b.values()].filter((v) => v instanceof Blob).length : 0);
const note = (b) => { const k = b ? files(b) : 0; if (k) { n += k; subs.forEach((f) => f()); } };
const real = window.fetch, send = XMLHttpRequest.prototype.send, beacon = navigator.sendBeacon;
window.fetch = function (a, o) { note(o?.body ?? (a instanceof Request ? a.body : null)); return real.call(this, a, o); };
XMLHttpRequest.prototype.send = function (b) { note(b); return send.call(this, b); };
if (beacon) navigator.sendBeacon = function (u, b) { note(b); return beacon.call(navigator, u, b); };
const hear = (f) => { subs.add(f); return () => subs.delete(f); };
export const useSent = () => useSyncExternalStore(hear, () => n);
