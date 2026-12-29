// Animated backgrounds, drawn on the GPU with one small shader.
const VERT = "attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }";
const FRAG = `
precision highp float;
uniform vec2 res; uniform float time; uniform float night; uniform int scene;

float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 h32(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h12(i), h12(i + vec2(1, 0)), f.x), mix(h12(i + vec2(0, 1)), h12(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .28 + noise(p * 4.3 + 3.) * .17; }

/* ----- Rain on a window ----- */
vec3 outside(vec2 p, float soft) {
  float low = smoothstep(.45, -.4, p.y);
  vec3 dark = mix(vec3(.03, .055, .095), vec3(.15, .15, .17), low);
  vec3 grey = mix(vec3(.72, .78, .8), vec3(.5, .56, .57), low);
  float trees = smoothstep(.09 * soft + .015, -.09 * soft - .015, p.y + .08 - noise(vec2(p.x * 5., 2.)) * .22 - noise(vec2(p.x * 17., 9.)) * .05 * (1. - soft));
  vec3 col = mix(mix(grey, vec3(.23, .32, .3), trees * .8), mix(dark, vec3(.02, .035, .045), trees * .6), night);
  for (int i = 0; i < 3; i++) {
    float f = float(i);
    vec2 q = p * (3.4 + f * 2.3) + vec2(f * 5.3, f * 2.7), id = floor(q);
    vec3 r = h32(id + f * 31.);
    float cy = (id.y + .5 - f * 2.7) / (3.4 + f * 2.3);
    float on = step(r.x, .75 * smoothstep(.44, -.12, cy));
    float rad = mix(.1, .24 + .1 * r.y, soft);
    float d = length(fract(q) - .5 - (r.yz - .5) * .28);
    float disc = smoothstep(rad, rad * mix(.4, .72, soft), d) * (.75 + .4 * smoothstep(rad * .4, rad, d));
    vec3 tint = r.z < .45 ? vec3(1., .62, .25) : r.z < .62 ? vec3(1., .2, .14) : r.z < .82 ? vec3(1., .9, .72) : vec3(.25, .85, .75);
    col += tint * disc * on * (.42 + .3 * r.y) * mix(.22, 1., night);
  }
  return col;
}
// x: water height, y: strip wiped clear by a sliding drop
vec2 sliding(vec2 p, float t) {
  float c = floor(p.x), r = h12(vec2(c, 7.));
  p.y += t * (.22 + .3 * r) + r * 17.;
  vec3 n = h32(vec2(c, floor(p.y / 3.)));
  if (n.z > .72) return vec2(0.);
  vec2 st = vec2(fract(p.x) - .5, fract(p.y / 3.) * 3. - 1.5);
  float k = fract(t * (.07 + .07 * n.y) + n.z * 9.);
  float y = (smoothstep(0., .82, k) - smoothstep(.82, 1., k) - .5) * 1.7;
  vec2 d = st - vec2((n.x - .5) * .5 + sin(p.y * 2.6 + n.x * 20.) * .055 + sin(p.y * 7.) * .012, y);
  float rad = .13 + .11 * n.y;
  float drop = smoothstep(rad, 0., length(vec2(d.x, d.y * (d.y > 0. ? .68 : 1.))));
  float fade = smoothstep(1.45, y, st.y) * smoothstep(-.02, .06, d.y);
  float wide = rad * .72 * fade + .001;
  float trail = smoothstep(wide, wide * .5, abs(d.x)) * fade;
  float cell = p.y * 5.5, br = rad * (.16 + .34 * h12(vec2(floor(cell), c))) * fade + .0001;
  float bead = smoothstep(br, 0., length(vec2(d.x + (h12(vec2(floor(cell), c + 4.)) - .5) * rad * .5, (fract(cell) - .5) / 5.5)));
  return vec2(max(drop, bead * .6), trail);
}
float still(vec2 p, float t) {
  vec3 n = h32(floor(p));
  float life = fract(t * .035 + n.z), rad = .1 + .3 * n.x * n.x;
  float d = length(fract(p) - .5 - (n.xy - .5) * .4);
  return smoothstep(rad, 0., d) * smoothstep(0., .06, life) * smoothstep(1., .75, life) * step(.35, fract(n.z * 13.));
}
vec2 water(vec2 p, float t) {
  vec2 a = sliding(p * 7., t), b = sliding(p * 12. + 3.7, t * 1.25);
  float clear = max(a.y, b.y);
  float s = max(still(p * 26., t) * .62, still(p * 47. + 5., t) * .34) * (1. - clear);
  return vec2(max(max(a.x, b.x * .72), s), clear);
}
vec3 rain(vec2 p) {
  vec2 e = vec2(.0016, 0.), w = water(p, time);
  vec2 g = vec2(water(p + e, time).x, water(p + e.yx, time).x) - w.x;
  float m = smoothstep(.03, .16, w.x);
  vec3 fog = outside(p, 1.);
  fog = mix(fog, mix(vec3(.72, .77, .79), vec3(.1, .13, .17), night), .2 * (1. - w.y));
  vec2 s = vec2(p.x * 3. + p.y * .35, p.y * .55 + time * 2.3);
  float fall = smoothstep(.965, 1., noise(vec2(s.x * 42., s.y * 2.4))) * .5 + smoothstep(.97, 1., noise(vec2(s.x * 80., s.y * 3. + time))) * .35;
  fog += fall * mix(.1, .085, night);
  vec3 lens = outside(vec2(p.x + g.x * 1.5, p.y * .7 - .1 + g.y * 1.5), .7) * mix(1.08, 1.7, night) + vec3(.02, .03, .04) * night;
  lens *= 1. - .4 * smoothstep(.03, .12, length(g));
  lens += smoothstep(.02, .1, dot(g, normalize(vec2(.5, -.85)))) * mix(.35, .3, night);
  return mix(fog, lens, m);
}

/* ----- Snow ----- */
vec3 snow(vec2 p) {
  vec3 col = mix(mix(vec3(.82, .88, .91), vec3(.6, .71, .78), p.y + .5), mix(vec3(.13, .2, .3), vec3(.025, .05, .11), p.y + .5), night);
  for (int i = 0; i < 3; i++) {
    float f = float(i), h = -.12 - f * .11 + fbm(vec2(p.x * (1.5 + f) + f * 9., f)) * .2;
    float tree = abs(fract(p.x * (15. - f * 4.)) - .5) * (.2 + .06 * f) * step(.3, h12(vec2(floor(p.x * (15. - f * 4.)), f)));
    vec3 pine = mix(mix(vec3(.55, .66, .71), vec3(.27, .4, .42), f * .5), mix(vec3(.09, .15, .22), vec3(.025, .055, .08), f * .5), night);
    if (h12(vec2(floor(p.x * (15. - f * 4.)), f)) > .3) col = mix(col, pine, smoothstep(.004, -.004, p.y - h - .085 - .03 * f + tree));
    col = mix(col, mix(vec3(.9, .94, .96), vec3(.2, .29, .4), night) * (1. - f * .04), smoothstep(.005, -.005, p.y - h));
  }
  for (int i = 0; i < 7; i++) {
    float f = float(i), z = 4. + f * 3.2;
    vec2 q = p * z; q.y += time * (.75 + .1 * f); q.x += sin(time * .35 + f * 2. + q.y * .3) * .5 + f * 3.1;
    vec3 r = h32(floor(q) + f * 17.);
    float d = length(fract(q) - .5 - (r.xy - .5) * .6), rad = .05 + .09 * r.z, blur = f < 2. ? .9 : .5;
    col = mix(col, mix(vec3(1.), vec3(.86, .92, 1.), night), smoothstep(rad, rad * (1. - blur), d) * (f < 2. ? .5 : .85) * step(.25, fract(r.z * 7.)));
  }
  return col;
}

/* ----- Northern lights ----- */
vec3 aurora(vec2 p) {
  vec3 col = mix(vec3(.03, .1, .14), vec3(.006, .014, .05), smoothstep(-.4, .4, p.y));
  vec2 sq = p * 60.; vec3 r = h32(floor(sq));
  col += smoothstep(.09, 0., length(fract(sq) - .5 - (r.xy - .5) * .7)) * step(.9, r.z) * (.55 + .45 * sin(time * (1. + r.x) + r.y * 30.));
  for (int i = 0; i < 3; i++) {
    float f = float(i), x = p.x * (1.1 + f * .4) + f * 4.;
    float base = -.12 + f * .12 + (fbm(vec2(x + time * .035, time * .04 + f)) - .5) * .5, h = p.y - base;
    float rays = .45 + .55 * noise(vec2(x * 16. + noise(vec2(x * 3., time * .12)) * 5., time * .25 + f * 5.));
    float body = smoothstep(-.02, .03, h) * exp(-max(h, 0.) * (5.5 - f)) * rays * (.55 + .45 * noise(vec2(x * 1.6 - time * .06, f)));
    col += mix(vec3(.1, .95, .5), vec3(.5, .2, .95), smoothstep(.02, .32, h)) * body * (.85 - f * .15);
  }
  return mix(col, vec3(.006, .016, .022), smoothstep(.006, -.006, p.y + .4 - fbm(vec2(p.x * 2.6, 1.)) * .16));
}

void main() {
  vec2 p = (gl_FragCoord.xy - .5 * res) / res.y;
  vec3 col = scene == 0 ? rain(p) : scene == 1 ? snow(p) : aurora(p);
  gl_FragColor = vec4(col + (h12(gl_FragCoord.xy) - .5) / 160., 1.);
}`;

