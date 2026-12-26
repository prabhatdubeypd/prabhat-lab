// Reads the total, the day and the shop from photos of bills. Everything happens on the device.
import { withReader } from "./ocr.js";
import { readBill } from "./payoff.js";
import { daysOf, kindOf } from "./spend.js";
import { asData, canvas, picture, shrink, toBlob } from "./use.js";

export async function billsFrom(files, rules, { step, signal }) {
  const out = []; let i = 0; await step(0, "Getting the text reader. The first time downloads about 6 MB.");
  await withReader("eng", signal, (p) => step((i + p) / files.length, files.length > 1 ? `Reading bill ${i + 1} of ${files.length}` : "Reading the bill").catch(() => {}), async (w) => { for (const f of files) {
    const p = await picture(f), k = Math.min(2.5, Math.max(1, 1500 / Math.max(p.w, p.h)), 2400 / Math.max(p.w, p.h)) || 1, c = canvas(p.w * k, p.h * k), g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.filter = "grayscale(1) contrast(1.35)"; g.drawImage(p.img, 0, 0, c.width, c.height); const { data } = await w.recognize(c), r = readBill(data.text || "", daysOf), photo = await asData(await toBlob(shrink(p.img, 1100), "image/jpeg", 0.6)); c.width = 0; p.img.close?.(); out.push({ ...r, photo, kind: kindOf(`${r.shop} ${data.text}`.slice(0, 600), rules), sure: data.confidence > 55 && r.total > 0 }); i++; } });
  return out;
}
