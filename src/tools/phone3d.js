// A phone in 3D, drawn point by point by the graphics chip. The screen shows a picture; a long picture scrolls.
import { canvas, shrink } from "./use.js";

const VS = "attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}";
const FS = `precision highp float;varying vec2 v;uniform sampler2D t;uniform vec2 r;uniform vec3 a,b,body;uniform vec4 pose;uniform vec4 scr;uniform float far;uniform float eye;
const vec3 S=vec3(.47,1.,.045);
mat3 turn(vec3 w){float x=sin(w.x),X=cos(w.x),y=sin(w.y),Y=cos(w.y),z=sin(w.z),Z=cos(w.z);return mat3(Y,0.,-y,0.,1.,0.,y,0.,Y)*mat3(1.,0.,0.,0.,X,x,0.,-x,X)*mat3(Z,z,0.,-z,Z,0.,0.,0.,1.);}
float flat2(vec2 p,vec2 s,float k){vec2 q=abs(p)-s+k;return length(max(q,0.))+min(max(q.x,q.y),0.)-k;}
float d(vec3 p){float f=flat2(p.xy,S.xy,.145);vec2 w=vec2(f+.02,abs(p.z)-S.z+.02);float o=min(max(w.x,w.y),0.)+length(max(w,0.))-.02;float k=flat2(p.xy-vec2(-.24,.72),vec2(.17,.21),.07);vec2 u=vec2(k,abs(p.z+S.z+.012)-.014);o=min(o,min(max(u.x,u.y),0.)+length(max(u,0.))-.006);vec3 c=abs(p-vec3(.475,.32,0.))-vec3(.006,.14,.013);return min(o,length(max(c,0.))-.004);}
vec3 room(vec3 n){float s=smoothstep(.55,.95,n.y)*.9+smoothstep(.7,.98,-n.x)*.55+smoothstep(.86,.99,n.x*.8+n.z*.5)*.5;return mix(a,b,.5-.5*n.y)*.35+s;}
void main(){vec2 q=v*vec2(r.x/r.y,1.);if(r.x<r.y)q=v*vec2(1.,r.y/r.x);vec3 bg=mix(a,b,clamp(.5+.35*v.x-.5*v.y,0.,1.));bg+=.07*exp(-2.2*dot(v,v));mat3 m=turn(pose.xyz);
vec3 ro=vec3(0.,0.,far),rd=normalize(vec3(q*.42,-1.)),o=(ro-vec3(0.,pose.w,0.))*m,e=rd*m;float s=far-1.4,h=1.;for(int i=0;i<90;i++){h=d(o+e*s);if(h<.0006||s>far+1.6)break;s+=h*.93;}
vec2 g=(q*.42*far-vec2(0.,pose.w-1.12));float sh=exp(-pow(abs(g.x)/(.42+.12*abs(cos(pose.y))),2.)*1.6-pow(abs(g.y)/.07,2.));bg*=1.-.34*sh;
vec3 col=bg;if(h<.004){vec3 p=o+e*s;vec2 k=vec2(.0012,-.0012);vec3 n=normalize(k.xyy*d(p+k.xyy)+k.yyx*d(p+k.yyx)+k.yxy*d(p+k.yxy)+k.xxx*d(p+k.xxx)),w=m*n,f=reflect(rd,w);float fr=pow(1.-max(dot(-rd,w),0.),4.);
float l=.45+.55*max(dot(w,normalize(vec3(-.4,.7,.6))),0.);col=body*l+room(f)*(.2+.6*fr);
if(p.z>S.z-.004){float z=flat2(p.xy,S.xy-.026,.122);if(z<0.){vec2 u=vec2(.5+p.x/(2.*(S.x-.026)),.5-p.y/(2.*(S.y-.026)));col=texture2D(t,vec2(scr.x+u.x*scr.z,scr.y+u.y*scr.w)).rgb;float i=flat2(p.xy-vec2(0.,.9),eye>1.5?vec2(.028):vec2(.125,.034),eye>1.5?.028:.034);if(eye>.5)col=mix(col,vec3(0.),smoothstep(.003,-.003,i));col+=room(f)*(.035+.35*fr);}else col=mix(vec3(.02),col,smoothstep(.0,.012,z-.004));}
if(p.z<-S.z-.004){float c1=min(length(p.xy-vec2(-.24,.82)),length(p.xy-vec2(-.24,.62)));col=mix(col,vec3(.02)+room(f)*.25,smoothstep(.078,.072,c1));col=mix(col,vec3(.05,.07,.12)+room(f)*.4,smoothstep(.04,.034,c1));}
}gl_FragColor=vec4(col,1.);}`;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
/** → { canvas, draw(moment, look), drop } */
export function phone3d(img, W, H) {
  const c = canvas(W, H), g = c.getContext("webgl", { preserveDrawingBuffer: true, antialias: false }), no = () => new Error("This device cannot draw in 3D here."); if (!g) throw no();
  const make = (t, src) => { const x = g.createShader(t); g.shaderSource(x, src); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw no(); return x; }, p = g.createProgram(); g.attachShader(p, make(g.VERTEX_SHADER, VS)); g.attachShader(p, make(g.FRAGMENT_SHADER, FS)); g.linkProgram(p); g.useProgram(p); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW); const l = g.getAttribLocation(p, "p"); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, 2, g.FLOAT, false, 0, 0);
  g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, shrink(img, 4096)); for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE); for (const k of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, k, g.LINEAR);
  const at = Object.fromEntries(["r", "a", "b", "body", "pose", "scr", "far", "eye"].map((n) => [n, g.getUniformLocation(p, n)])), R = 0.444 / 0.974, r = img.width / img.height, w = r > R ? R / r : 1, h = r > R ? 1 : r / R;
  return { canvas: c, long: h < 0.92, draw({ pose, scroll = 0 }, { bg, bg2, dark, zoom = 82, front = "pill" }) { g.viewport(0, 0, W, H); g.uniform2f(at.r, W, H); g.uniform3fv(at.a, rgb(bg)); g.uniform3fv(at.b, rgb(bg2)); g.uniform3fv(at.body, rgb(dark)); g.uniform4fv(at.pose, pose); g.uniform4f(at.scr, (1 - w) / 2, (1 - h) * scroll, w, h); g.uniform1f(at.far, (W < H ? Math.max(238, (320 * W) / H + 100) : 238) / zoom * (W < H ? 1.05 : 1)); g.uniform1f(at.eye, front === "none" ? 0 : front === "dot" ? 2 : 1); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); }, drop: () => g.getExtension("WEBGL_lose_context")?.loseContext() };
}
const ease = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); }, out = (x) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 4, TAU = Math.PI * 2;
/** The moves. u goes from 0 to 1. pose: tilt, turn, roll, height. All but “Fly in” end where they began, so they loop. */
export const MOVES = { sway: ["Look around", (u) => [0.1 * Math.sin(TAU * u + 1), 0.55 * Math.sin(TAU * u), 0.03 * Math.sin(TAU * u), 0.02 * Math.sin(TAU * u * 2)]], spin: ["Full turn", (u) => [0.1, TAU * ease(u), 0, 0]], float: ["Float", (u) => [0.24 + 0.05 * Math.sin(TAU * u), -0.5 + 0.12 * Math.sin(TAU * u), 0.13, 0.045 * Math.sin(TAU * u * 2)]], fly: ["Fly in", (u) => { const k = out(u * 1.7); return [0.9 * (1 - k) + 0.06, -2.4 * (1 - k) - 0.22 + 0.14 * u, 0.5 * (1 - k), -2.6 * (1 - k)]; }] };
export const scrolled = (u) => ease(Math.min(1, Math.max(0, (u - 0.15) / 0.35))) - ease(Math.min(1, Math.max(0, (u - 0.72) / 0.22)));
