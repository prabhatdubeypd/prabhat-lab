import { useEffect, useRef, useState } from "react";

/* The editor frame around every tool: the work in the middle, its options in one panel, a bar to choose which options, the main button in the top corner.
   It reads what a tool has drawn, so a tool only needs <div class="split"> with an options .pane and a .pane.live. */
const FIELDS = "input:not([type=file]):not([hidden]), select, textarea, .opts";
const word = (s) => (s || "").replace(/\s+/g, " ").trim();
/** Is there a real picture in it? A list with thumbnails or a form is not one. */
const pictured = (live) => [...live.querySelectorAll("canvas, img, video")].some((x) => x.offsetWidth >= 120 && !x.closest(".sheet, .order, .thumbs"));

/** Which button of the bar an option belongs to in a tool that makes a picture. */
function kindOf(el) {
  if (el.dataset.tab) return el.dataset.tab;
  if (el.querySelector("input[type=file]")) return "Files";
  if (el.querySelector(".pats, .signs, .pe-looks")) return "Style";
  const f = el.matches(FIELDS) ? el : el.querySelector(FIELDS); if (!f) return "";
  if (el.querySelector("input[type=color], .pe-dots")) return "Colors";
  if (f.type === "range") return "Adjust";
  if (f.type === "checkbox") return "check";
  if (f.matches("select, .opts")) return "Style";
  return "Words";
}
/** Sorts the options into groups. → [[name, [elements]]], and what always stays. */
function sort(panel, picture) {
  const kids = [...panel.children].filter((x) => !x.matches("style, script, [hidden], dialog")), always = [], groups = new Map(), put = (n, x) => { if (!groups.has(n)) groups.set(n, []); groups.get(n).push(x); };
  let last = "", wait = [];
  for (const [i, x] of kids.entries()) {
    if (x.matches("[role=alert], .busy, .prog, [role=status]") || (i === 0 && x.matches(".f:not(:has(> span)):has(> .opts)"))) { always.push(x); continue; }
    if (x.dataset.main !== undefined && !x.dataset.tab) continue;
    if (x.dataset.tab) { last = x.dataset.tab; put(last, x); continue; }
    if (!picture) { // a form: one group for each heading or closed part
      if (x.matches("h2, h3")) last = word(x.textContent).replace(/\s*\(.*\)$/, ""); else if (x.matches("details")) { last = word(x.querySelector("summary")?.textContent).replace(/\s*\(.*\)$/, ""); }
      put(last || "Details", x); continue; }
    if (x.matches("h2, h3")) { wait.push(x); continue; }
    let k = kindOf(x); if (k === "check") k = last || "Style"; if (!k) k = x.matches("p, em, small") ? last || "" : x.matches("button, .row, details, a, .save") ? "More" : last || "More";
    if (!k) { wait.push(x); continue; } wait.forEach((w) => put(k, w)); wait = []; put(k, x); last = k === "More" ? last : k;
  }
  wait.forEach((w) => put(last || "More", w)); if (groups.has("More")) { const m = groups.get("More"); groups.delete("More"); if (groups.size > 1) groups.set("More", m); else return { always: [...always, ...m], groups: [...groups] }; } return { always, groups: [...groups] };
}

const inside = (b) => !b.closest(".put, .busy, .rowsy, .order, .oops, .cues, dialog, .act-bar, .st-go, header");
const seen = (b) => b.offsetParent && !b.disabled && inside(b);
/** The one button this tool is about right now: save if there is something to save, else the green one, else the dark one. */
const main = (el, ok) => { const of = (s) => [...el.querySelectorAll(s)].filter(ok); return of("[data-go]")[0] || of(".save .b.lime")[0] || of(".board .b.lime")[0] || of(".printer .b.lime")[0] || of(".pane .b.lime").at(-1) || (ok === seen ? of(".pane .b.deep").at(-1) : null); };

