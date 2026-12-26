import { useEffect, useState } from "react";
import { Undo2, X } from "lucide-react";

/** Something was deleted from a list: ten seconds to bring it back. */
export default function Undo() {
  const [got, set] = useState(null);
  useEffect(() => { let t = 0; const on = (e) => { clearTimeout(t); set(e.detail); t = setTimeout(() => set(null), 10000); }; addEventListener("lab-undo", on); return () => { clearTimeout(t); removeEventListener("lab-undo", on); }; }, []);
  if (!got) return null;
  return <div className="undo" role="status"><span>{got.said || (got.n > 1 ? `${got.n} deleted` : "Deleted")}</span><button type="button" className="b lime" onClick={() => { got.back(); set(null); }}>{got.does ? got.does : <><Undo2 size={16} />Bring back</>}</button><button type="button" className="ib" aria-label="Close" onClick={() => set(null)}><X size={16} /></button></div>;
}
