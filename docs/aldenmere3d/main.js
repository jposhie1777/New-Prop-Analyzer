// Aldenmere 3D test: walk around the Blender-built Brightwater on a phone.
import * as THREE from 'three';
import { GLTFLoader } from './lib/loaders/GLTFLoader.js';

const $ = s => document.querySelector(s);
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } } };

// ---------- renderer, scene, camera ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
let hd = store.get('ald3d-hd', '1') === '1';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, 1, .1, 450);
const fog = new THREE.Fog(0xcfdde8, 38, 95); scene.fog = fog;

const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color(0x6f9bd0) }, bot: { value: new THREE.Color(0xdfe7ee) } },
  vertexShader: 'varying float vy; void main(){ vy = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying float vy; void main(){ gl_FragColor = vec4(mix(bot, top, smoothstep(0.0, 0.45, vy)), 1.0); }'
}));
scene.add(sky);

const hemi = new THREE.HemisphereLight(0xd8e6ff, 0x55663a, 1.25); scene.add(hemi);
// reflection map so metal armour picks up the sky instead of rendering black
const pmrem = new THREE.PMREMGenerator(renderer);
function makeEnv(top, bot, ground) {
  const es = new THREE.Scene();
  es.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
    uniforms: { top: { value: new THREE.Color(top) }, bot: { value: new THREE.Color(bot) }, gr: { value: new THREE.Color(ground) } },
    vertexShader: 'varying float vy; void main(){ vy = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bot; uniform vec3 gr; varying float vy; void main(){ vec3 c = vy > 0.0 ? mix(bot, top, smoothstep(0.0, 0.5, vy)) : mix(bot, gr, smoothstep(0.0, 0.15, -vy)); gl_FragColor = vec4(c, 1.0); }' })));
  return pmrem.fromScene(es, 0.02).texture;
}
const ENV_DAY = makeEnv(0x6f9bd0, 0xe4ecf2, 0x4d6b2e), ENV_NIGHT = makeEnv(0x0a1022, 0x26324a, 0x10150c);
const allMats = new Set();
const sun = new THREE.DirectionalLight(0xfff1dc, 3.0); sun.castShadow = true;
const SUN_DIR = new THREE.Vector3(-0.45, 0.78, 0.42).normalize();
scene.add(sun, sun.target);
function shadowQuality() {
  const s = hd ? 2048 : 1024; sun.shadow.mapSize.set(s, s);
  if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  const c = sun.shadow.camera; c.left = c.bottom = -18; c.right = c.top = 18; c.near = 1; c.far = 80; c.updateProjectionMatrix();
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
}
shadowQuality();

function resize() {
  renderer.setPixelRatio(hd ? Math.min(devicePixelRatio, 2) : 1);
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 1 ? 58 : 45; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// ---------- painterly surface noise (Blender's procedural textures don't export) ----------
const NOISE = { plaster: [1.2, .10], plaster2: [1.2, .10], timber: [3, .18], wood: [3, .16], door: [3, .15], stone: [2, .18], stone2: [2, .18],
  cobble: [3, .2], cobble2: [3, .2], slate: [2, .14], slate2: [2, .14], tile: [2, .14], tile2: [2, .14], grass: [.12, .3], dirt: [.45, .25],
  leaf: [.9, .28], leaf2: [.9, .28], pine: [1.1, .24], autumn: [.9, .22], bark: [3, .22], burlap: [5, .15], blade: [1, .2] };
const GLSL = `varying vec3 vWP; uniform float nScale; uniform float nAmt;
float h3(vec3 p){ p = fract(p * 0.3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ return .5 * vn(p) + .3 * vn(p * 2.03) + .2 * vn(p * 4.1); }`;
function addNoise(m, scale, amt) {
  m.onBeforeCompile = sh => {
    sh.uniforms.nScale = { value: scale }; sh.uniforms.nAmt = { value: amt };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 1.0 + nAmt * (fbm(vWP * nScale) * 2.0 - 1.0);');
  };
  m.customProgramCacheKey = () => 'n' + scale + '_' + amt;
}

// ---------- load the village ----------
const colliders = []; const lamps = []; let player = null; const glows = [];
new GLTFLoader().load('village.glb?v=1', gltf => {
  const root = gltf.scene; scene.add(root);
  const seen = new Set();
  root.traverse(o => {
    if (!o.isMesh) return;
    const m = o.material, name = m.name;
    o.castShadow = !['grass', 'dirt', 'blade', 'cobble', 'cobble2', 'water'].includes(name);
    o.receiveShadow = true;
    if (seen.has(m)) return; seen.add(m); allMats.add(m);
    if (NOISE[name]) addNoise(m, ...NOISE[name]);
    if (name === 'banner') m.side = THREE.DoubleSide;
    if (name === 'glow') glows.push(m);
    if (name === 'water') { m.roughness = .05; m.metalness = .2; }
  });
  // a wider ground under the village so the horizon never shows a gap
  const grassMat = (() => { let g; root.traverse(o => { if (o.isMesh && o.material.name === 'grass') g = o.material; }); return g; })();
  const far = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), grassMat); far.rotation.x = -Math.PI / 2; far.position.y = -.11; far.receiveShadow = true; scene.add(far);

  player = root.getObjectByName('knight');
  for (const node of root.children) {
    const n = node.name;
    if (/^lamp/.test(n)) {
      node.updateMatrixWorld(true);
      node.traverse(o => { if (o.isMesh && o.material.name === 'glow') { const b = new THREE.Box3().setFromObject(o); lamps.push(b.getCenter(new THREE.Vector3())); } });
    }
    if (['ground', 'knight', 'fence'].includes(n) || /^bush/.test(n)) continue;
    colliders.push(localFootprint(node));
  }
  for (const p of lamps) {
    const l = new THREE.PointLight(0xffb45a, 0, 11, 1.6); l.position.copy(p); scene.add(l); lampLights.push(l);
  }
  setTime(store.get('ald3d-night', '0') === '1');
  $('#load').style.opacity = 0; setTimeout(() => $('#load').remove(), 700);
  setTimeout(() => { $('#hint').style.opacity = 0; }, 6000);
}, xhr => {
  const t = xhr.total || 5400000; $('#bar').style.width = Math.min(100, xhr.loaded / t * 100) + '%';
  $('#ltxt').textContent = `Loading the village… ${(xhr.loaded / 1e6).toFixed(1)} MB`;
}, err => { $('#err').textContent = 'Could not load the village: ' + (err.message || err); });

