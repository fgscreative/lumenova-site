// Smoke, the light way: one tiny fragment shader (two octaves of value noise, gently warped and drifting) drawn into a
// canvas at 1/8 of the screen and stretched by CSS, which blurs it for free. ~0.05 ms GPU a frame, capped at 30 fps,
// paused while the page is hidden; no textures, no video, nothing to download. Its density follows the story.

export function smoke(cv, { reduce = false } = {}) {
  const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const VS = 'attribute vec2 p; varying vec2 v; void main(){ v = p*.5+.5; gl_Position = vec4(p,0.,1.); }';
  const FS = `precision mediump float; varying vec2 v;
  uniform float uT, uAmt, uLow, uAsp; uniform vec3 uCol;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
  float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
    return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
  void main(){
    vec2 q = vec2(v.x*uAsp, v.y)*2.2;
    vec2 w = vec2(n(q*.7 + vec2(uT*.03, 0.)), n(q*.7 + vec2(4.1, uT*.02)));
    float s = n(q + w*1.6 + vec2(uT*.05, -uT*.012))*.65 + n(q*2.3 - w + vec2(-uT*.08, uT*.02))*.35;
    float bank = mix(1., smoothstep(.75, .0, v.y), uLow);     // uLow 1: a fog bank along the bottom, 0: all over
    float a = smoothstep(.35, .95, s) * bank * uAmt;
    gl_FragColor = vec4(uCol*a, a);
  }`;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
  const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
  gl.useProgram(p);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = Object.fromEntries(['uT', 'uAmt', 'uLow', 'uAsp', 'uCol'].map((k) => [k, gl.getUniformLocation(p, k)]));
  const resize = () => { cv.width = Math.max(32, Math.round(innerWidth / 8)); cv.height = Math.max(24, Math.round(innerHeight / 8)); gl.viewport(0, 0, cv.width, cv.height); };
  resize(); addEventListener('resize', resize);
  let last = -1, shown = -1;
  return {
    render(t, st) {
      if (st.amt < 0.003) { if (shown) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); shown = 0; } return; }
      if (t - last < 1 / 30 && !reduce) return;      // 30 fps is plenty for smoke
      if (reduce && shown && Math.abs(shown - st.amt) < 0.01) return;
      last = t; shown = st.amt;
      gl.uniform1f(U.uT, reduce ? 0 : t); gl.uniform1f(U.uAmt, st.amt); gl.uniform1f(U.uLow, st.low); gl.uniform1f(U.uAsp, innerWidth / innerHeight); gl.uniform3fv(U.uCol, st.col);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}
