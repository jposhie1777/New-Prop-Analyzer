import { mushroomGrove, dressFungus } from './fungi.js?v=39';
// ===== 3D renderer for Aldenmere. Same interface as the 2D one (R2): it only draws the simulation's state. =====
// World units are tiles: tile (x, y) maps to three.js (x, 0, y). North (-y) is "up" when the camera has not been turned.
import { ground, finish, tailor, hearth, borders as wildflowers } from './valley.js?v=37';
import { bestiary, mantle, regalia, landscape } from './dawn.js?v=40';
import * as THREE from 'three';
import { GLTFLoader } from '../../aldenmere3d/lib/loaders/GLTFLoader.js';
import * as SkeletonUtils from '../../aldenmere3d/lib/utils/SkeletonUtils.js';
import { mergeGeometries, mergeVertices } from '../../aldenmere3d/lib/utils/BufferGeometryUtils.js';
import { installAtmos, patchMat } from './atmos.js?v=37';

const store = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } } };
const MODELS_DIR = '../aldenmere3d/models/';
const HERO_S = 2.6; // the detailed hero is built one unit tall; this sets its in-game height
const rngFrom = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---------- the detailed hero's look per class (free outfits: ranger and peasant, told apart by colour and what they hold) ----------
const HERO = {
  warrior: { mx: 'warrior_mx.glb', hold: [{ bone: 'RightHand', file: 'Sword_Bronze', h: 1.0, rot: [-Math.PI / 2, 0, 0] }, { bone: 'LeftHand', file: 'Shield_Wooden', h: 0.72, rot: [Math.PI / 2, 0, 0] }] },
  warrior_old: { sex: 'Male', outfit: 'Ranger', hide: ['Head_Hood'], hair: ['Hair_Buzzed', 'Hair_Beard', 'Eyebrows_Regular'], hairCol: 0x6a4a30,
    tint: { Body: 0x9aa6b8, Legs: 0x7a6a5a, Arms: 0xa8b0bc, Pauldron: 0xd8dee6, Feet: 0x6a5444 },
    hold: [{ bone: 'hand_r', file: 'Sword_Bronze', h: 1.0, rot: [0, 0, -Math.PI / 2] }, { bone: 'hand_l', file: 'Shield_Wooden', h: 0.72, rot: [Math.PI / 2, 0, 0] }] },
  ranger: { mx: 'ranger_mx.glb', matte: true, hold: [] },
  ranger_old: { sex: 'Female', outfit: 'Ranger', hair: ['Hair_Long', 'Eyebrows_Female'], hairCol: 0x7a4422, hold: [{ bone: 'hand_l', bow: true, rot: [0, 0, 0] }] },
  mage: { mx: 'mage_mx.glb', hold: [{ bone: 'RightHand', orb: 0.09, glow: 0x66aaff, file: null, orbAt: [0, 0.1, 0.03] }] },
  mage_old: { sex: 'Female', outfit: 'Peasant', hair: ['Hair_Buns', 'Eyebrows_Female'], hairCol: 0xe8dcc0, tint: { Body: 0x6a5fd0, Legs: 0x4a4098, Arms: 0x7a70e0, Feet: 0x3a2e28 },
    hold: [{ bone: 'hand_l', file: 'Book_7', h: 0.32 }, { bone: 'hand_r', bow: false, orb: 0.09, glow: 0x66aaff, file: null }] },
  cleric: { mx: 'cleric_mx.glb', hold: [{ bone: 'LeftHand', file: 'Book_5', h: 0.3, rot: [-Math.PI / 2, 0, 0] }, { bone: 'RightHand', orb: 0.08, glow: 0xffcc55, file: null, orbAt: [0, 0.1, 0.03] }] },
  cleric_old: { sex: 'Male', outfit: 'Peasant', hair: ['Hair_SimpleParted', 'Hair_Beard', 'Eyebrows_Regular'], hairCol: 0xd0c8b8, tint: { Body: 0xf4ecd8, Legs: 0xd8ccb0, Arms: 0xf4ecd8, Feet: 0x6a5038 },
    hold: [{ bone: 'hand_l', file: 'Book_5', h: 0.3 }, { bone: 'hand_r', orb: 0.08, glow: 0xffcc55, file: null }] },
};
const HERO_A = { idle: 'Mx_Idle', walk: 'Mx_Walk', run: 'Mx_Run', crun: 'Mx_Run2', hit: 'Hit_Chest', death: 'Death01', loot: 'PickUp_Table' };
// ---------- which model plays which character ----------
const CHAR = {
  hero_warrior: { file: 'hero_warrior', hero: 1, s: HERO_S, a: { ...HERO_A, cidle: 'Sword_Idle', atk: ['Sword_Regular_A', 'Sword_Regular_B', 'Sword_Regular_C'] } },
  hero_ranger: { file: 'hero_ranger', hero: 1, s: HERO_S, a: { ...HERO_A, atk: ['Mx_Draw'] } },
  hero_mage: { file: 'hero_mage', hero: 1, s: HERO_S, a: { ...HERO_A, atk: ['Spell_Simple_Shoot'] } },
  hero_cleric: { file: 'hero_cleric', hero: 1, s: HERO_S, a: { ...HERO_A, atk: ['Spell_Simple_Shoot'] } },
  warrior: { file: 'warrior', s: 0.6, a: { idle: 'Idle', cidle: 'Idle_Weapon', walk: 'Walk', run: 'Run', crun: 'Run_Weapon', atk: ['Sword_Attack', 'Sword_Attack2'], hit: 'RecieveHit', death: 'Death', loot: 'PickUp' } },
  wizard: { file: 'wizard', s: 0.6, a: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: ['Spell1', 'Staff_Attack'], hit: 'RecieveHit', death: 'Death' } },
  cleric: { file: 'cleric', s: 0.6, a: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: ['Spell1'], hit: 'RecieveHit', death: 'Death' } },
  ranger: { file: 'ranger', s: 0.6, a: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: ['Bow_Shoot'], hit: 'RecieveHit', death: 'Death' } },
  rogue: { file: 'rogue', s: 0.6, a: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: ['Dagger_Attack', 'Dagger_Attack2'], hit: 'RecieveHit', death: 'Death' } },
  monk: { file: 'monk', s: 0.62, a: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: ['Attack', 'Attack2'], hit: 'RecieveHit', death: 'Death' } },
  wolf: { file: 'wolf', s: 0.37, a: { idle: 'Idle', walk: 'Walk', run: 'Gallop', atk: ['Attack'], hit: 'Idle_HitReact1', death: 'Death' } },
  bull: { file: 'bull', s: 0.23, a: { idle: 'Idle', walk: 'Walk', run: 'Gallop', atk: ['Attack_Headbutt'], hit: 'Idle_HitReact1', death: 'Death' } },
  yeti: { file: 'yeti', s: 0.75, a: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: ['Punch', 'Weapon'], hit: 'HitReact', death: 'Death' } },
  orc: { file: 'orc_skull', s: 0.85, a: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: ['Weapon', 'Punch'], hit: 'HitReact', death: 'Death' } },
  hywirl: { file: 'hywirl', s: 0.43, a: { idle: 'Flying_Idle', walk: 'Fast_Flying', run: 'Fast_Flying', atk: ['Headbutt', 'Punch'], hit: 'HitReact', death: 'Death' } },
  horse: { file: 'horse', s: 0.41, a: { idle: 'Idle', eat: 'Eating', walk: 'Walk', run: 'Gallop' } },
  fox: { file: 'fox', s: 0.37, a: { idle: 'Idle', walk: 'Walk', run: 'Gallop', atk: ['Attack'], hit: 'Idle_HitReact1', death: 'Death' } },
  goblin: { file: 'orc', s: 0.56, a: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: ['Punch', 'Weapon'], hit: 'HitReact', death: 'Death' } }, orc2: { file: 'orc_skull', s: 0.62, a: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: ['Punch', 'Weapon'], hit: 'HitReact', death: 'Death' } }, tribal: { file: 'tribal', s: 0.5, a: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: ['Punch', 'Weapon'], hit: 'HitReact', death: 'Death' } },
  ghost: { file: 'ghost', s: 0.61, a: { idle: 'Flying_Idle', walk: 'Fast_Flying', run: 'Fast_Flying', atk: ['Headbutt', 'Punch'], hit: 'HitReact', death: 'Death' } }, ghostskull: { file: 'ghost_skull', s: 0.61, a: { idle: 'Flying_Idle', walk: 'Fast_Flying', run: 'Fast_Flying', atk: ['Headbutt', 'Punch'], hit: 'HitReact', death: 'Death' } }, frog: { file: 'frog', s: 0.55, a: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: ['Punch', 'Weapon'], hit: 'HitReact', death: 'Death' } },
  mushking: { file: 'mushroomking', s: 0.86, a: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: ['Punch', 'Weapon'], hit: 'HitReact', death: 'Death' } }, demon: { file: 'demon', s: 0.7, a: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: ['Punch', 'Weapon'], hit: 'HitReact', death: 'Death' } }, bluedemon: { file: 'bluedemon', s: 0.63, a: { idle: 'Idle', walk: 'Walk', run: 'Run', atk: ['Punch', 'Weapon'], hit: 'HitReact', death: 'Death' } },
  dragon: { file: 'dragon_evolved', s: 1.57, a: { idle: 'Flying_Idle', walk: 'Fast_Flying', run: 'Fast_Flying', atk: ['Headbutt', 'Punch'], hit: 'HitReact', death: 'Death' } },
};
// look per game character: model, optional tint (multiplies colours), optional size change, height for labels
const LOOK = {
  player: { m: 'warrior', h: 1.95 },
  maren: { m: 'wizard', h: 1.95 }, caelan: { m: 'cleric', h: 1.95 }, hobb: { m: 'monk', h: 1.95, tint: [1, 0.92, 0.8] }, tamsin: { m: 'ranger', h: 1.95, tint: [0.8, 0.9, 1.1] },
  gamlin: { m: 'monk', h: 1.5, size: [1.12, 0.78, 1.12], tint: [1.05, 0.85, 0.7] }, odessa: { m: 'rogue', h: 1.95, tint: [1, 0.85, 1.1] }, bram: { m: 'warrior', h: 2.0, size: [1.08, 1.06, 1.08], tint: [0.85, 0.95, 1.15] },
  wolf: { m: 'wolf', h: 1.3 }, boar: { m: 'bull', h: 1.2, tint: [1.6, 1.15, 0.85] }, thug: { m: 'monk', h: 2.0, tint: [1.15, 0.6, 0.5] }, cutter: { m: 'rogue', h: 1.95, tint: [0.7, 0.55, 0.55] },
  spider: { m: 'hywirl', h: 1.4, tint: [0.75, 0.6, 0.8] }, bear: { m: 'yeti', h: 2.1, tint: [0.62, 0.45, 0.3] }, grell: { m: 'orc', h: 2.9, tint: [1.0, 0.8, 0.75] }, silkmother: { m: 'hywirl', h: 2.6, size: [1.8, 1.8, 1.8], tint: [0.7, 0.35, 0.45] },
};

Object.assign(LOOK, {
  jory: { m: 'rogue', h: 1.95, tint: [1.05, 0.95, 0.8] }, wynn: { m: 'rogue', h: 1.95, tint: [0.85, 0.95, 1.1] },
  hale: { m: 'warrior', h: 2.0, size: [1.05, 1.05, 1.05], tint: [1.1, 1.0, 0.8] }, vorna: { m: 'warrior', h: 1.95, tint: [1.15, 0.8, 0.75] },
  oswin: { m: 'monk', h: 1.5, size: [1.12, 0.78, 1.12], tint: [0.9, 0.85, 0.75] }, tobias: { m: 'monk', h: 1.5, size: [1.15, 0.78, 1.15], tint: [1.1, 0.9, 0.8] },
  mira: { m: 'ranger', h: 1.95 }, elric: { m: 'cleric', h: 1.95, tint: [0.9, 0.9, 1.05] },
  cinderfox: { m: 'fox', h: 1.2, tint: [1.15, 0.8, 0.6] }, ashbull: { m: 'bull', h: 1.6, size: [1.4, 1.4, 1.4], tint: [1.4, 1.2, 1.1] },
  raider: { m: 'goblin', h: 1.9 }, skullsplitter: { m: 'orc2', h: 2.0 }, shaman: { m: 'tribal', h: 2.0 },
  gorrak: { m: 'orc2', h: 3.2, size: [1.55, 1.55, 1.55], tint: [1.1, 0.85, 0.8] }, shade: { m: 'ghost', h: 2.0 }, wailer: { m: 'ghostskull', h: 2.0 },
  croaker: { m: 'frog', h: 1.5 }, mycelid: { m: 'mushking', h: 3.2 }, fiend: { m: 'demon', h: 2.2 }, voidling: { m: 'bluedemon', h: 1.9 }, cindermaw: { m: 'dragon', h: 4.6 },
});
Object.assign(LOOK, {
  player_warrior: { m: 'warrior', h: 1.95 }, player_ranger: { m: 'ranger', h: 1.95 }, player_mage: { m: 'wizard', h: 1.95 }, player_cleric: { m: 'cleric', h: 1.95 },
  ally_guardian: { m: 'warrior', h: 2.0, size: [1.08, 1.06, 1.08], tint: [0.75, 0.88, 1.2] }, ally_cleric: { m: 'cleric', h: 1.95 }, ally_ranger: { m: 'ranger', h: 1.95, tint: [0.9, 1.05, 0.9] },
  ally_rogue: { m: 'rogue', h: 1.95, tint: [0.75, 0.75, 0.95] }, ally_mage: { m: 'wizard', h: 1.95, tint: [1.1, 0.85, 1.1] },
  enforcer: { m: 'monk', h: 2.1, size: [1.15, 1.1, 1.15], tint: [0.75, 0.38, 0.38] }, skeev: { m: 'rogue', h: 2.2, size: [1.2, 1.2, 1.2], tint: [1.2, 1.0, 0.6] }, varn: { m: 'warrior', h: 2.6, size: [1.4, 1.4, 1.4], tint: [0.8, 0.42, 0.42] },
  webspinner: { m: 'hywirl', h: 1.5, tint: [0.6, 0.9, 0.55] }, broodkeeper: { m: 'hywirl', h: 2.8, size: [1.9, 1.9, 1.9], tint: [0.65, 0.52, 0.4] }, arachnis: { m: 'hywirl', h: 3.4, size: [2.3, 2.3, 2.3], tint: [0.5, 0.22, 0.32] },
  skarnbrute: { m: 'orc2', h: 2.4, size: [1.2, 1.2, 1.2], tint: [0.9, 1.0, 0.8] }, grok: { m: 'orc2', h: 3.3, size: [1.7, 1.7, 1.7], tint: [1.0, 0.7, 0.65] }, zul: { m: 'tribal', h: 3.0, size: [1.5, 1.5, 1.5], tint: [0.85, 0.7, 1.15] },
  gutterjaw: { m: 'monk', h: 2.4, size: [1.3, 1.3, 1.3], tint: [0.9, 0.6, 0.45] }, mama: { m: 'cleric', h: 2.3, size: [1.25, 1.2, 1.25], tint: [1.25, 0.5, 0.5] },
  webweaver: { m: 'hywirl', h: 3.0, size: [2.0, 2.0, 2.0], tint: [0.45, 0.6, 0.95] }, husk: { m: 'ghostskull', h: 3.0, size: [1.8, 1.8, 1.8], tint: [0.9, 0.95, 0.7] },
  bonebreaker: { m: 'yeti', h: 3.4, size: [1.5, 1.5, 1.5], tint: [0.8, 0.72, 0.62] }, firecaller: { m: 'tribal', h: 3.0, size: [1.5, 1.5, 1.5], tint: [1.3, 0.6, 0.4] },
  pyreguard: { m: 'demon', h: 3.6, size: [1.7, 1.7, 1.7], tint: [1.3, 0.6, 0.35] }, soulreaver: { m: 'ghost', h: 3.4, size: [2.0, 2.0, 2.0], tint: [0.6, 0.5, 1.2] },
  ashra: { m: 'bluedemon', h: 3.0, size: [1.6, 1.6, 1.6], tint: [0.8, 0.7, 1.2] }, warden: { m: 'demon', h: 3.8, size: [1.8, 1.8, 1.8], tint: [1.15, 0.85, 0.7] },
});
const CS = 0.72; // characters relative to the map, so houses and trees tower over them like in the demo
for (const k in LOOK) LOOK[k].h *= CS;
// zones with the detailed look: their town area, the cobbled square (x, y, radius), how far the town reaches, plants in and out of town
const HDZ = {
  thornvale: { town: 'town', sq: [62, 87, 4.1], reach: 15, fr: 14.5, flora: ['Bush_Common', 'Bush_Common_Flowers', 'Flower_3_Group', 'Flower_4_Group', 'Grass_Common_Tall', 'Fern_1', 'Plant_1_Big'], nFlora: 110, wild: ['fern', 'fern', 'fern', 'bush', 'bush', 'fl0', 'fl0', 'fl1', 'plant', 'plant'], wildP: 0.05 },
  emberreach: { town: 'fort', sq: [30.5, 85, 3.3], reach: 13, fr: 9.5, flora: ['Grass_Common_Tall', 'Grass_Common_Tall', 'Fern_1', 'Plant_1_Big'], nFlora: 55, wild: ['fern', 'fern', 'plant', 'plant'], wildP: 0.035 },
  // the newer zones: the square is found from the town's campfire
  frostspire: { town: 'rimeholt', reach: 13, fr: 9.5, flora: ['Rock_Medium_1'], nFlora: 10, wild: [], wildP: 0, garrison: true },
  mirewood: { town: 'stilthaven', reach: 13, fr: 9.5, flora: ['Bush_Common', 'Bush_Common_Flowers', 'Flower_3_Group', 'Grass_Common_Tall', 'Grass_Common_Tall', 'Fern_1', 'Fern_1', 'Plant_1_Big'], nFlora: 100, wild: ['fern', 'fern', 'fern', 'bush', 'plant', 'plant', 'fl0'], wildP: 0.07, garrison: true },
  dreadlands: { town: 'bastion', reach: 13, fr: 9.5, flora: ['Grass_Common_Tall', 'Fern_1', 'Rock_Medium_1'], nFlora: 30, wild: ['plant', 'fern'], wildP: 0.015, garrison: true },
};
// newer creatures and villagers carry their 3D look in the data (look3)
for (const T of [MOBS, NPCS]) for (const k in T) if (!LOOK[k] && T[k].look3 && CHAR[T[k].look3.m]) LOOK[k] = { ...T[k].look3, h: T[k].look3.h * CS };
// painterly noise on flat-coloured surfaces (scale, strength)
const NOISE = { plaster: [1.2, 0.1], plaster2: [1.2, 0.1], timber: [3, 0.18], wood: [3, 0.16], door: [3, 0.15], stone: [2, 0.18], stone2: [2, 0.18], cobble: [3, 0.2], cobble2: [3, 0.2],
  slate: [2, 0.14], slate2: [2, 0.14], tile: [2, 0.14], tile2: [2, 0.14], leaf: [0.9, 0.28], leaf2: [0.9, 0.28], pine: [1.1, 0.24], autumn: [0.9, 0.22], bark: [3, 0.22], burlap: [5, 0.15],
  canvas: [3, 0.15], canvasred: [3, 0.15], hay: [5, 0.2], ground: [0.35, 0.22], scenery: [0.7, 0.2] };