// The walkable footprint of a building or prop: only the parts below knee height, in the object's own frame.
function localFootprint(node) {
  node.updateMatrixWorld(true);
  const inv = node.matrixWorld.clone().invert(), box = new THREE.Box3(), v = new THREE.Vector3(), mtx = new THREE.Matrix4();
  node.traverse(o => {
    if (!o.isMesh) return;
    mtx.multiplyMatrices(inv, o.matrixWorld); const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(mtx); if (v.y < 1.0) box.expandByPoint(v); }
  });
  return { node, inv, box };
}

function collide(p) {
  const r = .38, lp = new THREE.Vector3();
  for (const c of colliders) {
    if (c.box.isEmpty()) continue;
    lp.copy(p).applyMatrix4(c.inv); const b = c.box;
    if (lp.x > b.min.x - r && lp.x < b.max.x + r && lp.z > b.min.z - r && lp.z < b.max.z + r) {
      const dx1 = lp.x - (b.min.x - r), dx2 = (b.max.x + r) - lp.x, dz1 = lp.z - (b.min.z - r), dz2 = (b.max.z + r) - lp.z;
      const m = Math.min(dx1, dx2, dz1, dz2);
      if (m === dx1) lp.x = b.min.x - r; else if (m === dx2) lp.x = b.max.x + r; else if (m === dz1) lp.z = b.min.z - r; else lp.z = b.max.z + r;
      p.copy(lp.applyMatrix4(c.node.matrixWorld)); p.y = 0;
    }
  }
  const d = Math.hypot(p.x, p.z); if (d > 40) { p.x *= 40 / d; p.z *= 40 / d; }
}

// ---------- day / night ----------
const lampLights = []; let night = false;
function setTime(n) {
  night = n; store.set('ald3d-night', n ? '1' : '0'); $('#b-time').textContent = n ? '☀️' : '🌙';
  hemi.color.set(n ? 0x4a5f8f : 0xd8e6ff); hemi.groundColor.set(n ? 0x1d2418 : 0x55663a); hemi.intensity = n ? .55 : 1.25;
  sun.color.set(n ? 0x9db4ff : 0xfff1dc); sun.intensity = n ? .55 : 3.0;
  fog.color.set(n ? 0x18202e : 0xcfdde8);
  sky.material.uniforms.top.value.set(n ? 0x070b18 : 0x6f9bd0); sky.material.uniforms.bot.value.set(n ? 0x1c2638 : 0xdfe7ee);
  for (const l of lampLights) l.intensity = n ? 22 : 0;
  for (const m of glows) m.emissiveIntensity = n ? 8 : 3;
  renderer.toneMappingExposure = n ? 1.3 : 1.15;
  scene.environment = n ? ENV_NIGHT : ENV_DAY;
  for (const m of allMats) m.envMapIntensity = m.metalness > .5 ? 1.0 : (n ? .25 : .45);
  hemi.intensity = n ? .4 : .8;
}
$('#b-time').onclick = () => setTime(!night);
$('#b-q').textContent = hd ? 'HD' : 'SD';
$('#b-q').onclick = () => { hd = !hd; store.set('ald3d-hd', hd ? '1' : '0'); $('#b-q').textContent = hd ? 'HD' : 'SD'; resize(); shadowQuality(); };

