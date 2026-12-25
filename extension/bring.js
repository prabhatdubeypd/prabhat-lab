// Runs only on lab.prabhatdubey.com: gives the page what the button or the right-click menu sent there.
(async () => {
  const job = await chrome.runtime.sendMessage({ k: "mine" }).catch(() => null); if (!job) return;
  const files = [];
  for (const [i, f] of (job.files || []).entries()) { const bits = []; for (let at = 0; at < f.size;) { const s = await chrome.runtime.sendMessage({ k: "bit", i, at }); if (!s) return; const a = Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); bits.push(a); at += a.length; } files.push(new File(bits, f.name, { type: f.type })); }
  let given = false; const hello = () => postMessage({ pip: "hello" }, location.origin), t = setInterval(hello, 250), end = setTimeout(() => clearInterval(t), 60000);
  addEventListener("message", (e) => {
    if (e.source !== window || e.origin !== location.origin) return;
    if (e.data?.pip === "here" && !given) { given = true; clearInterval(t); clearTimeout(end); postMessage({ pip: "take", tool: job.tool, words: job.words, files }, location.origin); }
    if (e.data?.pip === "got") chrome.runtime.sendMessage({ k: "done" }).catch(() => {});
  });
  hello();
})();
