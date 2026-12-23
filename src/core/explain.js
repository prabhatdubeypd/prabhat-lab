// Turns what went wrong into plain words: what happened, and what to do about it.
const short = (l, n = 5) => l.slice(0, n).join(", ") + (l.length > n ? ` and ${l.length - n} more` : "");

export function explain({ files, problems, logs, blank, policy }) {
  const out = [];
  const add = (x) => { if (!out.some((o) => o.title === x.title)) out.push(x); };
  const of = (kind) => problems.filter((p) => p.kind === kind);
  let pack = {};
  try { const p = JSON.parse(files["package.json"] || "{}"); pack = { ...p.devDependencies, ...p.dependencies }; } catch { add({ stops: true, title: "package.json is broken", why: "It is not valid JSON, so Pip Lab cannot see which libraries to load.", fix: "Look for a missing comma or quote.", file: "package.json" }); }

  if (of("nopage").length) {
    const kind = pack.next ? "Next.js" : pack.nuxt ? "Nuxt" : pack.astro ? "Astro" : pack["@angular/core"] ? "Angular" : pack["react-native"] || pack.expo ? "React Native" : pack.express || pack.fastify ? "Node server" : Object.keys(files).some((f) => /\.php$/.test(f)) ? "PHP" : Object.keys(files).some((f) => /\.py$/.test(f)) ? "Python" : Object.keys(files).some((f) => /\.(java|kt|dart)$/.test(f)) ? "app" : null;
    add(kind ? { stops: true, title: `Pip Lab cannot run this ${kind} project`, why: "It needs a server or a special build tool. Pip Lab runs everything inside your browser.", fix: "You can still edit it, compare versions and download it. To see it here, build it on your computer and drop the finished folder, usually called dist, out or build." }
      : { stops: true, title: "There is no page to show", why: "A preview starts from a file called index.html, and this project has none.", fix: "Make a file called index.html, or drop the folder that contains it.", action: "newpage" });
  }
  for (const p of of("syntax")) add({ stops: true, title: `A mistake in ${p.file}`, why: p.text.slice(0, 220), fix: "Open the file and look at that line. A bracket, quote or comma is usually missing.", file: p.file, line: p.line || Number(p.text.match(/\((\d+):\d+\)/)?.[1]) || undefined });
  const missing = of("missing");
  if (missing.length) add({ stops: blank, title: missing.length === 1 ? "A file is missing" : `${missing.length} files are missing`, why: `The code asks for ${short(missing.map((m) => m.name))}, but ${missing.length === 1 ? "it is" : "they are"} not in the project.`, fix: "Check the spelling and capital letters. If the files are on your computer, drop the whole project folder again, not only a part of it.", file: missing[0].file });
  for (const p of of("env")) add({ stops: true, title: "Private settings are missing", why: `This project reads ${short(p.names)}. These normally sit in a .env file, and no value was found for them.`, fix: policy === "locked" ? "The person who shared it has to publish a finished version." : "Drop the whole project folder with its .env file, or add the values here. They stay in this browser and are not put in links, zips or versions.", action: policy === "locked" ? undefined : "env" });
  for (const p of of("framework")) add({ stops: true, title: `${p.name} files cannot run here yet`, why: `${p.file} needs a build step that Pip Lab does not have.`, fix: "Build the project on your computer and drop the finished dist folder." });
  for (const p of of("node")) add({ stops: blank, title: "Some code is meant for a server", why: `${p.file} uses "${p.name}", which does not exist in a browser.`, fix: "Keep that code in a separate server project, and call it with fetch.", file: p.file });
  for (const p of of("virtual")) add({ title: "One part is made by a build tool", why: `${p.file} uses "${p.name}", which only exists after a real build.`, fix: "The rest of the site still runs. Only that part stays empty.", file: p.file });

  const silent = [...new Set(logs.map((l) => l.level === "warn" && l.text.match(/^No answer from (\S+)\.$/)?.[1]).filter(Boolean))];
  if (silent.length) add({ stops: blank, title: "A server did not answer the preview", why: `${short(silent)} could not be reached, or only answers its own website. Some servers have a list of allowed addresses, and a preview is not on it.`, fix: "Check the address and your internet connection. If it works on the real site, allow every origin on that server while you test, or look at that part on the published site." });
  const errors = logs.filter((l) => l.level === "error").map((l) => l.text);
  for (const e of errors) {
    const first = e.split("\n")[0].slice(0, 240);
    const name = e.match(/(?:ReferenceError: |^Uncaught )?(\w+) is not defined/)?.[1];
    if (/supabaseUrl is required|supabaseKey is required|Invalid supabaseUrl/i.test(e)) add({ stops: true, title: "Supabase has no address or key", why: "The app stops as it starts, because its Supabase values are empty or wrong.", fix: "Add them here. Use the public (anon or publishable) key, never the service key.", action: policy === "locked" ? undefined : "env" });
    else if (name) add({ stops: blank, title: `"${name}" does not exist`, why: "The code uses a name that nothing has made.", fix: "Check the spelling, or add the import for it at the top of the file." });
    else if (/esm\.sh|Failed to fetch dynamically imported|error loading dynamically/i.test(e)) add({ stops: blank, title: "A library could not be loaded", why: first, fix: "Check your internet connection, and the library's name and version in package.json." });
    else if (/Failed to resolve module specifier/i.test(e)) add({ stops: blank, title: "A library was not found", why: first, fix: "Add it to the dependencies in package.json." });
    else if (/Content Security Policy|CSP/i.test(e)) add({ title: "Something was blocked for safety", why: first, fix: policy === "locked" ? "Shared projects cannot use the internet. Open a copy and choose to trust it." : "The preview only allows secure https addresses." });
    else if (/SecurityError|insecure|sandbox/i.test(e)) add({ stops: blank, title: "The code uses something the locked preview does not allow", why: first, fix: "Things like IndexedDB or opening other windows only work on a published site. Put that code inside try and catch." });
    else if (/WebGL/i.test(e)) add({ stops: blank, title: "3D could not start", why: first, fix: "Three previews need a lot of graphics power. Choose one screen, close other tabs with 3D, and run again." });
    else if (/Cannot read propert|undefined|null/i.test(e)) add({ stops: blank, title: "The code uses something that is empty", why: first, fix: "Often data that has not arrived yet, or a missing setting. Check that the value exists before using it." });
    else add({ stops: blank, title: "The code stopped with an error", why: first, fix: "Open the console below for the whole message." });
  }
  if (blank && !out.length) add({ stops: true, title: "The page runs, but nothing is visible", why: "No error was found. The page may be waiting for data, or everything on it is hidden or has no height.", fix: files["index.html"] && !/<script/i.test(files["index.html"]) ? "index.html has no script and no text. Add something inside <body>." : "Try Run again, look at the other pages, and check that the main script is linked in index.html." });
  return out.sort((a, b) => !!b.stops - !!a.stops);
}
