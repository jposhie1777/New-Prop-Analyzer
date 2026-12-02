// Aldenmere 3D test: Brightwater (built in Blender) with animated characters and creatures (Quaternius, CC0).
import * as THREE from 'three';
import { GLTFLoader } from './lib/loaders/GLTFLoader.js';
import * as SkeletonUtils from './lib/utils/SkeletonUtils.js';

const $ = s => document.querySelector(s);
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } } };
const rand = (a, b) => a + Math.random() * (b - a);
const V = (x, z) => new THREE.Vector3(x, 0, z);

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
// reflection map so metal picks up the sky instead of rendering black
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

// ---------- loading ----------
const MODEL_FILES = ['warrior', 'wizard', 'cleric', 'ranger', 'rogue', 'monk', 'wolf', 'deer', 'stag', 'horse'];
const SCALE = { warrior: .62, wizard: .6, cleric: .6, ranger: .6, rogue: .6, monk: .6, wolf: .42, deer: .37, stag: .38, horse: .43 };
const MODELS = {};
const loader = new GLTFLoader();
const progress = {}; const SIZES = { village: 5.4e6 };
function showProgress() {
  let got = 0, tot = 0; for (const k of ['village', ...MODEL_FILES]) { const p = progress[k] || [0, SIZES[k] || 6e5]; got += p[0]; tot += p[1]; }
  $('#bar').style.width = Math.min(100, got / tot * 100) + '%'; $('#ltxt').textContent = `Loading Brightwater… ${(got / 1e6).toFixed(1)} / ${(tot / 1e6).toFixed(1)} MB`;
}
const load = (key, url) => new Promise((res, rej) => loader.load(url, res, x => { progress[key] = [x.loaded, x.total || SIZES[key] || 6e5]; showProgress(); }, rej));

const colliders = []; const lampLights = []; const glows = [];
Promise.all([load('village', 'village.glb?v=1'), ...MODEL_FILES.map(k => load(k, `chars/${k}.glb?v=1`).then(g => { MODELS[k] = g; }))]).then(([gltf]) => {
  setupVillage(gltf.scene);
  setupWorld();
  setTime(store.get('ald3d-night', '0') === '1');
  $('#load').style.opacity = 0; setTimeout(() => $('#load').remove(), 700);
  setTimeout(() => { $('#hint').style.opacity = 0; }, 7000);
}).catch(err => { $('#err').textContent = 'Could not load: ' + (err.message || err); });

function setupVillage(root) {
  scene.add(root);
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
  let grassMat; root.traverse(o => { if (o.isMesh && o.material.name === 'grass') grassMat = o.material; });
  const far = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), grassMat); far.rotation.x = -Math.PI / 2; far.position.y = -.11; far.receiveShadow = true; scene.add(far);
  const knight = root.getObjectByName('knight'); if (knight) knight.visible = false;
  const lamps = [];
  for (const node of root.children) {
    const n = node.name;
    if (/^lamp/.test(n)) {
      node.updateMatrixWorld(true);
      node.traverse(o => { if (o.isMesh && o.material.name === 'glow') lamps.push(new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3())); });
    }
    if (['ground', 'knight', 'fence'].includes(n) || /^bush/.test(n)) continue;
    colliders.push(localFootprint(node));
  }
  for (const p of lamps) { const l = new THREE.PointLight(0xffb45a, 0, 11, 1.6); l.position.copy(p); scene.add(l); lampLights.push(l); }
}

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

const circles = []; // round obstacles: villagers and animals that stand still
function collide(p, r = .38, self = null) {
  const lp = new THREE.Vector3();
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
  for (const c of circles) {
    if (c.u === self || c.u.dead) continue;
    const q = c.u.g.position, dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz), min = r + c.r;
    if (d < min && d > 1e-4) { p.x = q.x + dx / d * min; p.z = q.z + dz / d * min; }
  }
  const d = Math.hypot(p.x, p.z); if (d > 42) { p.x *= 42 / d; p.z *= 42 / d; }
}

