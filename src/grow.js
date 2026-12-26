// The card that was tapped grows into the tool. The browser moves one shape into the other.
let card = null, at = 0;
export const grow = (el) => { card = el.querySelector(".gi, .ic") ? el : null; at = Date.now(); };
/** Called before the page changes. → a function: (true) right after the change, () when all is over. */
export function growing() {
  const c = card; card = null; if (!c?.isConnected || Date.now() - at > 2000 || c.closest(".tool")) return null; c.style.viewTransitionName = "grow"; let to = null;
  return (now) => { c.style.viewTransitionName = ""; if (now) { to = [...document.querySelectorAll(".tool")].find((x) => x.offsetParent !== null || x.getBoundingClientRect().width > 0) || null; if (to) to.style.viewTransitionName = "grow"; } else if (to) to.style.viewTransitionName = ""; };
}
