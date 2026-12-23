/** Compile + link a program; attributes are bound to locations in the order given. Null (and a warning) on failure. */
export function link(gl: WebGL2RenderingContext, vert: string, frag: string, attribs: string[], tag: string) {
  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.warn(`[${tag}]`, gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  };
  const vs = compile(gl.VERTEX_SHADER, vert);
  const fs = compile(gl.FRAGMENT_SHADER, frag);
  if (!vs || !fs) return null;
  const prog = gl.createProgram()!;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  attribs.forEach((name, i) => gl.bindAttribLocation(prog, i, name));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.warn(`[${tag}]`, gl.getProgramInfoLog(prog));
    return null;
  }
  return prog;
}

/** The same, without holding up the page: the driver works on the side and `done` hears about it. Without that skill in the browser, `done` gets null. */
export function linkSoon(gl: WebGL2RenderingContext, vert: string, frag: string, attribs: string[], done: (p: WebGLProgram | null) => void) {
  const ext = gl.getExtension('KHR_parallel_shader_compile');
  if (!ext) return done(null);
  const prog = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(prog, s);
  }
  attribs.forEach((name, i) => gl.bindAttribLocation(prog, i, name));
  gl.linkProgram(prog);
  let tries = 0;
  const look = () => {
    if (gl.isContextLost() || ++tries > 200) return done(null);
    if (!gl.getProgramParameter(prog, ext.COMPLETION_STATUS_KHR)) return void setTimeout(look, 60);
    done(gl.getProgramParameter(prog, gl.LINK_STATUS) ? prog : null);
  };
  setTimeout(look, 60);
}

export function uniforms(gl: WebGL2RenderingContext, prog: WebGLProgram, names: string[]) {
  const u: Record<string, WebGLUniformLocation | null> = {};
  for (const n of names) u[n] = gl.getUniformLocation(prog, n);
  return u;
}

/** A single triangle that covers the viewport. */
export function fullscreenTriangle(gl: WebGL2RenderingContext) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  return vao;
}

export const FULLSCREEN_VERT = /* glsl */ `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;