// ---------- animated units ----------
const units = [];
function spawn(key, pos, face = 0) {
  const src = MODELS[key]; const obj = SkeletonUtils.clone(src.scene); obj.scale.setScalar(SCALE[key]);
  obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; if (o.material) { allMats.add(o.material); } } });
  const g = new THREE.Group(); g.add(obj); g.position.copy(pos); g.rotation.y = face; scene.add(g);
  const mixer = new THREE.AnimationMixer(obj); const acts = {};
  for (const c of src.animations) acts[c.name] = mixer.clipAction(c);
  const u = { key, g, obj, mixer, acts, cur: null, curName: '', lock: 0, heading: face };
  units.push(u); return u;
}
function play(u, name, { once = false, fade = .2, speed = 1 } = {}) {
  const a = u.acts[name]; if (!a) return;
  if (u.cur === a && !once) { a.timeScale = speed; return; }
  a.enabled = true; a.reset(); a.timeScale = speed;
  a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = once;
  if (u.cur && u.cur !== a) a.crossFadeFrom(u.cur, fade, false);
  a.play(); u.cur = a; u.curName = name;
}
function turnTo(u, x, z, dt, rate = 10) {
  const want = Math.atan2(x - u.g.position.x, z - u.g.position.z);
  let d = want - u.heading; d = Math.atan2(Math.sin(d), Math.cos(d)); u.heading += d * Math.min(1, dt * rate); u.g.rotation.y = u.heading;
}
function step(u, tx, tz, speed, dt, r = .38) {
  const p = u.g.position, dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz); if (d < 1e-3) return 0;
  const s = Math.min(d, speed * dt); p.x += dx / d * s; p.z += dz / d * s; collide(p, r, u); turnTo(u, tx, tz, dt); return d;
}
const dist = (a, b) => Math.hypot(a.g.position.x - b.g.position.x, a.g.position.z - b.g.position.z);

// ---------- labels, bars, floating text (DOM, crisp at any zoom) ----------
const hud = $('#tags');
function tag(u, name, cls = '') {
  const el = document.createElement('div'); el.className = 'tag ' + cls; el.innerHTML = `<b class="mark"></b><span>${name}</span><i class="hp"><i></i></i>`;
  hud.appendChild(el); u.tag = el; u.tagH = u.tagH || 2.0;
}
const tmpV = new THREE.Vector3();
function screenOf(u, h) { tmpV.set(u.g.position.x, h, u.g.position.z).project(camera); return [(tmpV.x + 1) / 2 * innerWidth, (1 - tmpV.y) / 2 * innerHeight, tmpV.z]; }
function floatText(u, text, cls) {
  const [x, y, z] = screenOf(u, u.tagH + .2); if (z > 1) return;
  const el = document.createElement('div'); el.className = 'float ' + cls; el.textContent = text;
  el.style.left = x + rand(-14, 14) + 'px'; el.style.top = y + 'px'; document.body.appendChild(el); setTimeout(() => el.remove(), 1100);
}
function banner(text, ms = 2600) { const b = $('#banner'); b.textContent = text; b.classList.add('on'); clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('on'), ms); }

