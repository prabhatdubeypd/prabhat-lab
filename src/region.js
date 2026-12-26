// Where somebody is, guessed from the clock of the device. Nothing is looked up and nothing is sent. It decides the order of the tools and the first currency.
const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { return ""; } })(), tongue = navigator.language || "en-US";
export const india = /Kolkata|Calcutta/.test(tz);
export const american = !india && (/^America\/|^Pacific\/Honolulu/.test(tz) && !/Mexico|Bogota|Lima|Sao_Paulo|Argentina|Santiago|Caracas/.test(tz));
const euro = /^Europe\/(?!London|Zurich|Oslo|Stockholm|Copenhagen|Warsaw|Prague|Budapest|Istanbul|Moscow|Kiev|Kyiv)/.test(tz);
export const currency = india ? "₹" : /London|Belfast/.test(tz) ? "£" : euro ? "€" : /Dubai/.test(tz) ? "AED" : "$";
/** How numbers, days and English words are written and said for this person. */
export const ENGLISH = india ? "en-IN" : american ? "en-US" : /^en\b/.test(tongue) ? tongue : "en-GB";
export const place = india ? "en-IN" : tongue;
const HERE = new Set(["gst", "upi-poster", "khata", "hindi-typing", "biodata", "form-kit", "salary-slip", "rent-receipt"]), WEST = ["creator", "job", "office", "shop", "safe", "exam", "teacher", "wedding", "form"];
/** Tools made for India come last for everybody else. */
export const near = (l) => (india ? l : [...l].sort((a, b) => HERE.has(a.id) - HERE.has(b.id)));
export const sets = (l) => (india ? l : WEST.map((k) => l.find((x) => x[0] === k)).filter(Boolean));