// ---------- touch controls ----------
let yaw = 0.35, pitch = 0.62, dist = 14; const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
const looks = new Map(); let pinch0 = 0, dist0 = dist;
const cv = renderer.domElement;
cv.addEventListener('pointerdown', e => {
  cv.setPointerCapture(e.pointerId);
  if (stick.id === null && e.clientX < innerWidth * .45 && e.pointerType !== 'mouse') {
    Object.assign(stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 });
    const s = $('#stick'); s.style.display = 'block'; s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; $('#knob').style.transform = '';
    $('#hint').style.opacity = 0;
  } else {
    looks.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (looks.size === 2) { const [a, b] = [...looks.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); dist0 = dist; }
  }
});
cv.addEventListener('pointermove', e => {
  if (e.pointerId === stick.id) {
    let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy; const l = Math.hypot(dx, dy), max = 45;
    if (l > max) { dx *= max / l; dy *= max / l; }
    stick.x = dx / max; stick.y = dy / max; $('#knob').style.transform = `translate(${dx}px, ${dy}px)`;
    return;
  }
  const p = looks.get(e.pointerId); if (!p) return;
  if (looks.size === 1) {
    yaw -= (e.clientX - p.x) * .006; pitch = Math.min(1.35, Math.max(.18, pitch + (e.clientY - p.y) * .004));
  }
  p.x = e.clientX; p.y = e.clientY;
  if (looks.size === 2) { const [a, b] = [...looks.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0) dist = Math.min(26, Math.max(4, dist0 * pinch0 / d)); }
});
function up(e) {
  if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; $('#stick').style.display = 'none'; }
  looks.delete(e.pointerId); pinch0 = 0;
}
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { dist = Math.min(26, Math.max(4, dist * (1 + Math.sign(e.deltaY) * .1))); }, { passive: true });
const keys = new Set(); addEventListener('keydown', e => keys.add(e.key.toLowerCase())); addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));

// ---------- loop ----------
const clock = new THREE.Clock(); let walkT = 0, frames = 0, fpsT = 0, heading = 0;
const tgt = new THREE.Vector3();
function frame() {
  const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
  if (player) {
    let mx = stick.x, my = stick.y;
    if (keys.has('w')) my -= 1; if (keys.has('s')) my += 1; if (keys.has('a')) mx -= 1; if (keys.has('d')) mx += 1;
    const mag = Math.min(1, Math.hypot(mx, my));
    if (mag > .08) {
      const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
      const dx = (fx * -my + rx * mx), dz = (fz * -my + rz * mx), l = Math.hypot(dx, dz) || 1;
      const sp = 5.5 * mag;
      player.position.x += dx / l * sp * dt; player.position.z += dz / l * sp * dt; player.position.y = 0;
      collide(player.position);
      const want = Math.atan2(dx, dz); let d = want - heading; d = Math.atan2(Math.sin(d), Math.cos(d)); heading += d * Math.min(1, dt * 12);
      walkT += dt * 11 * mag;
    } else walkT = 0;
    player.rotation.set(walkT ? .08 : 0, heading, walkT ? Math.sin(walkT) * .06 : 0, 'YXZ');
    player.position.y = walkT ? Math.abs(Math.sin(walkT)) * .07 : 0;
    tgt.set(player.position.x, 1.3, player.position.z);
    camera.position.set(tgt.x + Math.sin(yaw) * Math.cos(pitch) * dist, tgt.y + Math.sin(pitch) * dist, tgt.z + Math.cos(yaw) * Math.cos(pitch) * dist);
    camera.lookAt(tgt);
    sun.position.copy(tgt).addScaledVector(SUN_DIR, 40); sun.target.position.copy(tgt);
  } else { camera.position.set(14, 14, 22); camera.lookAt(0, 2, 0); }
  sky.position.copy(camera.position);
  for (const [i, l] of lampLights.entries()) l.intensity = night ? 22 + Math.sin(t * 7 + i * 2) * 1.5 + Math.sin(t * 13 + i) : 0;
  renderer.render(scene, camera);
  frames++; fpsT += dt; if (fpsT >= 1) { $('#fps').textContent = `${frames} fps`; frames = 0; fpsT = 0; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