// ---------- the world: player, villagers, wolves, wildlife ----------
const HOME = V(1.6, 2.2);
let player, npcs = [], wolves = [], critters = [];
const quest = { state: 'none', kills: 0, need: 5 };
function setupWorld() {
  player = spawn('warrior', HOME.clone(), Math.PI);
  Object.assign(player, { hp: 140, max: 140, target: null, engage: false, swingCd: 0, swingN: 0, hitT: 0, lastCombat: -99, dead: false, goal: null });
  play(player, 'Idle');

  const NPC = [
    { key: 'wizard', name: 'Elder Maren', at: V(-3.2, -9.5), face: 0, quest: true },
    { key: 'cleric', name: 'Brother Caelan', at: V(-1.9, 1.9), face: .3, lines: ['The Light keeps Brightwater, but the wolves grow bolder each night.', 'Mind your wounds, friend. Rest a moment away from battle and they will close.'] },
    { key: 'rogue', name: 'Odessa', at: V(-5.6, 2.3), face: 1.2, lines: ['Barrels, crates, a little of everything. Shop opens when the traders arrive.', 'Heard a howl past the south fence last night. Big one.'] },
    { key: 'ranger', name: 'Scout Wren', at: V(5.6, 7.6), face: .4, lines: ['The pack dens past the fence, down the south road. Watch your flanks.', 'They charge when you get close. Strike first and keep moving.'] },
    { key: 'monk', name: 'Brother Tobin', at: V(1.5, -5.5), face: 0, walk: [V(1.5, -5.5), V(4.8, -1.5), V(5.2, 1.5)], lines: ['Walk with me? No? Then may your blade stay sharp.', 'A calm mind swings a truer sword.'] },
  ];
  for (const n of NPC) {
    const u = spawn(n.key, n.at, n.face); Object.assign(u, n, { npc: true, wp: 0, wait: 0, tagH: 2.15, lineN: 0 }); play(u, 'Idle', { speed: rand(.9, 1.1) });
    u.acts.Idle.time = rand(0, 3); tag(u, n.name, 'npc'); circles.push({ u, r: .45 }); npcs.push(u);
  }
  const DENS = [V(14, 17), V(19, 13), V(10, 21), V(21, 21), V(-19, 13), V(-15, 18)];
  for (const h of DENS) {
    const w = spawn('wolf', h.clone(), rand(0, 6.28));
    Object.assign(w, { wolf: true, home: h, hp: 70, max: 70, state: 'wander', goalP: h.clone(), wait: rand(0, 3), atkCd: 0, dead: false, deadT: 0, tagH: 1.35, name: 'Grey Wolf' });
    play(w, 'Idle'); tag(w, 'Grey Wolf', 'foe'); wolves.push(w);
  }
  for (const [key, at] of [['deer', V(-23, -11)], ['deer', V(-20, -16)], ['stag', V(19, -18)], ['deer', V(24, -12)]]) {
    const c = spawn(key, at.clone(), rand(0, 6.28)); Object.assign(c, { critter: true, home: at, goalP: at.clone(), wait: rand(1, 5), flee: 0 }); play(c, 'Eating'); critters.push(c);
  }
  const horse = spawn('horse', V(11.3, -2.6), -1.3); play(horse, 'Eating'); circles.push({ u: horse, r: .9 });
  horse.idleSwap = 0;
  critters.push(Object.assign(horse, { tied: true }));
  updateQuestUI(); updatePlayerUI();
}

// ---------- quest + dialog ----------
function updateQuestUI() {
  const maren = npcs.find(n => n.quest);
  if (maren) maren.tag.querySelector('.mark').textContent = quest.state === 'none' ? '!' : quest.state === 'ready' ? '?' : '';
  const t = $('#quest');
  if (quest.state === 'active' || quest.state === 'ready') {
    t.hidden = false; t.innerHTML = `<b>The Prowling Pack</b><span>${quest.state === 'ready' ? '✅ Return to Elder Maren' : `Grey Wolves slain: ${quest.kills}/${quest.need}`}</span>`;
  } else t.hidden = true;
}
function talk(u) {
  const d = $('#dialog'); let body = '', btns = '';
  if (u.quest) {
    if (quest.state === 'none') { body = 'Wolves have been prowling past the south fence, bolder every night. Thin the pack, would you? Five should teach them.'; btns = '<button data-a="accept">Accept</button>'; }
    else if (quest.state === 'active') body = `The pack still prowls. ${quest.need - quest.kills} more, and Brightwater sleeps easier.`;
    else if (quest.state === 'ready') { body = 'You have done it! The village owes you. Take this, with my thanks.'; btns = '<button data-a="done">Complete quest</button>'; }
    else body = 'Brightwater is safer for your sword. Come back when you are stronger; there is more to do in Thornvale.';
  } else { body = u.lines[u.lineN++ % u.lines.length]; }
  d.innerHTML = `<h3>${u.name}</h3><p>${body}</p><div class="row">${btns}<button data-a="bye" class="ghost">Goodbye</button></div>`;
  d.hidden = false;
  d.querySelectorAll('button').forEach(b => b.onclick = () => {
    if (b.dataset.a === 'accept') { quest.state = 'active'; quest.kills = 0; banner('Quest accepted: The Prowling Pack'); }
    if (b.dataset.a === 'done') { quest.state = 'done'; banner('Quest complete! +450 XP · 12 silver'); }
    d.hidden = true; updateQuestUI();
  });
  turnTo(u, player.g.position.x, player.g.position.z, 1, 100);
}