const IDS = { rain: 0, snow: 1, aurora: 2 };
let gl, canvas, at = {}, scene = null, frame = 0, last = 0, clock = 40, still = false, paused = false;

function setup() {
  gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
  if (!gl) return false;
  const program = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { gl = null; return false; }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  for (const name of ["res", "time", "night", "scene"]) at[name] = gl.getUniformLocation(program, name);
  return true;
}
function draw() {
  // Cap the pixel count so phones stay cool.
  const w = innerWidth, h = innerHeight;
  const scale = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(1.1e6 / (w * h)));
  const cw = Math.round(w * scale), ch = Math.round(h * scale);
  if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; gl.viewport(0, 0, cw, ch); }
  gl.uniform2f(at.res, cw, ch);
  gl.uniform1f(at.time, clock);
  gl.uniform1f(at.night, document.documentElement.dataset.mode === "dark" ? 1 : 0);
  gl.uniform1i(at.scene, IDS[scene]);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
function loop(now) {
  frame = requestAnimationFrame(loop);
  if (now - last < 30) return;
  clock += Math.min(0.1, (now - last) / 1000);
  last = now;
  draw();
}
function refresh() {
  cancelAnimationFrame(frame);
  frame = 0;
  if (!scene) return;
  draw();
  if (!still && !paused) { last = performance.now(); frame = requestAnimationFrame(loop); }
}
// Returns false when this browser can't draw the scene.
export function showScene(id, el, reduceMotion) {
  canvas = el;
  still = reduceMotion;
  if (!gl && !setup()) return false;
  scene = id;
  refresh();
  return true;
}
export function hideScene() { scene = null; refresh(); }
export function pauseScene(on) { if (paused !== on) { paused = on; refresh(); } }
export function redrawScene() { if (scene && !frame) draw(); }
addEventListener("resize", redrawScene);
