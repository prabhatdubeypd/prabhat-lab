import { lazy, Suspense, useEffect, useState } from "react";
import Home from "./Home.jsx";
import View from "./View.jsx";

const Studio = lazy(() => import("./Studio.jsx"));

const read = () => location.hash.replace(/^#\/?/, "").split("/").map((p) => { try { return decodeURIComponent(p); } catch { return p; } });

export default function App() {
  const [[page, id, ...rest], set] = useState(read);
  useEffect(() => {
    const go = () => set(read());
    addEventListener("hashchange", go);
    return () => removeEventListener("hashchange", go);
  }, []);
  if (page === "edit" && id) return <Suspense fallback={<p className="wait">Opening the editor…</p>}><Studio key={id} id={id} /></Suspense>;
  if ((page === "view" && id) || (page === "gh" && id && rest[0])) return <View key={location.hash} from={page === "view" ? { packed: id } : { repo: `${id}/${rest[0]}` }} />;
  return <Home />;
}
