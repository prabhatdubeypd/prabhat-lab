// How Pip looks: the shape, eyes, finish and colour somebody chose.
import { COLOURS, EYES, FINISHES, SHAPES } from "./components/pip/content.ts";

export const FIRST = { shape: 0, eyes: 0, finish: 1, colour: 0 };
const PARTS = { shape: SHAPES, eyes: EYES, finish: FINISHES, colour: COLOURS };
/** What was saved, or the first look where a saved number no longer exists. */
export const safe = (l) => Object.fromEntries(Object.entries(PARTS).map(([k, list]) => [k, list[l?.[k]] ? l[k] : FIRST[k]]));
