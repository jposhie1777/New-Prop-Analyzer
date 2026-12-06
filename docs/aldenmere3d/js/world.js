'use strict';
// ===== The zone: terrain, obstacles and scenery. Pure data, no drawing. Units are tiles. =====
const OB = { NONE: 0, TREE: 1, MOUNTAIN: 2, WATER: 3, ROCK: 4, BUILDING: 5 };

function rngSeed(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function valueNoise(rng, w, h, cell) {
  const gw = Math.ceil(w / cell) + 2, gh = Math.ceil(h / cell) + 2, g = new Float32Array(gw * gh).map(() => rng());
  const sm = t => t * t * (3 - 2 * t);
  return (x, y) => { const gx = x / cell, gy = y / cell, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = sm(gx - x0), fy = sm(gy - y0);
    const a = g[y0 * gw + x0], b = g[y0 * gw + x0 + 1], c = g[(y0 + 1) * gw + x0], d = g[(y0 + 1) * gw + x0 + 1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; };
}

const Zone = {
  build(id = 'thornvale') {
    const z = ZONES[id] && ZONES[id].dungeon ? this.buildDungeon(id) : ZONES[id] && ZONES[id].gen ? this.buildWild(id) : id === 'emberreach' ? this.buildEmberreach() : this.buildThornvale();
    // clear trees and rocks around any dungeon entrance in this zone
    for (const d of DUNGEONS) { const D = ZONES[d]; if (D.parent !== id) continue; const [ex, ey] = D.entrance;
      for (let y = Math.floor(ey - 3); y <= ey + 3; y++) for (let x = Math.floor(ex - 3); x <= ex + 3; x++) { const i = y * z.W + x; if (x >= 0 && y >= 0 && x < z.W && y < z.H && (z.obs[i] === OB.TREE || z.obs[i] === OB.ROCK || z.obs[i] === OB.BUILDING) && Math.hypot(x + 0.5 - ex, y + 0.5 - ey) < 3) z.obs[i] = 0; } }
    return z;
  },
  // ===== a dungeon: rooms joined by tunnels, cut out of solid rock =====
  buildDungeon(id) {
    const D = ZONES[id], W = D.size || 64, H = D.size || 64, N = W * H, rng = rngSeed(id.length * 977 + id.charCodeAt(0));
    const terr = new Array(N).fill('grass'), obs = new Uint8Array(N).fill(OB.MOUNTAIN), road = new Uint8Array(N), props = [], decos = [];
    const at = (x, y) => y * W + x, inb = (x, y) => x > 1 && y > 1 && x < W - 2 && y < H - 2, nz = valueNoise(rng, W, H, 4);
    const rooms = Object.keys(AREAS).filter(k => AREAS[k].zone === id).map(k => AREAS[k]);
    for (const r of rooms) for (let y = Math.max(0, Math.floor(r.y - r.r - 3)); y < Math.min(H, r.y + r.r + 3); y++) for (let x = Math.max(0, Math.floor(r.x - r.r - 3)); x < Math.min(W, r.x + r.r + 3); x++) if (inb(x, y) && Math.hypot(x + 0.5 - r.x, y + 0.5 - r.y) < r.r + (nz(x, y) - 0.5) * 2.4) obs[at(x, y)] = 0;
    for (const [a, b] of D.links) { const A = AREAS[a], B = AREAS[b], n = Math.ceil(Math.hypot(B.x - A.x, B.y - A.y) * 2);
      for (let s = 0; s <= n; s++) { const t = s / n, cx = A.x + (B.x - A.x) * t + Math.sin(t * 6 + a.length) * 1.2, cy = A.y + (B.y - A.y) * t;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const x = Math.floor(cx + dx), y = Math.floor(cy + dy); if (inb(x, y) && Math.hypot(dx, dy) < 2.1) { obs[at(x, y)] = 0; road[at(x, y)] = 1; } } } }
    for (let i = 0; i < N; i++) if (!obs[i] && nz(i % W, (i / W) | 0) > 0.66) terr[i] = 'dirt';
    const deco = (m3, x, y, s = 1, rot = 0) => decos.push({ m3, x, y, s, rot });
    // torches around every room, themed clutter inside
    const theme = { hideout: ['props', 'crate', 'campfire', 'tent'], silkweb: ['web', 'cocoon', 'web', 'cocoon'], stronghold: ['tent_red', 'campfire', 'crate', 'palisade'], sanctum: ['crystal_cluster', 'ruin_pillar', 'crystal_cluster', 'ruin_pillar'] }[id] || D.theme || ['crate', 'ruin_pillar', 'crate', 'ruin_pillar'];
    for (const r of rooms) {
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.6 + rng() * 0.5; let x = r.x + Math.cos(a) * (r.r - 1.2), y = r.y + Math.sin(a) * (r.r - 1.2); if (!obs[at(Math.floor(x), Math.floor(y))]) deco('torch', x, y, 0.6, rng() * 6); }
      for (let k = 0; k < 3; k++) { const a = rng() * 6.28, d = r.r * (0.45 + rng() * 0.35), x = r.x + Math.cos(a) * d, y = r.y + Math.sin(a) * d; const m = theme[k + (r.boss ? 1 : 0)];
        if (!obs[at(Math.floor(x), Math.floor(y))]) deco(m, x, y, m === 'tent' || m === 'tent_red' ? 0.55 : m === 'palisade' ? 0.4 : 0.6, rng() * 6.28); }
    }
    return { id, W, H, terr, obs, road, props, decos, rng };
  },
  buildThornvale() {
    const W = 130, H = 110, N = W * H, rng = rngSeed(4242);
    const terr = new Array(N).fill('grass'), obs = new Uint8Array(N), road = new Uint8Array(N), props = [];
    const at = (x, y) => y * W + x, inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
    const nzM = valueNoise(rng, W, H, 7), nzF = valueNoise(rng, W, H, 6), nzF2 = valueNoise(rng, W, H, 3), nzT = valueNoise(rng, W, H, 9);
    const inArea = (a, x, y, pad = 0) => Math.hypot(x - a.x, y - a.y) < a.r + pad;
    // terrain mood per area
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = at(x, y);
      if (inArea(AREAS.silk, x, y, 6)) terr[i] = nzT(x, y) > 0.45 ? 'dead' : 'dirt';
      else if (inArea(AREAS.camp, x, y, 2)) terr[i] = 'dirt';
      else if (inArea(AREAS.tower, x, y, 3)) terr[i] = 'dirt';
      else if (nzT(x, y) > 0.72) terr[i] = 'dirt';
    }
    // lake
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = AREAS.lake; const d = Math.hypot((x - a.x) / 1.3, y - a.y) + (nzF2(x, y) - 0.5) * 3; if (d < a.r - 2) obs[at(x, y)] = OB.WATER; }
    // mountain ring around the valley
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const e = Math.min(x, y, W - 1 - x, H - 1 - y) - nzM(x, y) * 5;
      if (e < 3) obs[at(x, y)] = OB.MOUNTAIN;
    }
    // roads: town to the mill, the camp, the Silkwood, the Thornwood and the tower
    const T = AREAS.town;
    const lay = pts => { for (let k = 0; k < pts.length - 1; k++) { const [x0, y0] = pts[k], [x1, y1] = pts[k + 1]; const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
      for (let s = 0; s <= n; s++) { const x = x0 + (x1 - x0) * s / n, y = y0 + (y1 - y0) * s / n; for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const xx = Math.round(x) + dx - 1, yy = Math.round(y) + dy - 1; if (inb(xx, yy)) { road[at(xx, yy)] = 1; if (obs[at(xx, yy)] !== OB.MOUNTAIN) obs[at(xx, yy)] = 0; } } } } };
    lay([[T.x, T.y - 4], [72, 72], [84, 64], [AREAS.mill.x, AREAS.mill.y]]);
    lay([[AREAS.mill.x, AREAS.mill.y], [100, 56], [AREAS.camp.x - 6, AREAS.camp.y + 1]]);
    lay([[T.x - 2, T.y - 6], [60, 60], [62, 40], [AREAS.silk.x, AREAS.silk.y + 8]]);
    lay([[T.x - 8, T.y - 2], [44, 72], [AREAS.thorn.x + 6, AREAS.thorn.y + 4]]);
    lay([[60, 40], [40, 34], [AREAS.tower.x + 2, AREAS.tower.y + 3]]);
    lay([[AREAS.mill.x, AREAS.mill.y], [94, 72], [AREAS.fields.x, AREAS.fields.y]]);
    // forests: thick in the Silkwood and Thornwood, scattered elsewhere; kept off roads, the village and creature clearings
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = at(x, y); if (obs[i] || road[i]) continue;
      if (inArea(T, x, y, 2) || inArea(AREAS.mill, x, y, -2) || inArea(AREAS.camp, x, y, -3) || inArea(AREAS.tower, x, y)) continue;
      const deep = inArea(AREAS.silk, x, y, 8) || inArea(AREAS.thorn, x, y, 6);
      const clearing = Object.values(AREAS).some(a => zoneOf(a) === 'thornvale' && a.spawns && inArea(a, x, y, -a.r * 0.45));
      const f = nzF(x, y) * 0.7 + nzF2(x, y) * 0.3;
      const lane = Math.abs(nzT(x, y) - 0.5) < 0.05 || Math.abs(nzF2(x, y) - 0.45) < 0.03;
      if (!clearing && !lane && f > (deep ? 0.5 : 0.71)) obs[i] = OB.TREE;
      else if (rng() < 0.012) obs[i] = OB.ROCK;
    }
    // buildings and scenery. Each has a 2D sprite (k) and a 3D model (m3, scale s, turn rot);
    // fw x fd is the footprint in tiles, north of (x, y), which blocks movement.
    const decos = [];
    const prop = (k, x, y, h, m3, s, fw, fd, rot = 0) => {
      props.push({ k, x, y, h, m3, s, fw, fd, rot });
      for (let ty = Math.floor(y - fd); ty <= Math.ceil(y); ty++) for (let tx = Math.floor(x - fw / 2); tx <= Math.ceil(x + fw / 2); tx++) {
        if (!inb(tx, ty)) continue; const cx = tx + 0.5, cy = ty + 0.5;
        if (cx > x - fw / 2 && cx < x + fw / 2 && cy > y - fd && cy < y) { obs[at(tx, ty)] = OB.BUILDING; road[at(tx, ty)] = 0; }
      }
    };
    const deco = (m3, x, y, s = 1, rot = 0) => decos.push({ m3, x, y, s, rot });
    prop('decals/bld_dawn2.webp', 56, 85, 4.2, 'house_inn', 0.62, 4.4, 3.2);
    prop('decals/bld_dawn4.webp', 65, 81, 4.2, 'house_green', 0.55, 3.2, 2.5);
    prop('decals/bld_dawn1.webp', 70, 82, 3.6, 'house_blue', 0.5, 3.2, 2.4);
    prop('decals/bld_dawn3.webp', 73.5, 88, 3.8, 'house_inn', 0.55, 4.0, 2.9);
    prop('decals/bld_dawn1.webp', 58, 93, 3.4, 'house_blue', 0.55, 3.5, 2.6);
    prop('decals/town_dawn2.webp', 74, 73, 5.2, 'mage_tower', 0.6, 2.5, 2.5);
    prop('decals/well.webp', 62, 87.6, 1.7, 'well', 0.6, 1.45, 1.2);
    prop('decals/stable.webp', 52, 80, 3, 'stable', 0.6, 3.1, 2.0);
    prop('decals/mine_wood.webp', 95, 58, 4.4, 'windmill', 0.65, 3, 3);
    prop('decals/bld_dawn1.webp', 88, 57, 3.4, 'house_green', 0.55, 3.2, 2.5);
    [[108, 47, 0.4], [116, 54, -0.3], [110, 57, 0.15], [118, 46, -0.5]].forEach(([x, y, r], i) => prop('decals/refugees.webp', x, y, 3.2, i % 2 ? 'tent_red' : 'tent', 0.65, 2.4, 2.4, r));
    prop('decals/tower.webp', 21, 19, 6.5, 'mage_tower', 0.75, 3.2, 3.2);
    prop('decals/oak.webp', 61.5, 78.5, 4, 'oak_big', 0.8, 1, 1);
    // small 3D-only dressing; nothing here blocks movement
    deco('plaza', 62, 87, 0.62); deco('campfire', 112, 51, 0.7); deco('props', 61, 91.2, 0.6, 0.3); deco('cart', 49.5, 82.5, 0.6, 1.2); deco('horse', 53.2, 81.6, 1, -0.4);
    deco('lamp', 60.2, 89.6, 0.62, 2.2); deco('lamp', 66.6, 84.2, 0.62, -0.6); deco('lamp', 69.5, 78.5, 0.62, 0.9); deco('lamp', 59.6, 79.6, 0.62, 2.6);
    deco('props', 91.5, 55.6, 0.55, -0.4); deco('cart', 97.5, 61.2, 0.6, 0.5); deco('crate', 70.8, 89.6, 0.6, 0.3); deco('crate', 106.5, 50.5, 0.6, 0.8);
    deco('fence', 92, 75.5, 0.75, 0); deco('fence', 98, 75.8, 0.75, 0.05); deco('fence', 102.8, 78, 0.75, 1.1);
    const solid = new Set();
    for (let i = 0; i < N; i++) if (obs[i]) solid.add(i);
    return { id: 'thornvale', W, H, terr, obs, road, props, decos, rng };
  },
  // ===== Emberreach: a scorched frontier, levels 10-20 =====
  buildEmberreach() {
    const W = 130, H = 110, N = W * H, rng = rngSeed(777);
    const terr = new Array(N).fill('grass'), obs = new Uint8Array(N), road = new Uint8Array(N), props = [], decos = [];
    const at = (x, y) => y * W + x, inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
    const nzM = valueNoise(rng, W, H, 7), nzF = valueNoise(rng, W, H, 6), nzF2 = valueNoise(rng, W, H, 3), nzT = valueNoise(rng, W, H, 9);
    const A = k => AREAS[k], inArea = (a, x, y, pad = 0) => Math.hypot(x - a.x, y - a.y) < a.r + pad;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = at(x, y), n = nzT(x, y);
      if (inArea(A('rift'), x, y, 4)) terr[i] = n > 0.35 ? 'rift' : 'ash';
      else if (inArea(A('peak'), x, y, 8) || inArea(A('warcamp'), x, y, 1)) terr[i] = n > 0.5 ? 'ash' : 'dirt';
      else if (inArea(A('hollowmere'), x, y, 4)) terr[i] = n > 0.45 ? 'dead' : 'dirt';
      else if (inArea(A('ashfields'), x, y, 3)) terr[i] = n > 0.55 ? 'ash' : n > 0.4 ? 'dirt' : 'grass';
      else if (n > 0.68) terr[i] = 'dirt'; else if (n < 0.16) terr[i] = 'dead';
    }
    // Sootmere and the boggy pools of Fungal Hollow
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const a = A('sootmere'), d = Math.hypot((x - a.x) / 1.25, y - a.y) + (nzF2(x, y) - 0.5) * 3; if (d < a.r) obs[at(x, y)] = OB.WATER;
      const f = A('fungal'); if (Math.hypot(x - (f.x - 7), y - (f.y + 7)) < 3.2 + (nzF2(x, y) - 0.5) * 2) obs[at(x, y)] = OB.WATER;
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const e = Math.min(x, y, W - 1 - x, H - 1 - y) - nzM(x, y) * 5; if (e < 3) obs[at(x, y)] = OB.MOUNTAIN; }
    const lay = pts => { for (let k = 0; k < pts.length - 1; k++) { const [x0, y0] = pts[k], [x1, y1] = pts[k + 1]; const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
      for (let s = 0; s <= n; s++) { const x = x0 + (x1 - x0) * s / n, y = y0 + (y1 - y0) * s / n; for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const xx = Math.round(x) + dx - 1, yy = Math.round(y) + dy - 1; if (inb(xx, yy)) { road[at(xx, yy)] = 1; if (obs[at(xx, yy)] !== OB.MOUNTAIN) obs[at(xx, yy)] = 0; } } } } };
    lay([[30, 86], [44, 84], [52, 80], [66, 79], [80, 81], [92, 82]]);           // fort to the Ashfields and the warcamp
    lay([[30, 84], [30, 70], [33, 56], [34, 46]]);                                 // fort north to Hollowmere
    lay([[66, 79], [66, 66], [70, 54], [74, 46]]);                                 // Ashfields north to Fungal Hollow
    lay([[40, 40], [54, 42], [66, 44]]);                                           // Hollowmere to the Hollow
    lay([[80, 42], [92, 38], [100, 35]]);                                          // the Hollow to the Rift
    lay([[104, 30], [108, 22], [110, 15]]);                                        // up Cinder Peak
    // woods: dead groves around the ruins, mushroom woods around the Hollow, little else on the burnt plains
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = at(x, y); if (obs[i] || road[i]) continue;
      if (inArea(A('fort'), x, y, 2) || inArea(A('warcamp'), x, y, -1) || inArea(A('peak'), x, y, 1)) continue;
      const clearing = Object.values(AREAS).some(a => zoneOf(a) === 'emberreach' && a.spawns && inArea(a, x, y, -a.r * 0.45));
      const deep = inArea(A('hollowmere'), x, y, 8) || inArea(A('fungal'), x, y, 7) || (x < 18 && y < 70) || (y > 92 && x > 50 && x < 80);
      const f = nzF(x, y) * 0.7 + nzF2(x, y) * 0.3;
      const lane = Math.abs(nzT(x, y) - 0.5) < 0.05 || Math.abs(nzF2(x, y) - 0.45) < 0.03;
      if (!clearing && !lane && f > (deep ? 0.55 : 0.76)) obs[i] = OB.TREE; else if (rng() < (terr[i] === 'ash' ? 0.03 : 0.014)) obs[i] = OB.ROCK;
    }
    const block = (x0, y0, x1, y1) => { for (let ty = Math.floor(y0); ty <= Math.ceil(y1); ty++) for (let tx = Math.floor(x0); tx <= Math.ceil(x1); tx++) { if (!inb(tx, ty)) continue; const cx = tx + 0.5, cy = ty + 0.5; if (cx > x0 && cx < x1 && cy > y0 && cy < y1) { obs[at(tx, ty)] = OB.BUILDING; road[at(tx, ty)] = 0; } } };
    const prop = (k, x, y, h, m3, s, fw, fd, rot = 0) => { props.push({ k, x, y, h, m3, s, fw, fd, rot }); block(x - fw / 2, y - fd, x + fw / 2, y); };
    const deco = (m3, x, y, s = 1, rot = 0) => decos.push({ m3, x, y, s, rot });
    // a wooden wall along a line, solid except where it is left open
    const wall = (x0, y0, x1, y1) => { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(L / 3.6)), a = Math.atan2(y1 - y0, x1 - x0);
      for (let k = 0; k < n; k++) { const cx = x0 + (x1 - x0) * (k + 0.5) / n, cy = y0 + (y1 - y0) * (k + 0.5) / n; deco('palisade', cx, cy, 0.6 * (L / n) / 3.6, -a); }
      const m = Math.ceil(L * 2); for (let s = 0; s <= m; s++) { const x = x0 + (x1 - x0) * s / m, y = y0 + (y1 - y0) * s / m, xi = Math.floor(x), yi = Math.floor(y); if (inb(xi, yi)) { obs[at(xi, yi)] = OB.BUILDING; road[at(xi, yi)] = 0; } } };
    // ---- Fort Dawnwatch: a ring of palisade with gates east and north
    const F = A('fort'), R = 11.5, ring = []; for (let k = 0; k <= 16; k++) ring.push([F.x + Math.cos(k / 16 * Math.PI * 2) * R, F.y + Math.sin(k / 16 * Math.PI * 2) * R * 0.85]);
    for (let k = 0; k < 16; k++) { if (k === 0 || k === 15 || k === 11 || k === 12) continue; wall(ring[k][0], ring[k][1], ring[k + 1][0], ring[k + 1][1]); }
    prop('decals/bld_iron2.webp', 24.5, 81, 4.2, 'house_inn', 0.62, 4.4, 3.2);
    prop('decals/bld_iron1.webp', 27, 92, 3.6, 'house_green', 0.55, 3.2, 2.5);
    prop('decals/bld_iron3.webp', 35, 92.4, 3.6, 'house_blue', 0.5, 3.2, 2.4);
    prop('decals/tower.webp', 37, 76, 6, 'mage_tower', 0.6, 2.5, 2.5);
    prop('decals/stable.webp', 21, 84, 3, 'stable', 0.6, 3.1, 2.0);
    prop('decals/refugees.webp', 40.5, 89.5, 3, 'tent', 0.6, 2.2, 2.2, 0.3); prop('decals/refugees.webp', 22.5, 77.5, 3, 'tent', 0.6, 2.2, 2.2, -0.2);
    deco('campfire', 30.5, 85, 0.7); deco('props', 27.4, 88.6, 0.6, 0.4); deco('lamp', 33.2, 83.2, 0.62, 2.4); deco('lamp', 27.5, 79.6, 0.62, 0.8); deco('cart', 18.6, 87.6, 0.6, 1.1); deco('horse', 22.4, 85.6, 1, 0.5);
    // ---- Skarn Warcamp: red tents around a fire, a broken palisade
    const C = A('warcamp');
    [[-6, -3, 0.5, 1], [-1, -7, -0.2, 0], [5, -5, 0.3, 1], [-7, 4, -0.5, 0], [6, 5, 0.1, 1], [1, 7, 0.6, 1]].forEach(([dx, dy, r, red]) => prop('decals/refugees.webp', C.x + dx, C.y + dy, 3, red ? 'tent_red' : 'tent', 0.65, 2.4, 2.4, r));
    deco('campfire', C.x, C.y, 0.9); deco('campfire', C.x + 7, C.y - 1, 0.6); deco('crate', C.x - 3, C.y + 2, 0.6, 0.5); deco('props', C.x + 2.5, C.y - 2.5, 0.55, 1.2);
    wall(C.x - 12, C.y - 8, C.x - 6, C.y - 12); wall(C.x + 4, C.y - 12, C.x + 11, C.y - 8); wall(C.x + 11, C.y + 6, C.x + 6, C.y + 11);
    // ---- Hollowmere Ruins: broken walls and pillars
    const Hm = A('hollowmere');
    [[-6, -4, 0.2], [5, -6, -0.4], [-8, 5, 1.2], [7, 4, 0.9], [0, -9, 0.1], [-2, 8, -0.2]].forEach(([dx, dy, r]) => prop('decals/rock2.webp', Hm.x + dx, Hm.y + dy, 2.4, 'ruin_wall', 0.6, 3.0, 1.0, r));
    [[-3, -1], [3, -2], [-4, 3], [4, 2], [0, 4], [-1, -5], [8, -1], [-8, 0]].forEach(([dx, dy], i) => prop('decals/rock1.webp', Hm.x + dx, Hm.y + dy, 2.2, 'ruin_pillar', 0.6, 0.9, 0.9, i));
    // ---- Fungal Hollow: giant mushrooms
    const Fg = A('fungal');
    [[-6, -3], [5, -6], [-3, 6], [7, 4], [0, -9], [-9, 2], [9, -2], [3, 8]].forEach(([dx, dy], i) => prop('decals/tree_waste1.webp', Fg.x + dx, Fg.y + dy, 3, 'giant_mushroom', 0.55 + (i % 3) * 0.12, 1.6, 1.4, i * 0.8));
    // ---- The Ashen Rift: glowing crystals
    const Rf = A('rift');
    [[-7, -4], [6, -6], [-4, 6], [8, 3], [0, -9], [-10, 1], [10, -3], [2, 9], [-2, 0]].forEach(([dx, dy], i) => prop('decals/mine_crystal.webp', Rf.x + dx, Rf.y + dy, 2.4, 'crystal_cluster', 0.55 + (i % 3) * 0.15, 1.2, 1.0, i));
    // ---- Cinder Peak and the plains
    const Pk = A('peak'); [[-4, 2], [4, 3], [-2, -3], [5, -2]].forEach(([dx, dy], i) => deco('rock_big', Pk.x + dx, Pk.y + dy, 1.4 + i * 0.2, i));
    deco('cart', 58, 74, 0.6, 2.2); deco('rock_big', 52, 84, 1.2, 1); deco('rock_big', 71, 86, 1, 2); deco('fence', 46, 88, 0.75, 0.3);
    return { id: 'emberreach', W, H, terr, obs, road, props, decos, rng };
  },
  // ===== the high zones (Frostspire, Mirewood, the Dreadlands): generated from the zone's `gen` description =====
  buildWild(id) {
    const G = ZONES[id].gen, W = 130, H = 110, N = W * H, rng = rngSeed(G.seed);
    const terr = new Array(N).fill('grass'), obs = new Uint8Array(N), road = new Uint8Array(N), props = [], decos = [];
    const at = (x, y) => y * W + x, inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
    const nzM = valueNoise(rng, W, H, 7), nzF = valueNoise(rng, W, H, 6), nzF2 = valueNoise(rng, W, H, 3), nzT = valueNoise(rng, W, H, 9);
    const A = k => AREAS[k], inArea = (a, x, y, pad = 0) => Math.hypot(x - a.x, y - a.y) < a.r + pad, T = A(ZONES[id].town);
    const mine = Object.values(AREAS).filter(a => a.zone === id);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = at(x, y), n = nzT(x, y); let set = false;
      for (const [k, pad, hi, lo] of G.ground) if (inArea(A(k), x, y, pad)) { terr[i] = n > 0.45 ? hi : lo; set = true; break; }
      if (!set) { if (n > 0.68) terr[i] = 'dirt'; else if (n < 0.16) terr[i] = 'dead'; } }
    for (const L of G.lakes || []) { const a = Array.isArray(L) ? A(L[0]) : L, sx = Array.isArray(L) ? L[1] : 1;
      for (let y = Math.max(0, Math.floor(a.y - a.r - 4)); y < Math.min(H, a.y + a.r + 4); y++) for (let x = Math.max(0, Math.floor(a.x - a.r * sx - 4)); x < Math.min(W, a.x + a.r * sx + 4); x++)
        if (Math.hypot((x - a.x) / sx, y - a.y) + (nzF2(x, y) - 0.5) * 3 < a.r) obs[at(x, y)] = OB.WATER; }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const e = Math.min(x, y, W - 1 - x, H - 1 - y) - nzM(x, y) * 5; if (e < 3) obs[at(x, y)] = OB.MOUNTAIN; }
    const lay = pts => { for (let k = 0; k < pts.length - 1; k++) { const [x0, y0] = pts[k], [x1, y1] = pts[k + 1]; const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
      for (let s = 0; s <= n; s++) { const x = x0 + (x1 - x0) * s / n, y = y0 + (y1 - y0) * s / n; for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const xx = Math.round(x) + dx - 1, yy = Math.round(y) + dy - 1; if (inb(xx, yy)) { road[at(xx, yy)] = 1; if (obs[at(xx, yy)] !== OB.MOUNTAIN) obs[at(xx, yy)] = 0; } } } } };
    for (const r of G.roads) lay(r);
    // woods: thick in the deep areas, scattered elsewhere; none in towns, clearings, bare ground or at dungeon doors
    const doors = DUNGEONS.filter(d => ZONES[d].parent === id).map(d => ZONES[d].entrance);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = at(x, y); if (obs[i] || road[i]) continue;
      if (inArea(T, x, y, 2) || (G.bare || []).some(k => inArea(A(k), x, y, -1)) || doors.some(([ex, ey]) => Math.hypot(x - ex, y - ey) < 5)) { if (rng() < 0.012) obs[i] = OB.ROCK; continue; }
      const clearing = mine.some(a => a.spawns && inArea(a, x, y, -a.r * 0.45));
      const deep = (G.deep || []).some(([k, pad]) => inArea(A(k), x, y, pad));
      const f = nzF(x, y) * 0.7 + nzF2(x, y) * 0.3;
      // winding trails along the noise contours keep every wood passable
      const lane = Math.abs(nzT(x, y) - 0.5) < 0.06 || Math.abs(nzF2(x, y) - 0.45) < 0.035;
      if (!clearing && !lane && f > (deep ? G.dense : G.open)) obs[i] = OB.TREE; else if (rng() < 0.012) obs[i] = OB.ROCK;
    }
    const block = (x0, y0, x1, y1) => { for (let ty = Math.floor(y0); ty <= Math.ceil(y1); ty++) for (let tx = Math.floor(x0); tx <= Math.ceil(x1); tx++) { if (!inb(tx, ty)) continue; const cx = tx + 0.5, cy = ty + 0.5; if (cx > x0 && cx < x1 && cy > y0 && cy < y1) { obs[at(tx, ty)] = OB.BUILDING; road[at(tx, ty)] = 0; } } };
    const prop = (k, x, y, h, m3, s, fw, fd, rot = 0) => { props.push({ k, x, y, h, m3, s, fw, fd, rot }); block(x - fw / 2, y - fd, x + fw / 2, y); };
    const deco = (m3, x, y, s = 1, rot = 0) => decos.push({ m3, x, y, s, rot });
    const wall = (x0, y0, x1, y1) => { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(L / 3.6)), a = Math.atan2(y1 - y0, x1 - x0);
      for (let k = 0; k < n; k++) { const cx = x0 + (x1 - x0) * (k + 0.5) / n, cy = y0 + (y1 - y0) * (k + 0.5) / n; deco('palisade', cx, cy, 0.6 * (L / n) / 3.6, -a); }
      const m = Math.ceil(L * 2); for (let s = 0; s <= m; s++) { const x = x0 + (x1 - x0) * s / m, y = y0 + (y1 - y0) * s / m, xi = Math.floor(x), yi = Math.floor(y); if (inb(xi, yi)) { obs[at(xi, yi)] = OB.BUILDING; road[at(xi, yi)] = 0; } } };
    // ---- the town: a palisade ring with gates, houses, an inn, a tower and a stable (mirrored when the town sits on the east side)
    const R = 11.5, ring = [], mx = T.x > W / 2 ? -1 : 1, st = G.style || 'iron';
    for (let k = 0; k <= 16; k++) ring.push([T.x + Math.cos(k / 16 * Math.PI * 2) * R, T.y + Math.sin(k / 16 * Math.PI * 2) * R * 0.85]);
    const angDiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    for (let k = 0; k < 16; k++) { const mid = (k + 0.5) / 16 * Math.PI * 2; if (G.gates.some(g => angDiff(mid, g) < 0.3)) continue; wall(ring[k][0], ring[k][1], ring[k + 1][0], ring[k + 1][1]); }
    const B = (dx, dy) => [T.x + dx * mx, T.y + dy], bld = n => `decals/bld_${st}${n}.webp`;
    prop(bld(2), ...B(-5.5, -5), 4.2, 'house_inn', 0.62, 4.4, 3.2, mx < 0 ? Math.PI : 0);
    prop(bld(1), ...B(-3, 6), 3.6, 'house_green', 0.55, 3.2, 2.5); prop(bld(3), ...B(5, 6.4), 3.6, 'house_blue', 0.5, 3.2, 2.4);
    prop('decals/tower.webp', ...B(7, -10), 6, 'mage_tower', 0.6, 2.5, 2.5); prop('decals/stable.webp', ...B(-9, -2), 3, 'stable', 0.6, 3.1, 2.0);
    prop('decals/refugees.webp', ...B(10.5, 3.5), 3, 'tent', 0.6, 2.2, 2.2, 0.3); prop('decals/refugees.webp', ...B(-7.5, -8.5), 3, 'tent', 0.6, 2.2, 2.2, -0.2);
    deco('campfire', ...B(0.5, -1), 0.7); deco('props', ...B(-2.6, 2.6), 0.6, 0.4); deco('lamp', ...B(3.2, -2.8), 0.62, 2.4); deco('lamp', ...B(-2.5, -6.4), 0.62, 0.8); deco('cart', ...B(-11.4, 1.6), 0.6, 1.1); deco('horse', ...B(-7.6, -0.4), 1, 0.5); deco('well', ...B(1.8, 3.2), 0.5);
    // ---- scenery in the wild areas
    const ring2 = (a, n, f, rmin = 0.35, rmax = 0.8) => { for (let k = 0; k < n; k++) { const ang = k / n * Math.PI * 2 + rng() * 0.6, d = a.r * (rmin + rng() * (rmax - rmin)), x = a.x + Math.cos(ang) * d, y = a.y + Math.sin(ang) * d; const xi = Math.floor(x), yi = Math.floor(y); if (!inb(xi, yi) || obs[at(xi, yi)] === OB.WATER || obs[at(xi, yi)] === OB.MOUNTAIN || road[at(xi, yi)]) continue; if (doors.some(([ex, ey]) => Math.hypot(x - ex, y - ey) < 4)) continue; f(x, y, k); } };
    for (const [kind, ak] of G.decor || []) { const a = A(ak); if (!a) continue;
      if (kind === 'camp') { ring2(a, 6, (x, y, k) => prop('decals/refugees.webp', x, y, 3, k % 2 ? 'tent_red' : 'tent', 0.62, 2.4, 2.4, rng() * 6)); deco('campfire', a.x, a.y, 0.9); deco('crate', a.x - 2.5, a.y + 1.5, 0.6, 0.5); }
      if (kind === 'ruins') { ring2(a, 6, (x, y) => prop('decals/rock2.webp', x, y, 2.4, 'ruin_wall', 0.6, 3.0, 1.0, rng() * 3)); ring2(a, 7, (x, y, k) => prop('decals/rock1.webp', x, y, 2.2, 'ruin_pillar', 0.6, 0.9, 0.9, k), 0.15, 0.6); }
      if (kind === 'graves') ring2(a, 12, (x, y, k) => deco(k % 3 ? 'ruin_pillar' : 'rock_big', x, y, k % 3 ? 0.28 : 0.5, rng() * 6), 0.2, 0.85);
      if (kind === 'crystals') ring2(a, 9, (x, y, k) => prop('decals/mine_crystal.webp', x, y, 2.4, 'crystal_cluster', 0.55 + (k % 3) * 0.15, 1.2, 1.0, k), 0.2, 0.85);
      if (kind === 'mushrooms') ring2(a, 8, (x, y, k) => prop('decals/tree_waste1.webp', x, y, 3, 'giant_mushroom', 0.55 + (k % 3) * 0.12, 1.6, 1.4, k * 0.8), 0.3, 0.9);
      if (kind === 'rocks') ring2(a, 5, (x, y, k) => deco('rock_big', x, y, 1.1 + (k % 3) * 0.25, k), 0.1, 0.8); }
    return { id, W, H, terr, obs, road, props, decos, rng };
  },
  walk(z, x, y) { const xi = Math.floor(x), yi = Math.floor(y); if (xi < 0 || yi < 0 || xi >= z.W || yi >= z.H) return false; return !z.obs[yi * z.W + xi]; },
  areaAt(x, y, zid = (typeof Sim !== 'undefined' && Sim.s && Sim.s.zoneId) || 'thornvale') { for (const k in AREAS) { const a = AREAS[k]; if (zoneOf(a) === zid && Math.hypot(x - a.x, y - a.y) < a.r) return k; } return null; },
  // a random walkable spot inside an area
  spotIn(z, a, rng, tries = 60) {
    for (let t = 0; t < tries; t++) { const ang = rng() * Math.PI * 2, d = Math.sqrt(rng()) * a.r * 0.85; const x = a.x + Math.cos(ang) * d, y = a.y + Math.sin(ang) * d; if (this.walk(z, x, y)) return [x, y]; }
    return [a.x, a.y];
  },
};