// ---------- combat ----------
function setTarget(w) {
  player.target = w; player.engage = !!w; player.goal = null;
  $('#tframe').hidden = !w; if (w) updateTargetUI();
  for (const x of wolves) x.tag.classList.toggle('sel', x === w);
}
function updateTargetUI() { const w = player.target; if (!w) return; $('#tname').textContent = w.name; $('#thp').style.width = Math.max(0, w.hp / w.max * 100) + '%'; }
function updatePlayerUI() { $('#php').style.width = Math.max(0, player.hp / player.max * 100) + '%'; $('#phpt').textContent = `${Math.ceil(player.hp)} / ${player.max}`; }
function nearestWolf(range) { let best = null, bd = range; for (const w of wolves) { if (w.dead) continue; const d = dist(w, player); if (d < bd) { bd = d; best = w; } } return best; }
function hitWolf(w, dmg, crit) {
  if (w.dead) return;
  w.hp -= dmg; floatText(w, (crit ? '✦' : '') + dmg, crit ? 'crit' : 'dmg');
  if (w.state !== 'chase' && w.state !== 'attack') w.state = 'chase';
  if (w.curName !== 'Attack' && w.curName !== 'Gallop') { play(w, 'Idle_HitReact1', { once: true, fade: .08 }); w.lock = .45; }
  if (w.hp <= 0) {
    w.dead = true; w.hp = 0; w.deadT = 0; play(w, 'Death', { once: true, fade: .1 }); w.tag.style.display = 'none';
    floatText(player, '+45 XP', 'xp');
    if (quest.state === 'active') { quest.kills++; if (quest.kills >= quest.need) { quest.state = 'ready'; banner('The Prowling Pack: complete! Return to Elder Maren'); } updateQuestUI(); }
    if (player.target === w) setTarget(null);
  }
  if (player.target === w) updateTargetUI();
}
function hitPlayer(dmg) {
  if (player.dead) return;
  player.hp -= dmg; player.lastCombat = clock.elapsedTime; floatText(player, '-' + dmg, 'hurt'); updatePlayerUI();
  $('#hurt').classList.remove('on'); void $('#hurt').offsetWidth; $('#hurt').classList.add('on');
  if (player.lock <= 0 && !moving) { play(player, 'RecieveHit', { once: true, fade: .08 }); player.lock = .4; }
  if (player.hp <= 0) {
    player.hp = 0; player.dead = true; setTarget(null); play(player, 'Death', { once: true, fade: .1 }); updatePlayerUI();
    banner('You have fallen. Returning to Brightwater…', 3500);
    setTimeout(() => {
      player.dead = false; player.hp = player.max; player.g.position.copy(HOME); play(player, 'Idle', { fade: .01 }); updatePlayerUI();
      for (const w of wolves) if (!w.dead) { w.state = 'home'; }
    }, 4000);
  }
}

// ---------- day / night ----------
let night = false;
function setTime(n) {
  night = n; store.set('ald3d-night', n ? '1' : '0'); $('#b-time').textContent = n ? '☀️' : '🌙';
  hemi.color.set(n ? 0x4a5f8f : 0xd8e6ff); hemi.groundColor.set(n ? 0x1d2418 : 0x55663a); hemi.intensity = n ? .4 : .8;
  sun.color.set(n ? 0x9db4ff : 0xfff1dc); sun.intensity = n ? .55 : 3.0;
  fog.color.set(n ? 0x18202e : 0xcfdde8);
  sky.material.uniforms.top.value.set(n ? 0x070b18 : 0x6f9bd0); sky.material.uniforms.bot.value.set(n ? 0x1c2638 : 0xdfe7ee);
  for (const m of glows) m.emissiveIntensity = n ? 8 : 3;
  renderer.toneMappingExposure = n ? 1.3 : 1.15;
  scene.environment = n ? ENV_NIGHT : ENV_DAY;
  for (const m of allMats) m.envMapIntensity = m.metalness > .5 ? 1.0 : (n ? .25 : .45);
}
$('#b-time').onclick = () => setTime(!night);
$('#b-q').textContent = hd ? 'HD' : 'SD';
$('#b-q').onclick = () => { hd = !hd; store.set('ald3d-hd', hd ? '1' : '0'); $('#b-q').textContent = hd ? 'HD' : 'SD'; resize(); shadowQuality(); };
$('#b-atk').onclick = () => {
  if (!player || player.dead) return;
  const w = (player.target && !player.target.dead) ? player.target : nearestWolf(30);
  if (w) setTarget(w); else banner('No wolves nearby. They den past the south fence.', 2000);
};

