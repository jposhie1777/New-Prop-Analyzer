// ===== Atmosphere and effects for the 3D edition: sky, day and night, weather, wind, ambient particles,
// combat particles, screen shake and post-processing. Everything is procedural (no image files).
import * as THREE from 'three';
import { EffectComposer } from '../../aldenmere3d/lib/postprocessing/EffectComposer.js';
import { RenderPass } from '../../aldenmere3d/lib/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../../aldenmere3d/lib/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../../aldenmere3d/lib/postprocessing/OutputPass.js';
import { ShaderPass } from '../../aldenmere3d/lib/postprocessing/ShaderPass.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const C = h => new THREE.Color(h);

// shared shader uniforms: every patched material reads the same objects, so one update moves the whole world
export const U = { uTime: { value: 0 }, uCloud: { value: 0.5 }, uSway: { value: 1 }, uWet: { value: 0 } };

export const NOISE_GLSL = `float h3(vec3 p){ p = fract(p * 0.3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ return .5 * vn(p) + .3 * vn(p * 2.03) + .2 * vn(p * 4.1); }`;

// one patch for the world's flat-shaded materials: painterly noise, optional fine detail, wind sway (instanced
// trees and grass) and drifting cloud shadows on everything lit by the sun
export function patchMat(m, { noise = null, detail = 0, sway = 0, clouds = true } = {}) {
  const [scale, amt] = noise || [1, 0];
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, { nScale: { value: scale }, nAmt: { value: amt } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform float uTime; uniform float uSway;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
${sway ? `{ vec3 io = vec3(0.0);
#ifdef USE_INSTANCING
  io = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
#endif
  float hh = max(transformed.y, 0.0); float k = hh * hh * ${sway.toFixed(3)} * uSway;
  float w = sin(uTime * 1.3 + io.x * 0.31 + io.z * 0.23) + 0.45 * sin(uTime * 2.9 + io.x * 0.9 - io.z * 0.4);
  transformed.x += w * k; transformed.z += cos(uTime * 1.1 + io.z * 0.27) * k * 0.55; }` : ''}`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wpN = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nwpN = instanceMatrix * wpN;\n#endif\nvWP = (modelMatrix * wpN).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform float nScale; uniform float nAmt; uniform float uTime; uniform float uCloud; uniform float uWet;\n' + NOISE_GLSL)
      .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb *= 1.0 + nAmt * (fbm(vWP * nScale) * 2.0 - 1.0);
${detail ? `diffuseColor.rgb *= 1.0 + ${detail.toFixed(3)} * (vn(vWP * 10.0) * 2.0 - 1.0);` : ''}
diffuseColor.rgb *= 1.0 - uWet * 0.22;`)
      .replace('#include <aomap_fragment>', `${clouds ? `{ float cs = fbm(vec3(vWP.x * 0.64 + uTime * 0.013, 0.0, vWP.z * 0.86 + uTime * 0.011));
  reflectedLight.directDiffuse *= 1.0 - uCloud * 0.92 * smoothstep(0.46, 0.65, cs); }` : ''}
#include <aomap_fragment>`);
  };
  m.customProgramCacheKey = () => `pm${scale}_${amt}_${detail}_${sway}_${clouds}`;
  return m;
}

// ---------- the sky: gradient, sun or moon disc, drifting clouds, stars ----------
function makeSky() {
  return new THREE.Mesh(new THREE.SphereGeometry(320, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: C(0x6f9bd0) }, bot: { value: C(0xdfe7ee) }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: C(0xffe5bc) }, moon: { value: 0 }, night: { value: 0 }, cover: { value: 0.4 }, cloudCol: { value: C(0xffffff) }, uTime: U.uTime },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 bot; uniform vec3 sunDir; uniform vec3 sunCol; uniform float moon; uniform float night; uniform float cover; uniform vec3 cloudCol; uniform float uTime; varying vec3 vD;
