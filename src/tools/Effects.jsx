import { Area, Drop, Seg, Slide, Text, Tick, Tint } from "./kit.jsx";
import { FX, FX_LIST } from "./fx.js";

export function Effects({ fx, task }) {
  const { o } = fx, f = o && FX[o.id];
  return <>{FX_LIST.map(([n, l]) => <div key={n} className="f"><span>{n}</span><div className="pe-grid is-fx">{l.map((id) => <button key={id} type="button" aria-pressed={o?.id === id} disabled={task.busy} onClick={() => fx.pick(id)}>{FX[id].name}</button>)}</div></div>)}
    {f && <>{f.need === "tap" && <p>Tap the thing in the photo whose color should change. A car, a shirt, a wall.</p>}{f.need === "tint" && <p className="hush">The first time downloads a 135 MB helper. The colors are a good guess, not the real ones. Best with people, plants and sky.</p>}{f.photo && <Drop small title={fx.other ? "Change the photo inside" : f.photo} onFiles={([x]) => fx.one(x)} />}{f.photos && <Drop small many title={fx.others.length ? `${fx.others.length} small photos. Add more` : f.photos} onFiles={fx.many} />}
      {f.words?.map(([k, n]) => (k === "more" ? <Area key={k} label={n} rows={3} value={o[k]} onChange={(v) => fx.set(k, v, true)} /> : <Text key={k} label={n} value={o[k]} onChange={(v) => fx.set(k, v, true)} />))}
      {f.opts?.map(([k, n, v, l]) => (k === "color" ? (o.ink && o.ink !== "pick" ? null : <Tint key={k} label={n} value={o[k]} onChange={(x) => fx.set(k, x, true)} />) : l ? <Seg key={k} label={n} value={o[k]} onChange={(x) => fx.set(k, x)} options={l} /> : typeof v === "boolean" ? <Tick key={k} label={k === "whole" ? "Find the whole thing first (14 MB helper, once)" : n} value={o[k]} onChange={(x) => fx.set(k, x)} /> : <Slide key={k} label={n} value={o[k]} onChange={(x) => fx.set(k, x, true)} />))}
      <button type="button" className="b" disabled={task.busy} onClick={fx.off}>Take the effect off</button></>}
    {task.error && <p role="alert" className="oops">{task.error}</p>}</>;
}