// ---------- touch controls ----------
let yaw = 0.35, pitch = 0.62, camDist = 14; const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
const looks = new Map(); let pinch0 = 0, dist0 = camDist;
const cv = renderer.domElement;
cv.addEventListener('pointerdown', e => {
  cv.setPointerCapture(e.pointerId);
  if (stick.id === null && e.clientX < innerWidth * .45 && e.clientY > innerHeight * .35 && e.pointerType !== 'mouse') {
    Object.assign(stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 });
    const s = $('#stick'); s.style.display = 'block'; s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; $('#knob').style.transform = '';
    $('#hint').style.opacity = 0;
  } else {
    looks.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: 0 });
    if (looks.size === 2) { const [a, b] = [...looks.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); dist0 = camDist; }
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
  p.moved = Math.max(p.moved, Math.hypot(e.clientX - p.sx, e.clientY - p.sy));
  if (looks.size === 1 && p.moved > 6) {
    yaw -= (e.clientX - p.x) * .006; pitch = Math.min(1.35, Math.max(.18, pitch + (e.clientY - p.y) * .004));
  }
  p.x = e.clientX; p.y = e.clientY;
  if (looks.size === 2) { const [a, b] = [...looks.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0) camDist = Math.min(26, Math.max(4, dist0 * pinch0 / d)); }
});
function up(e) {
  if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; $('#stick').style.display = 'none'; }
  const p = looks.get(e.pointerId);
  if (p && looks.size === 1 && p.moved < 10 && performance.now() - p.t < 350) tapAt(e.clientX, e.clientY);
  looks.delete(e.pointerId); pinch0 = 0;
}
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { camDist = Math.min(26, Math.max(4, camDist * (1 + Math.sign(e.deltaY) * .1))); }, { passive: true });
const keys = new Set(); addEventListener('keydown', e => keys.add(e.key.toLowerCase())); addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));

function tapAt(x, y) {
  if (!player || player.dead) return;
  let best = null, bd = 56;
  for (const u of [...wolves.filter(w => !w.dead), ...npcs]) {
    for (const h of [u.tagH * .5, u.tagH * .85]) {
      const [sx, sy, sz] = screenOf(u, h); if (sz > 1) continue;
      const d = Math.hypot(sx - x, sy - y); if (d < bd) { bd = d; best = u; }
    }
  }
  if (!best) { $('#dialog').hidden = true; return; }
  if (best.wolf) setTarget(best);
  else { setTarget(null); if (dist(best, player) < 3.2) talk(best); else player.goal = best; }
}

// ---------- loop ----------
const clock = new THREE.Clock(); let frames = 0, fpsT = 0, moving = false;
const camTgt = new THREE.Vector3();
function updatePlayer(dt, t) {
  const p = player; if (p.lock > 0) p.lock -= dt; p.swingCd -= dt;
  if (p.dead) return;
  let mx = stick.x, my = stick.y;
  if (keys.has('w')) my -= 1; if (keys.has('s')) my += 1; if (keys.has('a')) mx -= 1; if (keys.has('d')) mx += 1;
  const mag = Math.min(1, Math.hypot(mx, my)); moving = false;
  const tgt = p.target && !p.target.dead ? p.target : null;
  const inCombat = (tgt && dist(tgt, p) < 14) || t - p.lastCombat < 4;
  if (mag > .08) {
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const dx = (fx * -my + rx * mx), dz = (fz * -my + rz * mx), l = Math.hypot(dx, dz) || 1;
    step(p, p.g.position.x + dx / l, p.g.position.z + dz / l, 5.6 * mag, dt); moving = true; p.goal = null;
    if (tgt) p.engage = false;
  } else if (tgt && p.engage && dist(tgt, p) > 1.9) { step(p, tgt.g.position.x, tgt.g.position.z, 5.6, dt); moving = true; }
  else if (p.goal) {
    if (dist(p.goal, p) > 2.4) { step(p, p.goal.g.position.x, p.goal.g.position.z, 5.6, dt); moving = true; }
    else { talk(p.goal); p.goal = null; }
  }
  // swing at the target whenever it is in reach
  if (tgt && dist(tgt, p) < 2.4) {
    if (!moving) turnTo(p, tgt.g.position.x, tgt.g.position.z, dt, 14);
    if (p.swingCd <= 0) {
      p.swingCd = 1.35; p.lastCombat = t; const anim = p.swingN++ % 2 ? 'Sword_Attack2' : 'Sword_Attack';
      if (!moving) { play(p, anim, { once: true, fade: .08, speed: 1.2 }); p.lock = .55; }
      setTimeout(() => { if (!tgt.dead && !p.dead && dist(tgt, p) < 2.8) { const crit = Math.random() < .2; hitWolf(tgt, Math.round(rand(15, 23) * (crit ? 1.7 : 1)), crit); } }, 300);
    }
  }
  if (p.lock <= 0) {
    if (moving) play(p, inCombat ? 'Run_Weapon' : 'Run', { speed: Math.max(.6, mag || 1) });
    else play(p, inCombat ? 'Idle_Weapon' : 'Idle');
  }
  if (!inCombat && p.hp < p.max) { p.hp = Math.min(p.max, p.hp + p.max * .06 * dt); updatePlayerUI(); }
}

