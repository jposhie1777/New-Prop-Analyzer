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
  build() {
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
      const clearing = Object.values(AREAS).some(a => a.spawns && inArea(a, x, y, -a.r * 0.45));
      const f = nzF(x, y) * 0.7 + nzF2(x, y) * 0.3;
      if (!clearing && f > (deep ? 0.47 : 0.69)) obs[i] = OB.TREE;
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
    return { W, H, terr, obs, road, props, decos, rng };
  },
  walk(z, x, y) { const xi = Math.floor(x), yi = Math.floor(y); if (xi < 0 || yi < 0 || xi >= z.W || yi >= z.H) return false; return !z.obs[yi * z.W + xi]; },
  areaAt(x, y) { for (const k in AREAS) { const a = AREAS[k]; if (Math.hypot(x - a.x, y - a.y) < a.r) return k; } return null; },
  // a random walkable spot inside an area
  spotIn(z, a, rng, tries = 60) {
    for (let t = 0; t < tries; t++) { const ang = rng() * Math.PI * 2, d = Math.sqrt(rng()) * a.r * 0.85; const x = a.x + Math.cos(ang) * d, y = a.y + Math.sin(ang) * d; if (this.walk(z, x, y)) return [x, y]; }
    return [a.x, a.y];
  },
};