${NOISE_GLSL}
void main(){ vec3 d = normalize(vD); float y = d.y;
  vec3 col = mix(bot, top, smoothstep(-0.02, 0.5, y));
  float s = max(dot(d, normalize(sunDir)), 0.0);
  col += sunCol * (pow(s, 6.0) * 0.28 * (1.0 - night * 0.7));
  float disc = moon > 0.5 ? smoothstep(0.9993, 0.9996, s) * 1.6 : smoothstep(0.9988, 0.9993, s) * 9.0;
  col += sunCol * disc * smoothstep(-0.05, 0.02, y);
  if (night > 0.01) { vec3 g = floor(d * 380.0); float st = h3(g); float tw = 0.6 + 0.4 * sin(uTime * 2.0 + st * 40.0); col += vec3(0.9, 0.95, 1.0) * step(0.9965, st) * tw * night * smoothstep(0.02, 0.2, y) * 1.6; }
  vec2 uv = d.xz / (max(y, 0.0) + 0.18); float c = fbm(vec3(uv * 1.7 + vec2(uTime * 0.012, uTime * 0.007), uTime * 0.01));
  float cl = smoothstep(0.62 - cover * 0.3, 0.9 - cover * 0.15, c) * smoothstep(-0.02, 0.18, y);
  vec3 cc = cloudCol * (0.78 + 0.35 * c) + sunCol * pow(s, 4.0) * 0.35;
  col = mix(col, cc, cl * 0.9);
  gl_FragColor = vec4(col, 1.0); }` }));
}

// ---------- particle fields that follow the camera (pollen, fireflies, ash, embers, rain) ----------
function softDot() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t; }
function makeField({ n, box = [44, 9, 44], color, size, vel = [0, 0, 0], swirl = 0.4, blink = 0, additive = true, y0 = 0.2, tex }) {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) { pos[i * 3] = Math.random() * box[0]; pos[i * 3 + 1] = Math.random() * box[1]; pos[i * 3 + 2] = Math.random() * box[2]; seed[i] = Math.random(); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uTime: U.uTime, center: { value: new THREE.Vector3() }, box: { value: new THREE.Vector3(...box) }, vel: { value: new THREE.Vector3(...vel) }, col: { value: C(color) }, size: { value: size }, op: { value: 0 }, swirl: { value: swirl }, blink: { value: blink }, y0: { value: y0 }, map: { value: tex }, ps: { value: 1 } },
    vertexShader: `uniform float uTime; uniform vec3 center; uniform vec3 box; uniform vec3 vel; uniform float size; uniform float swirl; uniform float blink; uniform float y0; uniform float ps; attribute float seed; varying float vA;
void main(){ vec3 p = position + vel * uTime * (0.7 + 0.6 * seed);
  p.x += sin(uTime * 0.7 + seed * 31.0) * swirl; p.z += cos(uTime * 0.6 + seed * 17.0) * swirl; p.y += sin(uTime * 0.9 + seed * 11.0) * swirl * 0.4;
  vec3 o = center - box * 0.5; p = mod(p - o, box) + o; p.y = mod(position.y + vel.y * uTime * (0.7 + 0.6 * seed) - y0, box.y) + y0;
  vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
  float fade = 1.0 - smoothstep(box.x * 0.32, box.x * 0.5, length(p.xz - center.xz));
  vA = fade * (blink > 0.0 ? mix(1.0, max(0.0, sin(uTime * (1.5 + seed * 2.0) + seed * 40.0)), blink) : 1.0);
  gl_PointSize = size * ps * (0.6 + seed * 0.8) * (60.0 / -mv.z); }`,
    fragmentShader: 'uniform vec3 col; uniform float op; uniform sampler2D map; varying float vA; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(col, t.a * op * vA); }' });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 5; return pts;
}
function makeRain(n) {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(n * 6), end = new Float32Array(n * 2), box = [40, 16, 40];
  for (let i = 0; i < n; i++) { const x = Math.random() * box[0], y = Math.random() * box[1], z = Math.random() * box[2]; pos.set([x, y, z, x, y, z], i * 6); end[i * 2] = 0; end[i * 2 + 1] = 1; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('endp', new THREE.BufferAttribute(end, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    uniforms: { uTime: U.uTime, center: { value: new THREE.Vector3() }, box: { value: new THREE.Vector3(...box) }, op: { value: 0 } },
    vertexShader: `uniform float uTime; uniform vec3 center; uniform vec3 box; attribute float endp; varying float vE;
void main(){ vec3 v = vec3(-1.2, -16.0, -0.6); vec3 p = position + v * uTime; vec3 o = center - box * 0.5; p.xz = mod(p.xz - o.xz, box.xz) + o.xz; p.y = mod(p.y, box.y);
  p += v * 0.05 * endp; vE = endp; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: 'uniform float op; varying float vE; void main(){ gl_FragColor = vec4(0.8, 0.86, 0.98, op * (0.35 + 0.5 * vE)); }' });
  const l = new THREE.LineSegments(g, m); l.frustumCulled = false; l.renderOrder = 6; return l;
}

