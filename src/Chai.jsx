import { useEffect, useState } from "react";
import { Coffee, IndianRupee } from "lucide-react";
import { Sheet } from "./Bar.jsx";
import { CopyBtn, Num, Seg } from "./tools/kit.jsx";
import { num, phone } from "./tools/use.js";

const UPI = "prabhatdubey.com@ptyes";
const link = (n) => `upi://pay?pa=${UPI}&pn=${encodeURIComponent("Prabhat Dubey")}&tn=${encodeURIComponent("Chai for Pip")}&cu=INR${n > 0 ? `&am=${n.toFixed(2)}` : ""}`;

/** A thank-you, only for those who want to. The payment happens in the person's own UPI app: this page never sees it. */
export default function Chai() {
  const [open, setOpen] = useState(false);
  return <><button type="button" className="b lime" onClick={() => setOpen(true)}><Coffee size={16} />Buy Pip a chai</button>{open && <Cup close={() => setOpen(false)} />}</>;
}
export function Cup({ close }) {
  const [pick, setPick] = useState(20), [own, setOwn] = useState(""), [svg, setSvg] = useState(""), n = Math.min(100000, Math.max(0, pick || num(own))), to = link(n);
  useEffect(() => { let on = true; import("uqr").then((m) => on && setSvg(m.renderSVG(to, { border: 2, ecc: "M" })), () => {}); return () => { on = false; }; }, [to]);
  const pay = <a className="b lime" href={to}><IndianRupee size={16} />{n ? `Pay ₹${n} in a UPI app` : "Open a UPI app"}</a>;
  return <Sheet label="Buy Pip a chai" close={close}><p>Every tool stays free, with or without a chai. Thank you for helping.</p>
    <Seg label="How much" value={pick} onChange={setPick} options={[[20, "₹20"], [50, "₹50"], [100, "₹100"], [0, "Other"]]} />{!pick && <Num label="Your amount" unit="₹" value={own} onChange={setOwn} />}
    {phone() && <div className="row">{pay}</div>}
    <div className="cup"><i role="img" aria-label="UPI QR code" dangerouslySetInnerHTML={{ __html: svg }} /><div><b>{phone() ? "Or scan it from another phone" : "Scan with any UPI app"}</b><p className="hush">Google Pay, PhonePe, Paytm or BHIM. Check that the name is Prabhat Dubey before you pay.</p><p className="mono">{UPI}</p><CopyBtn text={UPI}>Copy UPI ID</CopyBtn></div></div></Sheet>;
}
