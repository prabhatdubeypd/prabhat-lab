// How Pip looks: the shape, eyes, finish and color somebody chose.
import { COLOURS, EYES, FINISHES, SHAPES } from "./components/pip/content.ts";

/** Things to wear, and how many files somebody has made when each one is theirs. */
export const WEAR = [["Nothing", 0], ["Cap", 5], ["Glasses", 15], ["Bow", 30], ["Headphones", 60], ["Crown", 100], ["Party hat", 200]].map(([label, from]) => ({ label, from }));
export const FIRST = { shape: 0, eyes: 0, finish: 1, colour: 0, wear: 0 };
const PARTS = { shape: SHAPES, eyes: EYES, finish: FINISHES, colour: COLOURS, wear: WEAR };
/** What was saved, or the first look where a saved number no longer exists. */
export const safe = (l) => Object.fromEntries(Object.entries(PARTS).map(([k, list]) => [k, list[l?.[k]] ? l[k] : FIRST[k]]));