function updateWolf(w, dt, t) {
  if (w.lock > 0) w.lock -= dt; w.atkCd -= dt;
  if (w.dead) {
    w.deadT += dt;
    if (w.deadT > 7) w.g.position.y = -(w.deadT - 7) * .5;
    if (w.deadT > 25) {
      w.dead = false; w.hp = w.max; w.state = 'wander'; w.g.position.copy(w.home); w.g.position.y = 0; w.tag.style.display = ''; play(w, 'Idle', { fade: .01 });
    }
    return;
  }
  const pd = dist(w, player), fromHome = w.g.position.distanceTo(w.home);
  if (w.state === 'wander' && !player.dead && pd < 8.5) w.state = 'chase';
  if ((w.state === 'chase' || w.state === 'attack') && (player.dead || fromHome > 28)) w.state = 'home';
  if (w.state === 'home') {
    w.hp = Math.min(w.max, w.hp + w.max * .5 * dt);
    if (step(w, w.home.x, w.home.z, 7, dt, .5) < .5) { w.state = 'wander'; w.wait = 2; }
    if (w.lock <= 0) play(w, 'Gallop', { speed: .9 });
  } else if (w.state === 'chase' || w.state === 'attack') {
    if (pd > 1.75) { w.state = 'chase'; step(w, player.g.position.x, player.g.position.z, 6.2, dt, .5); if (w.lock <= 0) play(w, 'Gallop'); }
    else {
      w.state = 'attack'; turnTo(w, player.g.position.x, player.g.position.z, dt, 8);
      if (w.atkCd <= 0) {
        w.atkCd = rand(1.6, 2.1); play(w, 'Attack', { once: true, fade: .08, speed: 1.15 }); w.lock = 1.0;
        setTimeout(() => { if (!w.dead && dist(w, player) < 2.4) hitPlayer(Math.round(rand(6, 11))); }, 420);
      } else if (w.lock <= 0) play(w, 'Idle');
    }
  } else { // wander near the den
    w.wait -= dt;
    if (w.wait > 0) { if (w.lock <= 0 && w.curName !== 'Eating' && w.curName !== 'Idle') play(w, Math.random() < .5 ? 'Eating' : 'Idle'); }
    else if (step(w, w.goalP.x, w.goalP.z, 1.8, dt, .5) < .3) { w.wait = rand(2, 6); w.goalP.set(w.home.x + rand(-4, 4), 0, w.home.z + rand(-4, 4)); }
    else if (w.lock <= 0) play(w, 'Walk');
  }
  for (const o of wolves) { // keep the pack from stacking up
    if (o === w || o.dead) continue;
    const dx = w.g.position.x - o.g.position.x, dz = w.g.position.z - o.g.position.z, d = Math.hypot(dx, dz);
    if (d < 1.3 && d > 1e-3) { w.g.position.x += dx / d * (1.3 - d) * .5; w.g.position.z += dz / d * (1.3 - d) * .5; }
  }
  if (!player.dead && pd < 1.3) { const dx = w.g.position.x - player.g.position.x, dz = w.g.position.z - player.g.position.z, d = Math.hypot(dx, dz) || 1; w.g.position.x += dx / d * (1.3 - pd); w.g.position.z += dz / d * (1.3 - pd); }
}

