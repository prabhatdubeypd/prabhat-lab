// Why the browser did not listen, in plain words. "network" does not mean that the internet is off: Chrome and Edge send the voice to their own
// listening service, and say "network" whenever that service does not answer for a moment.
export const TRIES = 2; // so many times it quietly starts again before anybody is told
const WHY = { "not-allowed": "The microphone is not allowed. Allow it in the settings of this page.", "service-not-allowed": "This browser does not allow talking. Try Chrome, Edge or Safari.", "audio-capture": "No microphone was found.", "language-not-supported": "This browser cannot hear that language." };
export const why = (code) => code === "network" ? (navigator.onLine === false ? "You are offline, and listening needs the internet. You can type instead." : "Your browser’s listening service did not answer. Press the microphone to try again, or type.") : WHY[code] || "Listening stopped. Try again.";
/** Worth starting again by itself? */
export const again = (code, tries) => code === "network" && navigator.onLine !== false && tries < TRIES;
