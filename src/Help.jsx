import { LifeBuoy, Mail, ShieldCheck } from "lucide-react";
import { CopyBtn } from "./tools/kit.jsx";
import Chai from "./Chai.jsx";
import { MAIL, mail, problem } from "./help.js";

/** At the foot of every page. */
export default function Help({ where }) {
  return <footer className="help"><p className="keep"><ShieldCheck size={20} aria-hidden="true" /><span><b>Your files stay with you.</b> They are never uploaded, and everything you save stays on your own device. <a href="#/privacy">See how</a></span></p><div><b>Need help?</b><p>Report a problem, ask a question or suggest a tool. Write to <a href={mail("Hello from Pip Lab")}>{MAIL}</a></p><p>Made by <a href="https://www.instagram.com/prabhatcreatives/" target="_blank" rel="noopener noreferrer">Prabhatcreatives on Instagram</a></p><p><a href="#/how">Guides</a> <a href="#/new">What’s new</a></p></div>
    <div className="row"><Chai /><a className="b deep" href={problem(where)}><LifeBuoy size={16} />Report a problem</a><a className="b" href={mail("Hello from Pip Lab")}><Mail size={16} />Send a message</a><CopyBtn text={MAIL}>Copy address</CopyBtn></div></footer>;
}
