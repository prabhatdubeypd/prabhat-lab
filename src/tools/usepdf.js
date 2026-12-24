import { useEffect, useState } from "react";
import { openPdf } from "./pdf.js";

export const PDF = "application/pdf,.pdf", said = (n) => `${n} ${n === 1 ? "page" : "pages"}`;
/** One PDF that is closed again when the tool closes. */
export function usePdf(task, more) {
  const [pdf, setPdf] = useState(null);
  useEffect(() => () => { pdf?.close(); }, [pdf]);
  return [pdf, (f) => task.run(async () => setPdf(await openPdf(f, undefined, more))), () => setPdf(null)];
}
