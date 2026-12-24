import one from "./one.txt?raw";
import two from "./two.txt?raw";
import { parse } from "./parse.js";

export const ABOUT = parse(`${one}\n${two}`);