// ---------- burst particles for combat (sparks, embers, frost, holy light, dust) ----------
class Bursts {
  constructor(scene, tex, cap, additive) {
    this.cap = cap; this.n = 0; const g = this.g = new THREE.BufferGeometry();
    this.pos = new Float32Array(cap * 3); this.col = new Float32Array(cap * 3); this.sz = new Float32Array(cap); this.al = new Float32Array(cap);
    this.vel = new Float32Array(cap * 3); this.life = new Float32Array(cap); this.max = new Float32Array(cap); this.grav = new Float32Array(cap); this.drag = new Float32Array(cap); this.grow = new Float32Array(cap);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('sz', new THREE.BufferAttribute(this.sz, 1).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('al', new THREE.BufferAttribute(this.al, 1).setUsage(THREE.DynamicDrawUsage));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); g.setDrawRange(0, 0);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, vertexColors: true,
      uniforms: { map: { value: tex }, ps: { value: 1 } },
      vertexShader: 'attribute float sz; attribute float al; uniform float ps; varying vec3 vC; varying float vA; void main(){ vC = color; vA = al; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = sz * ps * (300.0 / -mv.z); }',
      fragmentShader: 'uniform sampler2D map; varying vec3 vC; varying float vA; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC, t.a * vA); }' });
    this.pts = new THREE.Points(g, m); this.pts.frustumCulled = false; this.pts.renderOrder = 7; scene.add(this.pts);
  }
  emit(x, y, z, o) {
    const n = o.n || 10, c = o.color instanceof THREE.Color ? o.color : C(o.color || 0xffffff), k = o.bright || 1;
    for (let j = 0; j < n; j++) { if (this.n >= this.cap) return; const i = this.n++, a = Math.random() * 6.283, sp = (o.speed || 2) * (0.4 + Math.random() * 0.8), r = o.spread || 0;
      const up = o.up !== undefined ? o.up : 0.5, h = (Math.random() * 2 - 1) * (1 - up) + up;
      this.pos[i * 3] = x + Math.cos(a) * r * Math.random(); this.pos[i * 3 + 1] = y + (o.rise ? Math.random() * o.rise : 0); this.pos[i * 3 + 2] = z + Math.sin(a) * r * Math.random();
      const hz = Math.sqrt(Math.max(0, 1 - h * h)); this.vel[i * 3] = Math.cos(a) * hz * sp; this.vel[i * 3 + 1] = h * sp; this.vel[i * 3 + 2] = Math.sin(a) * hz * sp;
      if (o.dir) { this.vel[i * 3] += o.dir[0]; this.vel[i * 3 + 1] += o.dir[1]; this.vel[i * 3 + 2] += o.dir[2]; }
      const v = 1 + (Math.random() - 0.5) * (o.vary || 0.2); this.col[i * 3] = c.r * k * v; this.col[i * 3 + 1] = c.g * k * v; this.col[i * 3 + 2] = c.b * k * v;
      this.max[i] = this.life[i] = (o.life || 0.6) * (0.6 + Math.random() * 0.7); this.sz[i] = (o.size || 0.15) * (0.6 + Math.random() * 0.8); this.al[i] = 1;
      this.grav[i] = o.grav !== undefined ? o.grav : -3; this.drag[i] = o.drag || 1.5; this.grow[i] = o.grow || 0; }
  }
  update(dt) {
    let i = 0;
    while (i < this.n) {
      this.life[i] -= dt; if (this.life[i] <= 0) { const l = --this.n; if (i !== l) this.copy(l, i); continue; }
      const d = Math.max(0, 1 - this.drag[i] * dt); this.vel[i * 3] *= d; this.vel[i * 3 + 2] *= d; this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * d + this.grav[i] * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] = Math.max(0.03, this.pos[i * 3 + 1] + this.vel[i * 3 + 1] * dt); this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      const t = this.life[i] / this.max[i]; this.al[i] = Math.min(1, t * 2.2); this.sz[i] += this.grow[i] * dt; i++;
    }
    const g = this.g; g.setDrawRange(0, this.n); for (const k of ['position', 'color', 'sz', 'al']) g.attributes[k].needsUpdate = true;
  }
  copy(a, b) { for (const arr of [this.pos, this.col, this.vel]) { arr[b * 3] = arr[a * 3]; arr[b * 3 + 1] = arr[a * 3 + 1]; arr[b * 3 + 2] = arr[a * 3 + 2]; }
    for (const arr of [this.sz, this.al, this.life, this.max, this.grav, this.drag, this.grow]) arr[b] = arr[a]; }
}

