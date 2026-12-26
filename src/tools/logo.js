// The logo saved in the invoice tool, for pictures.
import { useEffect, useState } from "react";
import { get } from "./data.js";
import { contain } from "./use.js";

/** The saved logo as a picture, when it is wanted. */
export function useLogo(on) {
  const [img, setImg] = useState(null); useEffect(() => { const src = on && get("business", {})?.logo; let live = true; const i = new Image(); i.onload = () => live && setImg(i); if (src) i.src = src; return () => { live = false; setImg(null); }; }, [on]); return img;
}
export const drawLogo = (g, img, x, y, w, h) => { g.save(); g.shadowColor = "#0005"; g.shadowBlur = 12; contain(g, img, x, y, w, h); g.restore(); };
