/** The words about every tool, for people and search engines: id → { title, what, steps, asked: [[question, answer]] } */
export const parse = (text) => Object.fromEntries(text.replace(/\r/g, "").split(/^# /m).slice(1).map((b) => {
  const [id, title, what, steps, ...asked] = b.trim().split("\n");
  return [id.trim(), { title, what, steps: steps.split(" > "), asked: asked.map((l) => { const at = l.indexOf("? ") + 1, dot = at || l.indexOf(". ") + 1; return [l.slice(0, dot), l.slice(dot + 1)]; }) }];
}));