// ---------- post-processing: bloom, colour grade, vignette and a soft tilt-shift on far scenery ----------
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, tint: { value: new THREE.Vector3(1, 1, 1) }, sat: { value: 1.1 }, con: { value: 1.04 }, vig: { value: 0.32 }, tilt: { value: 1 }, res: { value: new THREE.Vector2(1, 1) }, lift: { value: new THREE.Vector3(0, 0, 0) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 tint; uniform float sat; uniform float con; uniform float vig; uniform float tilt; uniform vec2 res; uniform vec3 lift; varying vec2 vUv;
void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb;
  float b = tilt * smoothstep(0.82, 1.0, vUv.y) * 0.85;
  if (b > 0.05) { vec2 px = b / res; vec3 s = c * 0.2;
    s += texture2D(tDiffuse, vUv + vec2( 1.0,  0.0) * px * 1.5).rgb * 0.1; s += texture2D(tDiffuse, vUv + vec2(-1.0,  0.0) * px * 1.5).rgb * 0.1;
    s += texture2D(tDiffuse, vUv + vec2( 0.0,  1.0) * px * 1.5).rgb * 0.1; s += texture2D(tDiffuse, vUv + vec2( 0.0, -1.0) * px * 1.5).rgb * 0.1;
    s += texture2D(tDiffuse, vUv + vec2( 0.7,  0.7) * px * 3.0).rgb * 0.1; s += texture2D(tDiffuse, vUv + vec2(-0.7,  0.7) * px * 3.0).rgb * 0.1;
    s += texture2D(tDiffuse, vUv + vec2( 0.7, -0.7) * px * 3.0).rgb * 0.1; s += texture2D(tDiffuse, vUv + vec2(-0.7, -0.7) * px * 3.0).rgb * 0.1; c = s; }
  c = c * tint + lift; float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, sat); c = (c - 0.5) * con + 0.5;
  vec2 q = vUv - 0.5; c *= 1.0 - vig * smoothstep(0.35, 0.85, length(q * vec2(1.0, 0.85)) * 1.25);
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0); }`,
};

// per-zone colour grade: tint, saturation, contrast
const GRADE = {
  thornvale: { tint: [1.03, 1.01, 0.95], sat: 1.14, con: 1.05 },
  emberreach: { tint: [1.07, 0.98, 0.88], sat: 1.06, con: 1.06 },
  cave: { tint: [1.02, 0.98, 0.95], sat: 1.04, con: 1.06 },
};

// a deterministic weather clock: showers come and go on real time, the same for everyone
function rainAt(ms) { const W = 18 * 60000, w = Math.floor(ms / W), f = (ms % W) / W, h = (Math.sin(w * 127.1) * 43758.5453) % 1, r = Math.abs(h);
  if (r > 0.6) return 0; return smooth(0.55, 0.58, f) * (1 - smooth(0.8, 0.83, f)); }

export function installAtmos(R) {
  Object.assign(R, {
    dayNight: (() => { try { return localStorage.getItem('aldenmere-dawn-daynight') === '1'; } catch (e) { return true; } })(),
    shake: 0, flashMats: new WeakMap(),
    setDayNight(on) { this.dayNight = on; try { localStorage.setItem('aldenmere-dawn-daynight', on ? '1' : '0'); } catch (e) { /* blocked */ } },
    setTime(t) { this.timeOverride = t; },
    // 0 = midnight, 0.25 sunrise, 0.5 noon, 0.75 sunset. A 30-minute cycle; about 21 minutes of it is daylight
    timeOfDay() { if (this.timeOverride !== undefined) return this.timeOverride; if (!this.dayNight) return 0.42;
      const u = (Date.now() / 1000 / 1800 + 0.25) % 1; return u < 0.7 ? 0.22 + u / 0.7 * 0.56 : (0.78 + (u - 0.7) / 0.3 * 0.44) % 1; },

    atmosInit() {
      const sc = this.scene; sc.remove(this.sky); this.sky = makeSky(); sc.add(this.sky);
      this.dotTex = softDot();
      const lo = !this.hq;
      this.fields = {
        pollen: makeField({ n: lo ? 70 : 160, color: 0xfff6d8, size: 0.9, vel: [0.25, 0.05, 0.12], swirl: 0.6, y0: 0.3, tex: this.dotTex }),
        flies: makeField({ n: lo ? 40 : 90, box: [36, 3.2, 36], color: 0xd8ff7a, size: 1.8, vel: [0, 0, 0], swirl: 1.1, blink: 1, y0: 0.25, tex: this.dotTex }),
        ash: makeField({ n: lo ? 90 : 220, box: [44, 12, 44], color: 0x9a948c, size: 1.0, vel: [0.3, -0.45, 0.15], swirl: 0.5, additive: false, y0: 0, tex: this.dotTex }),
        embers: makeField({ n: lo ? 30 : 70, box: [40, 8, 40], color: 0xff8a3a, size: 1.1, vel: [0.1, 0.5, 0.05], swirl: 0.7, blink: 0.4, y0: 0.1, tex: this.dotTex }),
        snow: makeField({ n: lo ? 160 : 380, box: [44, 14, 44], color: 0xffffff, size: 1.3, vel: [0.35, -1.1, 0.2], swirl: 0.8, additive: false, y0: 0, tex: this.dotTex }),
        motes: makeField({ n: lo ? 40 : 90, box: [30, 5, 30], color: 0xffd9a0, size: 0.8, vel: [0.04, 0.06, 0.02], swirl: 0.5, y0: 0.2, tex: this.dotTex }),
      };
      for (const f of Object.values(this.fields)) sc.add(f);
      this.rain = makeRain(lo ? 700 : 1500); sc.add(this.rain);
      this.sparks = new Bursts(sc, this.dotTex, lo ? 350 : 800, true);
      this.dust = new Bursts(sc, this.dotTex, lo ? 120 : 260, false);
      this.slashGeo = new THREE.RingGeometry(0.62, 0.8, 28, 1, -1.1, 2.2).rotateX(-Math.PI / 2);
      this.blobTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(0.55, 'rgba(0,0,0,.28)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
      this.blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
      this.blobMat = new THREE.MeshBasicMaterial({ map: this.blobTex, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 });
      this.setupPost();
    },
    setupPost() {
      if (this.composer) { this.composer.dispose(); this.composer = null; }
      if (!this.hq) { this.renderer.toneMapping = THREE.AgXToneMapping; return; }
      const r = this.renderer, size = r.getDrawingBufferSize(new THREE.Vector2());
      const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: r.capabilities.isWebGL2 ? 2 : 0 });
      const comp = this.composer = new EffectComposer(r, rt);
      comp.addPass(new RenderPass(this.scene, this.camera));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.55, 0.55, 2.4); comp.addPass(this.bloom);
      comp.addPass(new OutputPass());
      this.grade = new ShaderPass(GradeShader); comp.addPass(this.grade);
      this.resizePost();
    },
    resizePost() { if (!this.composer) return; const r = this.renderer, pr = r.getPixelRatio(); this.composer.setPixelRatio(pr); this.composer.setSize(this.w, this.h); this.grade.uniforms.res.value.set(this.w * pr, this.h * pr);
      const ps = pr; for (const f of Object.values(this.fields || {})) f.material.uniforms.ps.value = ps; if (this.sparks) { this.sparks.pts.material.uniforms.ps.value = ps; this.dust.pts.material.uniforms.ps.value = ps; } },

    // the light of the moment: sun or moon, sky and fog colours, glowing windows, lamps
    updateAtmos(dt, now, p) {
      U.uTime.value = now / 1000; const L = this.look(), cave = !!L.cave, zid = Sim.s.zoneId;
      const t = cave ? 0.45 : this.timeOfDay(), ang = (t - 0.25) * Math.PI * 2, el = Math.sin(ang);
      const day = smooth(-0.08, 0.22, el), dusk = cave ? 0 : clamp(1 - Math.abs(el) / 0.32, 0, 1) * (el > -0.3 ? 1 : 0), night = cave ? 0 : 1 - smooth(-0.22, 0.02, el);
      const rain = cave || zid !== 'thornvale' || !this.dayNight ? 0 : (this.rainOverride !== undefined ? this.rainOverride : rainAt(Date.now()));
      this.rainK = (this.rainK || 0) + (rain - (this.rainK || 0)) * Math.min(1, dt * 0.8); const wet = this.rainK;
      // sun direction swings east to west; at night the moon takes over the shadows
      const az = 0.9 + t * 2.2; const sd = new THREE.Vector3(Math.cos(az) * Math.cos(ang), Math.max(0.12, Math.abs(el)) , Math.sin(az) * 0.6 + 0.35).normalize();
      if(!this.dayNight && !cave)sd.set(-.72,.93,-.38).normalize();
      if (el < 0) { sd.x = -sd.x; sd.z = Math.abs(sd.z); }
      this.sunDir.lerp(sd, Math.min(1, dt * 2)).normalize();
      const skyTop = C(L.skyTop), skyBot = C(L.skyBot);
      if (!cave) {
        const nTop = C(0x0d1733), nBot = C(0x26324f), dTop = C(0x4d6aa6), dBot = C(zid === 'emberreach' || zid === 'dreadlands' ? 0xff9a5a : 0xffa66e);
        const top = skyTop.clone().lerp(dTop, dusk * 0.6).lerp(nTop, night), bot = skyBot.clone().lerp(dBot, dusk * 0.85).lerp(nBot, night);
        top.lerp(C(0x6b7684), wet * 0.6); bot.lerp(C(0x9aa3ab), wet * 0.6);
        const su = this.sky.material.uniforms; su.top.value.copy(top); su.bot.value.copy(bot); su.sunDir.value.copy(this.sunDir); su.moon.value = el < 0 ? 1 : 0; su.night.value = night;
        su.sunCol.value.set(el < 0 ? 0xcfd8ff : 0xffe2b8).lerp(C(0xff8a4a), dusk * 0.7); su.cover.value = 0.35 + wet * 0.65; su.cloudCol.value.set(0xffffff).lerp(C(0xffb08a), dusk * 0.7).lerp(C(0x3a4258), night).lerp(C(0x8a9098), wet * 0.7);
        this.scene.fog.color.copy(bot).lerp(C(L.fog), 0.35 * (1 - night)); this.scene.fog.near = mix(L.fogNear || 30, 14, wet * 0.7 + night * 0.25); this.scene.fog.far = mix(L.fogFar || 95, 60, wet * 0.6 + night * 0.3);
        this.sun.color.set(el < 0 ? 0x9fb2ff : 0xffe1aa).lerp(C(0xffa060), dusk * 0.75); this.sun.intensity = (el < 0 ? 0.75 * night : 5.35 * (0.35 + 0.65 * day)) * (1 - wet * 0.5);
        this.hemi.color.set(0xbad6ff).lerp(C(0xffc6a0), dusk * 0.4).lerp(C(0x5a6fa8), night); this.hemi.groundColor.set(L.snowAll ? 0xb8c4d2 : 0x55663a).lerp(C(0x1c2230), night); this.hemi.intensity = mix(1.04, 0.87, night) + wet * 0.15;
        this.renderer.toneMappingExposure = mix(1.27, 1.62, night) - wet * 0.05;
      }
      U.uCloud.value = cave ? 0 : (0.85 + wet * 0.1) * day; U.uSway.value = 1 + wet * 1.2 + (zid === 'emberreach' ? 0.4 : 0); U.uWet.value = wet * 0.8;
      // windows and lamps light up as the sun sets
      const glowK = cave ? 1.2 : mix(0.5, 3.2, Math.max(night, dusk * 0.6));
      for (const m of this.allMats || []) if (m.name === 'glow') m.emissiveIntensity = glowK; else if (m.name === 'fire') m.emissiveIntensity = cave ? 2.5 : mix(2, 3, night);
      this.lampK = cave ? 1 : mix(0.0, 1.4, Math.max(night, dusk * 0.5)); this.fireK = cave ? 1 : mix(0.8, 1.5, night);
      // ambient particles
      const c = this.camera.position, ctr = new THREE.Vector3(p.x, 0, p.y), F = this.fields, set = (f, op) => { f.visible = op > 0.01; f.material.uniforms.op.value = op; f.material.uniforms.center.value.copy(ctr); };
      const FX = cave ? {} : L.fx || (zid === 'thornvale' ? { pollen: 1, flies: 1 } : zid === 'emberreach' ? { ash: 1, embers: 1 } : {});
      set(F.pollen, (FX.pollen || 0) * 0.55 * day * (1 - wet));
      set(F.flies, (FX.flies || 0) * 1.2 * Math.max(night, dusk * 0.7) * (1 - wet));
      set(F.ash, (FX.ash || 0) * 0.55); set(F.embers, (FX.embers || 0) * 0.9); set(F.snow, (FX.snow || 0));
      set(F.motes, cave ? 0.5 : 0);
      this.rain.visible = wet > 0.02; this.rain.material.uniforms.op.value = wet; this.rain.material.uniforms.center.value.set(c.x, 0, c.z);
      // grade
      if (this.grade) { const G = cave ? GRADE.cave : L.grade || GRADE[zid] || GRADE.thornvale, u = this.grade.uniforms;
        u.tint.value.set(...G.tint).lerp(new THREE.Vector3(0.9, 0.95, 1.08), night * 0.8).lerp(new THREE.Vector3(1.06, 0.97, 0.9), dusk * 0.6); u.sat.value = G.sat * (1 - wet * 0.18) * (1 - night * 0.18); u.con.value = G.con;
        u.vig.value = cave ? 0.5 : 0.3 + night * 0.15; u.tilt.value = cave ? 0.3 : clamp(1.2 - this.zoom * 0.6, 0.35, 1);
        this.bloom.strength = cave ? 0.7 : mix(0.5, 0.85, night); }
    },

    // ---------- combat and life effects ----------
    burst(x, z, h, o) { (o.dust ? this.dust : this.sparks).emit(x, h, z, o); },
    addShake(a) { this.shake = Math.min(0.5, Math.max(this.shake, a)); },
    blobFor(u, r) { const b = new THREE.Mesh(this.blobGeo, this.blobMat); b.scale.set(r, 1, r); b.position.y = 0.025; b.renderOrder = -1; u.g.add(b); u.blob = b; },
    flash(v, k = 1) { if (!v || !v.u) return; if (!v.own) { v.own = []; v.u.obj.traverse(o => { if (o.isMesh && o.material && o.material.emissive) { o.material = o.material.clone(); v.own.push(o.material); } }); }
      v.flashK = Math.max(v.flashK || 0, k); },
    tickFlash(v, dt) { if (!v.own || !v.flashK) return; v.flashK = Math.max(0, v.flashK - dt * 7); for (const m of v.own) { m.emissive.setRGB(1, 0.95, 0.85); m.emissiveIntensity = v.flashK * 0.8; } },
    slash(e, col = 0xfff0c8, big = false) { const v = this.views.get(e.id); if (!v || !v.u) return;
      const m = new THREE.Mesh(this.slashGeo, new THREE.MeshBasicMaterial({ color: C(col).multiplyScalar(1.4), transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      m.position.set(e.x, 0.75 * (big ? 1.2 : 1), e.y); m.rotation.y = v.u.heading - Math.PI / 2; m.rotateX((Math.random() - 0.5) * 0.6); m.scale.setScalar(big ? 1.4 : 1);
      this.scene.add(m); this.fx.push({ m, slash: true, t0: performance.now(), dur: 230, s0: big ? 1.4 : 1 }); },
    tickFx(f, t) { if (f.slash) { f.m.material.opacity = 0.55 * (1 - t); f.m.scale.setScalar(f.s0 * (0.85 + t * 0.4)); return true; }
      if (f.beam) { f.m.material.opacity = (t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85) * f.op; f.m.scale.set(1 + t * 0.5, 1, 1 + t * 0.5); return true; } return false; },
    beamTex() { if (this._bt) return this._bt; const c = document.createElement('canvas'); c.width = 4; c.height = 128; const x = c.getContext('2d'), g = x.createLinearGradient(0, 128, 0, 0);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 4, 128); return (this._bt = new THREE.CanvasTexture(c)); },
    beam(x, z, col, h = 7, op = 0.75, r = 0.55, dur = 1400) { const g = new THREE.CylinderGeometry(r, r * 0.8, h, 20, 1, true); g.translate(0, h / 2, 0);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: C(col).multiplyScalar(1.6), alphaMap: this.beamTex(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      m.position.set(x, 0, z); this.scene.add(m); this.fx.push({ m, beam: true, t0: performance.now(), dur, op }); },
  });
}