export function useFrame(box, id, ui) {
  const [more, setMore] = useState(false), [go, setGo] = useState(null), [tabs, setTabs] = useState([]), [tab, choose] = useState(""), [on, setOn] = useState(false), want = useRef(""), again = useRef(() => {});
  useEffect(() => {
    const el = box.current; if (!el || ui === "") return; let f = 0, panel0 = null; want.current = "";
    const mark = (x, name, yes) => { if (x.hasAttribute(name) !== yes) x.toggleAttribute(name, yes); };
    const look = () => { f = 0; const H = innerHeight, small = innerWidth <= 900, tops = [...el.children].filter((x) => x.matches(".pane, .c, .stack, .cols, .split, .f") && !x.matches(".act-bar")), wrap = tops.length === 1 && tops[0].matches(".stack:not(.pane)") ? tops[0] : null, parts = wrap ? [...wrap.children].filter((x) => !x.matches("style, script")) : tops;
      const s = parts.find((x) => x.matches(".split")), kids = s ? [...s.children] : [], boxes = kids.filter((x) => x.matches(".pane, .stack, .cols")), live = boxes.find((x) => x.matches(".live")) || boxes.at(-1), own = kids.find((x) => x.matches(".st-tabs")), panel = boxes.find((x) => x !== live);
      const others = parts.filter((x) => x !== s), plain = (x) => x.querySelector(".opts") && !x.querySelector("input, textarea, select, .b"), modes = others.find((x) => (x.matches(".f") ? !!x.querySelector(".opts") : plain(x))), extra = others.filter((x) => x !== modes);
      const frame = !!s && boxes.length === 2 && kids.every((x) => boxes.includes(x) || x.matches(".st-tabs, .st-time")) && extra.every((x) => x.matches(".pane")) && parts.filter((x) => x.matches(".split")).length === 1;
      if (el.hasAttribute("data-frame") !== frame) { el.toggleAttribute("data-frame", frame); if (frame) scrollTo(0, 0); } setOn(frame);
      for (const x of el.querySelectorAll("[data-live], [data-panel], [data-modes], [data-wrap]")) { if (!frame || x !== live) mark(x, "data-live", false); if (!frame || (x !== panel && !extra.includes(x))) mark(x, "data-panel", false); if (!frame || x !== modes) mark(x, "data-modes", false); if (!frame || x !== wrap) mark(x, "data-wrap", false); }
      if (panel0 && panel0 !== panel) panel0.querySelectorAll("[data-off]").forEach((x) => x.removeAttribute("data-off")); panel0 = panel;
      if (frame) {
        mark(live, "data-live", true); [panel, ...extra].forEach((x) => mark(x, "data-panel", true)); if (modes) mark(modes, "data-modes", true); if (wrap) mark(wrap, "data-wrap", true);
        const pic = pictured(live); mark(el, "data-pic", pic); for (const x of el.querySelectorAll("[data-main]")) delete x.dataset.main;
        const b = main(el, inside), top = b && (b.dataset.go !== undefined || b.closest(".save, .board, .printer") || b.parentElement === panel || b.parentElement === live || (b.parentElement.matches(".row") && [panel, live].includes(b.parentElement.parentElement))) ? b : null; if (top) top.dataset.main = "auto";
        const { always, groups } = own ? { always: [], groups: [] } : sort(panel, pic || !!live.querySelector(".board")), fields = groups.reduce((n, [, l]) => n + l.length + (l.some((x) => x.dataset.tab) ? 2 : 0), 0), more = extra.map((x) => [x.dataset.tab || word(x.querySelector("h2, h3")?.textContent) || "Saved", x]), bar = groups.length > 1 && fields > 3 ? groups : more.length ? [["Details", []]] : [], names = own ? [] : [...bar.map(([n]) => n), ...more.map(([n]) => n)];
        if (names.length && !names.includes(want.current)) want.current = names.find((n) => n !== "More" && n !== "Files") || names[0];
        const now = names.length ? want.current : "", out = more.find(([n]) => n === now)?.[1]; mark(panel, "data-off", !!out); for (const [, x] of more) mark(x, "data-off", x !== out);
        const split = bar.some(([, l]) => l.length); for (const x of always) mark(x, "data-off", false); for (const [n, l] of groups) for (const x of l) mark(x, "data-off", split && !out && n !== now);
        if (split) for (const [n, l] of bar) if (n === now) for (const x of l) if (x.matches("details") && !x.open) x.open = true;
        setTabs((o) => (o.join("|") === names.join("|") ? o : names)); choose(now); const at = out || panel; size.observe(at); el.style.setProperty("--ph", `${at.offsetHeight}px`);
        const alt = top ? null : main(el, seen), box = alt?.closest("[data-live], [data-panel]")?.getBoundingClientRect(), r = alt?.getBoundingClientRect(), far = !!box && !!r && (r.bottom > Math.min(box.bottom, H) - 4 || r.top < box.top), g = top || (far ? alt : null), html = g ? g.innerHTML : "";
        setMore(false); setGo((o) => (g ? (o?.b === g && o.text === html && o.off === g.disabled ? o : { b: g, text: html, off: g.disabled }) : null)); return;
      }
      for (const x of el.querySelectorAll("[data-main]")) delete x.dataset.main; el.querySelectorAll("[data-off]").forEach((x) => x.removeAttribute("data-off")); setTabs((o) => (o.length ? [] : o));
      for (const l of el.querySelectorAll(".split > .live")) { const pin = small && H > 520 && l.offsetHeight <= H * 0.58 && l.parentElement.offsetHeight - l.offsetHeight > 120; mark(l, "data-pin", pin); }
      const low = [...el.querySelectorAll(".pane")].filter((p) => !p.matches(".live")).at(-1), end = low && low.querySelector("button, input, select, textarea") ? low.getBoundingClientRect().bottom : 0; setMore(small && end > H + 56);
      const b = main(el, seen), r = b?.getBoundingClientRect(), gone = !!b && (r.bottom > H - 4 || r.top < 50), text = gone ? b.innerHTML : ""; setGo((o) => (gone ? (o?.b === b && o.text === text ? o : { b, text }) : null)); };
    const soon = () => { f ||= requestAnimationFrame(look); }, size = new ResizeObserver(soon), kids = new MutationObserver((l) => { if (l.some((m) => !m.target.closest?.(".act-bar, .st-go, .st-auto"))) soon(); }); again.current = soon;
    size.observe(el); kids.observe(el, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["disabled"] }); addEventListener("scroll", soon, { passive: true, capture: true }); addEventListener("resize", soon); soon();
    return () => { cancelAnimationFrame(f); size.disconnect(); kids.disconnect(); removeEventListener("scroll", soon, { capture: true }); removeEventListener("resize", soon); el.removeAttribute("data-frame"); el.removeAttribute("data-pic"); el.querySelectorAll("[data-off]").forEach((x) => x.removeAttribute("data-off")); for (const n of ["live", "panel", "modes", "wrap", "main"]) el.querySelectorAll(`[data-${n}]`).forEach((x) => { if (n !== "main" || x.dataset.main === "auto") x.removeAttribute(`data-${n}`); }); };
  }, [box, id, ui]);
  const setTab = (n) => { const el = box.current; if (n === want.current && innerWidth <= 900) el.toggleAttribute("data-small"); else el.removeAttribute("data-small"); want.current = n; el.style.removeProperty("--panel"); again.current(); const p = el.querySelector("[data-panel]:not([data-off])"); if (p) p.scrollTop = 0; };
  return { more, go, tabs, tab, setTab, on };
}
