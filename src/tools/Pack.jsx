import { useEffect, useMemo, useRef, useState } from "react";
import { Share2 } from "lucide-react";
import { Busy, Save } from "./kit.jsx";
import { WORDS, drawSticker, stickerFile } from "./pack.js";
import { canShare, canvas, shrink, useFonts, useTask, zipAll } from "./use.js";

function One({ p, i, word, fonts }) { const ref = useRef(null); useEffect(() => { drawSticker(p, i, word, ref.current); }, [p, i, word, fonts]); return <canvas ref={ref} width={512} height={512} aria-label={`Sticker, ${word || "no words"}`} />; }
/** Ten stickers at once. Every word can be changed, or taken away. */
export function Pack({ img, fine, mask, name }) {
  const [words, setWords] = useState(WORDS), [zip, setZip] = useState(null), task = useTask(), fonts = useFonts('900 40px "Inter Tight Variable"'), key = words.join("|");
  const p = useMemo(() => { const s = shrink(img, 1000), m = canvas(s.width, s.height); m.getContext("2d").drawImage(mask, 0, 0, s.width, s.height); return { img: s, fine: fine && shrink(fine, 1000), mask: m }; }, [img, fine, mask]);
  const make = () => task.run(async ({ step }) => { const l = []; for (let i = 0; i < 10; i++) { await step(i / 10, `Sticker ${i + 1} of 10`); const [b, x] = await stickerFile(drawSticker(p, i, words[i])); l.push([`${String(i + 1).padStart(2, "0")}-${(words[i] || "sticker").replace(/[^\p{L}\p{N}]+/gu, "-").toLowerCase()}.${x}`, b]); } setZip({ b: await zipAll(l), key, l }); });
  const files = zip?.key === key && zip.l.map(([n, b]) => new File([b], n, { type: b.type }));
  return <div className="stack"><ul className="stick10">{words.map((w, i) => <li key={i}><One p={p} i={i} word={w} fonts={fonts} /><input aria-label={`Words on sticker ${i + 1}`} value={w} maxLength={24} onChange={(e) => setWords(words.map((x, n) => (n === i ? e.target.value : x)))} /></li>)}</ul><Busy task={task} />
    {files ? <><Save blob={zip.b} name={`${name}-stickers.zip`} note="10 stickers" />{canShare(files[0], files[0].name) && navigator.canShare({ files }) && <button type="button" className="b" onClick={() => navigator.share({ files }).catch(() => {})}><Share2 size={16} />Send all ten</button>}<p className="hush">Each is 512 × 512 and under 100 KB, as WhatsApp and Telegram want it. In a chat, open Stickers, press Create and choose one.</p></> : <button type="button" className="b lime" style={{ justifySelf: "start" }} disabled={task.busy} onClick={make}>Save all ten</button>}</div>;
}
