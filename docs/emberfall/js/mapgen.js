'use strict';
// ===== Procedural adventure map: regions, chokepoints, roads, objects =====
const OBS = { NONE: 0, FOREST: 1, MOUNTAIN: 2, WATER: 3, ROCK: 4 };
const DIRS8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const DIRS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function monsterFromPower(power, tierHint) {
  let tiers;
  if (power < 300) tiers = [1, 1, 2]; else if (power < 900) tiers = [1, 2, 2]; else if (power < 2000) tiers = [2, 3, 3];
  else if (power < 4000) tiers = [3, 3, 4]; else if (power < 8000) tiers = [4, 4, 5]; else tiers = [4, 5, 5];
  const tier = tierHint || U.pick(tiers);
  const unit = U.pick(NEUTRAL_BY_TIER[tier]);
  const count = Math.max(1, Math.round(power / UNITS[unit].val * (0.85 + Math.random() * 0.3)));
  return { unit, count };
}

function generateMap({ size = 40, factions }) {
  const W = size, H = size, N = W * H;
  const idx = (x, y) => y * W + x;
  const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const rng = Math.random;
  const m = Math.max(4, Math.round(size * 0.13));
  const others = FACTION_IDS.filter(f => !factions.includes(f));

  // --- control points
  const cps = [];
  cps.push({ x: m, y: m, kind: 'town', owner: 0, faction: factions[0], danger: 1 });
  cps.push({ x: W - 1 - m, y: H - 1 - m, kind: 'town', owner: 1, faction: factions[1], danger: 1 });
  const nf = U.shuffle([...others, ...factions]);
  cps.push({ x: W - 1 - m, y: m, kind: 'town', owner: -1, faction: nf[0], danger: 2 });
  cps.push({ x: m, y: H - 1 - m, kind: 'town', owner: -1, faction: nf[1], danger: 2 });
  const j = () => U.rand(-2, 2);
  cps.push({ x: (W >> 1) + j(), y: (H >> 1) + j(), kind: 'fort', owner: -1, danger: 3 });
  if (size >= 40) {
    cps.push({ x: (W >> 1) + j(), y: m + 1 + U.rand(0, 2), kind: 'fort', owner: -1, danger: 2 });
    cps.push({ x: (W >> 1) + j(), y: H - 2 - m - U.rand(0, 2), kind: 'fort', owner: -1, danger: 2 });
  }
  if (size >= 50) {
    // big maps: two more neutral towns on the side edges (forts on mid-size maps)
    const k = size >= 56 ? 'town' : 'fort', d = size >= 56 ? 3 : 2;
    cps.push(Object.assign({ x: m + 1, y: (H >> 1) + j(), kind: k, owner: -1, danger: d }, k === 'town' ? { faction: nf[2] } : {}));
    cps.push(Object.assign({ x: W - 2 - m, y: (H >> 1) + j(), kind: k, owner: -1, danger: d }, k === 'town' ? { faction: nf[3] } : {}));
  }

  // --- regions (warped Voronoi)
  const nzA = U.noise(rng, W, H, 5), nzB = U.noise(rng, W, H, 5);
  const region = new Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const wx = x + (nzA(x, y) - 0.5) * 7, wy = y + (nzB(x, y) - 0.5) * 7;
    let best = 0, bd = Infinity;
    cps.forEach((c, i) => { const d = Math.hypot(wx - c.x, wy - c.y) * (c.kind === 'fort' ? 1.18 : 1); if (d < bd) { bd = d; best = i; } });
    region[idx(x, y)] = best;
  }
  // terrain per region
  const terr = new Array(N);
  cps.forEach(c => { c.terrain = c.kind === 'town' ? FACTIONS[c.faction].terrain : U.pick(['snow', 'dirt', 'grass', 'dirt']); });
  if (cps[4]) cps[4].terrain = U.pick(['dirt', 'snow']);
  for (let i = 0; i < N; i++) terr[i] = cps[region[i]].terrain;

  // --- obstacles
  const obs = new Array(N).fill(0);
  const nzF = U.noise(rng, W, H, 4), nzM = U.noise(rng, W, H, 6), nzW = U.noise(rng, W, H, 7), nzK = U.noise(rng, W, H, 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = idx(x, y);
    let border = x === 0 || y === 0 || x === W - 1 || y === H - 1;
    if (!border) for (const [dx, dy] of DIRS8) { const nx = x + dx, ny = y + dy; if (inb(nx, ny) && region[idx(nx, ny)] !== region[i]) { border = true; break; } }
    if (border) { obs[i] = nzK(x, y) > 0.5 ? OBS.MOUNTAIN : OBS.FOREST; continue; }
    if (nzW(x, y) > 0.76) obs[i] = OBS.WATER;
    else if (nzM(x, y) > 0.74) obs[i] = OBS.MOUNTAIN;
    else if (nzF(x, y) > 0.64) obs[i] = OBS.FOREST;
    else if (rng() < 0.035) obs[i] = OBS.ROCK;
    else if (rng() < 0.03) obs[i] = OBS.FOREST;
  }
  // a river on bigger maps, crossed by bridges (where roads meet it) and shallow fords
  const fords = [];
  if (size >= 40 && rng() < 0.8) {
    const nzV = U.noise(rng, W, H, 6); const x0 = Math.round(W * 0.5 + (rng() < 0.5 ? -1 : 1) * W * 0.18);
    let nextFord = U.rand(4, 7);
    for (let y = 0; y < H; y++) {
      const xc = Math.round(x0 + (nzV(x0, y) - 0.5) * 8);
      const ford = y >= nextFord && y < nextFord + 2; if (y === nextFord + 1) nextFord += U.rand(9, 12);
      for (const x of [xc, xc + 1]) { if (!inb(x, y)) continue; if (ford) { obs[idx(x, y)] = 0; fords.push(idx(x, y)); } else obs[idx(x, y)] = OBS.WATER; }
    }
  }
  for (const c of cps) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    const x = c.x + dx, y = c.y + dy; if (!inb(x, y)) continue;
    const i = idx(x, y); if (region[i] !== cps.indexOf(c)) continue;
    if (Math.abs(dx) <= 2 && Math.abs(dy) <= 2) obs[i] = 0; else if (obs[i] === OBS.WATER || obs[i] === OBS.MOUNTAIN) obs[i] = OBS.FOREST * (rng() < 0.5 ? 1 : 0);
  }

  // --- region graph and roads
  const adj = new Set();
  for (let y = 0; y < H; y++) for (let x = 0; x < W - 1; x++) {
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const nx = x + dx, ny = y + dy; if (!inb(nx, ny)) continue;
      const a = region[idx(x, y)], b = region[idx(nx, ny)];
      if (a !== b) adj.add(a < b ? a + ',' + b : b + ',' + a);
    }
  }
  const edges = [...adj].map(s => s.split(',').map(Number)).map(([a, b]) => ({ a, b, d: Math.hypot(cps[a].x - cps[b].x, cps[a].y - cps[b].y) }));
  edges.sort((p, q) => p.d - q.d);
  const parent = cps.map((_, i) => i); const find = i => parent[i] === i ? i : (parent[i] = find(parent[i]));
  const chosen = [];
  for (const e of edges) { const ra = find(e.a), rb = find(e.b); if (ra !== rb) { parent[ra] = rb; chosen.push(e); } else if (rng() < 0.4) chosen.push(e); }
  // the two home towns must not be directly linked
  const finalEdges = chosen.filter(e => !((e.a === 0 && e.b === 1) || (e.a === 1 && e.b === 0)));

  const road = new Array(N).fill(0), bridge = new Array(N).fill(0);
  const gates = [];
  const nzR = U.noise(rng, W, H, 3);
  function carve(a, b) {
    const A = cps[a], B = cps[b];
    const dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1);
    const h = new Heap(); const s = idx(A.x, A.y), t = idx(B.x, B.y);
    dist[s] = 0; h.push(s, 0);
    while (h.size) {
      const cur = h.pop(); if (cur === t) break;
      const cx = cur % W, cy = (cur / W) | 0;
      for (const [dx, dy] of DIRS4) {
        const nx = cx + dx, ny = cy + dy; if (nx < 1 || ny < 1 || nx >= W - 1 || ny >= H - 1) continue;
        const ni = idx(nx, ny); const r = region[ni];
        let c = 1 + nzR(nx, ny) * 1.2;
        if (r !== a && r !== b) c += 60;
        if (obs[ni]) c += obs[ni] === OBS.WATER ? 12 : 5;
        if (road[ni]) c *= 0.5;
        const nd = dist[cur] + c;
        if (nd < dist[ni]) { dist[ni] = nd; prev[ni] = cur; h.push(ni, nd); }
      }
    }
    const path = []; let c = t; while (c !== -1) { path.push(c); c = prev[c]; } path.reverse();
    let gate = null;
    for (let k = 0; k < path.length; k++) {
      const i = path[k]; if (obs[i] === OBS.WATER) bridge[i] = 1; obs[i] = 0; road[i] = 1;
      if (!gate && k > 0 && region[path[k - 1]] === a && region[i] !== a) gate = i;
    }
    if (gate !== null) gates.push({ i: gate, a, b });
  }
  finalEdges.forEach(e => carve(e.a, e.b));

  // --- connectivity: flood fill from home town, fill unreachable pockets
  function flood(blocked) {
    const seen = new Uint8Array(N); const st = [idx(cps[0].x, cps[0].y)]; seen[st[0]] = 1;
    while (st.length) {
      const cur = st.pop(); const cx = cur % W, cy = (cur / W) | 0;
      for (const [dx, dy] of DIRS8) {
        const nx = cx + dx, ny = cy + dy; if (!inb(nx, ny)) continue; const ni = idx(nx, ny);
        if (seen[ni] || obs[ni] || (blocked && blocked.has(ni))) continue;
        if (dx && dy && (obs[idx(cx + dx, cy)] || obs[idx(cx, cy + dy)])) continue;
        seen[ni] = 1; st.push(ni);
      }
    }
    return seen;
  }
  let seen = flood();
  for (let i = 0; i < N; i++) if (!obs[i] && !seen[i]) obs[i] = OBS.FOREST;

  // --- objects
  const objs = {}; let nextId = 1; const occupied = new Set();
  const add = o => { o.id = nextId++; objs[o.id] = o; occupied.add(idx(o.x, o.y)); return o; };
  const tileFree = (x, y, spacing = 1) => {
    if (!inb(x, y)) return false; const i = idx(x, y);
    if (obs[i] || road[i] || occupied.has(i)) return false;
    for (let dy = -spacing; dy <= spacing; dy++) for (let dx = -spacing; dx <= spacing; dx++) if (occupied.has(idx(x + dx, y + dy))) return false;
    for (const c of cps) if (U.cheb(c.x, c.y, x, y) <= 1) return false;
    return true;
  };
  let reachCount = seen.reduce((s, v) => s + v, 0);
  const blockers = new Set();
  const safePlace = (x, y) => {
    const i = idx(x, y); blockers.add(i);
    const s2 = flood(blockers); const c = s2.reduce((s, v) => s + v, 0);
    const ok = c === reachCount - 1 && cps.every(cp => DIRS8.some(([dx, dy]) => inb(cp.x + dx, cp.y + dy) && s2[idx(cp.x + dx, cp.y + dy)]));
    if (!ok) { blockers.delete(i); return false; }
    reachCount = c; return true;
  };
  const regionTiles = cps.map(() => []);
  for (let i = 0; i < N; i++) if (!obs[i] && seen[i]) regionTiles[region[i]].push(i);
  const place = (ri, make, opts = {}) => {
    const tiles = U.shuffle(regionTiles[ri].slice());
    const c = cps[ri];
    for (const i of tiles) {
      const x = i % W, y = (i / W) | 0;
      const d = U.cheb(x, y, c.x, c.y);
      if (opts.minD && d < opts.minD) continue; if (opts.maxD && d > opts.maxD) continue;
      if (!tileFree(x, y, opts.spacing ?? 1)) continue;
      if (!safePlace(x, y)) continue;
      return add(Object.assign({ x, y }, make()));
    }
    return null;
  };

  // towns and forts
  cps.forEach((c, ci) => {
    let o;
    if (c.kind === 'town') {
      o = { type: 'town', x: c.x, y: c.y, faction: c.faction, owner: c.owner, cp: ci, name: '', built: {}, avail: {}, garrison: new Array(7).fill(null), builtToday: false };
      ['hall1', 'fort1', 'd1', 'tavern'].forEach(b => o.built[b] = true);
      if (c.owner >= 0) o.built.d2 = true; else { o.built.d2 = true; if (rng() < 0.5) o.built.market = true; }
    } else {
      o = { type: 'fort', x: c.x, y: c.y, owner: -1, cp: ci, garrison: new Array(7).fill(null) };
    }
    add(o); blockers.add(idx(c.x, c.y)); c.obj = o.id;
  });
  reachCount = flood(blockers).reduce((s, v) => s + v, 0);
  // name towns uniquely
  const usedNames = new Set();
  Object.values(objs).filter(o => o.type === 'town').forEach(t => {
    const opts = FACTIONS[t.faction].towns.filter(n => !usedNames.has(n)); t.name = U.pick(opts); usedNames.add(t.name);
  });

  // gate guards (placed on road chokepoints)
  for (const g of gates) {
    const x = g.i % W, y = (g.i / W) | 0;
    if (occupied.has(g.i)) continue;
    if (cps.some(c => U.cheb(c.x, c.y, x, y) <= 2)) continue;
    const dg = Math.max(cps[g.a].danger, cps[g.b].danger), dl = Math.min(cps[g.a].danger, cps[g.b].danger);
    let power = dg >= 3 ? U.rand(4500, 6500) : dl === 1 ? U.rand(1300, 1900) : U.rand(2200, 3200);
    const mon = monsterFromPower(power);
    add({ type: 'monster', x, y, unit: mon.unit, count: mon.count, guard: true });
  }

  // per-region content
  const resPile = () => { const r = U.pick(['gold', 'gold', 'wood', 'ore', 'wood', 'ore', 'crystal']); return { type: 'res', res: r, amount: r === 'gold' ? U.rand(5, 10) * 100 : r === 'crystal' ? U.rand(2, 4) : U.rand(4, 8) }; };
  const artKeys = U.shuffle(Object.keys(ARTIFACTS));
  cps.forEach((c, ri) => {
    const home = c.kind === 'town' && c.owner >= 0;
    place(ri, () => ({ type: 'mine', res: 'wood', owner: -1 }), { minD: 3, maxD: 7, spacing: 1 });
    place(ri, () => ({ type: 'mine', res: 'ore', owner: -1 }), { minD: 3, maxD: 7, spacing: 1 });
    if (!home) place(ri, () => ({ type: 'mine', res: c.danger >= 3 || rng() < 0.5 ? 'gold' : 'crystal', owner: -1 }), { minD: 3, spacing: 1 });
    if (c.danger >= 3) place(ri, () => ({ type: 'mine', res: 'crystal', owner: -1 }), { minD: 3, spacing: 1 });
    if (home) place(ri, () => ({ type: 'mine', res: 'gold', owner: -1 }), { minD: 4, spacing: 1 });
    const nPiles = Math.round(regionTiles[ri].length / 28) + 2;
    for (let k = 0; k < nPiles; k++) place(ri, resPile, { minD: 2 });
    for (let k = 0; k < (home ? 2 : 3); k++) place(ri, () => ({ type: 'chest' }), { minD: 3 });
    place(ri, () => ({ type: 'shrine', stat: U.pick(['atk', 'def', 'sp', 'kn']), visited: [] }), { minD: 3 });
    const extras = U.shuffle(['well', 'stable', 'tower', 'tree', 'refugees', 'rep']).slice(0, home ? 2 : 3);
    for (const e of extras) place(ri, () => {
      if (e === 'rep') return { type: 'rep', kind: U.pick(['mercy', 'wrath']), visited: [] };
      if (e === 'tree') return { type: 'tree', visited: [] };
      return { type: e, visited: [] };
    }, { minD: 3 });
    // artifacts with guardians
    if (!home && artKeys.length) {
      const a = place(ri, () => ({ type: 'artifact', art: artKeys.pop() }), { minD: 3, spacing: 2 });
      if (a) {
        const spots = U.shuffle(DIRS8.slice()).map(([dx, dy]) => [a.x + dx, a.y + dy]);
        for (const [x, y] of spots) {
          const i = idx(x, y);
          if (!inb(x, y) || obs[i] || occupied.has(i)) continue;
          const mon = monsterFromPower(c.danger >= 3 ? U.rand(4500, 7000) : U.rand(2000, 3200));
          add({ type: 'monster', x, y, unit: mon.unit, count: mon.count }); break;
        }
      }
    }
    // wandering monsters
    const nMon = home ? 3 : 4;
    for (let k = 0; k < nMon; k++) {
      const p = home ? U.rand(300, 700) : c.danger >= 3 ? U.rand(2800, 4800) : U.rand(1000, 2200);
      const mon = monsterFromPower(p);
      place(ri, () => ({ type: 'monster', unit: mon.unit, count: mon.count }), { minD: home ? 4 : 3, spacing: 1 });
    }
  });

  // portals: linked pairs between distant regions
  const link = (ra, rb, pid) => {
    const mk = () => ({ type: 'portal', pair: pid });
    const a = place(ra, mk, { minD: 3, spacing: 1 }) || place(ra, mk, { minD: 2, spacing: 0 }); if (!a) return;
    const b = place(rb, mk, { minD: 3, spacing: 1 }) || place(rb, mk, { minD: 2, spacing: 0 }); if (!b) { delete objs[a.id]; occupied.delete(idx(a.x, a.y)); return; }
    a.to = b.id; b.to = a.id;
  };
  if (size >= 44 && cps.length > 3) link(2, 3, 1);
  if (size >= 56 && cps.length > 6) link(5, 6, 2);
  // keymaster tents and the treasure vaults they open
  const keyColors = size >= 56 ? ['gold', 'azure'] : size >= 40 ? ['gold'] : [];
  keyColors.forEach((col, k) => {
    const tentR = k === 0 ? 2 : 3, vaultR = k === 0 ? (cps[4] ? 4 : 3) : (cps[7] ? 7 : 2);
    const v = place(vaultR, () => ({ type: 'vault', color: col, opened: false }), { minD: 3, spacing: 1 }) || place(vaultR, () => ({ type: 'vault', color: col, opened: false }), { minD: 1, spacing: 0 });
    if (!v) return;
    const tent = place(tentR, () => ({ type: 'keytent', color: col }), { minD: 3, spacing: 1 }) || place(tentR, () => ({ type: 'keytent', color: col }), { minD: 1, spacing: 0 });
    if (!tent) { delete objs[v.id]; occupied.delete(idx(v.x, v.y)); return; }
    for (const [dx, dy] of U.shuffle(DIRS8.slice())) {
      const x = v.x + dx, y = v.y + dy, i = idx(x, y); if (!inb(x, y) || obs[i] || occupied.has(i)) continue;
      const mon = monsterFromPower(U.rand(5000, 7500)); add({ type: 'monster', x, y, unit: mon.unit, count: mon.count, guard: true }); break;
    }
  });

  // neutral garrisons
  Object.values(objs).forEach(o => {
    if ((o.type === 'town' && o.owner < 0) || o.type === 'fort') {
      const power = o.type === 'town' ? U.rand(2600, 3600) : U.rand(1600, 2400);
      const units = o.type === 'town' ? FACTIONS[o.faction].units.slice(0, 3) : U.shuffle(['bandit', 'wolf', 'spider', 'bear', 'scorpion', 'bat']).slice(0, 3);
      const share = [0.4, 0.35, 0.25];
      units.forEach((u, k) => { o.garrison[k] = { u, n: Math.max(1, Math.round(power * share[k] / UNITS[u].val)) }; });
    }
  });

  return { W, H, terr, obs, road, bridge, region, cps, objs, nextId };
}
