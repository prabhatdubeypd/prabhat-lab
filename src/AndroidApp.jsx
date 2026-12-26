import { useEffect } from "react";
import { Download, Smartphone } from "lucide-react";
import { APP, haveApp } from "./fresh.js";

/** The Android app, given out by this site itself. */
export default function AndroidApp() {
  useEffect(() => { document.title = "Android app | Pip Lab"; scrollTo(0, 0); }, []);
  return <main className="tool"><header><span className="ic"><Smartphone size={24} /></span><div><h1>Pip Lab for Android</h1><p>Open files from WhatsApp, Gmail and Files with Pip Lab.</p></div></header>
    <div className="c pane">{location.hash.startsWith("#/app/words") && <p role="status"><b>To float words over your camera, get version 1.2 here. Install it, then press “Float the words” in the teleprompter again. Your script is still there.</b></p>}<p>Tap a PDF, photo, video or Office file in another app, and Pip Lab is in the “Open with” list. It is free, and your files stay on your phone.</p><p>The teleprompter can float its words over your phone’s camera, Snapchat, Instagram or any other app. A small window works at once. See-through words need one permission, and the app shows you the steps.</p><div className="row"><a className="b lime" href="/app/pip-lab.apk" download="pip-lab.apk" onClick={haveApp}><Download size={16} />Download for Android</a></div><p className="hush">Version {APP}, 0.6 MB. If you have an older one, install this over it. For Android 7 or newer, with Chrome.</p></div>
    <div className="c pane"><h2>How to put it on your phone</h2><ol className="points" style={{ listStyle: "decimal" }}><li>Download it on your phone and open the file.</li><li>Android asks if your browser may install apps. Allow it only if you are happy to, and turn it off again afterwards.</li><li>Press Install. Then open any file in WhatsApp and choose Pip Lab.</li></ol></div>
    <div className="c pane"><h2>Good to know</h2><ul className="points"><li>It is not in the Play Store, so Android may warn you about it. Download it only from lab.prabhatdubey.com.</li><li>The first file needs the internet once, and may ask you to press “Open my file”.</li><li>The tools update by themselves. The app only has to be downloaded again when this page shows a newer version.</li></ul></div></main>;
}
