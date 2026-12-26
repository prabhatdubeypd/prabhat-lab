import { sheet } from "../ui.js";
// Opens the talk with Pip, with a question that is already asked, or with the microphone on.
let waiting = null;
export const askPip = (q = "", talk = false) => { waiting = { q, talk }; sheet("ask"); };
export const taken = () => { const w = waiting; waiting = null; return w; };
