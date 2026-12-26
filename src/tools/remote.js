import { LINE } from "../count.js";

/* A phone as the remote of a computer. The two find each other by a long random code that only the QR code holds.
   Between them go button names and the state of the buttons, through a small message server, and for slides the notes of the open slide. Never the script, the sound or the video. */
export const newCode = () => crypto.randomUUID().replace(/-/g, "");
export const isCode = (c) => /^[0-9a-f]{32}$/.test(c || "");
export const DOES = ["record", "roll", "top", "back", "slower", "faster", "next", "prev", "first", "dark"];

/** side: "screen" or "phone". Gives what the other side says to `hear`, and "on" or "off" to `state`. Comes back by itself after a break. */
export function join(code, side, { hear, state }) {
  const topic = `realtime:pip-${code}`, other = side === "phone" ? "screen" : "phone"; let ws, beat, again, n = 0, tries = 0, on = false, over = false;
  const put = (event, payload, to = topic) => { if (ws.readyState === 1) ws.send(JSON.stringify({ topic: to, event, payload, ref: String(++n), join_ref: "1" })); };
  const open = () => {
    if (over) return; ws = new WebSocket(`${LINE[0]}/realtime/v1/websocket?apikey=${LINE[1]}&vsn=1.0.0`);
    ws.onopen = () => { put("phx_join", { config: { broadcast: { ack: false, self: false }, presence: { key: "" }, postgres_changes: [], private: false } }); beat = setInterval(() => put("heartbeat", {}, "phoenix"), 25000); };
    ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m?.topic !== topic) return;
      if (m.event === "phx_reply" && m.ref === "1" && m.payload?.status === "ok") { on = true; tries = 0; state("on"); } else if (m.event === "broadcast" && m.payload?.event === other) hear(m.payload.payload || {}); else if (m.event === "phx_error" || m.event === "phx_close") ws.close(); };
    ws.onclose = () => { clearInterval(beat); on = false; n = 0; if (over) return; state("off"); again = setTimeout(open, Math.min(15000, 800 * 2 ** tries++)); };
  };
  open();
  return { say: (payload) => { if (on) put("broadcast", { type: "broadcast", event: side, payload }); return on; }, close: () => { over = true; clearTimeout(again); clearInterval(beat); ws?.close(); } };
}
