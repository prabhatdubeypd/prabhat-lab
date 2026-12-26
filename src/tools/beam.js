import { join } from "./remote.js";

/* Files straight from one browser to the other, over the same Wi-Fi. Our message server only helps the two to find each other:
   it passes on how to reach each device in the local network. The files never go through it, and the line between the devices is locked. */
const LOW = 1 << 21, HIGH = 1 << 23, FULL = 4e6, FOLD = 8e6;
const gathered = (pc) => new Promise((ok) => { if (pc.iceGatheringState === "complete") return ok(); const t = setTimeout(ok, 3000); pc.addEventListener("icegatheringstatechange", () => { if (pc.iceGatheringState === "complete") { clearTimeout(t); ok(); } }); });

/** side: "screen" shows the code, "phone" opened it. on.state: "wait" | "found" | "on" | "off" | "far"; on.got(file); on.move({ name, done, size, out }) */
export function beam(code, side, on) {
  let pc, line, over = false, coming = null, far, turn = "", asked, sending = Promise.resolve();
  const ready = (ch) => {
    line = ch; ch.binaryType = "arraybuffer"; ch.bufferedAmountLowThreshold = LOW; ch.onopen = () => { clearTimeout(far); clearInterval(asked); on.state("on"); }; ch.onclose = () => { if (line !== ch || over) return; coming = null; on.move(null); on.state("off"); if (side === "phone") hello(); };
    ch.onmessage = ({ data }) => {
      if (typeof data === "string") { let m; try { m = JSON.parse(data); } catch { return; } if (m.name !== undefined) coming = { name: String(m.name).replace(/[\\/:*?"<>|\p{Cc}]/gu, "_").slice(0, 180) || "file", type: String(m.type || ""), size: Number(m.size) || 0, had: 0, loose: 0, parts: [], done: [] }; else if (m.end && coming) { const c = coming; coming = null; on.move(null); if (c.had === c.size) on.got(new File([...c.done, ...c.parts], c.name, { type: c.type })); else on.bad?.(`${c.name} did not arrive whole. Send it again.`); } else if (m.drop) { coming = null; on.move(null); } return; }
      const c = coming; if (!c) return; c.parts.push(data); c.had += data.byteLength; c.loose += data.byteLength; if (c.loose > FOLD) { c.done.push(new Blob(c.parts)); c.parts = []; c.loose = 0; } on.move({ name: c.name, done: c.had, size: c.size });
    };
  };
  const make = () => { pc?.close(); pc = new RTCPeerConnection(); clearTimeout(far); far = setTimeout(() => on.state("far"), 20000); on.state("found"); };
  const hear = async (m) => {
    try {
      if (m.hello && side === "screen") { if (m.hello === turn && line?.readyState === "open") return; turn = m.hello; make(); ready(pc.createDataChannel("files")); await pc.setLocalDescription(await pc.createOffer()); await gathered(pc); net.say({ offer: pc.localDescription.sdp, to: turn }); }
      else if (m.offer && side === "phone" && m.to === turn) { clearInterval(asked); make(); pc.ondatachannel = (e) => ready(e.channel); await pc.setRemoteDescription({ type: "offer", sdp: m.offer }); await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc); net.say({ answer: pc.localDescription.sdp, to: turn }); }
      else if (m.answer && side === "screen" && m.to === turn && pc.signalingState === "have-local-offer") await pc.setRemoteDescription({ type: "answer", sdp: m.answer });
    } catch { on.state("far"); }
  };
  const hello = () => { clearInterval(asked); turn = crypto.randomUUID().slice(0, 8); const go = () => net.say({ hello: turn }); go(); asked = setInterval(go, 6000); };
  const net = join(code, side, { hear, state: (s) => { if (s === "on" && line?.readyState !== "open") { if (side === "phone") hello(); on.state("wait"); } } });
  const one = async (f, stop) => {
    const ch = line, PART = Math.min(262144, pc.sctp?.maxMessageSize || 65536), room = () => new Promise((ok, no) => { const end = () => { ch.removeEventListener("bufferedamountlow", low); ch.removeEventListener("close", shut); }, low = () => { end(); ok(); }, shut = () => { end(); no(new Error("The other device went away.")); }; ch.addEventListener("bufferedamountlow", low); ch.addEventListener("close", shut); });
    ch.send(JSON.stringify({ name: f.name, size: f.size, type: f.type }));
    for (let i = 0; i < f.size; i += FULL) { const b = await f.slice(i, i + FULL).arrayBuffer(); for (let k = 0; k < b.byteLength; k += PART) { if (stop?.aborted) { ch.send(JSON.stringify({ drop: 1 })); on.move(null); stop.throwIfAborted(); } if (ch.readyState !== "open") throw new Error("The other device went away."); if (ch.bufferedAmount > HIGH) await room(); ch.send(b.slice(k, k + PART)); on.move({ name: f.name, done: Math.min(f.size, i + k + PART), size: f.size, out: true }); } }
    ch.send(JSON.stringify({ end: 1 })); on.move(null);
  };
  return { send: (files, stop) => { const p = sending.then(async () => { if (line?.readyState !== "open") throw new Error("The other device is not connected."); for (const f of files) await one(f, stop); }); sending = p.catch(() => {}); return p; }, close: () => { over = true; clearTimeout(far); clearInterval(asked); net.close(); line?.close(); pc?.close(); } };
}
