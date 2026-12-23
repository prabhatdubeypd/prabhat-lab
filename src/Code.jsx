import { useEffect, useRef } from "react";
import * as monaco from "monaco-editor";
import EditorWorker from "monaco-editor/editor/editor.worker.js?worker";
import CssWorker from "monaco-editor/language/css/css.worker.js?worker";
import HtmlWorker from "monaco-editor/language/html/html.worker.js?worker";
import JsonWorker from "monaco-editor/language/json/json.worker.js?worker";
import TsWorker from "monaco-editor/language/typescript/ts.worker.js?worker";

self.MonacoEnvironment = { getWorker: (_, label) => new ({ css: CssWorker, scss: CssWorker, less: CssWorker, html: HtmlWorker, json: JsonWorker, typescript: TsWorker, javascript: TsWorker }[label] || EditorWorker)() };

const ts = monaco.typescript || monaco.languages.typescript;
for (const d of [ts.typescriptDefaults, ts.javascriptDefaults]) {
  d.setCompilerOptions({ target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.NodeJs, jsx: ts.JsxEmit.Preserve, allowJs: true, allowNonTsExtensions: true, esModuleInterop: true, lib: ["esnext", "dom", "dom.iterable"] });
  // packages are fetched when the page runs, so the editor has no types for them: only report real syntax mistakes
  d.setDiagnosticsOptions({ noSemanticValidation: true, noSyntaxValidation: false });
}

const rules = (light) => (light
  ? [["comment", "6b7a90"], ["keyword", "a8325e"], ["string", "1c6b57"], ["number", "a34a12"], ["tag", "a8325e"], ["attribute.name", "7a4d00"], ["type", "2b4fa3"]]
  : [["comment", "7f8da3"], ["keyword", "ff9a8b"], ["string", "9bd8b4"], ["number", "ffc27a"], ["tag", "ff9a8b"], ["attribute.name", "ffd59a"], ["type", "a3c0ff"]]
).map(([token, foreground]) => ({ token, foreground }));
monaco.editor.defineTheme("lab-light", { base: "vs", inherit: true, rules: rules(true), colors: { "editor.background": "#ffffff", "editor.lineHighlightBackground": "#f2f4ec", "editorLineNumber.foreground": "#939a8c", "editorCursor.foreground": "#5b6e0b" } });
monaco.editor.defineTheme("lab-dark", { base: "vs-dark", inherit: true, rules: rules(false), colors: { "editor.background": "#1b1f16", "editor.lineHighlightBackground": "#23281c", "editorLineNumber.foreground": "#6f7762", "editorCursor.foreground": "#dfff4f" } });

const uri = (project, path) => monaco.Uri.from({ scheme: "file", path: `/${project}/${path}` });
const base = { automaticLayout: true, fontFamily: '"JetBrains Mono Variable", monospace', fontSize: 13.5, lineHeight: 21, minimap: { enabled: false }, scrollBeyondLastLine: false, padding: { top: 12 }, smoothScrolling: true, tabSize: 2, fixedOverflowWidgets: true, bracketPairColorization: { enabled: true } };

export default function Code({ project, files, path, dark, wrap, jump, onChange, onReady }) {
  const box = useRef(null), editor = useRef(null), live = useRef({}), views = useRef(new Map());
  useEffect(() => { live.current = { path, onChange, files }; });

  useEffect(() => {
    const kept = views.current;
    const ed = monaco.editor.create(box.current, { ...base, model: null });
    editor.current = ed;
    const sub = ed.onDidChangeModelContent(() => {
      const { path: p, files: f, onChange: tell } = live.current;
      const text = ed.getValue();
      if (f[p] !== text) tell(p, text);
    });
    onReady?.(ed);
    return () => { sub.dispose(); ed.dispose(); kept.clear(); monaco.editor.getModels().filter((m) => m.uri.path.startsWith(`/${project}/`)).forEach((m) => m.dispose()); };
    // the editor is made once for a project
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project]);

  // every text file has a model, so jumping between files and renaming symbols works
  useEffect(() => {
    const want = new Set();
    for (const [p, body] of Object.entries(files)) {
      if (typeof body !== "string" || body.length > 1e6) continue;
      const u = uri(project, p); want.add(u.toString());
      const m = monaco.editor.getModel(u) || monaco.editor.createModel(body, undefined, u);
      if (m.getValue() !== body) m.pushEditOperations([], [{ range: m.getFullModelRange(), text: body }], () => null);
    }
    monaco.editor.getModels().filter((m) => m.uri.path.startsWith(`/${project}/`) && !want.has(m.uri.toString())).forEach((m) => m.dispose());
  }, [project, files]);

  useEffect(() => {
    const ed = editor.current, m = monaco.editor.getModel(uri(project, path));
    if (!m || ed.getModel() === m) return;
    if (ed.getModel()) views.current.set(ed.getModel().uri.toString(), ed.saveViewState());
    ed.setModel(m);
    const v = views.current.get(m.uri.toString());
    if (v) ed.restoreViewState(v);
  }, [project, path, files]);

  useEffect(() => {
    if (!jump || jump.path !== path) return;
    editor.current.setPosition({ lineNumber: jump.line, column: jump.column || 1 });
    editor.current.revealLineInCenter(jump.line);
    editor.current.focus();
  }, [jump, path]);
  useEffect(() => { monaco.editor.setTheme(dark ? "lab-dark" : "lab-light"); }, [dark]);
  useEffect(() => { editor.current.updateOptions({ wordWrap: wrap ? "on" : "off" }); }, [wrap]);
  return <div ref={box} className="code" />;
}

export function Compare({ path, before, after, dark }) {
  const box = useRef(null);
  useEffect(() => {
    const lang = monaco.languages.getLanguages().find((l) => l.extensions?.some((e) => path.endsWith(e)))?.id;
    const a = monaco.editor.createModel(before, lang), b = monaco.editor.createModel(after, lang);
    const ed = monaco.editor.createDiffEditor(box.current, { ...base, readOnly: true, renderSideBySide: box.current.clientWidth > 760, theme: dark ? "lab-dark" : "lab-light" });
    ed.setModel({ original: a, modified: b });
    return () => { ed.dispose(); a.dispose(); b.dispose(); };
  }, [path, before, after, dark]);
  return <div ref={box} className="code" />;
}