function addNoise(m, scale, amt) { return patchMat(m, { noise: [scale, amt] }); }

const R3 = {
  cam: { x: 0, y: 0 }, zoom: +store.get('aldenmere-dawn-zoom3d', 0.67), ring: null, yaw: +store.get('aldenmere-dawn-yaw', 0.35), pitch: 0.56,
  views: new Map(), floats: [], fx: [], hq: store.get('aldenmere-dawn-hq', '1') === '1', townHD: store.get('aldenmere-dawn-town', '1') === '1', heroHD: store.get('aldenmere-dawn-hero', '1') === '1',

  async init(cv) {
    this.cv = cv;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = 1.15;
    r.shadowMap.enabled = true; r.shadowMap.type = this.hq ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    const sc = this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
    sc.fog = new THREE.Fog(0xcfdde8, 30, 95);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(320, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(0x6f9bd0) }, bot: { value: new THREE.Color(0xdfe7ee) } },
      vertexShader: 'varying float vy; void main(){ vy = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying float vy; void main(){ gl_FragColor = vec4(mix(bot, top, smoothstep(0.0, 0.45, vy)), 1.0); }' }));
    sc.add(this.sky);
    this.hemi = new THREE.HemisphereLight(0xd8e6ff, 0x55663a, 0.85); sc.add(this.hemi);
    this.lightPool = []; for (let i = 0; i < 6; i++) { const l = new THREE.PointLight(0xff9a48, 0, 10, 1.5); sc.add(l); this.lightPool.push(l); }
    const fill = new THREE.DirectionalLight(0xffebd2, .64);
    fill.position.set(3, 4, 6); sc.add(fill);
    const sun = this.sun = new THREE.DirectionalLight(0xfff1dc, 3.0); sun.castShadow = true; sc.add(sun, sun.target);
    this.sunDir = new THREE.Vector3(-0.45, 0.8, 0.4).normalize();
    // a sky reflection so metal and water are not black
    const pm = new THREE.PMREMGenerator(r), es = new THREE.Scene();
    es.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
      vertexShader: 'varying float vy; void main(){ vy = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying float vy; void main(){ vec3 c = vy > 0.0 ? mix(vec3(.9,.93,.95), vec3(.43,.6,.82), smoothstep(0.0, .5, vy)) : mix(vec3(.9,.93,.95), vec3(.3,.42,.18), smoothstep(0.0, .15, -vy)); gl_FragColor = vec4(c, 1.0); }' })));
    sc.environment = pm.fromScene(es, 0.02).texture;
    this.applyQuality(); this.resize(); this.atmosInit(); this.resizePost(); addEventListener('resize', () => this.resize());

    // tags, floating text and the loading bar live in a layer over the canvas
    const layer = this.layer = document.createElement('div'); layer.className = 'tags3d'; cv.after(layer);
    const ld = document.createElement('div'); ld.className = 'load3d'; ld.innerHTML = '<b>'+ZONES[Sim.s.zoneId].name+'</b><div class="lbar"><i></i></div><small>Loading the valley…</small>'; cv.parentElement.appendChild(ld);
    this.ld = ld; const files = ['assets', ...this.filesForZone()], got = {}, tot = {};
    const loader = this.loader = new GLTFLoader(); this.gl = {}; this.loading = {};
    await Promise.all(files.map(f => new Promise((res, rej) => loader.load(`${MODELS_DIR}${f}.glb?v=5`, g => { this.gl[f] = g; res(); }, x => {
      got[f] = x.loaded; tot[f] = x.total || 6e5; const a = Object.values(got).reduce((s, v) => s + v, 0), b = files.reduce((s, k) => s + (tot[k] || 6e5), 0);
      ld.querySelector('i').style.width = Math.min(100, a / b * 100) + '%'; ld.querySelector('small').textContent = `Loading the valley… ${(a / 1e6).toFixed(1)} / ${(b / 1e6).toFixed(1)} MB`;
    }, rej))));
    { const pc = Sim.player(), w = []; if (this.heroHD && pc && HERO[pc.cls]) w.push(this.loadModel('hero_' + pc.cls)); if(this.heroHD && Sim.s.zoneId==='mirewood')w.push(this.loadModel('hero_ranger'),this.loadModel('hero_cleric')); if (this.hdZone()) w.push(this.natureKit()); await Promise.all(w); }
    this.assets = {}; for (const c of this.gl.assets.scene.children) this.assets[c.name] = c;
    this.allMats = new Set();
    const swap = new Map();
    this.gl.assets.scene.traverse(o => {
      if (!o.isMesh) return; const m = o.material;
      if (!swap.has(m)) {
        let n = m;
        if (m.metalness < 0.5 && !(m.emissiveIntensity > 0 && m.emissive && m.emissive.getHex()) && m.name !== 'water') {
          n = new THREE.MeshLambertMaterial({ color: m.color, name: m.name, side: m.name === 'banner' ? THREE.DoubleSide : THREE.FrontSide });
          if (NOISE[m.name] || /^(stone2?|wood|door|bark|timber|cobble2?)$/.test(m.name)) {
            addNoise(n, ...(NOISE[m.name]||[2,.13])); finish(n);
          }
        } else m.envMapIntensity = 1;
        swap.set(m, n); this.allMats.add(n);
      }
      o.material = swap.get(m);
    });
    this.world = new THREE.Group(); sc.add(this.world);
    this.buildWorld();
    this.buildMarkers();
    ld.classList.add('done'); setTimeout(() => ld.remove(), 700);
  },
  // model files needed for the current zone: the hero, its villagers and its creatures
  filesForZone() {
    const z = Sim.s.zoneId, pc = Sim.player(), keys = new Set(['warrior', 'horse', (LOOK['player_' + (pc ? pc.cls : 'warrior')] || LOOK.player).m]);
    for (const k in NPCS) if (zoneOf(NPCS[k]) === z && LOOK[k]) keys.add(LOOK[k].m);
    const pl = Sim.player(); if (pl && pl.party) for (const m of pl.party) keys.add(LOOK['ally_' + m.kit].m);
    for (const k in AREAS) { const a = AREAS[k]; if (zoneOf(a) !== z) continue; for (const sp of a.spawns || []) if (LOOK[sp[0]]) keys.add(LOOK[sp[0]].m); if (a.boss && LOOK[a.boss[0]]) keys.add(LOOK[a.boss[0]].m);
      for (const P of a.packs || []) for (const t of P.types) if (LOOK[t]) keys.add(LOOK[t].m); if (a.boss && MOBS[a.boss[0]].adds && LOOK[MOBS[a.boss[0]].adds]) keys.add(LOOK[MOBS[a.boss[0]].adds].m); }
    return [...new Set([...keys].map(k => CHAR[k].file))];
  },
  loadModel(f) {
    if (this.gl[f] || this.loading[f]) return this.loading[f];
    if (f.startsWith('hero_')) return this.loading[f] = this.loadHero(f); this.loading[f] = new Promise(res => this.loader.load(`${MODELS_DIR}${f}.glb?v=5`, g => { this.gl[f] = g; res(); }, undefined, () => res()));
    return this.loading[f];
  },
  look() { return ZONES[Sim.s.zoneId].look; },
  hdZone() { return this.townHD ? HDZ[Sim.s.zoneId] || null : null; },
  pickTree(W, r) { let t = 0; for (const k in W) t += W[k]; let a = r * t; for (const k in W) { a -= W[k]; if (a <= 0) return k; } return 'pine'; },
  // a gathering node: ore is a rock with a glinting crystal, herbs a small glowing plant, fish a ring of bubbles
  gatherNode(e) {
    const o = new THREE.Group(), g = e.gather, col = g === 'herbalism' ? 0x7dff8a : g === 'fishing' ? 0x8fd8ff : 0xffd36a;
    if (g === 'mining') { const r = this.cloneAsset('rock_big'); if (r) { r.scale.setScalar(0.16); o.add(r); } const c = this.cloneAsset('crystal_cluster'); if (c) { c.scale.setScalar(0.2); c.position.set(0.15, 0.25, 0.1); o.add(c); } }
    else if (g === 'herbalism') { const st = new THREE.MeshLambertMaterial({ color: 0x3f8a3a }), fl = new THREE.MeshLambertMaterial({ color: 0xd88cff, emissive: 0x5a2a6a });
      for (let k = 0; k < 5; k++) { const a = k * 1.26, l = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.55, 5), st); l.position.set(Math.cos(a) * 0.12, 0.27, Math.sin(a) * 0.12); l.rotation.set(Math.sin(a) * 0.4, 0, Math.cos(a) * 0.4); o.add(l); }
      for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), fl); b.position.set(Math.cos(k * 2.1) * 0.15, 0.55, Math.sin(k * 2.1) * 0.15); o.add(b); } }
    else { for (let k = 0; k < 3; k++) { const r = new THREE.Mesh(new THREE.RingGeometry(0.25 + k * 0.25, 0.3 + k * 0.25, 28), new THREE.MeshBasicMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.5 - k * 0.13, depthWrite: false })); r.rotation.x = -Math.PI / 2; r.position.y = 0.05; o.add(r); } }
    const glow = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.62, 28), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.45, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.position.y = 0.04; o.add(glow);
    return o;
  },
  buildWorld() {
    const L = this.look(); this.scene.fog.color.set(L.fog); this.sky.material.uniforms.top.value.set(L.skyTop); this.sky.material.uniforms.bot.value.set(L.skyBot);
    this.clearGhosts(); this.spin = []; this.fires = []; this.decoUnits = []; this.trees = []; this.treeAt = new Map(); this.lightSpots = [];
    const cave = !!L.cave; this.hemi.intensity = cave ? 0.42 : 0.85; this.hemi.color.set(cave ? 0xffd9b0 : 0xd8e6ff); this.hemi.groundColor.set(cave ? 0x2a2018 : 0x55663a);
    this.sun.intensity = cave ? 0.4 : 3.0; this.renderer.toneMappingExposure = cave ? 1.35 : 1.15; this.scene.fog.near = L.fogNear || 30; this.scene.fog.far = L.fogFar || 95;
    this.buildGround(); this.buildScenery(); this.buildProps(); if (this.hdZone()) this.buildTownHD(this.world);
  },
  // a new zone: clear the old world and build the new one; models load in the background
  async onZone() {
    for (const id of [...this.views.keys()]) this.dropView(id);
    for (const u of this.decoUnits || []) u.mixer.stopAllAction();
    this.clearGhosts(); this.treeAt = new Map(); this.trees = [];
    this.scene.remove(this.world); this.world.traverse(o => { o.userData.cleanup?.();o.userData.disposeBed?.(); if (o.isMesh && o.material && o.material.map && o.material.map.isCanvasTexture) o.material.map.dispose(); });
    this.world = new THREE.Group(); this.scene.add(this.world);
    const ld = document.createElement('div'); ld.className = 'load3d'; ld.innerHTML = `<b>${ZONES[Sim.s.zoneId].name}</b><div class="lbar"><i style="width:30%"></i></div><small>The caravan rolls on…</small>`; this.cv.parentElement.appendChild(ld);
    await Promise.all(this.filesForZone().map(f => this.loadModel(f))); if(this.heroHD && Sim.s.zoneId==='mirewood')await Promise.all([this.loadModel('hero_ranger'),this.loadModel('hero_cleric')]);
    if (this.hdZone()) await this.natureKit();
    ld.querySelector('i').style.width = '100%'; this.buildWorld(); this.cam.x = Sim.player().x; this.cam.y = Sim.player().y; this.camD = 0;
    ld.classList.add('done'); setTimeout(() => ld.remove(), 700);
  },

  applyQuality() {
    const r = this.renderer; r.setPixelRatio(this.hq ? Math.min(1.6, devicePixelRatio || 1) : 1);
    const s = this.hq ? 2048 : 1024, sun = this.sun; sun.shadow.mapSize.set(s, s);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    const c = sun.shadow.camera; c.left = c.bottom = -24; c.right = c.top = 24; c.near = 1; c.far = 90; c.updateProjectionMatrix();
    sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04;
  },
  // Brightwater's look: the detailed village kit, or the original lighter buildings
  setTownLook(on) { this.townHD = on; store.set('aldenmere-dawn-town', on ? '1' : '0'); if (on) this.natureKit().then(() => this.onZone()); else this.onZone(); },
  setQuality(hq) { this.hq = hq; store.set('aldenmere-dawn-hq', hq ? '1' : '0'); this.applyQuality(); this.resize(); this.setupPost(); },
  resize() {
    const rc = this.cv.getBoundingClientRect(); this.w = rc.width; this.h = rc.height;
    this.renderer.setSize(rc.width, rc.height, false);
    this.camera.aspect = rc.width / rc.height; this.camera.fov = this.camera.aspect < 1 ? 58 : 45; this.camera.updateProjectionMatrix(); if (this.resizePost) this.resizePost();
  },
  setZoom(z) { this.zoom = Math.max(0.28, Math.min(1.5, z)); store.set('aldenmere-dawn-zoom3d', this.zoom.toFixed(2)); },
  // drag on the right side of the screen turns the camera
  rotate(dx, dy) { this.yaw -= dx * 0.006; this.pitch = Math.max(0.25, Math.min(1.35, this.pitch + dy * 0.004)); store.set('aldenmere-dawn-yaw', this.yaw.toFixed(3)); },
  // the joystick is relative to the screen; turn it into a world direction
  inputXform(x, y) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); return { x: c * x + s * y, y: -s * x + c * y }; },
  conColor(diff) { return diff >= 5 ? '#ff3b3b' : diff >= 3 ? '#ff8c2a' : diff >= -2 ? '#ffe14a' : diff >= -5 ? '#42d442' : '#a0a0a0'; },

  // ---------- ground: one painted texture for the whole valley ----------
  buildGround() {
    const z = Sim.s.zone, T = Math.min(14, Math.floor(3072 / Math.max(z.W,z.H))), cv = document.createElement('canvas'); cv.width = z.W * T; cv.height = z.H * T; const x = cv.getContext('2d');
    const L = this.look(); x.fillStyle = L.grass; x.fillRect(0, 0, cv.width, cv.height);
    const blobs = (test, col, r, a = 1) => { x.fillStyle = col; x.globalAlpha = a; x.beginPath(); for (let ty = 0; ty < z.H; ty++) for (let tx = 0; tx < z.W; tx++) if (test(ty * z.W + tx)) { x.moveTo((tx + 0.5 + r) * T, (ty + 0.5) * T); x.arc((tx + 0.5) * T, (ty + 0.5) * T, r * T, 0, 7); } x.fill(); x.globalAlpha = 1; };
    const rnd = rngFrom(7); for (let k = 0; k < 900; k++) { x.fillStyle = L.snowAll ? (rnd() < 0.5 ? 'rgba(255,255,255,.3)' : 'rgba(150,170,195,.18)') : rnd() < 0.5 ? 'rgba(120,160,70,.25)' : 'rgba(60,100,40,.25)'; x.beginPath(); x.arc(rnd() * cv.width, rnd() * cv.height, 6 + rnd() * 26, 0, 7); x.fill(); }
    x.filter = 'blur(3px)';
    for (const k of ['dirt', 'dead', 'ash', 'rift']) if (L[k]) { blobs(i => z.terr[i] === k, L[k], 1.1, 0.45); blobs(i => z.terr[i] === k, L[k], 0.8); }
    blobs(i => z.obs[i] === OB.MOUNTAIN, L.mountain, 1.0);
    blobs(i => z.road[i], L.road, 1.0, 0.5); blobs(i => z.road[i], L.road, 0.72); x.filter = 'none';
    { const r2 = rngFrom(31); for (let ty = 0; ty < z.H; ty++) for (let tx = 0; tx < z.W; tx++) if (z.road[ty * z.W + tx]) for (let k = 0; k < 3; k++) { x.fillStyle = r2() < 0.5 ? 'rgba(80,64,44,.35)' : 'rgba(235,220,190,.3)'; x.fillRect((tx + r2()) * T, (ty + r2()) * T, 1.5, 1.5); } }
    blobs(i => z.obs[i] === OB.WATER, '#33505e', 1.2, 0.6); blobs(i => z.obs[i] === OB.WATER, '#2a4658', 0.9);
    // Bake contact shade, trail edges and flecks into the diffuse map once per zone.
    const grain = rngFrom(617);
    for (let i=0; i<z.obs.length; i++) {
      const a=(i%z.W)*T, b=Math.floor(i/z.W)*T;
      if (z.obs[i]===OB.TREE || z.obs[i]===OB.ROCK) {
        const shade=x.createRadialGradient(a+T/2,b+T/2,0,a+T/2,b+T/2,T*1.6);
        shade.addColorStop(0,'rgba(15,21,29,.58)'); shade.addColorStop(1,'rgba(15,21,29,0)');
        x.fillStyle=shade; x.fillRect(a-1.1*T,b-1.1*T,T*3.2,T*3.2);
      } else if (z.road[i] || z.terr[i]==='grass') {
        const road=z.road[i];
        for(let k=0;k<10;k++){
          x.fillStyle=grain()<.48?'rgba(28,26,31,.18)':'rgba(255,238,168,.2)';
          x.fillRect(a+grain()*T,b+grain()*T,road?2:1,road?1:2);
        }
      }
    }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const gm = new THREE.MeshLambertMaterial({ map: tex }); patchMat(gm, { noise: NOISE.ground, detail: 0.17 }); ground(gm,['mirewood','thornvale'].includes(Sim.s.zoneId));
    const g = new THREE.Mesh(new THREE.PlaneGeometry(z.W, z.H), gm); g.rotation.x = -Math.PI / 2; g.position.set(z.W / 2, 0, z.H / 2); g.receiveShadow = true; g.renderOrder = -2; this.world.add(g);
    const om = new THREE.MeshLambertMaterial({ color: this.look().cave ? 0x15120f : 0x5d5a4e });
    const outer = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), om); outer.rotation.x = -Math.PI / 2; outer.position.set(z.W / 2, -0.03, z.H / 2); outer.renderOrder = -1; this.world.add(outer);
    // the lake: a shiny layer whose edge follows the water tiles
    const mk = document.createElement('canvas'); mk.width = z.W * 4; mk.height = z.H * 4; const m = mk.getContext('2d'); m.fillStyle = '#000'; m.fillRect(0, 0, mk.width, mk.height); m.fillStyle = '#fff';
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (let ty = 0; ty < z.H; ty++) for (let tx = 0; tx < z.W; tx++) if (z.obs[ty * z.W + tx] === OB.WATER) { m.beginPath(); m.arc((tx + 0.5) * 4, (ty + 0.5) * 4, 3.4, 0, 7); m.fill(); x0 = Math.min(x0, tx); y0 = Math.min(y0, ty); x1 = Math.max(x1, tx); y1 = Math.max(y1, ty); }
    if (x1 >= 0) {
      const at = new THREE.CanvasTexture(mk);
      const wm = this.waterMat = new THREE.MeshStandardMaterial({ color: 0x106371, roughness: 0.16, metalness: 0.3, transparent: true, alphaMap: at, opacity: 0.93, envMapIntensity: 1.2, normalMap: this.waterNormals(), normalScale: new THREE.Vector2(0.28, 0.28) });
      wm.normalMap.repeat.set(z.W / 1.6, z.H / 1.6);
      const bx0 = x0 - 2, by0 = y0 - 2, bx1 = x1 + 3, by1 = y1 + 3, wg = new THREE.PlaneGeometry(bx1 - bx0, by1 - by0), uv = wg.attributes.uv;
      for (let i = 0; i < uv.count; i++) { uv.setXY(i, (bx0 + uv.getX(i) * (bx1 - bx0)) / z.W, 1 - (by0 + (1 - uv.getY(i)) * (by1 - by0)) / z.H); }
      const wmesh = new THREE.Mesh(wg, wm); wmesh.rotation.x = -Math.PI / 2; wmesh.position.set((bx0 + bx1) / 2, 0.04, (by0 + by1) / 2); this.world.add(wmesh);
    }
  },

  // a tiling ripple texture for lakes, drawn from overlapping waves
  waterNormals() { if (this._wn) return this._wn; const N = 128, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), im = x.createImageData(N, N), h = (u, v) => Math.sin((u * 2 + v * 1) * 6.283) * 0.4 + Math.sin((u * -1 + v * 3) * 6.283 + 1.3) * 0.3 + Math.sin((u * 5 - v * 2) * 6.283 + 0.7) * 0.18 + Math.sin((u * 3 + v * 7) * 6.283 + 2.1) * 0.12 + Math.sin((u * -7 + v * 4) * 6.283) * 0.08;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = i / N, v = j / N, e = 1 / N, dx = (h(u + e, v) - h(u - e, v)) * 3, dy = (h(u, v + e) - h(u, v - e)) * 3, l = Math.hypot(dx, dy, 1), k = (j * N + i) * 4; im.data[k] = (-dx / l * 0.5 + 0.5) * 255; im.data[k + 1] = (-dy / l * 0.5 + 0.5) * 255; im.data[k + 2] = (1 / l * 0.5 + 0.5) * 255; im.data[k + 3] = 255; }
    x.putImageData(im, 0, 0); const t = this._wn = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; },
  // ---------- trees, rocks and mountains: instanced, in chunks so off-screen ones are skipped ----------
  treeGeos() {
    const rnd = rngFrom(11);
    const colorize = (g, col, vary = 0.12) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, c = new Float32Array(n * 3), base = new THREE.Color(col);
      for (let i = 0; i < n; i += 3) { const k = 1 + (rnd() - 0.5) * vary * 2; for (let j = 0; j < 3; j++) { c[(i + j) * 3] = base.r * k; c[(i + j) * 3 + 1] = base.g * k; c[(i + j) * 3 + 2] = base.b * k; } }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); return g; };
    const lumpy = (r, det, amt, seed) => { const g = new THREE.IcosahedronGeometry(r, det), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = Math.sin(v.x * 3.1 + seed) * Math.cos(v.y * 2.7 - seed) * Math.sin(v.z * 3.3 + seed * 2); v.multiplyScalar(1 + n * amt); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; };
    const blob = (r, amt, seed, col) => { let g = new THREE.IcosahedronGeometry(r, 2); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g); const p = g.attributes.position, v = new THREE.Vector3(), c = new Float32Array(p.count * 3), base = new THREE.Color(col);
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = Math.sin(v.x * 4.1 + seed) * Math.cos(v.y * 3.7 - seed) * Math.sin(v.z * 4.3 + seed * 2) + 0.5 * Math.sin(v.x * 9 + v.z * 7); v.multiplyScalar(1 + n * amt); p.setXYZ(i, v.x, v.y, v.z); const k = 0.85 + 0.3 * (v.y / r * 0.5 + 0.5) + n * 0.08; c[i * 3] = base.r * k; c[i * 3 + 1] = base.g * k; c[i * 3 + 2] = base.b * k; }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g.toNonIndexed(); };
    const trunk = (h, r0, r1) => { const g = new THREE.CylinderGeometry(r1, r0, h, 6); g.translate(0, h / 2, 0); return colorize(g, '#5a4330', 0.1); };
    const oak = () => { const parts = [trunk(1.8, 0.24, 0.16)]; for (const [x, y, z, r] of [[0, 2.5, 0, 1.15], [0.6, 2.2, 0.3, 0.85], [-0.55, 2.3, -0.2, 0.9], [0.1, 3.0, -0.3, 0.8]]) { const c = blob(r, 0.12, x * 7 + z, '#4f8030'); c.translate(x, y, z); parts.push(c); } return mergeGeometries(parts); };
    const pine = () => { const parts = [trunk(1.2, 0.2, 0.14)]; [[1.25, 1.6, 0.9], [1.0, 1.4, 1.8], [0.7, 1.2, 2.6]].forEach(([r, h, y]) => { const c = new THREE.ConeGeometry(r, h, 7); c.translate(0, y + h / 2 - 0.2, 0); parts.push(colorize(c, '#2d5a2e', 0.14)); }); return mergeGeometries(parts); };
    const dead = () => { const parts = [trunk(2.4, 0.22, 0.08)]; for (let k = 0; k < 4; k++) { const b = new THREE.CylinderGeometry(0.03, 0.08, 1.1, 5); b.translate(0, 0.55, 0); b.rotateZ(0.7 + k * 0.1); b.rotateY(k * 1.7); b.translate(0, 1.3 + k * 0.25, 0); parts.push(colorize(b, '#4a3d32', 0.1)); } const c = lumpy(0.55, 0, 0.25, 3); c.translate(0.2, 2.5, 0); parts.push(colorize(c, '#3d4a2a', 0.2)); return mergeGeometries(parts); };
    const rock = (seed, det = 1) => { const g = lumpy(1, det, 0.28, seed); g.scale(1, 0.75, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < -0.15) p.setY(i, -0.15); g.computeVertexNormals(); return colorize(g, '#8a857a', 0.16); };
    const tuft = () => { const parts = []; for (let k = 0; k < 5; k++) { const h = 0.18 + rnd() * 0.16, b = new THREE.ConeGeometry(0.025, h, 3); b.translate(0, h / 2, 0); b.rotateX((rnd() - 0.5) * 0.7); b.rotateZ((rnd() - 0.5) * 0.7); b.translate((rnd() - 0.5) * 0.16, 0, (rnd() - 0.5) * 0.16); parts.push(colorize(b, '#6a9a3a', 0.15)); } return mergeGeometries(parts); };
    return { oak: oak(), pine: pine(), dead: dead(), tuft: tuft(), rocks: [rock(1), rock(2.3), rock(4.1)] };
  },
  buildScenery() {
    const z = Sim.s.zone, G = this.treeGeos(), rnd = rngFrom(99), CH = 16, HZ = this.hdZone(), hd = HZ && this.nat && this.nat.oak0 && this.nat.pine0 && this.nat.rock0 ? this.nat : null, white = new THREE.Color(1, 1, 1);
    const mat = patchMat(new THREE.MeshLambertMaterial({ vertexColors: true }), { noise: NOISE.scenery });
    const treeMat = patchMat(new THREE.MeshLambertMaterial({ vertexColors: true }), { noise: NOISE.scenery, sway: 0.006 }), tuftMat = patchMat(new THREE.MeshLambertMaterial({ vertexColors: true }), { noise: NOISE.scenery, sway: 0.6 });
    const matOf = k => k === 'tuft' ? tuftMat : k === 'oak' || k === 'pine' || k === 'dead' ? treeMat : mat;
    const chunks = new Map(); this.trees = []; this.treeAt = new Map();
    const put = (kind, x, y, sx, sy, rot, color, shadow = true) => {
      const key = `${kind}|${Math.floor(x / CH)}|${Math.floor(y / CH)}|${shadow}`; let c = chunks.get(key); if (!c) chunks.set(key, c = { kind, shadow, items: [] });
      c.items.push({ x, y, sx, sy, rot, color }); return c;
    };
    // mountains: bigger the deeper into the range; snow in the far north
    const depth = new Int16Array(z.W * z.H).fill(-1), q = [];
    for (let i = 0; i < z.W * z.H; i++) if (z.obs[i] !== OB.MOUNTAIN) { depth[i] = 0; q.push(i); }
    for (let h = 0; h < q.length; h++) { const i = q[h], x = i % z.W, y = (i / z.W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= z.W || yy >= z.H) continue; const j = yy * z.W + xx; if (depth[j] < 0) { depth[j] = depth[i] + 1; q.push(j); } } }
    const warm = !this.look().snow, stoneCol = () => new THREE.Color().setHSL(warm ? 0.04 + rnd() * 0.04 : 0.09 + rnd() * 0.04, warm ? 0.14 + rnd() * 0.08 : 0.06 + rnd() * 0.06, warm ? 0.44 + rnd() * 0.1 : 0.5 + rnd() * 0.12), snowCol = () => new THREE.Color(1.5, 1.52, 1.6);
    for (let y = 0; y < z.H; y++) for (let x = 0; x < z.W; x++) {
      const i = y * z.W + x, o = z.obs[i];
      if (o === OB.MOUNTAIN) {
        const d = Math.max(1, depth[i]); if (this.look().cave) { if (d > 2) continue; const s = 0.75 + rnd() * 0.3 + (d - 1) * 0.25; put('rock' + (i % 3), x + 0.5 + (rnd() - 0.5) * 0.3, y + 0.5 + (rnd() - 0.5) * 0.3, s, 2.4 + rnd() * 1.6 + (d - 1) * 0.8, rnd() * 6.28, new THREE.Color().setHSL(0.07, 0.1, 0.26 + rnd() * 0.1), d < 2); continue; }
        if (d > 3 && rnd() < 0.45) continue;
        const s = 1.2 + Math.min(d, 7) * 0.75 + rnd() * 0.8; const snow = this.look().snow && (this.look().snowAll ? rnd() < 0.85 : y < 12 && rnd() < 0.8 && d > 1);
        put('rock' + (i % 3), x + 0.5 + (rnd() - 0.5) * 0.6, y + 0.5 + (rnd() - 0.5) * 0.6, s, s * (0.9 + rnd() * 0.7), rnd() * 6.28, snow ? snowCol() : stoneCol(), d < 3);
      } else if (o === OB.ROCK) put('rock' + (i % 3), x + 0.5, y + 0.6, 0.45 + rnd() * 0.25, 0.4 + rnd() * 0.2, rnd() * 6.28, this.look().snowAll && rnd() < 0.6 ? snowCol() : stoneCol());
      else if (!this.look().cave && !this.look().noTufts && o === OB.NONE && !z.road[i] && (z.terr[i] === 'grass' || (z.terr[i] === 'dirt' && rnd() < 0.3))) { for (let k = 0; k < 2; k++) if (rnd() < 0.4) put('tuft', x + rnd(), y + rnd(), 0.55 + rnd() * 0.35, 0.5 + rnd() * 0.4, rnd() * 6.28, new THREE.Color(1, 1, 1).multiplyScalar(0.8 + rnd() * 0.4), false);
        if (hd && HZ.wild.length && this.hq && z.terr[i] === 'grass' && i % 7 === 2 && Math.hypot(x - AREAS[HZ.town].x, y - AREAS[HZ.town].y) < HZ.reach) {
          const f = rngFrom(i + 81);
          for (let n=0;n<3;n++) {
            const size = .45 + f()*.45;
            put(HZ.wild[(f()*HZ.wild.length)|0], x+.15+f()*.7, y+.15+f()*.7, size,size,f()*6.28,white,false);
          }
        }
        if (hd && rnd() < HZ.wildP && Math.hypot(x - AREAS[HZ.town].x, y - AREAS[HZ.town].y) > HZ.reach) { const k = HZ.wild[(rnd() * HZ.wild.length) | 0], sc = 0.8 + rnd() * 0.5; put(k, x + rnd(), y + rnd(), sc, sc, rnd() * 6.28, white, false); } }
      else if (o === OB.TREE) {
        const t = z.terr[i], r = rnd(), TW = this.look().trees; const kind = TW && t !== 'dead' && t !== 'ash' && t !== 'rift' ? this.pickTree(TW, r) : t === 'dead' || t === 'ash' || t === 'rift' ? (r < 0.75 ? 'dead' : 'pine') : t === 'dirt' ? (r < 0.55 ? 'pine' : 'oak') : (r < 0.55 ? 'oak' : 'pine');
        // detailed trees are bigger, so deep forest keeps only some of them (the tiles still block the way)
        if (hd) { let inner = true; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (z.obs[i + dx + dy * z.W] !== OB.TREE) inner = false; if (rnd() < (inner ? 0.82 : 0.3)) continue; }
        const s = 0.95 + rnd() * 0.45; let col = new THREE.Color(1, 1, 1);
        if (kind === 'oak' && rnd() < this.look().autumn) col = new THREE.Color(1.9, 1.05, 0.45); else if (kind !== 'dead') col.setScalar(0.85 + rnd() * 0.3);
        if (this.look().snowAll && kind !== 'dead' && rnd() < 0.85) col = hd ? new THREE.Color(2.1, 2.25, 2.5) : new THREE.Color(1.25, 1.35, 1.45);
        const tx = x + 0.5 + (rnd() - 0.5) * 0.35, ty = y + 0.6 + (rnd() - 0.5) * 0.3;
        const c = put(hd ? kind + (kind === 'dead' ? 0 : kind === 'pine' ? (rnd() < 0.3 ? 0 : 1) : (rnd() < 0.35 ? 0 : 1)) : kind, tx, ty, s, s * (0.9 + rnd() * 0.25), rnd() * 6.28, col); const it = c.items[c.items.length - 1]; it.tree = true;
      }
    }
    if(hd && Sim.s.zoneId==='mirewood'){
      // Tree line on the far bank beyond the north gate.
      for(const [x,y,s] of [[89,76,1.38],[92,74,1.24],[96,74,1.36],[99,75,1.18],[102,74,1.1],[90,80,1.18],[105,77,1.42]]){
        put('oak0',x,y,s,s,x,white);
      }
    }
    // Small sweeps of wildflowers and grass along paths, batched with the existing plants.
    if(hd && this.hq && HZ.wild.length && !this.look().snowAll && !this.look().cave){
      const r=rngFrom(368);
      for(let i=z.W;i<z.W*(z.H-1);i++){
        if(z.road[i] || z.obs[i] || z.terr[i]!=='grass')continue;
        const verge=z.road[i-1]||z.road[i+1]||z.road[i-z.W]||z.road[i+z.W];
        if(r()>(verge ? .51 : .045))continue;
        const x=i%z.W+.25+r()*.5,y=Math.floor(i/z.W)+.25+r()*.5;
        const flower=r()<.42?'fl1':'fl0';
        for(let n=0;n<(verge?6:3);n++){
          const size=.39+r()*.54;
          const k=n===0?'fern':n<3&&HZ.wild.includes('fl0')?flower:'tuft';
          put(k,x+r()*.54-.27,y+r()*.54-.27,size,size,r()*6.28,white,false);
        }
      }
    }
    // a wall of peaks outside the valley so the edge of the world never shows
    for (let k = 0; k < (this.look().cave ? 0 : 420); k++) {
      const side = k % 4, t = rnd(); let x, y; const off = 3 + rnd() * 10;
      if (side === 0) { x = -off; y = t * z.H; } else if (side === 1) { x = z.W + off; y = t * z.H; } else if (side === 2) { x = t * z.W; y = -off; } else { x = t * z.W; y = z.H + off; }
      const s = 6 + rnd() * 6; put('rock' + (k % 3), x, y, s, s * (1 + rnd() * 0.6), rnd() * 6.28, ((side === 2 || this.look().snowAll) && this.look().snow) ? snowCol() : stoneCol(), false);
    }
    if (hd) for (const c of chunks.values()) if (c.kind.startsWith('rock')) for (const it of c.items) if (it.color.r < 1.2) it.color.lerp(white, 0.5);
    const geoOf = k => hd && hd[k] ? hd[k].geo : k === 'oak' ? G.oak : k === 'pine' ? G.pine : k === 'dead' ? G.dead : k === 'tuft' ? G.tuft : G.rocks[+k.slice(4)];
    const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3(), scl = new THREE.Vector3();
    this.ghostMat = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.22, depthWrite: false });
    for (const c of chunks.values()) {
      const mesh = new THREE.InstancedMesh(geoOf(c.kind), hd && hd[c.kind] ? hd[c.kind].mats : matOf(c.kind), c.items.length); mesh.castShadow = c.shadow; mesh.receiveShadow = true;
      c.items.forEach((it, i) => {
        m4.compose(pos.set(it.x, 0, it.y), qt.setFromAxisAngle(up, it.rot), scl.set(it.sx, it.sy, it.sx)); mesh.setMatrixAt(i, m4); mesh.setColorAt(i, it.color);
        if (it.tree) { const tr = { mesh, i, m: m4.clone(), x: it.x, y: it.y, geo: geoOf(c.kind), col: it.color, hidden: false }; this.trees.push(tr); const key = Math.floor(it.x) + ',' + Math.floor(it.y); this.treeAt.set(key, [...(this.treeAt.get(key) || []), tr]); }
      });
      mesh.computeBoundingSphere(); this.world.add(mesh);
      // detailed trees are too many triangles to draw twice; a low-poly stand-in (never seen) casts their shadow instead
      if (hd && hd[c.kind] && /^(oak|pine|dead)/.test(c.kind) && c.shadow) {
        mesh.castShadow = false; const old = c.kind.replace(/\d$/, ''), px = new THREE.InstancedMesh(geoOf(old), this.shadowProxyMat || (this.shadowProxyMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })), c.items.length);
        const sm = new THREE.Matrix4(); for (let i = 0; i < c.items.length; i++) { mesh.getMatrixAt(i, m4); px.setMatrixAt(i, m4.multiply(sm.makeScale(0.95, 1.2, 0.95))); }
        px.castShadow = true; px.receiveShadow = false; px.computeBoundingSphere(); this.world.add(px);
      }
    }
    this.ghosts = [];
  },

  // ---------- buildings and dressing from the Blender asset library ----------
  cloneAsset(name,x=0,y=0) { const src = this.assets[name]; if (!src) return null; const o = src.clone(true); o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); landscape(o,name,x,y); return o; },
  // A forked sun standard on each watchtower, fitted to the existing model.
  standard(tower) {
    const box = new THREE.Box3().setFromObject(tower);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    if (!size.y) return;
    const cv=document.createElement('canvas'); cv.width=128; cv.height=256;
    const c=cv.getContext('2d');
    c.beginPath(); c.moveTo(0,0); c.lineTo(128,0); c.lineTo(128,256);
    c.lineTo(64,214); c.lineTo(0,256); c.closePath(); c.clip();
    c.fillStyle='#153762'; c.fillRect(0,0,128,256);
    c.strokeStyle=c.fillStyle='#ffcf71'; c.lineWidth=5;
    c.strokeRect(6,5,116,242);
    c.translate(64,95);
    for(let j=0;j<12;j++){
      c.rotate(Math.PI/6); c.beginPath(); c.moveTo(-4,-23);
      c.lineTo(0,j%3? -35:-49); c.lineTo(4,-23); c.fill();
    }
    c.beginPath(); c.arc(0,0,18,0,Math.PI*2); c.fill();
    const map=new THREE.CanvasTexture(cv); map.colorSpace=THREE.SRGBColorSpace;
    const flag=new THREE.Mesh(new THREE.PlaneGeometry(.94,1.82),
      new THREE.MeshLambertMaterial({map,alphaTest:.5,side:THREE.DoubleSide}));
    flag.position.set(center.x+.61,box.min.y+2.55,center.z+size.z*.43);
    flag.rotation.y=.5;flag.rotation.x=.08; this.world.add(flag);
  },
  buildProps() {
    const z = Sim.s.zone; this.spin = []; this.fires = [];
    const HZ = this.hdZone(), hd = !!HZ, T = HZ ? AREAS[HZ.town] : AREAS.town, inTown = (x, y) => hd && Math.hypot(x - T.x, y - T.y) < HZ.reach;
    const HOUSES = ['house_inn', 'house_green', 'house_blue'], NEWDECO = ['plaza', 'props', 'lamp', 'crate', 'cart'];
    for (const p of z.props) {
      if (!p.m3 || (inTown(p.x, p.y) && HOUSES.includes(p.m3))) continue; const o = p.m3==='giant_mushroom' ? mushroomGrove(p.x,p.y) : this.cloneAsset(p.m3,p.x,p.y); if (!o) continue;
      o.scale.setScalar(p.s); o.rotation.y = p.rot || 0; o.position.set(p.x, 0, p.y - p.fd / 2); this.world.add(o);
      if (hd && p.m3 === 'mage_tower') this.standard(o);
      if (p.m3 === 'windmill') { const b = this.cloneAsset('windmill_blades'); b.scale.setScalar(p.s); const off = new THREE.Vector3(0, 6.6, 2.62).multiplyScalar(p.s).applyAxisAngle(new THREE.Vector3(0, 1, 0), o.rotation.y); b.position.copy(o.position).add(off); b.rotation.y = o.rotation.y; this.world.add(b); this.spin.push(b); }
    }
    for (const d of z.decos || []) {
      if (inTown(d.x, d.y) && NEWDECO.includes(d.m3)) { if (d.m3 === 'lamp') this.lightSpots.push({ x: d.x, y: d.y, h: 1.25, lamp: true }); continue; }
      if (d.m3 === 'horse') { if (!this.gl.horse) continue; const u = this.spawnUnit('horse', {}); this.scene.remove(u.g); this.world.add(u.g); u.g.position.set(d.x, 0, d.y); u.g.rotation.y = d.rot; this.playAnim(u, 'eat'); this.decoUnits.push(u); continue; }
      if(d.m3==='campfire' && inTown(d.x,d.y)){
        this.fires.push(hearth(this.world,d.x,d.y,d.s));
        this.lightSpots.push({x:d.x,y:d.y,h:.72,big:true}); continue;
      }
      const o = d.m3==='giant_mushroom' ? mushroomGrove(d.x,d.y) : this.cloneAsset(d.m3,d.x,d.y); if (!o) continue; o.scale.setScalar(d.s); o.rotation.y = d.rot; o.position.set(d.x, 0, d.y); this.world.add(o);
      if (d.m3 === 'campfire' || d.m3 === 'torch') this.lightSpots.push({ x: d.x, y: d.y, h: d.m3 === 'torch' ? 1.6 : 1.0, big: d.m3 === 'campfire' });
      if (d.m3 === 'lamp') this.lightSpots.push({ x: d.x, y: d.y, h: 2.1 * d.s / 0.62, lamp: true });
    }
  },

  // ---------- Brightwater, detailed: modular village kit, market props and plants (Quaternius, CC0) and Poly Haven cobblestones ----------
  townKit(names) {
    this.kit = this.kit || {}; this.kitMats = this.kitMats || new Map();
    return Promise.all(names.map(n => this.kit[n] || (this.kit[n] = new Promise(res => this.loader.load(`${MODELS_DIR}town/${n}.gltf`, g => {
      // every file brings its own copy of the shared textures; keep one material per name so the phone holds each texture once
      // plant models keep wind masks in their vertex colours, not real colour: drop them or the leaves turn black
      const plant = /^(Bush|Flower|Fern|Grass|Plant|Rock|CommonTree|Pine)/.test(n);
      g.scene.traverse(o => { if (!o.isMesh) return; if (plant && o.geometry.attributes.color) { o.geometry.deleteAttribute('color'); (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.vertexColors = false; m.needsUpdate = true; }); }
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        const out = ms.map(m => { const k = m.name || m.uuid; if (!this.kitMats.has(k)) { m.envMapIntensity = 0.55; if (m.map) m.map.anisotropy = 4; if (m.transparent || m.alphaTest) { m.alphaTest = 0.45; m.transparent = false; m.depthWrite = true; m.side = THREE.DoubleSide; } this.kitMats.set(k, m); } return this.kitMats.get(k); });
        o.material = Array.isArray(o.material) ? out : out[0]; o.castShadow = true; o.receiveShadow = true; });
      res(g.scene);
    }, undefined, () => res(null)))))).then(() => null);
  },
  kitPut(parent, n, x, z, { s = 1, ry = 0, y = 0, cast = true } = {}) {
    const src = this.kit[n] && this.kit[n]._v; if (!src) return null; const o = src.clone(true);
    if (!cast) o.traverse(m => { if (m.isMesh) m.castShadow = false; });
    o.scale.setScalar(s); o.position.set(x, y, z); o.rotation.y = ry; parent.add(o); return o;
  },
  async buildTownHD(world) {
    const z = Sim.s.zone, HZ = this.hdZone(), zid = Sim.s.zoneId; if (!HZ) return; const T = AREAS[HZ.town], K = 0.55;
    let sq0 = HZ.sq; if (!sq0) { let best = null; for (const d of z.decos || []) if (d.m3 === 'campfire') { const r = Math.hypot(d.x - T.x, d.y - T.y); if (!best || r < best.r) best = { r, d }; } sq0 = best ? [best.d.x, best.d.y, 3.3] : [T.x, T.y, 3.3]; }
    const [SX, SY, SR] = sq0;
    const ROOFS = [[4, 4], [4, 6], [6, 4], [6, 6], [6, 8], [8, 8]];
    const walls = st => st === 'Brick' ? ['Wall_UnevenBrick_Straight', 'Wall_UnevenBrick_Window_Wide_Round', 'Wall_UnevenBrick_Window_Thin_Round', 'Wall_UnevenBrick_Door_Round'] : ['Wall_Plaster_Straight', 'Wall_Plaster_Window_Wide_Round', 'Wall_Plaster_Window_Thin_Round', 'Wall_Plaster_Door_Round', 'Wall_Plaster_WoodGrid'];
    const need = [...walls('Plaster'), ...walls('Brick'), 'Corner_Exterior_Wood', 'Corner_Exterior_Brick', ...ROOFS.map(([w, d]) => `Roof_RoundTiles_${w}x${d}`), 'Roof_Front_Brick4', 'Roof_Front_Brick6', 'Roof_Front_Brick8', 'Prop_Chimney', 'Door_1_Round', 'Prop_WoodenFence_Single', 'Prop_Wagon', 'Prop_Vine2', 'Prop_Vine5', 'WindowShutters_Wide_Round_Open',
      'Stall_Empty', 'Stall_Cart_Empty', 'FarmCrate_Apple', 'FarmCrate_Carrot', 'Barrel', 'Barrel_Apples', 'Crate_Wooden', 'Anvil_Log', 'WeaponStand', 'Workbench', 'Bench', 'Banner_1', 'Banner_2', 'Bucket_Wooden_1', 'Lantern_Wall', 'Dummy',
      'Bush_Common', 'Bush_Common_Flowers', 'Flower_3_Group', 'Flower_4_Group', 'Grass_Common_Tall', 'Fern_1', 'Plant_1_Big', 'Rock_Medium_1', 'RockPath_Round_Wide'];
    await this.townKit(need);
    for (const n of need) if (this.kit[n] && !this.kit[n]._v) this.kit[n]._v = await this.kit[n];
    if (this.world !== world) return; // the zone changed while the kit loaded
    const G = new THREE.Group(); G.name = 'townHD'; world.add(G);
    const inTown = (x, y) => Math.hypot(x - T.x, y - T.y) < HZ.reach;

    if(this.hq && ['mirewood','thornvale'].includes(zid)) wildflowers(G,SX,SY,SR,rngFrom(271),z);
    // cobblestone square around the well, a stone road through town
    const tl = new THREE.TextureLoader(), tex = (f, srgb, rep) => { const t = tl.load(`${MODELS_DIR}town/${f}.jpg`); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 4; return t; };
    const cob = new THREE.MeshStandardMaterial({ map: tex('grassy_cobblestone_diff', true, 3), normalMap: tex('grassy_cobblestone_nor_gl', false, 3), roughness: 0.95, envMapIntensity: 0.2, color: 0xd5d7dc });
    const sq = new THREE.Mesh(new THREE.CircleGeometry(SR, 48), cob); sq.rotation.x = -Math.PI / 2; sq.position.set(SX, 0.015, SY); sq.receiveShadow = true; G.add(sq);
    // Edge each town square with a double band of contrasting stone.
    const borders=[.08,.24].map((offset,i)=>new THREE.RingGeometry(SR-offset-(i ? .025 : .09),SR-offset,96));
    const rim=new THREE.Mesh(mergeGeometries(borders),new THREE.MeshLambertMaterial({color:0x806345}));
    rim.rotation.x=-Math.PI/2; rim.position.set(SX,.023,SY); rim.receiveShadow=true; G.add(rim);
    // road tiles in town get stones too
    const rm = new THREE.MeshStandardMaterial({ map: tex('grassy_cobblestone_diff', true, 1), normalMap: tex('grassy_cobblestone_nor_gl', false, 1), roughness: 0.95, envMapIntensity: 0.2, color: 0xd5d7dc, transparent: true, opacity: 0.85 });
    const rg = []; for (let ty = 0; ty < z.H; ty++) for (let tx = 0; tx < z.W; tx++) if (z.road[ty * z.W + tx] && inTown(tx + 0.5, ty + 0.5) && Math.hypot(tx + 0.5 - SX, ty + 0.5 - SY) > SR - 0.5) { const p = new THREE.PlaneGeometry(1.06, 1.06); p.rotateX(-Math.PI / 2); p.translate(tx + 0.5, 0.012, ty + 0.5); const uv = p.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + tx) * 0.9, (uv.getY(i) + ty) * 0.9); rg.push(p); }
    if (rg.length) { const m = new THREE.Mesh(mergeGeometries(rg), rm); m.receiveShadow = true; G.add(m); }

    // houses: built from 2 m wall bays, sized to each old building's footprint (the walk-blocking tiles do not change)
    const house = (p, i) => {
      let best = null; for (const [w, d] of ROOFS) { const kx = p.fw / (w * K), kz = p.fd / (d * K), sc = Math.abs(Math.log(kx / kz)) * 2 + Math.abs(Math.log((kx + kz) / 2)); if (!best || sc < best.sc) best = { w, d, kx, kz, sc }; }
      const { w, d } = best, floors = p.m3 === 'house_inn' && p.fw >= 4.4 ? 2 : 1, style = i % 2 ? 'Brick' : 'Plaster', W = walls(style), door = Math.max(0, Math.floor(w / 4));
      const g = new THREE.Group(); g.position.set(p.x, 0, p.y - p.fd / 2); g.rotation.y = p.rot || 0; g.scale.set(K * best.kx, K * 0.82 * (best.kx + best.kz) / 2, K * best.kz); G.add(g);
      for (let fl = 0; fl < floors; fl++) { const y = fl * 3.12;
        for (let b = 0; b < w / 2; b++) { const x = -w / 2 + 1 + b * 2;
          this.kitPut(g, fl === 0 && b === door ? W[3] : b % 2 ? W[1] : fl > 0 && style === 'Plaster' ? W[4] : W[0], x, d / 2, { y });
          this.kitPut(g, b % 2 ? W[2] : W[0], x, -d / 2, { y, ry: Math.PI }); }
        for (let b = 0; b < d / 2; b++) { const zz = -d / 2 + 1 + b * 2; this.kitPut(g, b % 2 ? W[1] : W[0], w / 2, zz, { y, ry: Math.PI / 2 }); this.kitPut(g, W[0], -w / 2, zz, { y, ry: -Math.PI / 2 }); }
        for (const [x, zz] of [[w / 2, d / 2], [-w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]]) this.kitPut(g, style === 'Brick' ? 'Corner_Exterior_Brick' : 'Corner_Exterior_Wood', x, zz, { y });
      }
      const top = floors * 3.12 - 0.05; this.kitPut(g, `Roof_RoundTiles_${w}x${d}`, 0, 0, { y: top });
      for (const [zz, r] of [[d / 2, 0], [-d / 2, Math.PI]]) this.kitPut(g, `Roof_Front_Brick${w}`, 0, zz, { y: top, ry: r });
      this.kitPut(g, 'Prop_Chimney', w / 2 - 1, -d / 4, { y: top + 0.4 });
      this.kitPut(g, 'Door_1_Round', -w / 2 + 1 + door * 2 - 0.53, d / 2 + 0.02, {});
      if (i % 3 === 0) this.kitPut(g, 'Prop_Vine5', w / 2 - 0.2, d / 2 + 0.05, {});
    };
    z.props.filter(p => inTown(p.x, p.y) && ['house_inn', 'house_green', 'house_blue'].includes(p.m3)).forEach(house);

    // the old small decorations become a market, lantern posts and a wagon
    const S = 0.4, put = (n, x, y, o = {}) => this.kitPut(G, n, x, y, { s: S, ...o });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 0.9 });
    for (const d of z.decos || []) {
      if (!inTown(d.x, d.y)) continue;
      if (d.m3 === 'lamp') { const L = new THREE.Group(); L.position.set(d.x, 0, d.y); L.rotation.y = d.rot; G.add(L);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 1.5, 8), postMat); post.position.y = 0.75; post.castShadow = true; L.add(post);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.04), postMat); arm.position.set(0.14, 1.44, 0); L.add(arm);
        this.kitPut(L, 'Lantern_Wall', 0.26, 0, { s: 0.3, y: 1.08, ry: -Math.PI / 2 });
        const glow = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffc060 })); glow.position.set(0.26, 1.22, 0); L.add(glow); }
      else if (d.m3 === 'props') { // market corner
        put('Stall_Empty', d.x - 1.2, d.y + 0.2, { ry: 0.4 }); put('Stall_Cart_Empty', d.x + 1.6, d.y - 0.2, { ry: -0.5 });
        put('FarmCrate_Apple', d.x - 0.4, d.y + 0.9, { ry: 0.2 }); put('FarmCrate_Carrot', d.x - 2.0, d.y + 0.9, { ry: -0.3 });
        put('Barrel', d.x + 2.6, d.y + 0.6); put('Barrel_Apples', d.x + 3.0, d.y + 0.1); put('Bucket_Wooden_1', d.x + 0.6, d.y + 1.0); }
      else if (d.m3 === 'crate') { put('Crate_Wooden', d.x, d.y, { ry: d.rot }); put('Barrel', d.x + 0.6, d.y + 0.3); }
      else if (d.m3 === 'cart') put('Prop_Wagon', d.x, d.y, { ry: d.rot });
    }
    // smithy corner by the east houses, benches and banners on the square
    const free = (x, y) => { const i = Math.floor(y) * z.W + Math.floor(x); return !z.obs[i] && !z.road[i]; }, putF = (n, x, y, o) => { if (free(x, y)) put(n, x, y, o); };
    if(zid==='mirewood'){
      put('Bench',100.75,83.72,{ry:-.53,s:.51});
      put('Crate_Wooden',101.62,83.3,{ry:-.22,s:.53});
      put('Barrel',101.16,83.11,{s:.46});
      put('Bush_Common_Flowers',94.3,80.6,{s:.82});
      put('Bush_Common',94.5,79.2,{s:1});
      put('Fern_1',94.8,80.1,{s:.6});
      put('Prop_Vine2',93.72,77.85,{s:.67,y:1.18});
    } else if (zid === 'thornvale') {
      put('Anvil_Log', 68.2, 85.6, { ry: 0.3 }); put('WeaponStand', 69.3, 85.4, { ry: -0.4 }); put('Dummy', 67.4, 86.4, { ry: -0.8 });
      put('Bench', 57.6, 87.8, { ry: Math.PI / 2 }); put('Bench', 64.0, 91.0, { ry: 0.2 }); put('Banner_1', 56.2, 85.4); put('Banner_2', 65.2, 81.4);
      // fences along the town edge
      for (let k = 0; k < 4; k++) put('Prop_WoodenFence_Single', 48.6 + k * 1.13, 85.8, {});
      for (let k = 0; k < 3; k++) put('Prop_WoodenFence_Single', 76.6, 80.6 + k * 1.13, { ry: Math.PI / 2 });
    } else if (zid === 'emberreach') {
      // a garrison fort: smithy and training yard, benches round the fire, banners at the gates, stacked supplies
      putF('Anvil_Log', 35.6, 86.6, { ry: 0.4 }); putF('WeaponStand', 36.8, 86.2, { ry: -0.3 }); putF('Workbench', 36.4, 88.2, { ry: Math.PI });
      putF('Dummy', 25.2, 86.6, { ry: 0.6 }); putF('Dummy', 24.2, 88.0, { ry: 0.9 }); putF('WeaponStand', 23.6, 86.4, { ry: 1.4 });
      putF('Bench', 28.0, 85.4, { ry: Math.PI / 2 }); putF('Bench', 33.0, 85.6, { ry: -Math.PI / 2 }); putF('Bench', 30.6, 87.9, { ry: 0 });
      putF('Banner_1', 40.4, 83.6); putF('Banner_2', 40.4, 86.6); putF('Banner_1', 28.6, 75.2); putF('Banner_2', 32.0, 75.0);
      putF('Crate_Wooden', 38.4, 81.4, { ry: 0.2 }); putF('Barrel', 39.2, 81.9); putF('Barrel', 38.6, 82.4); putF('Crate_Wooden', 20.6, 80.6, { ry: -0.4 }); putF('Barrel', 21.4, 80.2);
      putF('Bucket_Wooden_1', 31.8, 86.6); putF('Barrel_Apples', 29.0, 88.8);
    } else if (HZ.garrison) {
      // benches round the fire, then a smithy, a training yard and supplies wherever the town has room
      putF('Bench', SX - 2.5, SY + 0.4, { ry: Math.PI / 2 }); putF('Bench', SX + 2.5, SY + 0.6, { ry: -Math.PI / 2 }); putF('Bench', SX + 0.1, SY + 2.9, {});
      const r2 = rngFrom(57), spot = (r0, r1) => { for (let k = 0; k < 40; k++) { const a = r2() * 6.283, r = r0 + r2() * (r1 - r0), x = SX + Math.cos(a) * r, y = SY + Math.sin(a) * r; let ok = true; for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (!free(x + dx, y + dy)) ok = false; if (ok) return [x, y]; } return null; };
      const grp = (r0, r1, items) => { const at = spot(r0, r1); if (at) for (const [n, dx, dy, ry] of items) putF(n, at[0] + dx, at[1] + dy, { ry }); };
      grp(4.5, 8, [['Anvil_Log', 0, 0, 0.4], ['WeaponStand', 1.2, -0.3, -0.3], ['Workbench', 0.6, 1.4, Math.PI]]);
      grp(4.5, 8, [['Dummy', 0, 0, 0.6], ['Dummy', -1.1, 1.2, 0.9], ['WeaponStand', 1.0, 0.4, 1.4]]);
      grp(5, 9, [['Crate_Wooden', 0, 0, 0.2], ['Barrel', 0.8, 0.5, 0], ['Barrel', 0.2, 0.9, 0]]);
      grp(5, 9, [['Crate_Wooden', 0, 0, -0.4], ['Barrel', 0.8, -0.3, 0], ['Barrel_Apples', -0.6, 0.7, 0]]);
      grp(6, 9.5, [['Banner_1', 0, 0, 0], ['Banner_2', 1.6, 0, 0]]);
    }
    // plants and flowers off the roads
    const rnd = rngFrom(41), P = HZ.flora;
    for (let k = 0, n = 0; k < 600 && n < HZ.nFlora; k++) {
      const a = rnd() * 6.283, r = 2 + rnd() * HZ.fr, x = T.x + Math.cos(a) * r, y = T.y + Math.sin(a) * r, tx = Math.floor(x), ty = Math.floor(y);
      if (tx < 1 || ty < 1 || tx >= z.W - 1 || ty >= z.H - 1) continue; const i = ty * z.W + tx;
      if (z.obs[i] || z.road[i] || Math.hypot(x - SX, y - SY) < SR + 0.5) continue;
      let nearRoad = false; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (z.road[i + dx + dy * z.W]) nearRoad = true;
      const t = P[(rnd() * P.length) | 0]; if (nearRoad && t.startsWith('Bush')) continue;
      put(t, x, y, { s: (t.startsWith('Bush') ? 0.32 : t.startsWith('Rock') ? 0.1 : 0.22) * (0.8 + rnd() * 0.4), ry: rnd() * 6.28, cast: t.startsWith('Bush') }); n++;
    }
    for (let k = 0; k < 6; k++) { const a = rnd() * 6.28, r = HZ.fr * 0.62 + rnd() * HZ.fr * 0.35, x = T.x + Math.cos(a) * r, y = T.y + Math.sin(a) * r, i = Math.floor(y) * z.W + Math.floor(x); if (!z.obs[i] && !z.road[i]) put('Rock_Medium_1', x, y, { s: S * 0.35, ry: rnd() * 6 }); }
  },

  // ---------- the detailed hero: Quaternius modular body + outfit + hair, Universal Animation Library moves (CC0) ----------
  heightOf(o) { o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o, true); return b.max.y - b.min.y; },
  setHeroLook(on) { this.heroHD = on; store.set('aldenmere-dawn-hero', on ? '1' : '0'); const pc = Sim.player(), drop = () => { for (const [id, v] of [...this.views]) if (v.e.kind === 'player') this.dropView(id); }; if (on && pc && HERO[pc.cls]) this.loadModel('hero_' + pc.cls).then(drop); else drop(); },
  heroGl(n) { this.heroCache = this.heroCache || {}; return this.heroCache[n] || (this.heroCache[n] = new Promise(res => this.loader.load(`${MODELS_DIR}hero/${n}`, g => res(g), undefined, () => res(null)))); },
  async loadHero(f) {
    const cls = f.slice(5), spec = HERO[cls]; if (!spec) return;
    if (spec.mx) return this.loadHeroMx(f, spec);
    const sex = spec.sex, files = [`Superhero_${sex}_FullBody.gltf`, `${sex}_${spec.outfit}.gltf`, ...spec.hair.map(h => h + '.gltf'), 'hero_anims.glb', ...spec.hold.filter(w => w.file).map(w => w.file + '.gltf')];
    const got = await Promise.all(files.map(n => this.heroGl(n))); if (got.some(g => !g)) return;
    const [baseG, outG, ...rest] = got, hairG = rest.slice(0, spec.hair.length), animG = rest[spec.hair.length], holdG = rest.slice(spec.hair.length + 1);
    const root = new THREE.Group(), base = SkeletonUtils.clone(baseG.scene); root.add(base);
    const bones = {}; base.traverse(b => { if (b.isBone) bones[b.name] = b; });
    // keep only the head and neck of the bare body; the outfit covers the rest (no skin poking through)
    let big = null; base.traverse(m => { if (m.isSkinnedMesh && (!big || m.geometry.attributes.position.count > big.geometry.attributes.position.count)) big = m; });
    if (big) { const g = big.geometry.clone(), ji = g.attributes.skinIndex, jw = g.attributes.skinWeight, bs = big.skeleton.bones, keep = new Uint8Array(ji.count);
      for (let i = 0; i < ji.count; i++) { let best = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = jw.getComponent(i, k); if (w > bw) { bw = w; best = ji.getComponent(i, k); } } keep[i] = /^(head|neck_01|neck_02)$/i.test(bs[best].name) ? 1 : 0; }
      const idx = g.index.array, out = []; for (let i = 0; i < idx.length; i += 3) if (keep[idx[i]] && keep[idx[i + 1]] && keep[idx[i + 2]]) out.push(idx[i], idx[i + 1], idx[i + 2]); g.setIndex(out); big.geometry = g; }
    // recolour cloth: the texture's light and dark, in the class colour (a plain multiply would leave the green ranger cloth muddy)
    const tint = (m, col, keepHue) => { const c = m.clone(); c.color = new THREE.Color(col); if (!keepHue) { c.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#ifdef USE_MAP\nvec4 sdc = texture2D( map, vMapUv ); float lum = dot( sdc.rgb, vec3( 0.299, 0.587, 0.114 ) ); diffuseColor *= vec4( vec3( lum * 1.7 ), sdc.a );\n#endif'); }; c.customProgramCacheKey = () => 'lumtint'; } return c; };
    // outfit and hair ride the body's own skeleton, so one animation mixer moves everything
    const attach = (g, fn) => { const s = SkeletonUtils.clone(g.scene); s.traverse(m => { if (m.isSkinnedMesh) { m.bind(new THREE.Skeleton(m.skeleton.bones.map(b => bones[b.name] || b), m.skeleton.boneInverses), m.bindMatrix); if (fn) fn(m); } });
      const old = []; s.traverse(b => { if (b.isBone && b.parent && !b.parent.isBone) old.push(b); }); old.forEach(b => b.parent.remove(b)); root.add(s); };
    attach(outG, m => { if (spec.hide && spec.hide.some(h => m.name.includes(h))) m.visible = false; const nm = m.name + '|' + (m.parent ? m.parent.name : ''); if (spec.tint && !/Regular|Superhero/.test(m.material.name)) for (const [k, col] of Object.entries(spec.tint)) if (nm.includes(k)) { m.material = tint(m.material, col); break; } });
    for (const hg of hairG) attach(hg, m => { m.material = tint(m.material, spec.hairCol, true); });
    root.updateMatrixWorld(true);
    // weapons in hand
    let hi = 0;
    for (const w of spec.hold) {
      const bone = bones[w.bone]; if (!bone) continue; let it;
      if (w.bow) { it = new THREE.Group(); const wood = new THREE.MeshStandardMaterial({ color: 0x6a4424, roughness: 0.8 }); const arc = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.018, 6, 20, Math.PI * 0.9), wood); arc.rotation.z = Math.PI / 2 + Math.PI * 0.05; it.add(arc);
        const str = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.83, 4), new THREE.MeshBasicMaterial({ color: 0xe8e0d0 })); str.position.x = -0.02; it.add(str); }
      else if (!w.file) it = new THREE.Group();
      else { const src = holdG[hi++]; it = SkeletonUtils.clone(src.scene); const b = new THREE.Box3().setFromObject(it, true), v = b.getSize(new THREE.Vector3()); it.scale.multiplyScalar(w.h / Math.max(v.x, v.y, v.z)); }
      if (w.orb) { const o = new THREE.Mesh(new THREE.SphereGeometry(w.orb, 16, 12), new THREE.MeshStandardMaterial({ color: w.glow, emissive: w.glow, emissiveIntensity: 3 })); o.position.set(...(w.orbAt || [0, 0, 0])); it.add(o); }
      it.traverse(m => { if (m.isMesh) m.castShadow = true; });
      const holder = new THREE.Group(); holder.add(it); const ws = new THREE.Vector3(); bone.getWorldScale(ws); holder.scale.setScalar(1 / ws.x); holder.rotation.set(...(w.rot || [0, 0, 0])); bone.add(holder);
    }
    root.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; const mm = Array.isArray(m.material) ? m.material : [m.material]; mm.forEach(x => { if (x.map) x.map.anisotropy = 4; }); } });
    // normalise to one unit tall; CHAR.s then sets the in-game size
    const h = this.heightOf(base) || 1.8, wrap = new THREE.Group(); root.scale.setScalar(1 / h); wrap.add(root);
    // idle and walk recorded on Mixamo, retargeted to this skeleton (hero_mx.glb); the library's own moves stand in if it is missing
    const mxG = await this.heroGl('hero_mx.glb'), mx = mxG ? mxG.animations : [];
    const stand = (n, alt) => mx.some(c => c.name === n) ? [] : animG.animations.filter(c => c.name === alt).map(c => { const k = c.clone(); k.name = n; return k; });
    const clips = [...animG.animations, ...mx, ...stand('Mx_Idle', 'Idle_Loop'), ...stand('Mx_Walk', 'Walk_Loop'), ...stand('Mx_Run', 'Jog_Fwd_Loop'), ...stand('Mx_Run2', 'Sprint_Loop'), ...stand('Mx_Draw', 'Spell_Simple_Shoot')].map(c => { const k = c.clone(); k.name = c.name; k.tracks = k.tracks.filter(t => t.name !== 'root.position'); return k; });
    this.gl[f] = { scene: wrap, animations: clips };
  },
  // a whole Mixamo character in one file, its moves already on its own skeleton (tools/blender/mixamo-char.py)
  async loadHeroMx(f, spec) {
    const g = await this.heroGl(spec.mx); if (!g) return;
    const root = new THREE.Group(), body = SkeletonUtils.clone(g.scene); root.add(body);
    const bones = {}; body.traverse(b => { if (b.isBone) bones[b.name.replace(/^mixamorig:?/, '')] = b; });
    for (const w of spec.hold) {
      const bone = bones[w.bone]; if (!bone) continue; let it = new THREE.Group();
      if (w.file) { const src = await this.heroGl(w.file + '.gltf'); if (src) { it = SkeletonUtils.clone(src.scene); const b = new THREE.Box3().setFromObject(it, true), v = b.getSize(new THREE.Vector3()); it.scale.multiplyScalar(w.h / Math.max(v.x, v.y, v.z)); it.traverse(m => { if (m.isMesh) m.castShadow = true; }); } }
      if (w.orb) { const o = new THREE.Mesh(new THREE.SphereGeometry(w.orb, 16, 12), new THREE.MeshStandardMaterial({ color: w.glow, emissive: w.glow, emissiveIntensity: 3 })); o.position.set(...(w.orbAt || [0, 0, 0])); it.add(o); }
      const holder = new THREE.Group(); holder.add(it); const ws = new THREE.Vector3(); bone.getWorldScale(ws); holder.scale.setScalar(1 / ws.x); holder.rotation.set(...(w.rot || [0, 0, 0])); if (w.file==='Shield_Wooden' || w.file==='Sword_Bronze') {
        // The hand bone starts at the wrist. Fit to this rig's palm, in bone units.
        const finger=bones[w.bone+'Middle1'];
        if(finger)holder.position.copy(finger.position).multiplyScalar(.79);
        holder.position.z+=.025/ws.x;
        if(w.file==='Shield_Wooden'){
          holder.name='TravelShield';
          holder.rotation.set(0,Math.PI,Math.PI/2);
          holder.position.z-=.009/ws.x;
          it.scale.multiplyScalar(.85);
        }else{
          holder.name='PalmSword';
          holder.rotation.set(0,0,-Math.PI/2);
          it.scale.multiplyScalar(.87);
          it.position.y=.067;
        }
      }
       if (w.at) holder.position.set(...w.at); bone.add(holder);
    }
    root.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; if (m.material.map) m.material.map.anisotropy = 4; if (spec.matte && m.material.metalness > 0.3) m.material.metalness = 0.1; } });
    tailor(body,f);
    const h = this.heightOf(body) || 1.8, wrap = new THREE.Group(); root.scale.setScalar(1 / h); wrap.add(root);
    this.gl[f] = { scene: wrap, animations: g.animations.map(c => { const k = c.clone(); k.name = c.name; return k; }) };
  },
  // ---------- detailed valley plants and rocks (Quaternius Stylized Nature, CC0): each model merged into one instanced geometry ----------
  natureKit() {
    if (this._natP) return this._natP;
    const SPEC = { oak0: ['CommonTree_3', 4.9], oak1: ['CommonTree_5', 4.6], pine0: ['Pine_4', 5.0], pine1: ['Pine_5', 4.4], dead0: ['DeadTree_4', 4.0],
      rock0: ['Rock_Medium_1', -2], rock1: ['Rock_Medium_2', -2], rock2: ['Rock_Medium_2', -2.3],
      fern: ['Fern_1', 0.55], bush: ['Bush_Common_Flowers', 0.8], fl0: ['Flower_3_Group', 0.35], fl1: ['Flower_4_Group', 0.35], plant: ['Plant_1', 0.45] };
    return this._natP = Promise.all(Object.entries(SPEC).map(([k, [f, size]]) => new Promise(res => this.loader.load(`${MODELS_DIR}nature/${f}.gltf`, g => {
      g.scene.updateMatrixWorld(true); const parts = [], mats = [];
      g.scene.traverse(o => { if (!o.isMesh) return; let geo = o.geometry.clone().applyMatrix4(o.matrixWorld); for (const a of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(a)) geo.deleteAttribute(a);
        if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
        parts.push(geo); mats.push(o.material); });
      if (parts.some(g => !g.index)) for (let i = 0; i < parts.length; i++) if (parts[i].index) parts[i] = parts[i].toNonIndexed(); // keep shared vertices when every part allows it
      let geo = mergeGeometries(parts, true); geo.computeBoundingBox(); const b = geo.boundingBox, sz = b.getSize(new THREE.Vector3());
      // trees: to a set height; rocks (negative size): to the old rock footprint, two units across
      const k2 = size > 0 ? size / sz.y : -size / Math.max(sz.x, sz.z); geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); geo.scale(k2, k2 * (size > 0 ? 1 : 0.8), k2);
      if (size < 0) geo.translate(0, -0.12, 0);
      const n = geo.attributes.position.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { col[i * 3] = 0.22; col[i * 3 + 1] = 0.36; col[i * 3 + 2] = 0.2; } geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const tree = /^(oak|pine|dead)/.test(k);
      const ms = mats.map(m => { const c = m.clone(); c.vertexColors=false; c.envMapIntensity = 0.65; if (c.map) c.map.anisotropy = 4; if (c.alphaTest || c.transparent) { c.alphaTest = 0.45; c.transparent = false; c.side = THREE.DoubleSide; } return patchMat(c, { sway: tree ? 0.004 : k === 'fern' || k.startsWith('fl') || k === 'plant' ? 0.3 : 0 }); });
      res([k, { geo, mats: ms }]);
    }, undefined, () => res([k, null]))))).then(list => { const o = {}; for (const [k, v] of list) if (v) o[k] = v; this.nat = o; return o; });
  },

  // ---------- animated characters ----------
  tintCache: new Map(),
  spawnUnit(modelKey, look, custom) {
    const C = custom?.C || CHAR[modelKey], src = custom?.src || this.gl[C.file]; const obj = SkeletonUtils.clone(src.scene);
    const sz = look.size || [1, 1, 1]; obj.scale.set(C.s * sz[0] * CS, C.s * sz[1] * CS, C.s * sz[2] * CS);
    const tk = !custom && look.tint ? modelKey + look.tint.join(',') : null;
    obj.traverse(o => {
      if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
      if (tk) { const key = tk + '|' + o.material.uuid; let m = this.tintCache.get(key); if (!m) { m = o.material.clone(); m.color.multiply(new THREE.Color(...look.tint)); this.tintCache.set(key, m); } o.material = m; }
      if(modelKey==='mushking')dressFungus(o);
      o.material.envMapIntensity = o.material.metalness > 0.5 ? 1 : 0.45;
    });
    const g = new THREE.Group(); g.add(obj); this.scene.add(g);
    const mixer = new THREE.AnimationMixer(obj), acts = {}; for (const c of src.animations) acts[c.name] = mixer.clipAction(c);
    const u = { g, obj, mixer, acts, C, cur: null, curRole: '', lock: 0, heading: 0, atkN: 0 };
    this.blobFor(u, 0.95 * sz[0] * (['wolf', 'bull', 'fox', 'horse', 'hywirl'].includes(modelKey) ? 1.35 : modelKey === 'dragon' ? 2.4 : 1)); return u;
  },
  playAnim(u, role, { once = false, fade = 0.18, speed = 1, idx = 0 } = {}) {
    let name = u.C.a[role]; if (Array.isArray(name)) name = name[idx % name.length]; if (!name) return 0;
    const a = u.acts[name]; if (!a) return 0;
    if (u.cur === a && !once) { a.timeScale = speed; return 0; }
    a.enabled = true; a.reset(); a.timeScale = speed; a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = once;
    if (u.cur && u.cur !== a) a.crossFadeFrom(u.cur, fade, false);
    a.play(); u.cur = a; u.curRole = role; return a.getClip().duration / speed;
  },
  lookOf(e) {
    if(this.heroHD && e.kind==='npc' && (e.key==='tess'||e.key==='oriel')){
      const model=e.key==='tess'?'hero_ranger':'hero_cleric';
      if(this.gl[model])return {m:model,h:1.71,size:[.91,.91,.91]};
      this.loadModel(model);
    }
    return e.kind === 'player' && this.heroHD && HERO[e.cls] && (this.gl['hero_' + e.cls] || (this.loadModel('hero_' + e.cls), false)) ? { m: 'hero_' + e.cls, h: 1.95 } : e.kind === 'player' ? (LOOK['player_' + e.cls] || LOOK.player) : e.kind === 'npc' ? LOOK[e.key] : e.kind === 'mob' ? LOOK[e.type] : e.kind === 'ally' ? LOOK['ally_' + e.kit] : null; },
  viewFor(e) {
    let v = this.views.get(e.id); if (v) return v;
    if (e.kind === 'portal') { const o = this.cloneAsset(e.exit ? 'dungeon_exit' : 'cave_entrance'); o.scale.setScalar(e.exit ? 0.62 : 0.72); this.world.add(o); v = { e, node: o, portal: true, tag: this.makeTag(e) }; }
    else if (e.kind === 'waystone') { const o = new THREE.Group(), pil = this.cloneAsset('ruin_pillar'), cr = this.cloneAsset('crystal_cluster'); if (pil) { pil.scale.setScalar(0.42); o.add(pil); } if (cr) { cr.scale.setScalar(0.32); cr.position.y = 0.05; cr.position.x = 0.7; o.add(cr); }
      const glow = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.25, 40), new THREE.MeshBasicMaterial({ color: 0x6fd8ff, transparent: true, opacity: 0.55, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.position.y = 0.06; o.add(glow); o.userData.glow = glow;
      this.world.add(o); v = { e, node: o, portal: true, way: true, tag: this.makeTag(e) }; }
    else if (e.kind === 'node') { const o = e.gather ? this.gatherNode(e) : this.cloneAsset(e.m3 || 'crate'); if (!e.gather) o.scale.setScalar(e.m3 ? 0.3 : 0.55); this.scene.add(o); v = { e, node: o, tag: this.makeTag(e) }; }
    else { const L = this.lookOf(e); if (!L) return null; const custom=bestiary(e,L); if (!custom && !this.gl[CHAR[L.m].file]) { this.loadModel(CHAR[L.m].file); return null; } const u = this.spawnUnit(L.m, L, custom); if(e.kind==="player")u.cloak=mantle(u.obj,e.cls); else if(!custom)regalia(u.obj,e,L); v = { e, u, L, tag: this.makeTag(e), px: e.x, py: e.y, spd: 0, hp: e.hp, deadShown: false, hitT: 0 };
      if (e.wb) u.g.scale.multiplyScalar(1.7); else if (e.champ || e.rare || (e.boss && !L.size)) u.g.scale.multiplyScalar(e.boss ? 1.3 : 1.15);
      u.heading = e.kind === 'npc' ? 0 : (e.facing < 0 ? -Math.PI / 2 : Math.PI / 2); this.playAnim(u, 'idle'); if (u.cur) u.cur.time = Math.random() * 2; }
    this.views.set(e.id, v); return v;
  },
  dropView(id) {
    const v = this.views.get(id); if (!v) return;
    if (v.u) { v.u.cloak?.dispose(); this.scene.remove(v.u.g); v.u.mixer.stopAllAction(); } if (v.horse) { this.scene.remove(v.horse.g); v.horse = null; } if (v.node && v.node.parent) v.node.parent.remove(v.node);
    if (v.tag) v.tag.remove(); this.views.delete(id);
  },

  // ---------- name plates, health bars, quest marks (HTML, crisp at any zoom) ----------
  makeTag(e) { const el = document.createElement('div'); el.className = 'tg ' + e.kind; el.innerHTML = '<b class="mk"></b><span class="nm"></span><i class="hb"><i></i></i>'; this.layer.appendChild(el); return el; },
  buildMarkers() {
    const ringGeo = new THREE.RingGeometry(0.62, 0.74, 40); ringGeo.rotateX(-Math.PI / 2);
    const mk = col => new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, depthWrite: false }));
    this.tRing = mk(0xff5a4a); this.pRing = mk(0xffd76a); this.pRing.scale.setScalar(0.45); this.scene.add(this.tRing, this.pRing);
    const band = (r0, r1, col, op) => { const g = new THREE.RingGeometry(r0, r1, 64); g.rotateX(-Math.PI / 2); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false })); };
    this.chargeMax = band(0.94, 1, 0xffd76a, 0.85); this.chargeMin = band(0.9, 1, 0xff7864, 0.6); this.scene.add(this.chargeMax, this.chargeMin);
    this.aoeGeo = new THREE.RingGeometry(0.85, 1, 48); this.aoeGeo.rotateX(-Math.PI / 2);
  },
  screen(x, y, h = 0) { const v = new THREE.Vector3(x, h, y).project(this.camera); return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.h, v.z]; },

  // ---------- one frame ----------
  draw(now) {
    const s = Sim.s, p = s.player; if (!p || !this.camera) return;
    const dt = Math.min(0.1, (now - (this.lastNow || now)) / 1000); this.lastNow = now;
    this.cam.x += (p.x - this.cam.x) * 0.18; this.cam.y += (p.y - this.cam.y) * 0.18;
    const cx = this.cam.x, cz = this.cam.y, inCave = !!this.look().cave; let want = 5.6 / this.zoom; if (inCave) want = Math.min(want, 9);
    let pitch = inCave ? Math.max(this.pitch, 1.0) : this.pitch; pitch += (1.38 - pitch) * (this.camLift || 0);
    // keep the camera out of the mountain wall: slide it in until the ground behind the hero is open
    const z = Sim.s.zone, open = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y); if (xi < 1 || yi < 1 || xi >= z.W - 1 || yi >= z.H - 1) return false; return z.obs[yi * z.W + xi] !== OB.MOUNTAIN; };
    const full = want, hx = Math.sin(this.yaw) * Math.cos(pitch), hz = Math.cos(this.yaw) * Math.cos(pitch);
    for (let d = 1.5; d <= want; d += 0.5) { let ok = true; for (const m of inCave ? [0, 1, 2] : [0, 1.5]) if (!open(cx + hx * (d + m), cz + hz * (d + m))) ok = false; if (!ok) { want = Math.max(2.2, d - 0.5); break; } }
    // boxed in (a cave corner, a mountain edge): swing overhead instead of into the rock, and once overhead pull back out again
    const lift = Math.max(0, Math.min(1, (5 - want) / 2.5)); this.camLift = (this.camLift || 0) + (lift - (this.camLift || 0)) * Math.min(1, dt * 5);
    const tw = want + (full - want) * this.camLift * 0.8; this.camD = this.camD ? this.camD + (tw - this.camD) * Math.min(1, dt * 6) : tw; const dist = this.camD;
    this.camera.position.set(cx + Math.sin(this.yaw) * Math.cos(pitch) * dist, 0.75 + Math.sin(pitch) * dist, cz + Math.cos(this.yaw) * Math.cos(pitch) * dist);
    if (this.shake > 0.001) { const k = this.shake; this.camera.position.x += (Math.random() - 0.5) * k; this.camera.position.y += (Math.random() - 0.5) * k * 0.7; this.camera.position.z += (Math.random() - 0.5) * k; this.shake = Math.max(0, this.shake - dt * 1.8); }
    this.camera.lookAt(cx, inCave ? .75 : .96, cz); this.camera.updateMatrixWorld();
    this.updateAtmos(dt, now, p);
    if (this.waterMat) { const o = this.waterMat.normalMap.offset; o.x = (o.x + dt * 0.012) % 1; o.y = (o.y + dt * 0.007) % 1; this.waterMat.envMapIntensity = 0.18 + 0.43 * (this.sun.intensity / 3.1); }
    this.sky.position.copy(this.camera.position);
    this.sun.position.set(cx, 0, cz).addScaledVector(this.sunDir, 50); this.sun.target.position.set(cx, 0, cz);
    for(const tick of this.fires) tick(now,this.yaw);
    for (const b of this.spin) b.rotateZ(dt * 0.5);
    if (!this._lt || now - this._lt > 300) { this._lt = now; const near = (this.lightSpots || []).filter(sp => !sp.lamp || this.lampK > 0.05).map(sp => [sp, Math.hypot(sp.x - p.x, sp.y - p.y)]).filter(a => a[1] < 30).sort((a, b) => a[1] - b[1]).slice(0, this.lightPool.length);
      this.lightPool.forEach((l, i) => { const sp = near[i] && near[i][0]; l.userData.sp = sp; if (sp) l.position.set(sp.x, sp.h, sp.y); else l.intensity = 0; }); }
    for (const [i, l] of this.lightPool.entries()) { const sp = l.userData.sp; if (sp) { if (sp.lamp) { l.intensity = 6 * this.lampK; l.distance = 9; l.color.setHex(0xffc27a); } else { l.intensity = ((sp.big ? 7 : 5) + Math.sin(now / 90 + i) * 1.1 + Math.sin(now / 37 + i * 3) * 0.7) * Math.max(this.fireK,sp.big ? .72 : .21); l.distance = sp.big ? 10 : 8; l.color.setHex(0xff9a48); if (Math.random() < dt * (sp.big ? 9 : 3)) this.burst(sp.x, sp.y, sp.h * 0.9, { n: 1, color: 0xff8a3a, bright: 4, speed: 0.4, up: 1, grav: 0.9, life: 1.4, size: 0.09, drag: 0.4 }); } } }
    for (const u of this.decoUnits || []) u.mixer.update(dt);

    // entities near the player get a model; far ones are skipped
    this.frustum = this.frustum || new THREE.Frustum(); this.frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse));
    const seen = new Set(), tgt = p.target ? Sim.ent(p.target) : null;
    for (const e of [...s.ents, p]) {
      if (Math.abs(e.x - p.x) > 32 || Math.abs(e.y - p.y) > 32) continue;
      const v = this.viewFor(e); if (!v) continue; seen.add(e.id); this.updateView(v, dt, now, e === tgt, p);
    }
    for (const id of [...this.views.keys()]) if (!seen.has(id)) this.dropView(id);

    // rings: target, player, Charge range
    const tv = tgt && this.views.get(tgt.id);
    this.tRing.visible = !!(tv && !(tgt.kind === 'mob' && tgt.state === 'dead')); if (this.tRing.visible) { this.tRing.position.set(tgt.x, 0.06, tgt.y); this.tRing.material.color.set(tgt.kind === 'mob' ? 0xff5a4a : 0x78dc78); this.tRing.scale.setScalar(tgt.kind === 'mob' && MOBS[tgt.type].elite ? 1.1 : 0.62); }
    this.pRing.position.set(p.x, 0.05, p.y); this.pRing.visible = !p.dead;
    const R = this.ring; this.chargeMax.visible = this.chargeMin.visible = !!R;
    if (R) { this.chargeMax.position.set(p.x, 0.07, p.y); this.chargeMax.scale.setScalar(R.max); this.chargeMin.position.set(p.x, 0.07, p.y); this.chargeMin.scale.setScalar(R.min); }
    this.fx = this.fx.filter(f => { const t = (now - f.t0) / f.dur; if (t >= 1) { this.scene.remove(f.m); if (f.from) this.impact(f.kind, f.to.x, f.to.y); return false; }
      if (this.tickFx(f, t)) return true;
      if (f.from) { f.m.position.set(f.from[0] + (f.to.x - f.from[0]) * t, 1.0 + Math.sin(t * Math.PI) * 0.4, f.from[1] + (f.to.y - f.from[1]) * t); const TC = this.KIND_COL[f.kind] || 0xffe7b0; this.burst(f.m.position.x, f.m.position.z, f.m.position.y, { n: f.kind === 'arrow' ? 1 : 2, color: TC, bright: 3, speed: 0.3, life: 0.35, size: f.kind === 'arrow' ? 0.06 : 0.11, grav: f.kind === 'fire' ? 1 : 0 }); return true; }
      if (f.heal) { f.m.position.set(f.to.x, 0.1 + t * 0.6, f.to.y); f.m.scale.setScalar(0.6 + t * 0.5); f.m.material.opacity = 1 - t; return true; }
      f.m.scale.setScalar(f.r * (0.4 + t * 0.6)); f.m.material.opacity = 1 - t; return true; });

    this.teleMeshes = this.teleMeshes || new Map(); const live = new Set(Sim.s.teles || []);
    for (const [T, m] of this.teleMeshes) if (!live.has(T)) { this.scene.remove(m); this.teleMeshes.delete(T); }
    for (const T of live) { let m = this.teleMeshes.get(T);
      if (!m) { m = new THREE.Group(); const disc = new THREE.Mesh(this.teleDisc || (this.teleDisc = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ color: 0xff2a14, transparent: true, opacity: 0.22, depthWrite: false }));
        const edge = new THREE.Mesh(this.aoeGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3a1a).multiplyScalar(1.5), transparent: true, opacity: 0.9, depthWrite: false })); const fill = new THREE.Mesh(this.teleDisc, new THREE.MeshBasicMaterial({ color: 0xff7a3a, transparent: true, opacity: 0.35, depthWrite: false }));
        m.add(disc, edge, fill); m.userData.fill = fill; m.position.set(T.x, 0.09, T.y); m.scale.setScalar(T.r); m.renderOrder = 3; this.scene.add(m); this.teleMeshes.set(T, m); }
      const k = 1 - T.t / T.dur; m.userData.fill.scale.setScalar(Math.max(0.02, k)); if (Math.random() < 0.6) { const a = Math.random() * 6.28, rr = Math.sqrt(Math.random()) * T.r; this.burst(T.x + Math.cos(a) * rr, T.y + Math.sin(a) * rr, 0.1, { n: 1, color: 0xff5a2a, bright: 3.5, speed: 0.3, up: 1, grav: 1.6, life: 0.7, size: 0.1 }); } m.children[0].material.opacity = 0.18 + 0.2 * k * (0.6 + 0.4 * Math.sin(now / 60)); }
    this.fadeTrees(p);
    this.sparks.update(dt); this.dust.update(dt);
    if (this.composer) this.composer.render(dt); else this.renderer.render(this.scene, this.camera);
    this.updateTags(p, tgt, now);
    this.floats = this.floats.filter(f => { const t = (now - f.t0) / 1200; if (t >= 1) { f.el.remove(); return false; } const [sx, sy, sz] = this.screen(f.x, f.y, f.h); f.el.style.transform = `translate(${sx + f.dx}px, ${sy - t * 46}px) translate(-50%, -50%)`; f.el.style.opacity = sz > 1 ? 0 : 1 - t * t; return true; });
  },

  updateView(v, dt, now, targeted, p) {
    const e = v.e;
    if (v.node) { v.node.visible = v.portal || !(e.ready > Sim.s.t); v.node.position.set(e.x, 0, v.portal && !e.exit && !v.way ? e.y - 0.6 : e.y); if (v.way) { const g = v.node.userData.glow; g.material.opacity = (p.waystones || {})[e.key] ? 0.45 + 0.25 * Math.sin(now / 400) : 0.15; } return; }
    const u = v.u, mv = Math.hypot(e.x - v.px, e.y - v.py);
    this.sph = this.sph || new THREE.Sphere(); this.sph.center.set(e.x, 1, e.y); this.sph.radius = 1.6 * (v.L.size ? v.L.size[1] : 1) + (e.kind === 'mob' && e.elite ? 1.5 : 0);
    const onScreen = this.frustum.intersectsSphere(this.sph); u.g.visible = onScreen;
    v.spd = v.spd * 0.7 + (dt > 0 ? mv / dt : 0) * 0.3;
    const dx = e.x - v.px, dy = e.y - v.py; v.px = e.x; v.py = e.y;
    const riding = e.kind === 'player' && !!(e.buffs && e.buffs.find(b => b.k === 'mounted'));
    u.g.position.set(e.x, riding ? 0.78 : 0, e.y); if (u.blob) u.blob.position.y = 0.025 - u.g.position.y;
    if (e.hp < v.hp - 0.5) this.flash(v, e.kind === 'player' ? 0.5 : 1); this.tickFlash(v, dt);
    if (riding && !v.horse && this.gl.horse) { v.horse = this.spawnUnit('horse', {}); v.horse.heading = u.heading; }
    if (!riding && v.horse) { this.scene.remove(v.horse.g); v.horse.mixer.stopAllAction(); v.horse = null; }
    if (riding && !this.gl.horse) this.loadModel('horse');
    const dead = e.kind === 'mob' ? e.state === 'dead' : !!e.dead;
    if(u.cloak)u.cloak(now,v.spd,riding,dead,e.combatT>0 || !!e.auto);
    if (u.lock > 0) u.lock -= dt;
    // heading: where it walks, else toward what it fights, villagers toward a nearby hero
    let want = null;
    if (mv > 0.004) want = Math.atan2(dx, dy);
    else if (!dead) {
      const t = e.kind === 'player' || e.kind === 'ally' ? (e.target && Sim.ent(e.target)) : e.kind === 'mob' && e.target ? Sim.ent(e.target) : e.kind === 'npc' && Math.hypot(p.x - e.x, p.y - e.y) < 5 ? p : null;
      if (t && t !== e && Math.hypot(t.x - e.x, t.y - e.y) < 6) want = Math.atan2(t.x - e.x, t.y - e.y);
      else if (e.kind === 'npc') want = 0;
    }
    if (want !== null) { let d = want - u.heading; d = Math.atan2(Math.sin(d), Math.cos(d)); u.heading += d * Math.min(1, dt * 10); }
    u.g.rotation.y = u.heading;
    if (v.horse) { const h = v.horse; h.g.position.set(e.x, 0, e.y); h.g.rotation.y = u.heading; this.playAnim(h, v.spd > 4 ? 'run' : v.spd > 0.25 ? 'walk' : 'idle', { speed: v.spd > 4 ? Math.min(1.5, v.spd / 7) : 1 }); h.mixer.update(dt); this.playAnim(u, 'idle'); u.mixer.update(dt); v.hp = e.hp; return; }
    if (dead) { if (!v.deadShown) { v.deadShown = true; if (v.hp > 0) { this.burst(e.x, e.y, 0.15, { dust: true, n: e.elite ? 26 : 14, color: 0x8a7a62, speed: 1.6, up: 0.25, grav: -0.5, life: 0.9, size: 0.5, grow: 0.9, spread: 0.4, drag: 3 }); if (e.boss || e.rare) this.burst(e.x, e.y, 1, { n: 40, color: e.rare ? 0xd58cff : 0xffd76a, bright: 4, speed: 3, up: 0.6, life: 1.1, size: 0.14 }); } this.playAnim(u, 'death', { once: true, fade: 0.1 }); u.lock = 99; } }
    else {
      if (v.deadShown) { v.deadShown = false; u.lock = 0; this.playAnim(u, 'idle', { fade: 0.01 }); }
      if (e.hp < v.hp - 0.5 && u.lock <= 0 && v.spd < 0.5 && now - v.hitT > 900) { v.hitT = now; const d = this.playAnim(u, 'hit', { once: true, fade: 0.06 }); u.lock = Math.min(0.5, d); }
      if (u.lock <= 0) {
        const fight = e.kind === 'player' && ((e.target && Sim.ent(e.target)?.kind === 'mob' && Sim.ent(e.target).state !== 'dead') || e.auto);
        if (e.kind === 'player' && e.casting && e.casting.k === 'spell' && u.C.a.atk) this.playAnim(u, 'atk', { speed: 0.7 });
        else if (e.kind === 'player' && e.charging) this.playAnim(u, 'crun', { speed: 1.7 });
        else if (v.spd > 2.3) this.playAnim(u, fight && u.C.a.crun ? 'crun' : (u.C.a.run ? 'run' : 'walk'), { speed: Math.min(1.4, Math.max(0.8, v.spd / 5)) });
        else if (v.spd > 0.25) this.playAnim(u, 'walk', { speed: Math.max(0.7, Math.min(1.5, v.spd / 1.6)) });
        else this.playAnim(u, fight && u.C.a.cidle ? 'cidle' : 'idle');
      }
    }
    v.hp = e.hp;
    if (onScreen) u.mixer.update(dt + (v.skipped || 0)), v.skipped = 0; else v.skipped = (v.skipped || 0) + dt;
  },

  updateTags(p, tgt, now) {
    for (const v of this.views.values()) {
      const e = v.e, el = v.tag; if (!el) continue;
      const h = v.way ? 2.6 : v.portal ? 2.4 : v.node ? 1.0 : v.L.h * (e.wb ? 1.7 : e.boss && !v.L.size ? 1.3 : e.champ || e.rare ? 1.15 : 1) + (e.kind === 'player' && v.horse ? 0.78 : 0); const [sx, sy, sz] = this.screen(e.x, e.y, h + 0.15);
      const far = Math.hypot(e.x - p.x, e.y - p.y) > 30;
      if (sz > 1 || far || e === p || (p.combatT>0 && (e.kind==='node'||e.kind==='waystone'||e.kind==='npc') && e!==tgt)) { el.style.display = 'none'; continue; }
      let name = '', mark = '', bar = null, color = '', show = true;
      if (e.kind === 'portal') { const D = ZONES[e.exit ? Sim.s.zoneId : e.dest], f = UI.dungeonFit(D, p.level); name = e.exit ? '🚪 Exit' : `🏰 ${D.name} · Lv ${D.levels}`; color = e.exit ? '#cfe6ff' : f.c; }
      else if (e.kind === 'ally') { name = e.name; color = '#9fd0ff'; bar = e.dead ? null : e.hp / e.hpMax; }
      else if (e.kind === 'npc') { name = NPCS[e.key].name; color = '#9cff9c'; mark = UI.npcMark(e.key) || ''; if (mark === '…') { mark = '?'; el.classList.add('wait'); } else el.classList.remove('wait'); el.classList.toggle('train', mark === '📖'); }
      else if (e.kind === 'node') { show = !(e.ready > Sim.s.t); mark = e.gather ? (e.icon || '✦') : '✦'; if (e.gather && show && Math.hypot(e.x - p.x, e.y - p.y) < 9) { name = e.name || ''; color = '#e8e0c0'; } }
      else if (e.kind === 'waystone') { const ok = (p.waystones || {})[e.key]; name = ok ? `🗿 ${WAYSTONES[e.key].name}` : '🗿 Waystone'; color = ok ? '#bfefff' : '#aab4bc'; }
      else if (e.kind === 'mob') {
        if (e.state === 'dead') { show = !!e.loot; mark = e.loot ? '✨' : ''; }
        else { const M = MOBS[e.type], t = e === tgt;
          if (t || e.elite || e.state === 'chase' || e.hp < e.hpMax) { bar = e.hp / e.hpMax; }
          if ((t || e.elite) && !(p.combatT>0 && t)) { name = (e.champ ? 'Champion ' : e.rare ? '★ ' : '') + Sim.mobName(e) + (e.wb ? ' (World Boss)' : e.boss ? ' (Boss)' : e.rare ? ' (Rare)' : e.elite && !e.champ ? ' (Elite)' : ''); color = e.champ && !t ? '#ffcf5a' : e.rare && !t ? '#d58cff' : this.conColor(e.level - p.level); }
          // The fixed target frame already shows this mob's health under the top controls.
          show = (bar !== null || !!name) && !(t && p.combatT>0 && sy<185); }
      }
      if (!show) { el.style.display = 'none'; continue; }
      el.style.display = ''; el.style.transform = `translate(${sx}px, ${sy}px) translate(-50%, -100%)`;
      const mk = el.firstChild, nm = mk.nextSibling, hb = nm.nextSibling;
      if (mk.textContent !== mark) mk.textContent = mark; mk.style.display = mark ? '' : 'none';
      if (nm.textContent !== name) nm.textContent = name; nm.style.color = color; nm.style.display = name ? '' : 'none';
      hb.style.display = bar === null ? 'none' : ''; if (bar !== null) { hb.firstChild.style.width = Math.max(0, bar * 100) + '%'; hb.classList.toggle('elite', !!e.elite); hb.classList.toggle('ally', e.kind === 'ally'); }
    }
  },

  // trees standing between the camera and the hero turn see-through
  clearGhosts() { for (const g of this.ghosts || []) if (g.mesh) this.scene.remove(g.mesh); this.ghosts = []; },
  fadeTrees(p) {
    // trees on the line from the camera to the hero turn see-through; trees right by the lens disappear entirely
    const want = new Map(), cx = this.camera.position.x - p.x, cz = this.camera.position.z - p.y, cl = Math.hypot(cx, cz) || 1, ux = cx / cl, uz = cz / cl;
    for (let yy = Math.floor(p.y) - 12; yy <= Math.floor(p.y) + 12; yy++) for (let xx = Math.floor(p.x) - 12; xx <= Math.floor(p.x) + 12; xx++) {
      const list = this.treeAt.get(xx + ',' + yy); if (!list) continue;
      for (const t of list) {
        const ax = t.x - p.x, az = t.y - p.y, along = ax * ux + az * uz, side = Math.abs(ax * uz - az * ux);
        const nearLens = Math.hypot(t.x - this.camera.position.x, t.y - this.camera.position.z) < 5;
        if (nearLens || (along > cl * 0.45 && side < 2.6)) want.set(t, 'gone'); else if (along > 0.2 && side < 1.7) want.set(t, 'ghost');
      }
    }
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const g of this.ghosts) if (want.get(g.t) !== g.mode) { if (!want.has(g.t)) { g.t.mesh.setMatrixAt(g.t.i, g.t.m); g.t.mesh.instanceMatrix.needsUpdate = true; g.t.hidden = false; } if (g.mesh) this.scene.remove(g.mesh); g.drop = true; }
    this.ghosts = this.ghosts.filter(g => !g.drop);
    const have = new Set(this.ghosts.map(g => g.t));
    for (const [t, mode] of want) {
      if (have.has(t)) continue;
      if (!t.hidden) { t.hidden = true; t.mesh.setMatrixAt(t.i, zero); t.mesh.instanceMatrix.needsUpdate = true; }
      let gm = null; if (mode === 'ghost') { gm = new THREE.Mesh(t.geo, this.ghostMat); gm.matrixAutoUpdate = false; gm.matrix.copy(t.m); this.scene.add(gm); }
      this.ghosts.push({ t, mesh: gm, mode });
    }
  },

  // what is under a screen point (tap to target, talk or loot)
  pick(sx, sy) {
    const s = Sim.s; let best = null, bd = 1e9;
    for (const e of s.ents) {
      if (e.kind === 'node' && e.ready > s.t) continue; if (Math.abs(e.x - s.player.x) > 40 || Math.abs(e.y - s.player.y) > 40) continue;
      const L = this.lookOf(e), h = e.kind === 'node' ? 0.8 : e.kind === 'mob' && e.state === 'dead' ? 0.5 : (L ? L.h : 1.8);
      const [fx, fy, fz] = this.screen(e.x, e.y, 0), [hx, hy] = this.screen(e.x, e.y, h); if (fz > 1) continue;
      const half = Math.max(30, Math.abs(fy - hy) * 0.5), top = Math.min(hy, fy) - 10, bot = Math.max(hy, fy) + 14;
      if (sx > fx - half && sx < fx + half && sy > top && sy < bot) { const d = Math.hypot(sx - fx, sy - (fy + hy) / 2); if (d < bd) { bd = d; best = e; } }
    }
    return best;
  },
  KIND_COL: { bolt: 0xff8a3a, fire: 0xff6a1a, frost: 0x8fd8ff, arcane: 0xd28cff, holy: 0xffe68a, shadow: 0x9a5cff, nature: 0x7dff8a, arrow: 0xffe7b0, heal: 0x7dff8a },
  impact(kind, x, y) { const c = this.KIND_COL[kind] || 0xffe7b0;
    if (kind === 'arrow') { this.burst(x, y, 0.9, { n: 6, color: 0xfff0d0, bright: 2.5, speed: 2, life: 0.25, size: 0.06 }); return; }
    this.burst(x, y, 1.0, { n: kind === 'fire' ? 18 : 14, color: c, bright: 4, speed: 2.6, up: 0.3, life: 0.5, size: 0.13 });
    if (kind === 'fire') this.burst(x, y, 0.9, { dust: true, n: 4, color: 0x3a3430, speed: 0.6, up: 1, grav: 0.8, life: 1, size: 0.4, grow: 0.8 });
    if (kind === 'frost') this.burst(x, y, 0.9, { n: 8, color: 0xe8f8ff, bright: 3, speed: 1.4, up: 0, grav: -4, life: 0.7, size: 0.08 }); },
  // effects driven by game events: hit sparks, crits, heals, level-ups, legendary drops, explosions
  fxEvent(ev) {
    const p = Sim.s.player; if (!p || !this.sparks) return;
    if (ev.t === 'float' && typeof ev.text === 'string') { const m = /^([-+]?)(\d+)(!?)$/.exec(ev.text); if (!m) return; const n = +m[2], crit = !!m[3] || ev.big, onMe = Math.hypot(ev.x - p.x, ev.y - p.y) < 0.4;
      if (m[1] === '+') { this.burst(ev.x, ev.y, 0.3, { n: 8, color: 0x7dff8a, bright: 3, speed: 0.6, up: 1, grav: 1.4, life: 0.9, size: 0.1, spread: 0.45 }); return; }
      if (m[1] === '-' || onMe) { this.burst(ev.x, ev.y, 1.0, { n: crit ? 10 : 5, color: 0xff4a3a, bright: 2.5, speed: 2, life: 0.35, size: 0.09 }); if (crit || n > p.hpMax * 0.12) this.addShake(crit ? 0.22 : 0.14); return; }
      const col = new THREE.Color(ev.color || '#ffffff').lerp(new THREE.Color(0xffd27a), 0.4); this.burst(ev.x, ev.y, 1.0, { n: crit ? 16 : 7, color: col, bright: crit ? 4 : 3, speed: crit ? 3.4 : 2.4, up: 0.35, life: crit ? 0.45 : 0.3, size: crit ? 0.12 : 0.08 });
      if (crit && Math.hypot(ev.x - p.x, ev.y - p.y) < 6) this.addShake(0.07); return; }
    if (ev.t === 'swing') { const e = Sim.ent(ev.who); if (!e) return; if ((e.kind === 'player' && e.cls === 'warrior') || (e.kind === 'ally' && (e.kit === 'guardian' || e.kit === 'rogue'))) this.slash(e, e.kind === 'player' ? 0xffe2a8 : 0xcfe0ff);
      else if (e.kind === 'mob' && (e.boss || e.wb)) this.slash(e, 0xff8a6a, true); return; }
    if (ev.t === 'aoe') { const near = Math.hypot(ev.x - p.x, ev.y - p.y) < (ev.r || 2) + 1.5;
      this.burst(ev.x, ev.y, 0.15, { dust: true, n: ev.boom ? 18 : 10, color: 0x8a7a62, speed: 2.2 * Math.min(2, (ev.r || 2) / 2), up: 0.1, grav: -0.3, life: 0.8, size: 0.45, grow: 0.8, spread: (ev.r || 2) * 0.5, drag: 2.5 });
      if (ev.boom) { this.burst(ev.x, ev.y, 0.3, { n: 30, color: 0xff6a2a, bright: 4, speed: 4, up: 0.55, life: 0.6, size: 0.16, spread: (ev.r || 2) * 0.6 }); if (near) this.addShake(0.3); }
      else this.burst(ev.x, ev.y, 0.4, { n: 16, color: 0xcfe2ff, bright: 3, speed: 3, up: 0.2, life: 0.4, size: 0.1, spread: (ev.r || 2) * 0.4 }); return; }
    if (ev.t === 'level') { this.beam(p.x, p.y, 0xffd76a, 6, 0.5, 0.42, 1800); this.burst(p.x, p.y, 0.2, { n: 90, color: 0xffd76a, bright: 4, speed: 2.4, up: 0.9, grav: 0.6, life: 1.6, size: 0.13, spread: 0.6 }); this.addShake(0.12); return; }
    if (ev.t === 'msg' && ev.kind === 'loot5') { this.beam(p.x, p.y, 0xff8a1a, 8, 0.6, 0.38, 2400); this.burst(p.x, p.y, 0.3, { n: 70, color: 0xffa040, bright: 4.5, speed: 2.8, up: 0.8, life: 1.4, size: 0.13 }); return; }
    if (ev.t === 'msg' && ev.kind === 'loot4') { this.beam(p.x, p.y, 0xb24dff, 5, 0.45, 0.32, 1500); this.burst(p.x, p.y, 0.3, { n: 30, color: 0xc88cff, bright: 4, speed: 2, up: 0.8, life: 1.1, size: 0.11 }); return; }
    if (ev.t === 'cast' && ev.k === 'heal') { const b = Sim.ent(ev.at); if (b) { this.burst(b.x, b.y, 0.2, { n: 16, color: 0x9dffb0, bright: 3.5, speed: 0.8, up: 1, grav: 1.8, life: 1.0, size: 0.11, spread: 0.5 }); this.beam(b.x, b.y, 0x7dff8a, 2.4, 0.35, 0.35, 700); } }
  },
  onEvent(ev, now) {
    if (ev.t === 'float') {
      const el = document.createElement('div'); el.className = 'fl3d' + (ev.big ? ' big' : ''); el.textContent = ev.text; el.style.color = ev.color; this.layer.appendChild(el);
      const near = [...this.views.values()].find(v => v.u && Math.hypot(v.e.x - ev.x, v.e.y - ev.y) < 0.6);
      this.floats.push({ el, x: ev.x, y: ev.y, h: (near ? near.L.h : 1.8) + 0.3, dx: (Math.random() - 0.5) * 30, t0: now });
    }
    this.fxEvent(ev);
    if (ev.t === 'swing') { const v = this.views.get(ev.who); if (v && v.u && v.u.C.a.atk) { const d = this.playAnim(v.u, 'atk', { once: true, fade: 0.06, speed: 1.25, idx: v.u.atkN++ }); v.u.lock = Math.min(0.75, d * 0.85); } }
    if (ev.t === 'cast') { const a = Sim.ent(ev.who), b = Sim.ent(ev.at); if (a && b) {
      const heal = ev.k === 'heal', COL = { bolt: 0xff8a3a, fire: 0xff7a2a, frost: 0x8fd8ff, arcane: 0xd28cff, holy: 0xffe68a, shadow: 0x9a5cff, nature: 0x7dff8a, arrow: 0xffe7b0 };
      const m = new THREE.Mesh(heal ? this.aoeGeo : new THREE.SphereGeometry(ev.k === 'arrow' ? 0.06 : 0.1, 8, 6), new THREE.MeshBasicMaterial({ color: heal ? 0x7dff8a : COL[ev.k] || 0xffe7b0, transparent: true, depthWrite: false }));
      if (!heal) m.material.color.multiplyScalar(2.2); this.scene.add(m); this.fx.push({ m, r: heal ? 0.9 : 1, t0: now, dur: heal ? 600 : 260, from: heal ? null : [a.x, a.y], to: b, heal, kind: ev.k }); } }
    if (ev.t === 'loot') { const v = this.views.get(Sim.s.player.id); if (v && v.spd < 0.3) { const d = this.playAnim(v.u, 'loot', { once: true, fade: 0.1, speed: 1.6 }); v.u.lock = Math.min(0.7, d); } }
    if (ev.t === 'aoe') { const m = new THREE.Mesh(this.aoeGeo, new THREE.MeshBasicMaterial({ color: 0xbfdcff, transparent: true, depthWrite: false })); m.position.set(ev.x, 0.1, ev.y); this.scene.add(m); this.fx.push({ m, r: ev.r, t0: now, dur: 500 }); }
  },
};
window.R2 = R3;

installAtmos(R3);
