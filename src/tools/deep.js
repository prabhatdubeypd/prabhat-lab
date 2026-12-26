// A flat photo that moves as if it had depth: near things move more than far ones. Drawn by the graphics chip.
import { canvas, shrink } from "./use.js";

const VS = "attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}";
const FS = "precision highp float;varying vec2 v;uniform sampler2D a,d;uniform vec2 m;uniform float z,f;uniform vec2 s;void main(){vec2 u=(v-.5)*s+.5;vec2 q=u;for(int i=0;i<24;i++){float k=texture2D(d,q).r-f;vec2 c=(u-.5)/(1.+z*(k+.6))+.5+m*k;q+=(c-q)*.6;}gl_FragColor=texture2D(a,clamp(q,.001,.999));}";
/** → { canvas, draw(x, y, zoom) } */
export function deep(img, depth, W, H) {
  const c = canvas(W, H), g = c.getContext("webgl", { preserveDrawingBuffer: true, premultipliedAlpha: false }); if (!g) throw new Error("This device cannot draw in 3D here.");
  const make = (t, src) => { const x = g.createShader(t); g.shaderSource(x, src); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error("This device cannot draw in 3D here."); return x; }, p = g.createProgram(); g.attachShader(p, make(g.VERTEX_SHADER, VS)); g.attachShader(p, make(g.FRAGMENT_SHADER, FS)); g.linkProgram(p); g.useProgram(p); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW); const l = g.getAttribLocation(p, "p"); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, 2, g.FLOAT, false, 0, 0);
  const tex = (i, x) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, x); for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE); for (const k of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, k, g.LINEAR); }; tex(0, shrink(img, 2048));
  // the edge of near things is made a little wider and softer, so nothing tears
  const s = canvas(depth.width, depth.height), q = s.getContext("2d"); q.drawImage(depth, 0, 0); q.globalCompositeOperation = "lighten"; for (let i = 0; i < 12; i++) q.drawImage(depth, Math.cos(i * 0.5236) * 2.5, Math.sin(i * 0.5236) * 2.5); const o = canvas(depth.width, depth.height), b = o.getContext("2d"); b.filter = "blur(2.5px)"; b.drawImage(s, 0, 0); tex(1, o);
  const at = (n) => g.getUniformLocation(p, n), r = img.width / img.height, R = W / H, fit = r > R ? [R / r, 1] : [1, r / R]; g.uniform1i(at("a"), 0); g.uniform1i(at("d"), 1); const [m, z, f, k] = ["m", "z", "f", "s"].map(at);
  return { canvas: c, draw(x, y, zoom = 0, near = 1.06) { g.viewport(0, 0, W, H); g.uniform2f(m, x, y); g.uniform1f(z, zoom); g.uniform1f(f, 0.45); g.uniform2f(k, fit[0] / near, fit[1] / near); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); }, drop: () => g.getExtension("WEBGL_lose_context")?.loseContext() };
}
