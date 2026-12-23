/** A phone with little memory or few cores, or one that asked to save data. It gets the same page without the heavy extras. */
const net = navigator.connection;
export const weak = !!net?.saveData || (navigator.deviceMemory || 8) <= 4 || (/Android/i.test(navigator.userAgent) && (navigator.hardwareConcurrency || 8) <= 4);
/** Good enough to fetch things nobody asked for yet. Safari does not say, so it counts as good. */
export const goodNet = () => !net || (!net.saveData && net.effectiveType === "4g" && (net.downlink ?? 10) >= 2.5);
export const rest = (f, wait = 2000) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: wait }) : setTimeout(f, 300));