function updateCritter(c, dt) {
  if (c.tied) { c.idleSwap -= dt; if (c.idleSwap <= 0) { c.idleSwap = rand(5, 10); play(c, Math.random() < .5 ? 'Eating' : 'Idle_2'); } return; }
  const pd = dist(c, player);
  if (pd < 7 && !player.dead) c.flee = 2.5;
  if (c.flee > 0) {
    c.flee -= dt; const dx = c.g.position.x - player.g.position.x, dz = c.g.position.z - player.g.position.z, d = Math.hypot(dx, dz) || 1;
    step(c, c.g.position.x + dx / d * 3, c.g.position.z + dz / d * 3, 8, dt, .6); play(c, 'Gallop'); c.wait = rand(2, 4);
    if (c.g.position.distanceTo(c.home) > 20) c.home.copy(c.g.position);
    return;
  }
  c.wait -= dt;
  if (c.wait > 0) { if (c.curName !== 'Eating' && c.curName !== 'Idle') play(c, Math.random() < .65 ? 'Eating' : 'Idle'); }
  else if (step(c, c.goalP.x, c.goalP.z, 1.3, dt, .6) < .3) { c.wait = rand(4, 10); c.goalP.set(c.home.x + rand(-6, 6), 0, c.home.z + rand(-6, 6)); }
  else play(c, 'Walk');
}

function updateNpc(n, dt) {
  if (!n.walk) return;
  if ($('#dialog').hidden === false && dist(n, player) < 3.5) { play(n, 'Idle'); return; }
  n.wait -= dt; if (n.wait > 0) { play(n, 'Idle'); return; }
  const g = n.walk[n.wp];
  if (step(n, g.x, g.z, 1.4, dt, .4) < .3) { n.wp = (n.wp + 1) % n.walk.length; n.wait = rand(2, 5); }
  else play(n, 'Walk');
}

function updateTags() {
  for (const u of [...npcs, ...wolves]) {
    if (u.dead) continue;
    const [x, y, z] = screenOf(u, u.tagH); const d = player ? dist(u, player) : 0;
    const show = z < 1 && d < (u.wolf ? 22 : 26);
    u.tag.style.display = show ? '' : 'none'; if (!show) continue;
    u.tag.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    if (u.wolf) { const hp = u.tag.querySelector('.hp'); hp.style.visibility = u.hp < u.max || u === player.target ? 'visible' : 'hidden'; hp.firstChild.style.width = u.hp / u.max * 100 + '%'; }
  }
}

function frame() {
  const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
  if (player) {
    updatePlayer(dt, t);
    for (const w of wolves) updateWolf(w, dt, t);
    for (const c of critters) updateCritter(c, dt);
    for (const n of npcs) updateNpc(n, dt);
    for (const u of units) u.mixer.update(dt);
    camTgt.set(player.g.position.x, 1.3, player.g.position.z);
    camera.position.set(camTgt.x + Math.sin(yaw) * Math.cos(pitch) * camDist, camTgt.y + Math.sin(pitch) * camDist, camTgt.z + Math.cos(yaw) * Math.cos(pitch) * camDist);
    camera.lookAt(camTgt);
    sun.position.copy(camTgt).addScaledVector(SUN_DIR, 40); sun.target.position.copy(camTgt);
    updateTags();
  } else { camera.position.set(14, 14, 22); camera.lookAt(0, 2, 0); }
  sky.position.copy(camera.position);
  for (const [i, l] of lampLights.entries()) l.intensity = night ? 22 + Math.sin(t * 7 + i * 2) * 1.5 + Math.sin(t * 13 + i) : 0;
  renderer.render(scene, camera);
  frames++; fpsT += dt; if (fpsT >= 1) { $('#fps').textContent = `${frames} fps`; frames = 0; fpsT = 0; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__game = { get player() { return player; }, wolves: () => wolves, npcs: () => npcs, quest, setTarget, talk, tapAt, screenOf };
