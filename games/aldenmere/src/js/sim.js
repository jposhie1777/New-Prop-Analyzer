'use strict';
// ===== Simulation: the game's rules. No drawing here, so a 3D renderer can replace the 2D one. =====
const GCD = 1.5, MELEE = 1.6, LEASH = 26, CORPSE_TIME = 70;
const rnd = (a, b) => a + Math.random() * (b - a);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
let NEXT_ID = 1, NEXT_ITEM = 1;
const DIRS8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

const Sim = {
  s: null, // { zone, player, ents, t, events }
  emit(e) { this.s.events.push(e); },
  float(x, y, text, color, big) { this.emit({ t: 'float', x, y, text, color, big }); },
  msg(text, kind) { this.emit({ t: 'msg', text, kind }); },

  // ---------- setup
  newWorld(zid = 'thornvale', opts = {}) {
    const zone = Zone.build(zid);
    this.s = { zone, zoneId: zid, player: null, ents: [], t: 0, events: [], partyRun: !!opts.party, diff: ZONES[zid].dungeon ? (opts.diff || 0) : 0, key: ZONES[zid].mythicDg ? (opts.key || 0) : 0, teles: [] };
    for (const d of DUNGEONS) if (ZONES[d].parent === zid) this.s.ents.push({ id: NEXT_ID++, kind: 'portal', dest: d, x: ZONES[d].entrance[0], y: ZONES[d].entrance[1] });
    if (ZONES[zid].dungeon) this.s.ents.push({ id: NEXT_ID++, kind: 'portal', dest: ZONES[zid].parent, exit: true, x: ZONES[zid].exitAt[0], y: ZONES[zid].exitAt[1] });
    for (const k in NPCS) if (zoneOf(NPCS[k]) === zid) this.s.ents.push({ id: NEXT_ID++, kind: 'npc', key: k, x: NPCS[k].x, y: NPCS[k].y, facing: 1 });
    for (const k in AREAS) { const a = AREAS[k]; if (zoneOf(a) !== zid) continue;
      for (const [type, n, l0, l1] of a.spawns || []) for (let i = 0; i < n; i++) { let x, y; for (let tries = 0; tries < 14; tries++) { [x, y] = Zone.spotIn(zone, a, Math.random); if (!this.s.ents.some(e => e.kind === 'mob' && Math.hypot(e.x - x, e.y - y) < 3.5)) break; } this.spawnMob(type, Math.round(rnd(l0, l1 + 0.99) - 0.49), x, y); }
      let pk = 0; for (const P of a.packs || []) { let cx, cy; // a pack: 2-4 monsters standing together, pulled together
        for (let tries = 0; tries < 30; tries++) { [cx, cy] = Zone.spotIn(zone, { x: a.x, y: a.y, r: a.r * 0.7 }, Math.random); if (!this.s.ents.some(e => e.kind === 'mob' && Math.hypot(e.x - cx, e.y - cy) < 5)) break; }
        const id = `${k}_${pk++}`; P.types.forEach((type, i) => { const an = i / P.types.length * 6.28 + Math.random(); let x = cx + Math.cos(an) * 1.3, y = cy + Math.sin(an) * 1.3; if (!Zone.walk(zone, x, y)) { x = cx; y = cy; }
          this.spawnMob(type, P.lvl, x, y, { pack: id, champ: P.champ }); }); }
      if (a.boss) this.spawnMob(a.boss[0], a.boss[1], a.boss[2], a.boss[3], { boss: !!ZONES[zid].dungeon });
    }
    for (const k in WAYSTONES) { const W = WAYSTONES[k]; if (W.zone !== zid) continue; const pos = this.waystonePos(k); if (pos) this.s.ents.push({ id: NEXT_ID++, kind: 'waystone', key: k, x: pos[0], y: pos[1] }); }
    // stolen supply crates in the bandit camp
    if (zid === 'thornvale') for (let i = 0; i < 9; i++) { const [x, y] = Zone.spotIn(zone, AREAS.camp, Math.random); this.s.ents.push({ id: NEXT_ID++, kind: 'node', item: 'Temple Supply Crate', quest: 'q6', art: 'decals/chest.webp', x, y, ready: 0 }); }
    if (zid === 'emberreach') for (let i = 0; i < 10; i++) { const [x, y] = Zone.spotIn(zone, AREAS.rift, Math.random); this.s.ents.push({ id: NEXT_ID++, kind: 'node', item: 'Rift Shard', quest: 'q31', art: 'decals/mine_crystal.webp', m3: 'crystal_cluster', x, y, ready: 0 }); }
    return this.s;
  },
  // dungeon monsters are tuned for a group of five: trash in packs, champions (tougher trash), and bosses with mechanics
  spawnMob(type, level, x, y, o = {}) {
    const M = MOBS[type], dz = ZONES[this.s.zoneId].dungeon, party = this.s.partyRun, D = DIFF[this.s.diff || 0];
    if (dz) level += D.lv;
    let hk = 1, dk = 1;
    const Z = ZONES[this.s.zoneId], raid = !!Z.raid, key = this.s.key || 0, aff = this.affixes();
    if (dz && raid) { if (o.boss) { hk = party ? 26 : 12; dk = party ? 2.4 : 1.7; } else if (o.temp) { hk = party ? 4 : 2; dk = party ? 1.6 : 1.2; } else { hk = party ? 8 : 3.5; dk = party ? 1.9 : 1.4; if (o.champ) { hk *= 1.8; dk *= 1.25; } } hk *= D.hp; dk *= D.dmg; }
    else if (dz) { if (o.boss) { hk = party ? 15 : 7; dk = party ? 1.9 : 1.45; } else if (o.temp) { hk = party ? 2 : 1.4; dk = party ? 1.3 : 1.1; } else { hk = party ? 4.4 : 2.6; dk = party ? 1.5 : 1.25; if (o.champ) { hk *= 1.9; dk *= 1.3; } } hk *= D.hp; dk *= D.dmg; }
    if (dz && Z.mythicDg) { const mm = mythicMult(key); hk *= mm.hp * MYTHIC_BASE.hp / D.hp * (o.boss ? 1 : 0.7); dk *= mm.dmg * MYTHIC_BASE.dmg / D.dmg;
      if (!o.boss && aff.includes('fortified')) { hk *= 1.25; dk *= 1.15; } if (o.boss && aff.includes('tyrannical')) { hk *= 1.3; dk *= 1.15; } }
    if (o.rare) { hk = 3.5; dk = 1.35; } if (o.world) { hk = 12; dk = 1.5; }
    const hpMax = Math.round((M.hp + M.hpL * (level - 1)) * hk);
    const m = { id: NEXT_ID++, kind: 'mob', type, level, x, y, home: { x, y }, hp: hpMax, hpMax, state: 'idle', target: null, swingT: 0, buffs: [], facing: Math.random() < 0.5 ? -1 : 1, wanderT: rnd(1, 6), elite: !!M.elite || !!o.champ || !!o.boss || !!o.rare || !!o.world, dungeon: !!dz, dmgMult: dk, threat: {},
      pack: o.pack || null, champ: !!o.champ, boss: !!o.boss || !!o.world, temp: !!o.temp, rare: o.rare || null, wb: !!o.world, ev: o.ev || null, name: o.name || null, mech: o.mech || null, adds: o.adds || null, raging: dz && !o.boss && aff.includes('raging') };
    this.s.ents.push(m); return m;
  },
  // the keystone affixes active in this Mythic dungeon run
  affixes() { const s = this.s; if (!s || !ZONES[s.zoneId].mythicDg) return []; return AFFIXES.filter(a => (s.key || 0) >= a.at).map(a => a.k); },
  waystonePos(k) { const W = WAYSTONES[k], z = this.s.zone, A = W.area ? AREAS[W.area] : AREAS[ZONES[W.zone].town]; const cx = A.x + (W.area === ZONES[W.zone].town || !W.area ? 4 : 0), cy = A.y + (W.area === ZONES[W.zone].town || !W.area ? 3 : 0);
    for (let r = 0; r < 12; r += 0.5) for (let a = 0; a < 6.28; a += 0.4) { const x = Math.floor(cx + Math.cos(a) * r) + 0.5, y = Math.floor(cy + Math.sin(a) * r) + 0.5; if (Zone.walk(z, x, y) && Zone.walk(z, x + 1, y) && Zone.walk(z, x, y + 1) && Zone.walk(z, x - 1, y) && Zone.walk(z, x, y - 1)) return [x, y]; }
    return null; },
  newPlayer(name, cls = 'warrior') {
    // (players start with auto-retaliate on; it can be switched off in the menu)
    const C = CLASSES[cls]; const sp = this.townSpawn();
    const p = { id: NEXT_ID++, kind: 'player', name, cls, level: 1, xp: 0, x: sp[0], y: sp[1], facing: 1, gold: 0, res: 0, hp: 1, hpMax: 1,
      known: [...C.start], bar: [...C.start, ...new Array(10 - C.start.length).fill(null), 'bread', 'potion'], cds: {}, gcd: 0, buffs: [], target: null, auto: false, swingT: 0, combatT: 0,
      gear: {}, bags: new Array(BAG_N * 3).fill(null), quests: {}, explored: {}, eat: 0, victoryT: 0, potionCd: 0, kills: 0, autoRetaliate: true, autoLoot: true, waystones: { brightwater: true } };
    const kit = {
      warrior: [{ name: 'Worn Shortsword', slot: 'weapon', dmg: [3, 6], speed: 2.2, stats: {} }, { name: 'Battered Buckler', slot: 'shield', stats: { armor: 18 } }, { name: 'Recruit\'s Jerkin', slot: 'chest', stats: { armor: 24, sta: 1 } }],
      ranger: [{ name: 'Worn Shortbow', slot: 'weapon', dmg: [4, 8], speed: 2.6, twoHand: true, stats: { agi: 1 } }, { name: 'Scout\'s Jerkin', slot: 'chest', stats: { armor: 16, sta: 1 } }],
      mage: [{ name: 'Apprentice Staff', slot: 'weapon', dmg: [3, 6], speed: 2.8, twoHand: true, stats: { int: 2 } }, { name: 'Novice\'s Robe', slot: 'chest', stats: { armor: 10, int: 1 } }],
      cleric: [{ name: 'Acolyte\'s Mace', slot: 'weapon', dmg: [3, 6], speed: 2.4, stats: {} }, { name: 'Worn Prayer Book', slot: 'shield', stats: { int: 1 } }, { name: 'Acolyte\'s Robe', slot: 'chest', stats: { armor: 10, int: 1 } }],
    }[cls];
    for (const it of kit) p.gear[it.slot] = { id: NEXT_ITEM++, rarity: 1, ilvl: 1, value: 2, ...it };
    this.addItem(p, { cons: 'potion', n: 3 }); this.addItem(p, { cons: 'bread', n: 4 });
    if (cls === 'warrior') p.gear.shield.stats.blockv = 4; if (C.resource !== 'rage') p.res = 100;
    this.s.player = p; this.recalc(p); p.hp = p.hpMax; return p;
  },
  leaveDungeon() { const p = this.player(), Z = ZONES[this.s.zoneId]; if (!Z.dungeon) return; const r = p.returnTo || { zone: Z.parent, x: Z.entrance[0], y: Z.entrance[1] + 2.2 }; p.returnTo = null; p.dead = false; this.travel(r.zone, { at: [r.x, r.y] }); },
  // the Dungeon Finder: you take one role, four companions take the rest (1 tank, 1 healer, 3 damage)
  makeParty(role, raid) {
    const pick = a => a[Math.floor(Math.random() * a.length)], dps = ['ranger', 'rogue', 'mage'].sort(() => Math.random() - 0.5);
    if (raid) { const kits = ['guardian', 'guardian', 'cleric', 'cleric', 'cleric', 'ranger', 'rogue', 'mage', 'ranger', 'mage']; kits.splice(kits.indexOf(role === 'tank' ? 'guardian' : role === 'heal' ? 'cleric' : dps[0]), 1);
      const used = {}; return kits.map(k => { const names = ALLY_NAMES[k].filter(n => !(used[k] || []).includes(n)); const name = pick(names.length ? names : ALLY_NAMES[k]); (used[k] = used[k] || []).push(name); return { kit: k, name }; }); }
    const kits = role === 'tank' ? ['cleric', ...dps] : role === 'heal' ? ['guardian', ...dps] : ['guardian', 'cleric', dps[0], dps[1]];
    return kits.map(k => ({ kit: k, name: pick(ALLY_NAMES[k]) }));
  },
  spawnParty(p) {
    if (!p.party || !ZONES[this.s.zoneId].dungeon) return;
    const offs = [[-1.4, 1.2], [1.4, 1.2], [-2.2, 2.4], [2.2, 2.4], [0, 2.6], [-3, 1], [3, 1], [-1.2, 3.6], [1.2, 3.6]];
    const Zp = ZONES[this.s.zoneId], dk = (1 + 0.25 * (this.s.diff || 0)) * (Zp.mythicDg ? 1.4 * Math.pow(1.06, this.s.key || 0) : 1) * (Zp.raid ? 1.6 : 1);
    // their damage keeps pace with the monsters' health on harder difficulties (health and healing scale more gently)
    const dd = 1.35 * [1, 1.55, 2.2][this.s.diff || 0] * (Zp.mythicDg ? 1.4 * Math.pow(1.06, this.s.key || 0) : 1) * (Zp.raid ? 1.6 : 1);
    p.party.forEach((m, i) => { const K = ALLY_KIT[m.kit], lv = p.level, hpMax = Math.round((K.hp0 + K.hpL * lv) * dk);
      this.s.ents.push({ id: NEXT_ID++, kind: 'ally', kit: m.kit, role: K.role, name: m.name, level: lv, x: p.x + offs[i][0], y: p.y + offs[i][1], slot: offs[i], hp: hpMax, hpMax, buffs: [], facing: 1,
        dmg: K.dmg0 ? (K.dmg0 + K.dmgL * lv) * dd : 0, heal: K.heal0 ? (K.heal0 + K.healL * lv) * dk : 0, swing: K.swing || 2, swingT: 0, castT: 0, tauntCd: 0, ranged: !!K.ranged, target: null, dead: false }); });
  },
  // a companion's turn: tanks protect, healers heal, damage dealers assist and never pull
  updateAlly(a, dt) {
    const p = this.s.player; if (!p) return; a.swingT = Math.max(0, a.swingT - dt); a.tauntCd = Math.max(0, a.tauntCd - dt); a.castT = Math.max(0, a.castT - dt);
    const fighting = this.s.ents.filter(m => m.kind === 'mob' && m.state === 'chase' && m.hp > 0 && this.partyAlive().some(e => e.id === m.target));
    if (a.dead) { if (!fighting.length && !p.dead) { a.deadT += dt; if (a.deadT > 4) { a.dead = false; a.hp = Math.round(a.hpMax * 0.6); a.x = p.x + a.slot[0]; a.y = p.y + a.slot[1]; this.float(a.x, a.y, 'Back on their feet', '#9cff9c'); } } return; }
    if (this.stunned(a)) { a.moving = false; return; }
    const tl = this.s.teles.find(T => Math.hypot(a.x - T.x, a.y - T.y) < T.r + 0.5); if (tl) { const dx = a.x - tl.x, dy = a.y - tl.y, d = Math.hypot(dx, dy) || 1; this.move(a, d < 0.1 ? 1 : dx / d, d < 0.1 ? 0 : dy / d, dt); return; }
    if (a.role === 'tank' && a.tauntCd < 6) { const c = fighting.find(m => m.casting && m.casting.left < m.casting.dur - 0.9 && dist(a, m) < 4); if (c) { this.interruptMob(c, a); a.tauntCd = Math.max(a.tauntCd, 4); } }
    if (!fighting.length && a.hp < a.hpMax) a.hp = Math.min(a.hpMax, a.hp + a.hpMax * 0.05 * dt);
    const tank = this.partyAlive().find(e => this.isTank(e)) || p;
    if (a.role === 'healer') {
      const low = this.partyAlive().filter(e => e.hp < e.hpMax * 0.8).sort((x, y) => x.hp / x.hpMax - y.hp / y.hpMax)[0];
      if (low && a.castT <= 0) { if (dist(a, low) <= 9) { const h = Math.round(a.heal * (low.hp < low.hpMax * 0.4 ? 1.5 : 1) * rnd(0.9, 1.1)); low.hp = Math.min(low.hpMax, low.hp + h); this.float(low.x, low.y - 0.4, `+${h}`, '#6fdc6a'); a.castT = 1.8; a.facing = low.x >= a.x ? 1 : -1; this.emit({ t: 'swing', who: a.id }); this.emit({ t: 'cast', who: a.id, at: low.id, k: 'heal' }); return; } this.seek(a, low.x, low.y, dt); return; }
      const anchor = fighting.length ? tank : p; if (dist(a, anchor) > (fighting.length ? 6 : 2.6)) this.seek(a, anchor.x + (fighting.length ? 0 : a.slot[0]), anchor.y + (fighting.length ? 0 : a.slot[1]), dt); else a.moving = false; return;
    }
    let t = null; const pt = p.target && this.ent(p.target), ptOk = pt && pt.kind === 'mob' && pt.hp > 0 && pt.state !== 'dead' && p.auto && dist(p, pt) < 12;
    if (a.role === 'tank') {
      const loose = fighting.filter(m => m.target !== a.id).sort((x, y) => dist(a, x) - dist(a, y))[0];
      if (loose && a.tauntCd <= 0 && dist(a, loose) < 9) { loose.tauntT = 3; loose.target = a.id; const top = Math.max(0, ...Object.values(loose.threat || {})); loose.threat[a.id] = top * 1.1 + 20; a.tauntCd = 8; this.float(loose.x, loose.y - 0.8, 'Taunted', '#ffd27a'); }
      t = loose || (ptOk ? pt : null) || fighting.sort((x, y) => dist(a, x) - dist(a, y))[0] || null;
    } else {
      const tt = tank !== a && tank.kind === 'ally' && tank.target ? this.ent(tank.target) : null;
      t = (tt && tt.kind === 'mob' && tt.state === 'chase' && tt.hp > 0) ? tt : (ptOk && pt.state === 'chase' ? pt : null) || fighting.sort((x, y) => dist(a, x) - dist(a, y))[0] || null;
    }
    if (t) { a.target = t.id; const range = a.ranged ? 7 : MELEE * 0.9, d = dist(a, t);
      if (d > range) this.seek(a, t.x, t.y, dt);
      else { a.moving = false; a.facing = t.x >= a.x ? 1 : -1; if (a.swingT <= 0) { a.swingT = a.swing; this.hurt(a, t, a.dmg * rnd(0.85, 1.15), { melee: !a.ranged }); this.emit({ t: 'swing', who: a.id }); if (a.ranged) this.emit({ t: 'cast', who: a.id, at: t.id, k: a.kit === 'mage' ? 'bolt' : 'arrow' }); } }
      return; }
    a.target = null; const fx = p.x + a.slot[0], fy = p.y + a.slot[1];
    if (Math.hypot(a.x - fx, a.y - fy) > 1.2 && dist(a, p) > 2) this.seek(a, fx, fy, dt); else a.moving = false;
  },
  townSpawn() { return [...ZONES[(this.s && this.s.zoneId) || 'thornvale'].spawn]; },
  // ride the caravan to another zone: a fresh world, the same hero
  travel(dest, opts = {}) {
    const p = this.player(); if (!p || p.dead || !ZONES[dest]) return; const D = ZONES[dest], from = this.s.zoneId;
    if (D.dungeon && opts.party) { p.returnTo = { zone: from, x: p.x, y: p.y }; p.partyRole = opts.role || 'dps'; p.party = opts.members || this.makeParty(p.partyRole, !!D.raid); }
    else if (D.dungeon) { p.party = null; p.partyRole = null; p.returnTo = { zone: D.parent, x: D.entrance[0], y: D.entrance[1] + 2.2 }; }
    else { p.party = null; p.partyRole = null; }
    const wasMounted = p.buffs && !!p.buffs.find(b => b.k === 'mounted');
    this.newWorld(dest, { party: !!(D.dungeon && p.party), diff: D.dungeon ? (opts.diff || 0) : 0, key: opts.key || 0 }); this.s.player = p; p.diff = this.s.diff; p.key = this.s.key; if (p.buffs && D.dungeon) p.buffs = p.buffs.filter(b => b.k !== 'mounted'); p.zone = dest; [p.x, p.y] = opts.at || D.arrive; if (opts.way) { const w = this.s.ents.find(e => e.kind === 'waystone' && e.key === opts.way); if (w) [p.x, p.y] = [w.x + 1, w.y]; } this.spawnParty(p);
    Object.assign(p, { target: null, goto: null, chase: null, pending: null, charging: null, auto: false, area: null, path: null, combatT: 0 });
    this.recalc(p); this.msg(`You arrive in ${ZONES[dest].name}.`, 'quest'); this.emit({ t: 'zone', id: dest }); this.emit({ t: 'area', name: ZONES[dest].name, first: true });
  },
  player() { return this.s.player; },
  ent(id) { return this.s.ents.find(e => e.id === id) || (this.s.player && this.s.player.id === id ? this.s.player : null); },

  // ---------- stats
  recalc(p) {
    this.ensureSpecs(p); this.ensureStorage(p);
    const C = CLASSES[p.cls]; const st = { str: 0, agi: 0, sta: 0, int: 0, spirit: 0, armor: 0, crit: 0, hit: 0, haste: 0, dodge: 0, parry: 0, block: 0, blockv: 0 };
    // generic talent effects (the new classes describe their talents this way)
    const fx = { dmg: {}, cost: {} }; if (p.specs) for (const T of Object.values(treesOf(p))) for (const t of T.talents) { const r = this.tal(p, t.id); if (!r || !t.fx) continue;
      for (const [k, v] of Object.entries(t.fx)) { if (typeof v === 'object') for (const [a, n] of Object.entries(v)) fx[k][a] = (fx[k][a] || 0) + n * r; else fx[k] = (fx[k] || 0) + v * r; } }
    p.fx = fx; const bsum = k => p.buffs.reduce((n, b) => n + (BUFFS[b.k] && BUFFS[b.k][k] || 0), 0);
    for (const k in C.base) st[k] = C.base[k] + C.perLevel[k] * (p.level - 1);
    for (const s of SLOTS) { const it = p.gear[s]; if (it) { const is = this.itemStats(it); for (const k in is) st[k] = (st[k] || 0) + is[k]; } }
    for (const b of p.buffs) { const ad = BUFFS[b.k] && BUFFS[b.k].add; if (ad) for (const k in ad) { const kk = k === 'main' ? C.main : k; st[kk] = (st[kk] || 0) + ad[k]; } }
    if (this.buff(p, 'wellfed')) st.sta += BUFFS.wellfed.sta;
    st.armor = Math.round(st.armor * (1 + 0.06 * this.tal(p, 'toughness')) * (this.buff(p, 'bashed') ? 1.3 : 1)); st.sta = Math.round(st.sta * (1 + 0.05 * this.tal(p, 'vitality'))); st.str = Math.round(st.str * (1 + 0.03 * this.tal(p, 'rampage'))); st.sta = Math.round(st.sta * (1 + (fx.sta || 0) / 100 + bsum('staMult'))); st.int = Math.round(st.int * (1 + (fx.int || 0) / 100 + bsum('intMult'))); st.agi = Math.round(st.agi * (1 + (fx.agi || 0) / 100)); st.str = Math.round(st.str * (1 + (fx.str || 0) / 100)); st.armor = Math.round(st.armor * (1 + (fx.armor || 0) / 100)); p.dr = Math.min(40, fx.dr || 0);
    const frac = p.hpMax ? p.hp / p.hpMax : 1, shield = p.gear.shield, weapon = p.gear.weapon;
    p.stats = st; p.hpMax = Math.round((30 + st.sta * 10) * (this.buff(p, 'laststand') ? BUFFS.laststand.hpMult : 1)); p.hp = Math.min(p.hpMax, Math.max(1, Math.round(p.hpMax * frac)));
    p.ap = (p.cls === 'ranger' ? st.agi * 2 + st.str : st.str * 2) * (1 + (this.buff(p, 'shout') ? BUFFS.shout.ap + 0.05 * this.tal(p, 'boomingvoice') : 0) + bsum('apMult') + (fx.ap || 0) / 100);
    p.sp = C.main === 'int' ? (st.int * 1.6 + p.level * 2) * (1 + (fx.sp || 0) / 100 + bsum('spMult')) : 0;
    p.crit = 0.05 + (C.main === 'int' ? st.int * 0.0012 : st.agi * 0.002) + st.crit / 100 + this.tal(p, 'cruelty') / 100 + (this.buff(p, 'reckless') ? BUFFS.reckless.crit : 0) + (fx.crit || 0) / 100 + bsum('critAdd'); p.hit = st.hit / 100 + 0.02 * this.tal(p, 'weaponmastery') + (fx.hit || 0) / 100;
    p.haste = st.haste / 100 + (this.buff(p, 'flurry') ? 0.08 * this.tal(p, 'flurry') : 0) + (this.buff(p, 'enrage') && this.tal(p, 'frenzy') ? 0.1 : 0) + (fx.haste || 0) / 100 + bsum('hasteAdd');
    p.leg = {}; for (const sl of SLOTS) { const it = p.gear[sl]; if (it && it.leg) p.leg[it.leg] = true; } if (p.leg.swift) p.haste += 0.1;
    p.dodge = 0.03 + st.agi * 0.0006 + st.dodge / 100 + this.tal(p, 'anticipation') / 100 + (fx.dodge || 0) / 100;
    p.parry = weapon && p.cls === 'warrior' ? 0.03 + st.parry / 100 + (fx.parry || 0) / 100 : 0;
    p.block = shield && p.cls === 'warrior' ? 0.05 + st.block / 100 + this.tal(p, 'shieldspec') * 0.02 + (fx.block || 0) / 100 : 0; p.blockv = shield && p.cls === 'warrior' ? Math.round((st.blockv + st.str / 2) * (1 + 0.15 * this.tal(p, 'shieldmastery'))) : 0;
  },
  atkRange(p) { return p.cls === 'warrior' ? MELEE : CLASSES[p.cls].range; },
  weaponHit(p) { const w = p.gear.weapon || { dmg: [1, 2], speed: 2 }; return (rnd(w.dmg[0], w.dmg[1]) + p.ap / 14 * w.speed) * (w.twoHand ? 1 + 0.04 * this.tal(p, 'twohand') : 1) * (1 + 0.05 * this.tal(p, 'weaponmastery')); },
  // ---------- talents and the two saved setups (talents, action bar and gear for each)
  ensureSpecs(p) {
    if (!p.specs) { p.specs = [{ name: 'Setup 1', pts: {}, bar: p.bar || ['strike', 'charge', null, null, null, 'potion'], gear: {} }, { name: 'Setup 2', pts: {}, bar: [...(p.bar || ['strike', 'charge', null, null, null, 'potion'])], gear: {} }]; p.spec = 0; }
    // bars hold 24 slots, three rows of 8; older bars (5, 6 or 7 per row) gain empty slots at the end of each row, so every skill stays where it was on screen
    const widen = b => { while (b.length < 10) b.push(null); if (b.length === 10) { b.splice(5, 0, null); b.push(null); } while (b.length < 18) b.push(null); if (b.length === 18) { b.splice(6, 0, null); b.splice(13, 0, null); b.push(null); } while (b.length < 21) b.push(null); if (b.length === 21) { b.splice(7, 0, null); b.splice(15, 0, null); b.push(null); } while (b.length < 24) b.push(null); };
    for (const sp of p.specs) widen(sp.bar);
    // each setup keeps several named battle bars ("sets"); sp.bar always points at the active one
    for (const sp of p.specs) { if (!sp.sets) { sp.sets = [{ name: 'Main', bar: sp.bar }]; sp.setIdx = 0; } sp.setIdx = Math.min(sp.setIdx || 0, sp.sets.length - 1); for (const st of sp.sets) widen(st.bar); sp.bar = sp.sets[sp.setIdx].bar; }
    // a small utility bar shared by every setup: food, hearthstone, horse and other out-of-combat things
    if (!p.util) { p.util = [null, null, null, null, null]; for (const k of ['bread', 'hearth', 'mount']) { let had = false; for (const sp of p.specs) for (const st of sp.sets) { const i = st.bar.indexOf(k); if (i >= 0) { st.bar[i] = null; had = true; } } if (had || k === 'bread') this.putUtil(p, k); } }
    // the hearthstone (and, from level 5, the horse) go on the utility bar once; after that you can move or remove them
    const give = (k, flag) => { if (p[flag]) return; p[flag] = true; if (!p.util.includes(k) && !p.specs.some(sp => sp.sets.some(st => st.bar.includes(k)))) this.putUtil(p, k); };
    give('hearth', 'gotHearth'); if (p.level >= MOUNT_LEVEL) give('mount', 'gotMount');
    p.bar = p.specs[p.spec].bar;
  },
  putUtil(p, k) { const e = p.util.indexOf(null); if (e >= 0) p.util[e] = k; },
  barSet(i, noGear) { const p = this.player(), sp = p.specs[p.spec]; if (!sp.sets[i]) return; const was = sp.setIdx; sp.setIdx = i; sp.bar = sp.sets[i].bar; p.bar = sp.bar; if (!noGear && was !== i) this.wearLinked(p); },
  // the gear set linked to the active bar set, or else to the active talent setup
  linkedGear(p) { const sp = p.specs[p.spec], st = sp.sets[sp.setIdx]; return this.gearSetIdx(p, st.gearSet) >= 0 ? st.gearSet : this.gearSetIdx(p, sp.gearSet) >= 0 ? sp.gearSet : null; },
  wearLinked(p) { const id = this.linkedGear(p); if (id === null) return false; const i = this.gearSetIdx(p, id), st = this.gearSetStatus(p, p.armory[i]);
    if (Object.values(st).every(v => v === 'on')) return true; if (p.combatT > 0) { this.msg(`Gear set ${p.armory[i].name} will not swap in combat.`, 'bad'); return true; } this.equipGearSet(p, i); return true; },
  gearSetIdx(p, id) { return id == null || !p.armory ? -1 : p.armory.findIndex(a => a.id === id); },
  nextBarSet() { const p = this.player(), sp = p.specs[p.spec]; this.barSet((sp.setIdx + 1) % sp.sets.length); this.msg(`Action bar: ${sp.sets[sp.setIdx].name}`, 'info'); },
  addBarSet(name, empty) { const p = this.player(), sp = p.specs[p.spec]; if (sp.sets.length >= 4) return false; sp.sets.push({ name: name || `Set ${sp.sets.length + 1}`, bar: empty ? new Array(sp.bar.length).fill(null) : [...sp.bar] }); this.barSet(sp.sets.length - 1, true); return true; },
  removeBarSet(i) { const p = this.player(), sp = p.specs[p.spec]; if (sp.sets.length <= 1) return false; sp.sets.splice(i, 1); this.barSet(Math.min(sp.setIdx >= i ? Math.max(0, sp.setIdx - 1) : sp.setIdx, sp.sets.length - 1)); return true;
  },
  tal(p, id) { return p.specs ? p.specs[p.spec].pts[id] || 0 : 0; },
  talentPoints(p) { return Math.max(0, p.level - TALENT_START + 1); },
  spentIn(p, tree, spec = p.spec) { const T = treesOf(p)[tree]; if (!T) return 0; return T.talents.reduce((n, t) => n + (p.specs[spec].pts[t.id] || 0), 0); },
  spent(p, spec = p.spec) { return Object.keys(treesOf(p)).reduce((n, k) => n + this.spentIn(p, k, spec), 0); },
  mainTree(p, spec = p.spec) { let best = null, bn = 0; for (const k in treesOf(p)) { const n = this.spentIn(p, k, spec); if (n > bn) { bn = n; best = k; } } return best; },
  knows(p, k) { if (p.known.includes(k)) return true; const TS = treeSkillsOf(p); for (const tk in TS) for (const [a, n] of TS[tk]) if (a === k && this.spentIn(p, tk) >= n) return true; const TT = treesOf(p); for (const tk in TT) for (const t of TT[tk].talents) if (t.ability === k && this.tal(p, t.id)) return true; return false; },
  canLearnTalent(p, tree, t) { const r = this.tal(p, t.id); return r < t.max && this.spent(p) < this.talentPoints(p) && this.spentIn(p, tree) >= (t.tier - 1) * 2; },
  treeSkillsUnlocked(p, tree) { return (treeSkillsOf(p)[tree] || []).filter(([a, n]) => this.spentIn(p, tree) >= n).map(([a]) => a); },
  learnTalent(tree, id) {
    const p0 = this.player(), before = this.treeSkillsUnlocked(p0, tree), ok = this.learnTalentRaw(tree, id);
    if (ok) for (const a of this.treeSkillsUnlocked(p0, tree)) if (!before.includes(a)) { const bar = p0.specs[p0.spec].bar; if (!bar.includes(a)) { const usable = k => !k || k === 'bread' || k === 'potion' || k === 'hearth' || k === 'mount' || this.knows(p0, k); let e = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].find(i => !bar[i]); if (e === undefined) e = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].find(i => !usable(bar[i])); if (e !== undefined) bar[e] = a; } this.msg(`New ${TREES[tree].name} skill: ${ABILITIES[a].name}!`, 'good'); }
    return ok;
  },
  learnTalentRaw(tree, id) {
    const p = this.player(), t = treesOf(p)[tree].talents.find(x => x.id === id); if (!t || !this.canLearnTalent(p, tree, t)) return false;
    const pts = p.specs[p.spec].pts; pts[id] = (pts[id] || 0) + 1;
    if (t.ability && pts[id] === 1) { const e = p.bar.indexOf(null); if (e >= 0) p.bar[e] = t.ability; }
    this.recalc(p); this.emit({ t: 'sfx', k: 'buff' }); return true;
  },
  resetTalents() {
    const p = this.player(), sp = p.specs[p.spec];
    const gone = new Set(); for (const tk in treesOf(p)) for (const t of treesOf(p)[tk].talents) if (t.ability) gone.add(t.ability); for (const tk in treeSkillsOf(p)) for (const [a] of treeSkillsOf(p)[tk]) gone.add(a);
    for (const st of sp.sets) for (let i = 0; i < st.bar.length; i++) if (gone.has(st.bar[i])) st.bar[i] = null; p.util = p.util.map(k => gone.has(k) ? null : k);
    sp.pts = {}; p.bar = sp.bar; this.recalc(p); this.msg('Your talents have been reset. Spend your points again from the talent screen.', 'info');
  },
  startSwitch(i) {
    const p = this.player(); if (i === p.spec || p.dead) return;
    if (p.combatT > 0) { this.msg('You cannot change setups in combat.', 'bad'); return; }
    p.casting = { k: 'spec', i, left: 2.5, total: 2.5, name: `Switching to ${this.specName(p, i)}` }; p.auto = false;
  },
  specName(p, i) { const t = this.mainTree(p, i), T = t && treesOf(p)[t]; return T ? `${T.name} (${T.role === 'tank' ? 'tank' : T.role === 'heal' ? 'healer' : 'damage'})` : p.specs[i].name; },
  specRole(p) { const t = this.mainTree(p); return t ? treesOf(p)[t].role : CLASSES[p.cls].roles[0]; },
  finishSwitch(i) {
    const p = this.player(), old = p.specs[p.spec];
    old.gear = {}; for (const s of SLOTS) if (p.gear[s]) old.gear[s] = p.gear[s].id; // remember what this setup wears
    p.spec = i; const sp = p.specs[i]; p.bar = sp.bar;
    if (!this.wearLinked(p)) for (const s of SLOTS) { const id = sp.gear[s]; if (!id || (p.gear[s] && p.gear[s].id === id)) continue; const bi = p.bags.findIndex(b => b && b.id === id); if (bi >= 0) this.equip(p, bi, true); }
    this.recalc(p); this.msg(`You are now using ${this.specName(p, i)}.`, 'good'); this.emit({ t: 'sfx', k: 'buff' }); this.emit({ t: 'equip' });
  },
  armorCut(armor, lvl) { return armor / (armor + 60 + 45 * lvl); },
  buff(e, k) { return e.buffs.find(b => b.k === k); },
  addBuff(e, k, extra = {}) { const B = BUFFS[k]; const old = this.buff(e, k); if (old) { old.left = B.dur; Object.assign(old, extra); return old; } const b = { k, left: B.dur, tickT: B.tick || 0, ...extra }; e.buffs.push(b); if (e.kind === 'player') this.recalc(e); return b; },
  speedOf(e) { let s = e.kind === 'player' ? 5 * (e.leg && e.leg.swift ? 1.15 : 1) : e.kind === 'ally' ? 5.3 : MOBS[e.type].speed * (e.state === 'evade' ? 1.8 : 1); for (const b of e.buffs) if (BUFFS[b.k].speed) s *= BUFFS[b.k].speed; return s; },
  stunned(e) { return !!(this.buff(e, 'stun') || this.buff(e, 'poly')); },

  // ---------- movement with sliding collision
  move(e, dx, dy, dt) {
    const L = Math.hypot(dx, dy); if (!L) return false; const sp = this.speedOf(e) * dt; const mx = dx / L * Math.min(sp, L), my = dy / L * Math.min(sp, L);
    const z = this.s.zone, r = 0.3; let moved = false;
    const ok = (x, y) => Zone.walk(z, x - r, y) && Zone.walk(z, x + r, y) && Zone.walk(z, x, y - r * 0.5) && Zone.walk(z, x, y + r * 0.3);
    if (ok(e.x + mx, e.y)) { e.x += mx; moved = true; }
    if (ok(e.x, e.y + my)) { e.y += my; moved = true; }
    if (Math.abs(mx) > 0.001) e.facing = mx > 0 ? 1 : -1;
    e.moving = moved; return moved;
  },
  // ---------- pathfinding: A* over the tile grid, used whenever the straight line is blocked
  clearLine(a, bx, by) { const z = this.s.zone, d = Math.hypot(bx - a.x, by - a.y), n = Math.ceil(d / 0.35); for (let k = 1; k <= n; k++) { const x = a.x + (bx - a.x) * k / n, y = a.y + (by - a.y) * k / n; if (!Zone.walk(z, x, y)) return false; } return true; },
  findPath(sx, sy, tx, ty, limit = 16000) {
    const z = this.s.zone, W = z.W, H = z.H, s = Math.floor(sy) * W + Math.floor(sx); let t = Math.floor(ty) * W + Math.floor(tx);
    const free = i => !z.obs[i];
    if (!free(t)) { let best = -1, bd = 1e9; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const x = Math.floor(tx) + dx, y = Math.floor(ty) + dy; if (x < 0 || y < 0 || x >= W || y >= H) continue; const i = y * W + x; if (free(i) && Math.hypot(dx, dy) < bd) { bd = Math.hypot(dx, dy); best = i; } } if (best < 0) return null; t = best; }
    // A* over the tile grid with a binary heap (dungeons are big, so this has to stay quick)
    const N = W * H; if (!this._pg || this._pg.length !== N) { this._pg = new Float64Array(N); this._pp = new Int32Array(N); this._ps = new Uint32Array(N); this._pc = new Uint32Array(N); this._pgen = 0; }
    const G = this._pg, P = this._pp, S = this._ps, C = this._pc, gen = ++this._pgen, tX = t % W, tY = (t / W) | 0; let n = 0;
    const hk = [], hv = []; const push = (k, v) => { let i = hk.length; hk.push(k); hv.push(v); while (i > 0) { const pi = (i - 1) >> 1; if (hk[pi] <= k) break; hk[i] = hk[pi]; hv[i] = hv[pi]; i = pi; } hk[i] = k; hv[i] = v; };
    const pop = () => { const v = hv[0], lk = hk.pop(), lv = hv.pop(); if (hk.length) { let i = 0; const L = hk.length; for (;;) { let c = 2 * i + 1; if (c >= L) break; if (c + 1 < L && hk[c + 1] < hk[c]) c++; if (hk[c] >= lk) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c; } hk[i] = lk; hv[i] = lv; } return v; };
    S[s] = gen; G[s] = 0; P[s] = -1; push(0, s);
    while (hk.length && n++ < limit) {
      const cur = pop(); if (C[cur] === gen) continue; C[cur] = gen;
      if (cur === t) { const out = []; let c = t; while (c !== s && c >= 0) { out.push([(c % W) + 0.5, ((c / W) | 0) + 0.5]); c = P[c]; } return out.reverse(); }
      const cx = cur % W, cy = (cur / W) | 0, gc = G[cur];
      for (let d = 0; d < 8; d++) { const dx = DIRS8[d][0], dy = DIRS8[d][1];
        const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const ni = ny * W + nx; if (!free(ni) || C[ni] === gen) continue;
        if (dx && dy && (!free(cy * W + nx) || !free(ny * W + cx))) continue;
        const ng = gc + (dx && dy ? 1.414 : 1); if (S[ni] !== gen || ng < G[ni]) { S[ni] = gen; G[ni] = ng; P[ni] = cur; push(ng + Math.hypot(nx - tX, ny - tY), ni); }
      }
    }
    return null;
  },
  // walk toward a point, around obstacles when needed
  seek(e, tx, ty, dt) {
    if (this.clearLine(e, tx, ty)) { e.path = null; return this.move(e, tx - e.x, ty - e.y, dt); }
    const goalMoved = !e.pathGoal || Math.hypot(e.pathGoal[0] - tx, e.pathGoal[1] - ty) > 1.5;
    if (!e.path || goalMoved || (this.s.t - (e.pathT || 0)) > 1.2) { e.path = this.findPath(e.x, e.y, tx, ty); e.pathGoal = [tx, ty]; e.pathT = this.s.t; }
    if (!e.path || !e.path.length) return this.move(e, tx - e.x, ty - e.y, dt);
    let wp = e.path[0]; while (e.path.length > 1 && this.clearLine(e, e.path[1][0], e.path[1][1])) { e.path.shift(); wp = e.path[0]; } // skip waypoints we can see past
    if (Math.hypot(wp[0] - e.x, wp[1] - e.y) < 0.35) { e.path.shift(); if (!e.path.length) return false; wp = e.path[0]; }
    return this.move(e, wp[0] - e.x, wp[1] - e.y, dt);
  },
  // ---------- damage
  hurt(src, dst, amount, opts = {}) {
    if (dst.hp <= 0) return 0;
    let dmg = amount;
    if (dst.kind === 'ally') dmg *= dst.role === 'tank' ? 0.55 : 0.85;
    if (dst.kind === 'player') { dmg *= (1 - this.armorCut(dst.stats.armor, src ? src.level : 1)) * (dst.leg && dst.leg.bulwark ? 0.9 : 1) * (1 - (dst.dr || 0) / 100); if (this.buff(dst, 'mounted')) this.dismount(dst); }
    if (dst.kind !== 'mob') for (const b of dst.buffs) { const t = BUFFS[b.k] && BUFFS[b.k].dmgTaken; if (t !== undefined) dmg *= t; }
    if (dmg <= 0.01) { this.float(dst.x, dst.y, 'Immune', '#cfe6ff'); return 0; }
    for (const b of dst.buffs) { const tk = BUFFS[b.k] && BUFFS[b.k].taken; if (tk) dmg *= tk; }
    if (opts.spell && src && src.buffs) for (const b of src.buffs) { const sd = BUFFS[b.k] && BUFFS[b.k].spellDmg; if (sd) dmg *= sd; }
    if (dst.kind === 'mob') { const sd = this.buff(dst, 'sunder'); if (sd) dmg *= 1 + 0.04 * (sd.n || 1); if (src && src.kind === 'player' && this.buff(dst, 'smash')) dmg *= 1.15; }
    if (src && src.buffs) { for (const b of src.buffs) { const dd = BUFFS[b.k] && BUFFS[b.k].dmgDealt; if (dd) dmg *= dd; } if (src.kind === 'mob' && src.raging && src.hp < src.hpMax * 0.3) dmg *= 1.5; if (src.kind === 'player' && this.buff(src, 'enrage')) dmg *= 1 + 0.04 * this.tal(src, 'enrage'); }
    const raw = dmg;
    const crit = !opts.noCrit && Math.random() < (src && src.kind === 'player' ? src.crit + (opts.critBonus || 0) : 0.05);
    if (crit) dmg *= src && src.kind === 'player' ? 2 + 0.15 * this.tal(src, 'impale') + ((src.fx && src.fx.critDmg) || 0) / 100 : 2; dmg = Math.max(1, Math.round(dmg));
    const ab = dst.kind !== 'mob' && dst.buffs.find(b => b.k === 'absorb' && b.amt > 0); if (ab) { const a = Math.min(ab.amt, dmg); ab.amt -= a; dmg -= a; if (ab.amt <= 0) ab.left = 0; if (dmg <= 0) { this.float(dst.x, dst.y, 'Absorbed', '#ffe68a'); return 0; } }
    if (crit && src && src.kind === 'player' && dst.kind === 'mob') {
      if (this.tal(src, 'enrage')) this.addBuff(src, 'enrage'); if (this.tal(src, 'flurry')) this.addBuff(src, 'flurry');
      const bc = this.tal(src, 'bloodcraze'); if (bc) { const h = Math.round(src.hpMax * 0.02 * bc); src.hp = Math.min(src.hpMax, src.hp + h); }
      if (this.tal(src, 'frenzy')) src.res = Math.min(100, src.res + 6);
    }
    if (src && src.kind === 'player' && dst.kind === 'mob' && opts.melee) {
      const dw = this.tal(src, 'deepwounds'); if (crit && dw) this.addBuff(dst, 'deepwounds', { src: src.id, amt: Math.max(1, Math.round(dmg * dw * 0.25 / 3)) });
      const sw = this.buff(src, 'sweeping'); if (sw && !opts.sweep) { const o = this.s.ents.find(m => m.kind === 'mob' && m !== dst && m.state !== 'dead' && m.hp > 0 && dist(m, dst) < 2.6); if (o) { sw.n = (sw.n ?? 5) - 1; if (sw.n <= 0) sw.left = 0; this.hurt(src, o, raw, { melee: true, sweep: true }); } }
    }
    if (dst.kind === 'mob' && !opts.noCrit && dst.buffs.length) dst.buffs = dst.buffs.filter(b => b.k !== 'fear' && b.k !== 'poly');
    dst.hp = Math.max(0, dst.hp - dmg);
    const p = this.player();
    if (dst.kind === 'mob' && src && (src.kind === 'player' || src.kind === 'ally')) { this.addThreat(dst, src, dmg); if (src.kind === 'ally' && dst.state === 'idle') this.aggro(dst, src); }
    if (dst.kind === 'ally') { this.float(dst.x, dst.y, `-${dmg}`, '#ff9a8a', false); if (dst.hp <= 0) { dst.dead = true; dst.deadT = 0; dst.buffs = []; this.msg(`${dst.name} has fallen!`, 'bad'); } return dmg; }
    if (dst.kind === 'player') { this.retaliate(dst, src); p.combatT = 6; if (p.cls === 'warrior') p.res = Math.min(100, p.res + dmg / Math.max(1, p.hpMax) * 60 * (1 + 0.15 * this.tal(p, 'defiance'))); this.float(dst.x, dst.y, `-${dmg}`, '#ff6b5a', crit); }
    else { this.float(dst.x, dst.y, `${dmg}${crit ? '!' : ''}`, opts.color || (crit ? '#ffd76a' : '#ffffff'), crit); if (src === p) { p.combatT = 6; if (dst.state === 'idle') this.aggro(dst, p); } }
    if (src && src.kind === 'player' && src.leg && dst.kind === 'mob' && !opts.leg) { const L = src.leg;
      if (L.lifesteal) src.hp = Math.min(src.hpMax, src.hp + Math.max(1, Math.round(dmg * 0.06)));
      if (L.flame && Math.random() < 0.15 && dst.hp > 0) this.hurt(src, dst, raw * 0.35 + src.level, { leg: true, noCrit: true, spell: true, color: '#ff8a3a' });
      if (L.storm && Math.random() < 0.12) { this.emit({ t: 'aoe', x: dst.x, y: dst.y, r: 3.5 }); for (const o of this.s.ents.filter(m => m.kind === 'mob' && m !== dst && m.hp > 0 && m.state !== 'dead' && dist(m, dst) < 3.5).slice(0, 2)) this.hurt(src, o, raw * 0.5, { leg: true, noCrit: true, spell: true, color: '#9fd8ff' }); } }
    if (dst.hp <= 0) this.die(dst, src);
    return dmg;
  },
  dismount(p) { p.buffs = p.buffs.filter(b => b.k !== 'mounted'); this.recalc(p); this.emit({ t: 'mount', on: false }); },
  interruptMob(m, by) { if (!m.casting) return; m.casting = null; m.mechT = Math.max(m.mechT || 0, 4); this.float(m.x, m.y - 1, 'Interrupted', '#ffe9a8', true); if (by) this.msg(`${by.name || 'You'} interrupted ${this.mobName(m)}!`, 'good'); },
  // a telegraphed attack: a red circle on the ground that explodes after a moment; step out of it
  tele(m, x, y, r, delay, dmg, text) { this.s.teles.push({ x, y, r, t: delay, dur: delay, dmg, src: m.id }); if (text) this.msg(text, 'bad'); this.emit({ t: 'tele', x, y, r, dur: delay }); },
  updateTeles(dt) { const s = this.s; if (!s.teles.length) return;
    for (const T of s.teles) { T.t -= dt; if (T.t > 0) continue; const src = this.ent(T.src); this.emit({ t: 'aoe', x: T.x, y: T.y, r: T.r, boom: true });
      if (src && src.hp > 0) for (const e of this.partyAlive()) if (Math.hypot(e.x - T.x, e.y - T.y) < T.r) this.hurt(src, e, T.dmg * rnd(0.9, 1.1), { noCrit: true }); }
    s.teles = s.teles.filter(T => T.t > 0); },
  // boss mechanics: returns true while the boss is busy casting
  bossTick(m, M, t, dt) {
    const hpf = m.hp / m.hpMax, d = this.s.diff || 0, nm = this.mobName(m);
    if (!m.enraged && hpf < 0.25) { m.enraged = true; m.dmgMult *= 1.3; this.msg(`${nm} becomes enraged!`, 'bad'); this.float(m.x, m.y - 1, 'Enraged!', '#ff5a3a', true); }
    if (m.casting) { m.moving = false; m.casting.left -= dt; if (m.casting.left <= 0) { m.casting = null; const h = Math.round(m.hpMax * (0.08 + 0.02 * d)); m.hp = Math.min(m.hpMax, m.hp + h); this.float(m.x, m.y - 0.6, `+${h}`, '#6fdc6a', true); this.msg(`${nm} heals!`, 'bad'); } return true; }
    m.mechT = (m.mechT ?? 7) - dt; if (m.mechT > 0) return false;
    const list = (m.mech || M.mech).filter(k => k !== 'frenzy' || hpf < 0.7); m.mechI = (m.mechI || 0) + 1; const k = list[m.mechI % list.length]; m.mechT = Math.max(5.5, 11 - d * 1.5) + Math.random() * 3;
    const hit = (M.dmg + M.dmgL * (m.level - 1)) * m.dmgMult, party = this.partyAlive();
    switch (k) {
      case 'slam': this.tele(m, t.x, t.y, 3, 1.9, hit * 2.4, `${nm} raises a crushing slam. Get out of the circle!`); break;
      case 'cleave': { const a = Math.atan2(t.y - m.y, t.x - m.x); this.tele(m, m.x + Math.cos(a) * 1.9, m.y + Math.sin(a) * 1.9, 2.7, 1.5, hit * 1.8, `${nm} winds up a cleave!`); break; }
      case 'spray': { const vs = party.filter(e => !this.isTank(e)); const v = vs.length ? vs[Math.floor(Math.random() * vs.length)] : t; this.tele(m, v.x, v.y, 2.5, 1.7, hit * 1.6, `${nm} targets ${v.kind === 'player' ? 'you' : v.name}!`); break; }
      case 'summon': { const n = 2 + (d >= 2 ? 1 : 0); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28; let x = m.x + Math.cos(a) * 2.2, y = m.y + Math.sin(a) * 2.2; if (!Zone.walk(this.s.zone, x, y)) { x = m.x; y = m.y; } const ad = this.spawnMob(m.adds || M.adds || 'spider', Math.max(1, m.level - 1 - (DIFF[d].lv)), x, y, { temp: true }); this.aggro(ad, t); }
        this.msg(`${nm} calls for help!`, 'bad'); break; }
      case 'heal': if (hpf > 0.9) break; m.casting = { k: 'heal', left: 2.6, dur: 2.6 }; this.msg(`${nm} begins to heal. Stun or interrupt it!`, 'bad'); this.float(m.x, m.y - 1, 'Casting heal…', '#9cff9c'); return true;
      case 'burn': { const amt = Math.max(1, Math.round(hit * 0.3)); for (const e of party) if (dist(e, m) < 14) this.addBuff(e, 'bossburn', { src: m.id, amt }); this.msg(`${nm} sets everyone ablaze!`, 'bad'); this.emit({ t: 'aoe', x: m.x, y: m.y, r: 6 }); break; }
      case 'nova': this.tele(m, m.x, m.y, 6.5, 2.6, hit * 2.2, `${nm} gathers power for a nova. Run away from it!`); break;
      case 'meteor': { const vs = [...party].sort(() => Math.random() - 0.5).slice(0, 3); for (const v of vs) this.tele(m, v.x, v.y, 2.4, 2.2, hit * 1.9); this.msg(`${nm} calls down meteors!`, 'bad'); break; }
      case 'void': { const a0 = Math.random() * 6.28; for (let k = 0; k < 4; k++) { const a = a0 + k * Math.PI / 2; this.tele(m, m.x + Math.cos(a) * 4, m.y + Math.sin(a) * 4, 2.6, 2.4, hit * 1.7); } this.tele(m, m.x, m.y, 1.8, 2.4, hit * 1.7); this.msg(`${nm} tears open the void. Find a gap!`, 'bad'); break; }
      case 'frenzy': this.addBuff(m, 'bossfrenzy'); this.msg(`${nm} goes into a frenzy!`, 'bad'); this.float(m.x, m.y - 1, 'Frenzy!', '#ff9a3a', true); break;
    }
    return false;
  },
  // fight back: with no living enemy targeted, turn on whatever is attacking you
  retaliate(p, src) {
    if (!p.autoRetaliate || p.dead || p.casting || !src || src.kind !== 'mob' || src.hp <= 0) return;
    const t = p.target && this.ent(p.target); if (t && t.kind === 'mob' && t.hp > 0 && t.state !== 'dead') return;
    if (p.goto || p.chase || (p.input && (p.input.x || p.input.y))) return; // you are busy going somewhere: don't override
    p.target = src.id; p.auto = true;
  },
  attackers(p) { return this.s.ents.filter(m => m.kind === 'mob' && m.state === 'chase' && m.target === p.id && m.hp > 0); },
  aggro(m, p) {
    if (m.state === 'dead' || m.state === 'evade') return; m.state = 'chase'; m.target = p.id; this.addThreat(m, p, 1);
    if (m.pack) { for (const o of this.s.ents) if (o.kind === 'mob' && o.pack === m.pack && o !== m && o.state === 'idle') { o.state = 'chase'; o.target = p.id; this.addThreat(o, p, 1); } return; } // a dungeon pack comes as one
    let mate = null, md = 2.8; for (const o of this.s.ents) if (o.kind === 'mob' && o !== m && o.state === 'idle' && o.type === m.type && !this.buff(o, 'fear')) { const d = dist(o, m); if (d < md) { md = d; mate = o; } }
    if (mate) { mate.state = 'chase'; mate.target = p.id; } // one packmate joins in, not the whole camp
  },
  die(e, killer) {
    if (e.kind === 'player') { e.dead = true; e.auto = false; e.target = null; const Zd = ZONES[this.s.zoneId]; this.msg(`You have died. Release your spirit to return to ${Zd.dungeon ? 'the dungeon entrance' : AREAS[Zd.town].name}.`, 'bad');
      for (const m of this.s.ents) if (m.kind === 'mob' && m.target === e.id) this.evade(m); return; }
    e.state = 'dead'; e.deadAt = this.s.t; e.buffs = [];
    if (e.casting) e.casting = null; if (e.boss) this.s.teles = this.s.teles.filter(T => T.src !== e.id);
    if (e.dungeon && !e.boss && !e.temp && this.affixes().includes('bolstering')) for (const o of this.s.ents) if (o.kind === 'mob' && o !== e && !o.boss && o.hp > 0 && o.state !== 'dead' && dist(o, e) < 8) { o.dmgMult *= 1.15; o.hpMax = Math.round(o.hpMax * 1.15); o.hp = Math.round(o.hp * 1.15); this.float(o.x, o.y - 1, 'Bolstered', '#ff9a3a'); }
    const p = this.player(); if (e.rare || e.wb || e.ev) this.specialDeath(e, killer); if (e.temp) { e.respawn = Infinity; e.loot = null; if (p) { const xp = Math.round(this.mobXp(e, p) * 0.3); if (xp) this.gainXp(p, xp); } return; }
    if (!p || (killer !== p && !(killer && killer.kind === 'ally'))) { e.respawn = this.s.t + (e.dungeon ? 3600 : 120); return; }
    p.kills++; p.victoryT = BUFFS.victory.dur;
    const xp = this.mobXp(e, p); if (xp) { this.gainXp(p, xp); this.float(e.x, e.y - 1.6, `+${xp} XP`, '#b48cff'); }
    e.loot = this.rollLoot(e, p); e.respawn = e.rare || e.wb || e.ev ? Infinity : this.s.t + (e.dungeon ? 3600 : e.elite ? 420 : 120); this.killMats(e, p);
    if (p.autoLoot !== false && dist(p, e) < 4) this.lootCorpse(e, 4); // auto-loot: your own kills go straight into your bags
    this.questEvent('kill', e.type, e);
    if (p.target === e.id) { p.auto = false; }
    if (e.boss && ZONES[this.s.zoneId].dungeon) { const Z = ZONES[this.s.zoneId], zid = this.s.zoneId, d = this.s.diff || 0; for (const o of this.s.ents) if (o.kind === 'mob' && o.temp && o.hp > 0) { o.hp = 0; o.state = 'dead'; o.deadAt = this.s.t; o.respawn = Infinity; }
      if (Z.bosses[Z.bosses.length - 1] === e.type && Z.mythicDg) { p.mythic = p.mythic || {}; const k = this.s.key || 0, best = p.mythic[zid] || 0; if (k + 1 > best) p.mythic[zid] = Math.min(MYTHIC_MAX, k + 1);
        this.msg(`${Z.name} +${k} cleared!${k + 1 > best && k < MYTHIC_MAX ? ` Keystone +${k + 1} unlocked.` : ''}`, 'quest'); this.emit({ t: 'cleared', zone: zid, diff: 2, key: k }); }
      else if (Z.bosses[Z.bosses.length - 1] === e.type) { p.clears = p.clears || {}; p.clears[zid] = Math.max(p.clears[zid] || 0, d + 1); this.msg(`${Z.name} (${DIFF[d].name}) cleared!${d < 2 && p.clears[zid] === d + 1 ? ` ${DIFF[d + 1].name} difficulty unlocked.` : ''}`, 'quest'); this.emit({ t: 'cleared', zone: zid, diff: d }); } }
  },
  // the living party member with the most threat on this monster (switching needs 10% more, like the real thing)
  topThreat(m, cur) {
    let best = null, bv = -1; const th = m.threat || {};
    for (const e of this.partyAlive()) { const v = th[e.id] || 0; if (v > bv) { bv = v; best = e; } }
    if (cur && !cur.dead && cur.hp > 0 && best && best !== cur && bv < (th[cur.id] || 0) * 1.1) return cur;
    return bv > 0 ? best : (cur && !cur.dead && cur.hp > 0 ? cur : null);
  },
  partyAlive() { const p = this.s.player, out = []; if (p && !p.dead) out.push(p); for (const e of this.s.ents) if (e.kind === 'ally' && !e.dead) out.push(e); return out; },
  isTank(e) { return e.kind === 'ally' ? e.role === 'tank' : e.partyRole === 'tank'; },
  addThreat(m, src, amt) { if (!m.threat) m.threat = {}; m.threat[src.id] = (m.threat[src.id] || 0) + amt * (this.isTank(src) ? (src.kind === 'ally' ? 3 : 2.5) : 1) * (src.leg && src.leg.bulwark ? 1.2 : 1); },
  evade(m) { if (m.boss) { if (m.enraged) m.dmgMult /= 1.3; m.enraged = false; m.casting = null; m.mechT = 7; this.s.teles = this.s.teles.filter(T => T.src !== m.id); for (const o of this.s.ents) if (o.kind === 'mob' && o.temp && o.hp > 0) { o.hp = 0; o.state = 'dead'; o.deadAt = this.s.t; o.respawn = Infinity; } }
    m.state = 'evade'; m.target = null; m.threat = {}; this.float(m.x, m.y, 'Evade', '#cfd8ff'); },
  mobXp(m, p) { const diff = p.level - m.level; if (diff >= 6) return 0; const base = 45 + 5 * m.level + Math.max(0, m.level - 9) * 14; return Math.round(base * Math.max(0.15, 1 - diff * 0.15) * (diff < 0 ? 1 + -diff * 0.1 : 1) * (m.elite ? 2.5 : 1)); },
  gainXp(p, n) {
    if (p.level >= MAX_LEVEL) return; p.xp += n;
    while (p.level < MAX_LEVEL && p.xp >= XP_NEXT[p.level]) {
      p.xp -= XP_NEXT[p.level]; p.level++; this.recalc(p); p.hp = p.hpMax; if (this.profCatchUp) this.profCatchUp(p, true);
      this.emit({ t: 'level', level: p.level }); const learn = Object.entries(ABILITIES).filter(([k, A]) => A.lvl === p.level && A.train).map(([, A]) => A.name);
      this.msg(`You reached level ${p.level}!${learn.length ? ` New skills await at the trainer: ${learn.join(', ')}.` : ''}`, 'good');
    }
    if (p.level >= MAX_LEVEL) p.xp = 0;
  },
  // ---------- loot
  rollLoot(m, p) {
    if (m.dungeon) return this.rollDungeonLoot(m, p); if (m.rare || m.wb) return this.rollSpecialLoot(m, p);
    const M = MOBS[m.type], L = { gold: Math.round(rnd(1, 3) * m.level * (m.elite ? 6 : 1)), items: [] };
    if (Math.random() < 0.55) { const j = JUNK[M.loot][Math.floor(Math.random() * JUNK[M.loot].length)]; L.items.push({ name: j.n, junk: true, value: j.v + m.level, n: 1 }); }
    const gearChance = m.elite ? 1 : 0.1;
    const SL = CLASS_SLOTS[p.cls], R2s = CLASSES[p.cls].roles;
    if (Math.random() < gearChance) L.items.push(this.makeItem(SL[Math.floor(Math.random() * SL.length)], m.level, m.elite ? (Math.random() < 0.3 ? 3 : 2) : this.rollRarity()));
    if (m.elite) L.items.push(this.makeItem(SL[Math.floor(Math.random() * SL.length)], m.level, 2, R2s.length > 1 && L.items.some(i => i.role === R2s[0]) ? R2s[1] : R2s[0])); // elites drop one piece for each of your roles
    if (Math.random() < 0.08) L.items.push({ cons: 'potion', n: 1 });
    for (const qk in p.quests) { const q = QUESTS[qk], st = p.quests[qk]; if (st.state === 'active' && q.kind === 'collect' && q.mob === m.type && st.count < q.n && Math.random() < q.chance) L.items.push({ quest: qk, name: q.item, n: 1 }); }
    return L;
  },
  rollDungeonLoot(m, p) {
    const M = MOBS[m.type], Z = ZONES[this.s.zoneId], L = { gold: Math.round(rnd(2, 5) * m.level * (m.elite ? 8 : 1)), items: [] }, tag = it => { it.from = Z.name; return it; };
    if (Math.random() < 0.45) { const j = JUNK[M.loot][Math.floor(Math.random() * JUNK[M.loot].length)]; L.items.push({ name: j.n, junk: true, value: j.v + m.level * 2, n: 1 }); }
    const DF = DIFF[this.s.diff || 0], key = this.s.key || 0, il = m.level + 1 + DF.ilvl + (Z.mythicDg ? 6 + Math.min(20, key) * 2 : 0) + (Z.raid ? 14 : 0), SL = CLASS_SLOTS[p.cls], anySlot = () => SL[Math.floor(Math.random() * SL.length)];
    if (m.boss) { // every boss: two rare pieces, one for each role; a chance of epic, and on Mythic a rare chance of a legendary
      const final = Z.bosses[Z.bosses.length - 1] === m.type, epic = Z.raid || Math.random() < (Z.mythicDg ? Math.min(1, 0.6 + key * 0.04 + (final ? 0.3 : 0)) : DF.epic[final ? 1 : 0]), slots = [...SL].sort(() => Math.random() - 0.5), rl = CLASSES[p.cls].roles;
      L.items.push(tag(this.makeItem(slots[0], il, epic ? 4 : 3, rl[rl.length - 1])), tag(this.makeItem(slots[1], il, 3, rl[0])));
      if (epic) this.msg(`${M.name} dropped something epic!`, 'good');
      if (Z.raid || Z.mythicDg) { const extra = Z.raid ? (final ? 2 : 1) : key >= 10 ? 1 : 0; for (let k = 0; k < extra; k++) L.items.push(tag(this.makeItem(slots[2 + k] || anySlot(), il, Math.random() < 0.5 ? 4 : 3, rl[k % rl.length])));
        for (const it of L.items) if (it.slot && it.slot !== 'shield' && Math.random() < 0.6) it.sockets = (it.sockets || 0) + 1; }
      const legC = Z.raid ? (final ? 0.25 : 0.08) : Z.mythicDg ? Math.min(0.3, 0.02 + key * 0.012 + (final ? 0.05 : 0)) : DF.leg[final ? 1 : 0];
      if (Math.random() < legC) { L.items.push(tag(this.makeLegendary(slots[2] || slots[0], il + 2, p))); this.msg(`${M.name} dropped a LEGENDARY item!`, 'good'); }
      L.gold = Math.round(L.gold * (1 + DF.ilvl / 3));
    } else if (m.champ) { if (Math.random() < 0.45) L.items.push(tag(this.makeItem(anySlot(), il - 1, Math.random() < 0.25 + 0.1 * (this.s.diff || 0) ? 3 : 2))); }
    else if (Math.random() < 0.25) L.items.push(tag(this.makeItem(anySlot(), il - 1, Math.max(2, this.rollRarity()))));
    if (Math.random() < 0.12) L.items.push({ cons: 'potion', n: 1 });
    for (const qk in p.quests) { const q = QUESTS[qk], st = p.quests[qk]; if (st.state === 'active' && q.kind === 'collect' && q.mob === m.type && st.count < q.n && Math.random() < q.chance) L.items.push({ quest: qk, name: q.item, n: 1 }); }
    return L;
  },
  // an item's stats with its gems and enchant added
  itemStats(it) { if (!it.gems && !it.ench) return it.stats || {}; const o = { ...(it.stats || {}) }, main = CLASSES[(this.s && this.s.player && this.s.player.cls) || it.cls || 'warrior'].main, add = (k, v) => { k = k === 'main' ? main : k; o[k] = (o[k] || 0) + v; };
    for (const g of it.gems || []) if (g && GEM_CUTS[g.cut]) add(GEM_CUTS[g.cut].stat, GEM_CUTS[g.cut].vals[g.t - 1]); if (it.ench && ENCHANTS[it.ench.k]) add(ENCHANTS[it.ench.k].stat, ENCHANTS[it.ench.k].vals[it.ench.t - 1]); return o; },
  // how good an item is for you right now: your class, and the role of the setup you are in
  itemScore(p, it) {
    if (!it || !it.slot) return 0; const role = this.specRole(p), main = CLASSES[p.cls].main, st = this.itemStats(it);
    const W = role === 'tank' ? { sta: 1.6, armor: 0.06, dodge: 1.4, parry: 1.4, block: 1.2, blockv: 0.25, str: 0.6, agi: 0.5, hit: 0.5, crit: 0.4, haste: 0.4, int: 0.1, spirit: 0.1 }
      : role === 'heal' ? { int: 1.5, spirit: 1.1, sta: 0.6, crit: 1, haste: 1.1, armor: 0.01, hit: 0.2, str: 0, agi: 0 }
      : { [main]: 1.5, sta: 0.55, crit: 1.2, hit: 1.1, haste: 1.1, armor: 0.01, dodge: 0.2, parry: 0.2, block: 0, blockv: 0 };
    let sc = 0; for (const k in st) sc += st[k] * (W[k] ?? 0.1);
    if (it.dmg) sc += (it.dmg[0] + it.dmg[1]) / 2 / it.speed * (role === 'dps' ? (main === 'int' ? 1.2 : 4) : main === 'int' ? 0.6 : 2) * (it.twoHand && role === 'tank' ? 0.5 : 1);
    if (it.leg) sc *= 1.25; if (it.role && it.role !== role && !(role === 'dps' && it.role === 'dps')) sc *= 0.75;
    return sc;
  },
  // a green arrow on items that could beat what you wear (same class, a slot you can use)
  isUpgrade(p, it) {
    if (!it || !it.slot || (it.cls && it.cls !== p.cls) || !CLASS_SLOTS[p.cls].includes(it.slot)) return false;
    if (it.slot === 'shield' && p.gear.weapon && p.gear.weapon.twoHand && this.specRole(p) !== 'tank') return false;
    const cur = p.gear[it.slot]; if (!cur) return true; let base = this.itemScore(p, cur);
    if (it.slot === 'weapon' && it.twoHand && p.gear.shield) base += this.itemScore(p, p.gear.shield) * 0.8;
    return this.itemScore(p, it) > base * 1.03 + 0.5;
  },
  makeLegendary(slot, ilvl, p) {
    const role = this.specRole(p), opts = Object.keys(LEGENDARY).filter(k => LEGENDARY[k].roles.includes(role)), fx = opts[Math.floor(Math.random() * opts.length)];
    const it = this.makeItem(slot, ilvl, 5, CLASSES[p.cls].roles.includes(role) ? role : undefined); const base = it.name.split(' ').slice(1).join(' ').replace(/ of .*$/, '');
    it.leg = fx; it.name = `${LEGENDARY[fx].name} ${base}`; it.value *= 2; return it;
  },
  rollRarity() { const r = Math.random(); return r < 0.08 ? 3 : r < 0.4 ? 2 : r < 0.85 ? 1 : 0; },
  makeItem(slot, ilvl, rarity, role, cls) {
    cls = cls || (this.s && this.s.player ? this.s.player.cls : 'warrior'); const CL = CLASSES[cls], CN = CLASS_ITEM_NAMES[cls] || {};
    if (slot === 'shield' && !CLASS_SLOTS[cls].includes('shield')) slot = 'weapon';
    if (!role || !CL.roles.includes(role)) role = cls === 'warrior' && slot === 'shield' ? 'tank' : CL.roles[Math.floor(Math.random() * CL.roles.length)];
    if (cls === 'warrior' && slot === 'shield') role = 'tank';
    const R = RARITY[rarity], O = { ...ROLE[role], main: role === 'dps' ? CL.main : ROLE[role].main }, budget = (4 + ilvl * 2.2) * R.mult, pick = a => a[Math.floor(Math.random() * a.length)];
    const it = { id: NEXT_ITEM++, slot, rarity, ilvl, role, stats: {}, value: Math.round((3 + ilvl * 4) * R.mult * R.mult) };
    const armorBase = { head: 14, chest: 26, legs: 20, hands: 10, feet: 12, shield: 30 }[slot];
    const armorK = { warrior: 1, ranger: 0.7, mage: 0.45, cleric: 0.5 }[cls]; if (armorBase && !(cls === 'cleric' && slot === 'shield')) it.stats.armor = Math.round(armorBase * (1 + ilvl * 0.35) * (0.8 + R.mult * 0.2) * (role === 'tank' ? 1.25 : 0.9) * armorK);
    let base = CN[slot] || ITEM_NAMES[slot];
    if (slot === 'weapon') {
      it.twoHand = cls === 'ranger' || cls === 'mage' || (cls === 'warrior' && role === 'dps' && Math.random() < 0.55) || (cls === 'cleric' && Math.random() < 0.4); if (it.twoHand) base = (cls === 'warrior' ? ITEM_NAMES.twohand : CN.twohand || CN.weapon);
      const sp = it.twoHand ? pick([3.3, 3.5, 3.7]) : pick([1.8, 2.2, 2.6]); const avg = (3 + ilvl * 1.6) * R.mult * sp / 2.2 * (it.twoHand ? 1.5 : 1);
      it.dmg = [Math.max(1, Math.round(avg * 0.75)), Math.round(avg * 1.25)]; it.speed = sp;
    }
    if (slot === 'shield' && cls === 'warrior') it.stats.blockv = Math.round((4 + ilvl * 1.6) * R.mult);
    const pct = () => Math.max(1, Math.round((0.6 + ilvl * 0.12) * R.mult));
    let suffixStat = O.main;
    if (rarity >= 2) { it.stats[O.main] = Math.max(1, Math.round(budget * 0.35)); const sec = pick(O.secondary.filter(k => k !== 'block' || slot === 'shield' || Math.random() < 0.3)); it.stats[sec] = (it.stats[sec] || 0) + pct(); suffixStat = sec;
      if (rarity >= 3) { it.stats.sta = (it.stats.sta || 0) + Math.max(1, Math.round(budget * 0.2)); const s2 = pick(O.secondary); it.stats[s2] = (it.stats[s2] || 0) + pct(); } }
    else if (rarity === 1 && Math.random() < 0.45) it.stats[O.main] = Math.max(1, Math.round(budget * 0.15));
    if (ilvl >= 15 && rarity >= 2 && slot !== 'shield' && Math.random() < [0, 0, 0.12, 0.3, 0.5, 0.6][rarity]) it.sockets = 1;
    it.cls = cls; it.name = `${pick(adjFor(ilvl, rarity))} ${pick(base)}${rarity >= 2 ? ' ' + (ROLE_SUFFIX[role][suffixStat] || CLASS_MAIN_SUFFIX[suffixStat] || 'of Power') : ''}`;
    return it;
  },
  addItem(p, it) {
    if (it.quest) { const st = p.quests[it.quest]; if (st && st.state === 'active') { st.count = Math.min(QUESTS[it.quest].n, st.count + it.n); this.msg(`${it.name}: ${st.count}/${QUESTS[it.quest].n}`, 'quest'); this.checkReady(p, it.quest); } return true; }
    if (it.cons || it.junk) { const same = p.bags.find(b => b && ((it.cons && b.cons === it.cons) || (it.junk && b.junk && b.name === it.name))); if (same) { same.n += it.n || 1; return true; } }
    const i = this.freeSlot(p, it); if (i < 0) { this.msg(`Your ${BAG_KINDS[bagOf(it)].name.toLowerCase()} bag is full.`, 'bad'); return false; }
    p.bags[i] = it.cons ? { cons: it.cons, n: it.n || 1 } : it; return true;
  },
  lootCorpse(m, reach = 2.6) {
    const p = this.player(); if (!m.loot || dist(p, m) > reach) return false;
    if (m.loot.gold) { p.gold += m.loot.gold; this.float(m.x, m.y - 1, `+${m.loot.gold} 🪙`, '#ffd76a'); }
    m.loot.items = m.loot.items.filter(it => { const ok = this.addItem(p, it); if (ok && !it.quest) this.msg(`You receive: ${it.cons ? CONSUMABLES[it.cons].name : it.name}${it.n > 1 ? ' ×' + it.n : ''}`, it.rarity >= 2 ? 'loot' + it.rarity : 'loot'); return !ok; });
    m.loot.gold = 0; if (!m.loot.items.length) m.loot = null; this.emit({ t: 'loot' }); return true;
  },
  lootNearby(p, r) { let n = 0; for (const m of this.s.ents) if (m.kind === 'mob' && m.loot && dist(p, m) <= r) { this.lootCorpse(m, r); n++; } return n; },
  // ---------- equipment and bags
  equip(p, bagIdx, quiet) {
    const it = p.bags[bagIdx]; if (!it || !it.slot) return;
    const old = p.gear[it.slot]; p.gear[it.slot] = it; p.bags[bagIdx] = old || null; if (old && bagOf(old) !== Math.floor(bagIdx / BAG_N)) { const j = this.freeSlot(p, old); if (j >= 0) { p.bags[j] = old; p.bags[bagIdx] = null; } }
    // a two-handed weapon needs both hands: the shield goes to your bags (and the other way round)
    const clash = it.twoHand ? 'shield' : it.slot === 'shield' && p.gear.weapon && p.gear.weapon.twoHand ? 'weapon' : null;
    if (clash && p.gear[clash]) { const free = this.freeSlot(p, p.gear[clash]); if (free >= 0) { p.bags[free] = p.gear[clash]; p.gear[clash] = null; if (!quiet) this.msg(it.twoHand ? 'Your shield goes to your bags: two-handed weapons need both hands.' : 'Your two-handed weapon goes to your bags.', 'info'); } else { p.gear[it.slot] = old || null; p.bags[bagIdx] = it; this.msg('No room in your bags to swap.', 'bad'); return; } }
    this.recalc(p); this.emit({ t: 'equip' });
  },
  useItem(p, bagIdx) {
    const it = p.bags[bagIdx]; if (!it) return;
    if (it.slot) return this.equip(p, bagIdx);
    const C = it.cons && CONSUMABLES[it.cons]; if (!C) return;
    if (C.heal) return this.usePotion(p, bagIdx);
    if (C.mana) { if (p.potionCd > 0) { this.msg('The potion is not ready yet.', 'bad'); return; } if (CLASSES[p.cls].resource === 'rage') { this.msg('You have no mana to restore.', 'bad'); return; }
      p.res = Math.min(100, p.res + 100 * C.mana); p.potionCd = C.cd; this.float(p.x, p.y, `+${Math.round(100 * C.mana)}%`, '#7fb8ff', true); it.n--; if (it.n <= 0) p.bags[bagIdx] = null; this.emit({ t: 'sfx', k: 'heal' }); return; }
    if (C.buff && !C.food) return this.useBuffItem(p, bagIdx);
    if (it.cons === 'bread' || C.food) { if (p.combatT > 0) { this.msg('You cannot eat in combat.', 'bad'); return; } p.eat = 12; p.auto = false; it.n--; if (it.n <= 0) p.bags[bagIdx] = null; this.dropCat(p, 'food'); this.addBuff(p, C.buff || 'wellfed'); this.recalc(p); this.msg('You sit down to eat.', 'info'); }
  },
  // the best consumable of a kind in your bags: 'heal' (healing potions) or 'food' (bread and cooked food)
  bestCons(p, kind) { let best = null, bv = -1; for (const b of p.bags) { const C = b && b.cons && CONSUMABLES[b.cons]; if (!C) continue; const v = kind === 'heal' ? C.heal || 0 : b.cons === 'bread' ? 0.5 : C.food ? 1 + parseInt(b.cons.slice(4)) : 0; if (v > 0 && v > bv) { bv = v; best = b; } } return best; },
  // elixirs, flasks and whetstones: one of each kind at a time (a flask counts as both elixirs)
  dropCat(p, cat) { const cats = cat === 'flask' ? ['flask', 'battle', 'guard'] : cat === 'battle' || cat === 'guard' ? [cat, 'flask'] : [cat]; p.buffs = p.buffs.filter(b => !cats.includes((BUFFS[b.k] || {}).cat)); },
  useBuffItem(p, bagIdx) { const it = p.bags[bagIdx], C = CONSUMABLES[it.cons], B = BUFFS[C.buff]; this.dropCat(p, B.cat); this.addBuff(p, C.buff); this.recalc(p); it.n--; if (it.n <= 0) p.bags[bagIdx] = null;
    this.float(p.x, p.y - 1.2, B.name, '#ffe9a8'); this.msg(`${B.name}: active for ${Math.round(B.dur / 60)} minutes.`, 'good'); this.emit({ t: 'sfx', k: 'buff' }); },
  usePotion(p, bagIdx) {
    if (p.potionCd > 0) { this.msg('The draught is not ready yet.', 'bad'); return; }
    const pot = bagIdx !== undefined ? p.bags[bagIdx] : this.bestCons(p, 'heal'), i = p.bags.indexOf(pot); if (i < 0) { this.msg('You have no healing potions.', 'bad'); return; }
    const C = CONSUMABLES[pot.cons], h = Math.round(p.hpMax * C.heal); p.hp = Math.min(p.hpMax, p.hp + h); p.potionCd = C.cd; this.float(p.x, p.y, `+${h}`, '#6fdc6a', true);
    p.bags[i].n--; if (p.bags[i].n <= 0) p.bags[i] = null; this.emit({ t: 'sfx', k: 'heal' });
  },
  // ---------- abilities
  canUse(p, key) {
    if (key === 'hearth') return !p.dead && !p.casting && !(p.cds.hearth > 0) && p.combatT <= 0;
    if (key === 'mount') return !p.dead && !p.casting && p.level >= MOUNT_LEVEL && (p.combatT <= 0 || !!this.buff(p, 'mounted')) && !ZONES[this.s.zoneId].dungeon;
    if (key === 'potion') return p.potionCd <= 0 && !!this.bestCons(p, 'heal');
    if (key === 'bread') return p.combatT <= 0 && p.eat <= 0 && !p.dead && !!this.bestCons(p, 'food');
    const A = ABILITIES[key]; if (!A || !this.knows(p, key) || p.dead || p.casting) return false;
    if ((p.cds[key] || 0) > 0 || (!A.offGcd && p.gcd > 0) || this.stunned(p)) return false;
    if (A.kind === 'victory' && p.victoryT <= 0) return false;
    if (p.res < this.cost(p, key)) return false;
    if (A.kind === 'revenge' && !this.buff(p, 'revengeok')) return false;
    if (A.kind === 'shieldslam' && !p.gear.shield) return false;
    if (A.kind === 'execute') { const t = p.target && this.ent(p.target); if (!t || t.kind !== 'mob' || t.hp > t.hpMax * 0.2) return false; }
    return true;
  },
  use(key) {
    const p = this.player(); if (!p || p.dead) return;
    if (key === 'hearth' || key === 'mount') return this.useTravel(p, key);
    if (this.buff(p, 'mounted')) this.dismount(p);
    if (key === 'potion') return this.usePotion(p);
    if (key === 'bread') { const i = p.bags.indexOf(this.bestCons(p, 'food')); if (i < 0) { this.msg('You have no Honey Bread. Buy some from Gamlin at the inn.', 'bad'); return; } return this.useItem(p, i); }
    const A = ABILITIES[key]; if (!A || !this.knows(p, key) || p.casting) return;
    if ((p.cds[key] || 0) > 0 || (!A.offGcd && p.gcd > 0)) return;
    const cost = this.cost(p, key); if (p.res < cost) { this.msg(`Not enough ${CLASSES[p.cls].resource}.`, 'bad'); return; }
    if (A.cls !== 'warrior') return this.useGeneric(p, key, A);
    if (A.kind === 'revenge' && !this.buff(p, 'revengeok')) { this.msg('Revenge is usable just after you dodge, parry or block.', 'bad'); return; }
    if ((A.kind === 'shieldslam' || A.kind === 'shieldbash') && !p.gear.shield) { this.msg('You need a shield equipped.', 'bad'); return; }
    if (A.kind === 'victory' && p.victoryT <= 0) { this.msg('Victory Rush is only usable after a kill.', 'bad'); return; }
    const needsTarget = ['melee', 'dot', 'charge', 'victory', 'execute', 'revenge', 'shieldslam', 'hamstring', 'cleave', 'bloodthirst', 'concussion', 'taunt', 'sunder', 'shieldbash', 'overpower', 'smash', 'leap', 'ragingblow', 'onslaught'].includes(A.kind);
    let t = p.target ? this.ent(p.target) : null; if (t && (t.kind !== 'mob' || t.state === 'dead')) t = null;
    if (needsTarget && !t) { t = this.nearestEnemy(p, A.kind === 'charge' || A.kind === 'leap' ? A.range : 6); if (t) p.target = t.id; }
    if (needsTarget && !t) { this.msg('You have no target.', 'bad'); return; }
    if (A.kind === 'leap') {
      const d = dist(p, t); if (d < A.minRange) { this.msg('Too close to leap.', 'bad'); return; } if (d > A.range) { this.msg('Out of range.', 'bad'); return; }
      p.charging = { tx: t.id, leap: true }; p.cds[key] = A.cd; p.auto = true; this.emit({ t: 'sfx', k: 'charge' }); return;
    }
    if (A.kind === 'charge') {
      const d = dist(p, t); if (d < A.minRange) { this.msg('Too close to charge.', 'bad'); return; } if (d > A.range) { this.msg('Out of range.', 'bad'); return; }
      p.charging = { tx: t.id }; p.res = Math.min(100, p.res + A.gain); p.cds[key] = A.cd; p.auto = true; this.emit({ t: 'sfx', k: 'charge' }); return;
    }
    if (A.kind === 'execute' && t.hp > t.hpMax * 0.2) { this.msg('Execute only works on enemies below 20% health.', 'bad'); return; }
    if (needsTarget && dist(p, t) > (A.range || MELEE)) { p.pending = key; p.chase = t.id; p.auto = true; return; } // walk into range first
    p.res -= cost; if (A.cd) p.cds[key] = A.cd; if (!A.offGcd) p.gcd = GCD; p.combatT = 6;
    switch (A.kind) {
      case 'melee': this.hurt(p, t, (this.weaponHit(p) * A.mult + A.bonus + A.perLvl * p.level) * (key === 'strike' ? 1 + 0.1 * this.tal(p, 'battletrance') : 1), { melee: true }); p.auto = true; this.emit({ t: 'swing', who: p.id }); break;
      case 'dot': this.addBuff(t, 'rend', { src: p.id, amt: Math.round(BUFFS.rend.dmg(p.level) * (1 + 0.3 * this.tal(p, 'imprend'))) }); this.float(t.x, t.y - 0.6, 'Rend', '#ff9a9a'); if (t.state === 'idle') this.aggro(t, p); p.auto = true; this.emit({ t: 'swing', who: p.id }); break;
      case 'victory': this.hurt(p, t, this.weaponHit(p) * A.mult); const h = Math.round(p.hpMax * A.heal); p.hp = Math.min(p.hpMax, p.hp + h); this.float(p.x, p.y, `+${h}`, '#6fdc6a'); p.victoryT = 0; this.emit({ t: 'swing', who: p.id }); break;
      case 'execute': { const extra = Math.min(30, p.res); p.res -= extra; this.hurt(p, t, 25 + p.level * 7 + extra * 3 + this.weaponHit(p) * 0.5, { melee: true }); p.auto = true; this.emit({ t: 'swing', who: p.id }); break; }
      case 'revenge': { const b = this.buff(p, 'revengeok'); if (b) b.left = 0; this.hurt(p, t, 18 + p.level * 6 + this.weaponHit(p) * 0.6, { melee: true }); p.auto = true; this.emit({ t: 'swing', who: p.id }); break; }
      case 'shieldslam': this.hurt(p, t, 20 + p.level * 5 + p.blockv * 1.4, { melee: true }); p.auto = true; this.emit({ t: 'swing', who: p.id }); break;
      case 'buff': if (A.buff === 'laststand') { const before = p.hpMax; this.addBuff(p, 'laststand'); this.recalc(p); p.hp = Math.min(p.hpMax, p.hp + (p.hpMax - before)); this.float(p.x, p.y - 1.2, 'Last Stand', '#ffe9a8'); this.emit({ t: 'sfx', k: 'buff' }); break; }
        this.addBuff(p, A.buff, A.buff === 'sweeping' ? { n: 5 } : A.buff === 'block' ? { left: BUFFS.block.dur + 2 * this.tal(p, 'impblock') } : {}); this.recalc(p); this.float(p.x, p.y - 1.2, A.name, '#ffe9a8'); this.emit({ t: 'sfx', k: 'buff' }); break;
      case 'aoe': { let n = 0; const boost = key === 'thunder' ? 1 + 0.15 * this.tal(p, 'impthunder') : 1;
        for (const m of this.s.ents) if (m.kind === 'mob' && m.state !== 'dead' && dist(m, p) < A.radius) { this.hurt(p, m, (this.weaponHit(p) * A.mult + A.bonus + A.perLvl * p.level) * boost, { sweep: true, melee: key === 'whirlwind' }); if (m.hp > 0 && !A.noSlow) this.addBuff(m, 'slow'); n++; }
        this.emit({ t: 'aoe', x: p.x, y: p.y, r: A.radius }); if (key === 'whirlwind') this.emit({ t: 'swing', who: p.id }); if (!n) this.float(p.x, p.y - 1.2, A.name, '#cfe3ff'); break; }
      case 'fear': { const list = this.s.ents.filter(m => m.kind === 'mob' && m.state !== 'dead' && m.hp > 0 && m !== t && !m.elite && m.id !== p.target && dist(m, p) < A.radius).sort((a, b) => dist(a, p) - dist(b, p)).slice(0, 4);
        for (const m of list) { this.addBuff(m, 'fear'); if (m.state === 'idle') { m.state = 'chase'; m.target = p.id; } this.float(m.x, m.y - 0.8, 'Feared', '#d9b8ff'); }
        this.emit({ t: 'aoe', x: p.x, y: p.y, r: A.radius }); this.emit({ t: 'sfx', k: 'buff' }); if (!list.length) this.float(p.x, p.y - 1.2, 'No enemies to scare', '#d9b8ff'); break; }
      case 'taunt': { t.tauntT = 3; t.target = p.id; if (t.state === 'idle') this.aggro(t, p); const top = Math.max(0, ...Object.values(t.threat || {})); t.threat[p.id] = top * 1.1 + 20; this.float(t.x, t.y - 0.8, 'Taunted', '#ffd27a'); p.auto = true; break; }
      case 'sunder': { const d = this.hurt(p, t, this.weaponHit(p) * 0.5 + 3 + p.level, { melee: true }); if (t.hp > 0) { const b = this.addBuff(t, 'sunder'); b.n = Math.min(5, (b.n || 0) + 1); this.addThreat(t, p, 30 + p.level * 4 + d * 2); this.float(t.x, t.y - 0.8, `Sunder ×${b.n}`, '#ffd27a'); } p.auto = true; this.emit({ t: 'swing', who: p.id }); break; }
      case 'shieldbash': { const d = this.hurt(p, t, 12 + p.level * 4 + p.blockv * 0.8, { melee: true }); if (t.hp > 0) this.addThreat(t, p, d * 2 + 20); this.addBuff(p, 'bashed'); this.recalc(p); this.float(p.x, p.y - 1.2, 'Armor +30%', '#9fd0ff'); p.auto = true; this.emit({ t: 'swing', who: p.id }); break; }
      case 'chalshout': { let n = 0; for (const m of this.s.ents) if (m.kind === 'mob' && m.state !== 'dead' && m.hp > 0 && dist(m, p) < A.radius) { if (m.state === 'idle') this.aggro(m, p); m.tauntT = 4; m.target = p.id; const top = Math.max(0, ...Object.values(m.threat || {})); m.threat[p.id] = top * 1.1 + 30; this.float(m.x, m.y - 0.8, 'Taunted', '#ffd27a'); n++; }
        this.emit({ t: 'aoe', x: p.x, y: p.y, r: A.radius }); this.emit({ t: 'sfx', k: 'buff' }); if (!n) this.float(p.x, p.y - 1.2, 'No enemies nearby', '#ffd27a'); break; }
      case 'overpower': this.hurt(p, t, this.weaponHit(p) * 1.25 + 5 + p.level * 2, { melee: true, critBonus: 0.4 }); p.auto = true; this.emit({ t: 'swing', who: p.id }); break;
      case 'smash': this.hurt(p, t, this.weaponHit(p) * 1.1 + 4 + p.level * 2, { melee: true }); if (t.hp > 0) { this.addBuff(t, 'smash'); this.float(t.x, t.y - 0.8, 'Smashed', '#ff9a6a'); } p.auto = true; this.emit({ t: 'swing', who: p.id }); break;
      case 'ragingblow': for (let k = 0; k < 2 && t.hp > 0; k++) this.hurt(p, t, this.weaponHit(p) * 0.75, { melee: true }); p.auto = true; this.emit({ t: 'swing', who: p.id }); break;
      case 'onslaught': for (let k = 0; k < 4 && t.hp > 0; k++) this.hurt(p, t, this.weaponHit(p) * 0.55, { melee: true }); p.auto = true; this.emit({ t: 'swing', who: p.id }); break;
      case 'hamstring': this.hurt(p, t, this.weaponHit(p) * 0.35 + 4 + p.level, { melee: true }); if (t.hp > 0) { this.addBuff(t, 'hamstring'); this.float(t.x, t.y - 0.6, 'Hamstrung', '#cfd8ff'); } p.auto = true; this.emit({ t: 'swing', who: p.id }); break;
      case 'cleave': { const dmg = this.weaponHit(p) * A.mult + A.bonus + A.perLvl * p.level; const o = this.s.ents.find(m => m.kind === 'mob' && m !== t && m.state !== 'dead' && m.hp > 0 && dist(m, t) < 2.6);
        this.hurt(p, t, dmg, { melee: true }); if (o) this.hurt(p, o, dmg, { melee: true, sweep: true }); p.auto = true; this.emit({ t: 'swing', who: p.id }); break; }
      case 'demo': { let n = 0; for (const m of this.s.ents) if (m.kind === 'mob' && m.state !== 'dead' && dist(m, p) < A.radius) { this.addBuff(m, 'demo'); if (m.state === 'idle') this.aggro(m, p); n++; }
        this.float(p.x, p.y - 1.2, n ? 'Demoralizing Shout' : 'No enemies in range', '#d9b8ff'); this.emit({ t: 'aoe', x: p.x, y: p.y, r: A.radius }); this.emit({ t: 'sfx', k: 'buff' }); break; }
      case 'bloodthirst': { this.hurt(p, t, (p.ap * 0.55 + 14 + p.level * 4) * (1 + 0.1 * this.tal(p, 'battletrance')), { melee: true }); const h = Math.round(p.hpMax * 0.05); p.hp = Math.min(p.hpMax, p.hp + h); this.float(p.x, p.y, `+${h}`, '#6fdc6a'); p.auto = true; this.emit({ t: 'swing', who: p.id }); break; }
      case 'concussion': this.hurt(p, t, this.weaponHit(p) * 0.5 + 6 + p.level * 2, { melee: true }); if (t.hp > 0) { this.addBuff(t, 'stun', { left: 4 }); this.float(t.x, t.y - 0.8, 'Stunned', '#ffe9a8'); } p.auto = true; this.emit({ t: 'swing', who: p.id }); break;
    }
  },
  cost(p, k) { const A = ABILITIES[k]; if (A.cls !== 'warrior') return Math.round(Math.max(0, A.cost - ((p.fx && p.fx.cost[k]) || 0)) * (this.buff(p, 'apotheosis') ? 0.5 : 1)); return Math.max(0, A.cost - (k === 'strike' ? 2 * this.tal(p, 'impstrike') : 0) - (k === 'thunder' ? 4 * this.tal(p, 'impthunder') : 0)); },
  friendlyTarget(p) { const t = p.target ? this.ent(p.target) : null; return t && (t.kind === 'ally' || t.kind === 'player') && !t.dead ? t : p; },
  isHarmful(k) { const B = BUFFS[k]; return !!B && (B.dmg || (B.speed && B.speed < 1) || k === 'stun' || k === 'poison' || k === 'web' || k === 'sunder' || k === 'demo'); },
  dotAmt(p, k) { const B = BUFFS[k]; return Math.max(1, Math.round(B.dmg(p.level) * (1 + (p.sp || p.ap / 2) / 150) * (1 + ((p.fx && p.fx.dot) || 0) / 100))); },
  // Ranger, Mage and Cleric skills: checks, then either a cast bar or the effect at once
  useGeneric(p, key, A) {
    let t = null;
    if ((A.kind === 'shot' || A.kind === 'spell') && !A.aoeSelf) {
      t = p.target ? this.ent(p.target) : null; if (t && (t.kind !== 'mob' || t.state === 'dead')) t = null;
      if (!t) { t = this.nearestEnemy(p, Math.max(8, A.range || 8)); if (t) p.target = t.id; }
      if (!t) { this.msg('You have no target.', 'bad'); return; }
      if (A.below20 && t.hp > t.hpMax * 0.2) { this.msg(`${A.name} only works on enemies below 20% health.`, 'bad'); return; }
      if (dist(p, t) > (A.range || 8)) { p.pending = key; p.chase = t.id; p.auto = true; return; }
    }
    if (A.kind === 'heal' && !A.group && !A.self) { t = this.friendlyTarget(p); if (t !== p && this.buff(p, 'shadowform')) { this.msg('You cannot heal others in Shadowform.', 'bad'); return; } if (dist(p, t) > (A.range || 10)) { this.msg('Out of range.', 'bad'); return; } }
    if (!A.offGcd) p.gcd = GCD / (1 + p.haste);
    let cast = A.cast ? A.cast / (1 + p.haste) : 0; const pom = this.buff(p, 'presence'); if (cast && pom) { cast = 0; pom.left = 0; }
    if (cast) { if (p.input && (p.input.x || p.input.y)) { this.msg('You cannot cast while moving.', 'bad'); p.gcd = 0; return; }
      p.casting = { k: 'spell', key, tid: t ? t.id : null, left: cast, total: cast, name: A.name }; if (t && t.kind === 'mob') p.auto = true; return; }
    this.finishCast(p, { key, tid: t ? t.id : null });
  },
  // ---------- getting around: hearthstone, horse, waystones
  useTravel(p, key) {
    if (p.casting) return;
    if (key === 'mount') { if (this.buff(p, 'mounted')) { this.dismount(p); return; }
      if (p.level < MOUNT_LEVEL) { this.msg(`You can ride from level ${MOUNT_LEVEL}.`, 'bad'); return; } if (ZONES[this.s.zoneId].dungeon) { this.msg('You cannot ride in here.', 'bad'); return; }
      if (p.combatT > 0) { this.msg('You cannot mount in combat.', 'bad'); return; }
      p.casting = { k: 'mount', left: 1.5, total: 1.5, name: 'Summon Horse' }; p.auto = false; return; }
    if (p.cds.hearth > 0) { this.msg(`Hearthstone is ready in ${Math.ceil(p.cds.hearth / 60)} min.`, 'bad'); return; }
    if (p.combatT > 0) { this.msg('You cannot do that in combat.', 'bad'); return; }
    const b = this.bindOf(p); p.casting = { k: 'hearth', left: 5, total: 5, name: `Hearthstone: ${AREAS[ZONES[b.zone].town].name}` }; p.auto = false;
  },
  bindOf(p) { return p.bind && ZONES[p.bind.zone] ? p.bind : { zone: 'thornvale', x: ZONES.thornvale.spawn[0], y: ZONES.thornvale.spawn[1] }; },
  goTo(zone, x, y, opts = {}) { const p = this.player(); if (zone === this.s.zoneId && !ZONES[zone].dungeon) { p.x = x; p.y = y; Object.assign(p, { target: null, goto: null, chase: null, pending: null, auto: false, path: null }); this.emit({ t: 'teleport' }); } else this.travel(zone, { at: [x, y], ...opts }); },
  finishTravelCast(p, c) {
    if (c.k === 'mount') { this.addBuff(p, 'mounted'); this.recalc(p); this.emit({ t: 'mount', on: true }); this.emit({ t: 'sfx', k: 'equip' }); return; }
    if (c.k === 'hearth') { const b = this.bindOf(p); p.cds.hearth = HEARTH_CD; this.goTo(b.zone, b.x, b.y); this.msg(`You return to ${AREAS[ZONES[b.zone].town].name}.`, 'info'); return; }
    if (c.k === 'way') { const W = WAYSTONES[c.way]; if (W.zone === this.s.zoneId && !ZONES[this.s.zoneId].dungeon) { const e = this.s.ents.find(e => e.kind === 'waystone' && e.key === c.way); this.goTo(W.zone, e.x + 1, e.y); } else this.travel(W.zone, { way: c.way }); this.msg(`The waystone carries you to ${W.name}.`, 'info'); }
  },
  waystoneTravel(k) { const p = this.player(); if (!p || p.dead || p.casting) return false; if (!(p.waystones || {})[k]) return false;
    if (p.combatT > 0) { this.msg('You cannot do that in combat.', 'bad'); return false; }
    p.casting = { k: 'way', way: k, left: 3, total: 3, name: `Waystone: ${WAYSTONES[k].name}` }; p.auto = false; return true; },
  finishCast(p, c) {
    const A = ABILITIES[c.key], cost = this.cost(p, c.key); if (p.res < cost) { this.msg(`Not enough ${CLASSES[p.cls].resource}.`, 'bad'); return; }
    const t = c.tid ? this.ent(c.tid) : null; if (t && t.kind === 'mob' && (t.hp <= 0 || t.state === 'dead')) return;
    if (t && t.kind !== 'mob' && t.dead) return;
    p.res -= cost; if (A.cd) p.cds[c.key] = A.cd; if (A.kind === 'shot' || A.kind === 'spell') { p.combatT = 6; if (t) p.auto = true; }
    this.castAbility(p, c.key, t);
  },
  castAbility(p, key, t) {
    const A = ABILITIES[key], fx = p.fx || { dmg: {}, cost: {} }, mult = 1 + (fx.dmg[key] || 0) / 100, spell = A.kind === 'spell', vis = A.kind === 'shot' ? 'arrow' : A.fxk || 'arcane';
    const power = () => (A.kind === 'shot' ? this.weaponHit(p) * (A.mult || 0) : 0) + (A.bonus || 0) + (A.perLvl || 0) * p.level + p.sp * (A.spc || 0) + p.ap * (A.apc || 0) / 2;
    const hit = (m, primary) => {
      if (m.hp <= 0 || m.state === 'dead') return; let d = power() * mult;
      if (A.frozenBonus && (this.buff(m, 'chill') || this.buff(m, 'root') || this.buff(m, 'trapped'))) d *= 1 + A.frozenBonus;
      if (d > 0.5) this.hurt(p, m, d, { melee: A.kind === 'shot' && (A.range || 9) <= 2.5, spell, critBonus: A.critBonus || 0 });
      if (m.hp > 0 && m.state !== 'dead') { if (A.debuff) this.addBuff(m, A.debuff, { src: p.id }); if (A.dot) this.addBuff(m, A.dot, { src: p.id, amt: this.dotAmt(p, A.dot) }); if (A.stun) this.addBuff(m, 'stun', { left: A.stun }); if (m.state === 'idle') this.aggro(m, p); }
      if (primary) this.emit({ t: 'cast', who: p.id, at: m.id, k: vis });
    };
    const mobsNear = (c, r) => this.s.ents.filter(m => m.kind === 'mob' && m.state !== 'dead' && m.hp > 0 && dist(m, c) < r);
    if (A.kind === 'shot' || A.kind === 'spell') {
      if (A.gain) p.res = Math.min(100, p.res + A.gain);
      for (let h = 0; h < (A.hits || 1); h++) {
        if (A.aoeSelf) { for (const m of mobsNear(p, A.aoeSelf)) hit(m, false); this.emit({ t: 'aoe', x: p.x, y: p.y, r: A.aoeSelf });
          if (A.novaHeal) for (const f of this.partyAlive()) if (dist(f, p) < A.aoeSelf + 2) this.healUnit(p, f, power() * 0.8, 'heal'); continue; }
        if (!t) break; hit(t, true);
        if (A.aoeAt) { for (const m of mobsNear(t, A.aoeAt)) if (m !== t) hit(m, false); this.emit({ t: 'aoe', x: t.x, y: t.y, r: A.aoeAt }); }
        if (A.multi) for (const m of mobsNear(t, 5).filter(m => m !== t).sort((a, b) => dist(a, t) - dist(b, t)).slice(0, A.multi)) hit(m, true);
      }
      if (!A.bonus && !A.mult && t) this.float(t.x, t.y - 0.8, A.name, '#d9b8ff');
      return;
    }
    if (A.kind === 'heal') {
      const targets = A.group ? this.partyAlive().filter(f => dist(f, p) < A.group) : A.self ? [p] : [t || p];
      const hm = (1 + (fx.heal || 0) / 100) * p.buffs.reduce((n, b) => n * ((BUFFS[b.k] && BUFFS[b.k].healMult) || 1), 1);
      for (const f of targets) {
        if (A.cleanse) { const n = f.buffs.length; f.buffs = f.buffs.filter(b => !this.isHarmful(b.k)); if (f.buffs.length !== n) { this.float(f.x, f.y - 1, 'Cleansed', '#9fe8ff'); if (f.kind === 'player') this.recalc(f); } }
        if (A.buffOn) { this.addBuff(f, A.buffOn); this.float(f.x, f.y - 1, BUFFS[A.buffOn].name, '#ffe9a8'); }
        if (A.shield) { const b = this.addBuff(f, 'absorb'); b.amt = Math.round(power() * mult * hm); this.float(f.x, f.y - 1, `Shield ${b.amt}`, '#ffe68a'); this.emit({ t: 'cast', who: p.id, at: f.id, k: 'heal' }); }
        else if (A.hot) { const b = this.addBuff(f, A.hot, { src: p.id }); b.amt = Math.max(1, Math.round(power() * mult * hm / 4)); this.emit({ t: 'cast', who: p.id, at: f.id, k: 'heal' }); }
        else if (A.bonus) for (let h = 0; h < (A.hits || 1); h++) this.healUnit(p, f, power() * mult * hm, 'heal');
      }
      return;
    }
    if (A.kind === 'partybuff') { for (const f of this.partyAlive()) { this.addBuff(f, A.buff); if (f.kind === 'player') this.recalc(f); } this.float(p.x, p.y - 1.2, A.name, '#ffe9a8'); this.emit({ t: 'sfx', k: 'buff' }); return; }
    if (A.kind === 'buff') { this.addBuff(p, A.buff); this.recalc(p); this.float(p.x, p.y - 1.2, A.name, '#ffe9a8'); this.emit({ t: 'sfx', k: 'buff' }); return; }
    if (A.kind === 'manaregen') { p.res = Math.min(100, p.res + 50); this.float(p.x, p.y - 1.2, '+50% mana', '#7fb8ff'); return; }
    if (A.kind === 'feign') { for (const m of this.s.ents) if (m.kind === 'mob' && m.threat) { m.threat[p.id] = 0; if (m.target === p.id) { const o = this.partyAlive().find(e => e !== p); if (o) { m.target = o.id; } else this.evade(m); } } p.target = null; p.auto = false; this.float(p.x, p.y - 1.2, A.name, '#cfd8ff'); return; }
    if (A.kind === 'blink' || A.kind === 'disengage') {
      const tt = p.target && this.ent(p.target); let dx, dy;
      if (A.kind === 'blink' && p.input && (p.input.x || p.input.y)) { dx = p.input.x; dy = p.input.y; } else if (tt) { dx = p.x - tt.x; dy = p.y - tt.y; } else { dx = p.facing; dy = 0; }
      const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L; const far = A.kind === 'blink' ? 7 : 6;
      for (let d = far; d > 0.5; d -= 0.5) { const nx = p.x + dx * d, ny = p.y + dy * d; if (Zone.walk(this.s.zone, nx, ny) && this.s.zone && (A.kind !== 'blink' || this.clearLine(p, nx, ny) || true)) { p.x = nx; p.y = ny; break; } }
      p.chase = null; p.goto = null; this.emit({ t: 'aoe', x: p.x, y: p.y, r: 1.2 }); return;
    }
  },
  healUnit(src, f, amount, vis) {
    if (f.dead || f.hp <= 0) return 0; if (src.leg && src.leg.bloom) { amount *= 1.2; if (!vis || vis !== 'bloom') { if (Math.random() < 0.15) for (const o of this.partyAlive()) if (o !== f) this.healUnit(src, o, amount * 0.3, 'bloom'); } } const crit = Math.random() < (src.crit || 0.05); let h = Math.round(amount * (crit ? 1.5 : 1) * (0.92 + Math.random() * 0.16));
    const before = f.hp; f.hp = Math.min(f.hpMax, f.hp + h); const got = f.hp - before; this.float(f.x, f.y - 0.4, `+${h}${crit ? '!' : ''}`, '#6fdc6a', crit);
    if (vis) this.emit({ t: 'cast', who: src.id, at: f.id, k: vis });
    const foes = this.s.ents.filter(m => m.kind === 'mob' && m.state === 'chase' && m.hp > 0); for (const m of foes) this.addThreat(m, src, got * 0.5 / Math.max(1, foes.length));
    return got;
  },
  nearestEnemy(p, range) { let best = null, bd = range; for (const m of this.s.ents) if (m.kind === 'mob' && m.state !== 'dead' && m.state !== 'evade') { const d = dist(m, p); if (d < bd) { bd = d; best = m; } } return best; },
  // ---------- interaction: NPCs, corpses, quest objects
  interact(e) {
    const p = this.player(); if (!e || p.dead) return;
    if (e.kind === 'mob' && e.state === 'dead') { if (e.loot) { if (dist(p, e) > 2.4) { p.goto = { id: e.id }; return; } this.lootNearby(p, 3.5); } return; }
    if (e.kind === 'mob') { if (this.buff(p, 'mounted')) this.dismount(p); p.target = e.id; p.auto = true; p.chase = e.id; return; }
    if (e.kind === 'waystone') { if (dist(p, e) > 2.6) { p.goto = { id: e.id }; return; } p.waystones = p.waystones || {}; if (!p.waystones[e.key]) { p.waystones[e.key] = true; this.msg(`Waystone discovered: ${WAYSTONES[e.key].name}. Travel here from any other waystone or the world map.`, 'quest'); this.emit({ t: 'sfx', k: 'quest' }); } this.emit({ t: 'waystone', key: e.key }); return; }
    if (e.kind === 'portal') { if (dist(p, e) > 2.6) { p.goto = { id: e.id }; return; } this.emit({ t: 'portal', id: e.id }); return; }
    if (e.kind === 'npc' || e.kind === 'node') { if (dist(p, e) > 2.4) { p.goto = { id: e.id }; return; }
      if (e.kind === 'npc') this.emit({ t: 'talk', npc: e.key }); else this.takeNode(e); }
  },
  takeNode(e) {
    const p = this.player(); const st = p.quests[e.quest];
    if (e.ready > this.s.t) return; if (!st || st.state !== 'active') { this.msg('A crate of temple supplies. You have no reason to take it yet.', 'info'); return; }
    e.ready = this.s.t + 60; this.addItem(p, { quest: e.quest, name: e.item, n: 1 }); this.emit({ t: 'sfx', k: 'loot' });
  },
  // ---------- quests
  questState(p, k) {
    const q = QUESTS[k], st = p.quests[k]; if (st) return st.state;
    if ((q.req || []).every(r => p.quests[r] && p.quests[r].state === 'done') && p.level >= q.lvl - 2) return 'available'; return 'locked';
  },
  accept(k) { const p = this.player(), q = QUESTS[k]; p.quests[k] = { state: 'active', count: 0 }; if (q.kind === 'talk') p.quests[k].state = 'ready'; if (q.kind === 'explore' && p.explored[q.area]) p.quests[k].state = 'ready'; this.msg(`Quest accepted: ${q.name}`, 'quest'); this.emit({ t: 'sfx', k: 'quest' }); },
  checkReady(p, k) { const q = QUESTS[k], st = p.quests[k]; if (st.state === 'active' && st.count >= q.n) { st.state = 'ready'; this.msg(`${q.name}: complete! Return to ${NPCS[q.turnin].name}.`, 'quest'); this.emit({ t: 'sfx', k: 'quest' }); } },
  questEvent(kind, what) {
    const p = this.player(); for (const k in p.quests) { const q = QUESTS[k], st = p.quests[k]; if (st.state !== 'active') continue;
      if (kind === 'kill' && q.kind === 'kill' && q.mob === what) { st.count++; this.msg(`${MOBS[what].name} slain: ${Math.min(st.count, q.n)}/${q.n}`, 'quest'); this.checkReady(p, k); }
      if (kind === 'explore' && q.kind === 'explore' && q.area === what) { st.count = 1; st.state = 'ready'; this.msg(`${AREAS[what].name} discovered. Return to ${NPCS[q.turnin].name}.`, 'quest'); this.emit({ t: 'sfx', k: 'quest' }); } }
  },
  rewardChoices(k) { // both versions are rolled once and kept, so the offer does not change when you look again
    const p = this.player(), q = QUESTS[k]; if (!q.reward) return null; p.offers = p.offers || {};
    if (!p.offers[k] || (p.offers[k][0] && p.offers[k][0].cls && p.offers[k][0].cls !== p.cls)) { const rl = CLASSES[p.cls].roles; p.offers[k] = (rl.length > 1 ? rl : [rl[0], rl[0]]).map(r => this.makeItem(q.reward === 'shield' && (r === 'dps' || !CLASS_SLOTS[p.cls].includes('shield')) ? 'weapon' : q.reward, q.lvl + 1, q.rarity || 2, r)); }
    return p.offers[k];
  },
  turnIn(k, choice = 0) {
    const p = this.player(), q = QUESTS[k]; p.quests[k].state = 'done'; p.gold += q.gold; this.gainXp(p, q.xp);
    let reward = null; if (q.reward) { reward = this.rewardChoices(k)[choice] || this.rewardChoices(k)[0]; this.addItem(p, reward); delete p.offers[k]; }
    this.msg(`Quest complete: ${q.name}. +${q.xp} XP${q.gold ? `, +${q.gold} gold` : ''}${reward ? `, ${reward.name}` : ''}`, 'quest'); this.emit({ t: 'sfx', k: 'complete' }); return reward;
  },
  // ---------- vendor, trainer, inn
  // the three bags: the slot range of an item's bag, a free slot in it, and moving items that sit in the wrong bag
  freeSlot(p, it) { const b = bagOf(it); for (let i = b * BAG_N; i < (b + 1) * BAG_N; i++) if (!p.bags[i]) return i; return -1; },
  hasRoom(p, it) { return this.freeSlot(p, it) >= 0; },
  settleBags(p) { for (let i = 0; i < p.bags.length; i++) { const it = p.bags[i]; if (!it || Math.floor(i / BAG_N) === bagOf(it)) continue; const j = this.freeSlot(p, it); if (j >= 0) { p.bags[j] = it; p.bags[i] = null; } } },
  // older saves: one bag of up to 32 slots becomes the three bags
  splitBags(p) { if (p.bags.length === BAG_N * 3) { this.settleBags(p); return; } const old = p.bags.filter(Boolean), over = []; p.bags = new Array(BAG_N * 3).fill(null);
    for (const it of old) { const j = this.freeSlot(p, it); if (j >= 0) p.bags[j] = it; else over.push(it); }
    for (const it of over) { const j = p.bags.indexOf(null); if (j >= 0) p.bags[j] = it; } },
  // tidy the bags: each bag packed to the front, like items together
  sortBags(p) { const out = []; for (let b = 0; b < 3; b++) out.push(...this.sortList(p.bags.slice(b * BAG_N, (b + 1) * BAG_N))); p.bags = out; this.settleBags(p); },
  sortList(list) {
    const rank = it => it.cons ? 0 : it.quest ? 1 : it.slot ? 2 : it.junk ? 4 : 3;
    const items = list.filter(Boolean).sort((a, b) => rank(a) - rank(b) || (a.cons || '').localeCompare(b.cons || '') || (SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot)) || ((b.rarity || 0) - (a.rarity || 0)) || ((b.ilvl || 0) - (a.ilvl || 0)) || (a.name || '').localeCompare(b.name || ''));
    return [...items, ...new Array(list.length - items.length).fill(null)];
  },
  // ---------- stash (in towns) and the Armory: saved gear sets
  STASH_SIZE: 48,
  ensureStorage(p) { if (!p.stash) p.stash = new Array(this.STASH_SIZE).fill(null); while (p.stash.length < this.STASH_SIZE) p.stash.push(null); if (!p.armory) p.armory = []; p.armoryId = p.armoryId || 1; for (const a of p.armory) if (!a.id) a.id = p.armoryId++; },
  inTown(p) { return !!(AREAS[Zone.areaAt(p.x, p.y)] || {}).safe && !ZONES[this.s.zoneId].dungeon; },
  // names of the saved sets an item belongs to
  setsOf(p, it) { if (!it || !it.slot || !p.armory) return []; return p.armory.filter(a => Object.values(a.gear).includes(it.id)).map(a => a.name); },
  toStash(p, bi) { const it = p.bags[bi]; if (!it) return false; this.ensureStorage(p);
    if (it.cons || it.junk) { const same = p.stash.find(b => b && ((it.cons && b.cons === it.cons) || (it.junk && b.junk && b.name === it.name))); if (same) { same.n = (same.n || 1) + (it.n || 1); p.bags[bi] = null; return true; } }
    const i = p.stash.indexOf(null); if (i < 0) { this.msg('Your stash is full.', 'bad'); return false; } p.stash[i] = it; p.bags[bi] = null; return true; },
  fromStash(p, si) { const it = p.stash[si]; if (!it) return false; const i = this.freeSlot(p, it);
    if (it.cons || it.junk) { const same = p.bags.find(b => b && ((it.cons && b.cons === it.cons) || (it.junk && b.junk && b.name === it.name))); if (same) { same.n = (same.n || 1) + (it.n || 1); p.stash[si] = null; return true; } }
    if (i < 0) { this.msg('Your bags are full.', 'bad'); return false; } p.bags[i] = it; p.stash[si] = null; return true; },
  sortStash(p) { p.stash = this.sortList(p.stash); },
  saveGearSet(p, name, idx) { this.ensureStorage(p); const gear = {}; for (const s of SLOTS) if (p.gear[s]) gear[s] = p.gear[s].id;
    if (idx !== undefined && p.armory[idx]) { p.armory[idx].gear = gear; return p.armory[idx]; }
    if (p.armory.length >= 10) { this.msg('The Armory holds 10 sets. Delete one first.', 'bad'); return null; }
    const a = { id: p.armoryId++, name: name || `Set ${p.armory.length + 1}`, gear }; p.armory.push(a); return a; },
  // where each item of a set is right now: 'on', 'bag', 'stash' or 'missing'
  gearSetStatus(p, a) { const r = {}; for (const s of SLOTS) { const id = a.gear[s]; if (!id) continue; r[s] = p.gear[s] && p.gear[s].id === id ? 'on' : p.bags.some(b => b && b.id === id) ? 'bag' : (p.stash || []).some(b => b && b.id === id) ? 'stash' : 'missing'; } return r; },
  equipGearSet(p, idx) { const a = p.armory[idx]; if (!a) return; if (p.combatT > 0) { this.msg('You cannot change gear sets in combat.', 'bad'); return; }
    const town = this.inTown(p); let missing = 0, stashed = 0;
    const order = ['weapon', ...SLOTS.filter(x => x !== 'weapon')];
    for (const s of order) { const id = a.gear[s]; if (!id || (p.gear[s] && p.gear[s].id === id)) continue;
      let bi = p.bags.findIndex(b => b && b.id === id);
      if (bi < 0) { const si = (p.stash || []).findIndex(b => b && b.id === id); if (si >= 0 && town) { if (!this.hasRoom(p, p.gear[s] || {}) && p.gear[s]) { const free = p.stash.indexOf(null); if (free >= 0) { p.stash[free] = p.gear[s]; p.gear[s] = null; } } if (this.fromStash(p, si)) bi = p.bags.findIndex(b => b && b.id === id); } else if (si >= 0) { stashed++; continue; } }
      if (bi < 0) { missing++; continue; } this.equip(p, bi, true); }
    this.recalc(p); this.emit({ t: 'sfx', k: 'equip' });
    this.msg(`Equipped ${a.name}${stashed ? ` (${stashed} item${stashed > 1 ? 's are' : ' is'} in your stash: visit a town)` : ''}${missing ? ` (${missing} item${missing > 1 ? 's' : ''} missing)` : ''}.`, missing || stashed ? 'info' : 'good'); },
  nextBag(p) { return BAG_UPGRADES.find(b => b.slots > p.bags.length) || null; },
  buyBag() { const p = this.player(), b = this.nextBag(p); if (!b) return false; if (p.gold < b.price) { this.msg('Not enough gold.', 'bad'); return false; }
    p.gold -= b.price; while (p.bags.length < b.slots) p.bags.push(null); this.msg(`You equip a ${b.name}: ${b.slots} bag slots.`, 'good'); return true; },
  buy(k) { const p = this.player(), C = CONSUMABLES[k]; if (p.gold < C.price) { this.msg('Not enough gold.', 'bad'); return false; } if (!this.addItem(p, { cons: k, n: 1 })) return false; p.gold -= C.price; return true; },
  sell(i) { const p = this.player(), it = p.bags[i]; if (!it) return; const v = it.cons ? CONSUMABLES[it.cons].sell * it.n : (it.value || 1) * (it.n || 1); p.gold += v; p.bags[i] = null; this.emit({ t: 'sfx', k: 'coin' }); return v; },
  sellJunk() { const p = this.player(); let v = 0; p.bags.forEach((it, i) => { if (it && (it.junk || it.rarity === 0) && !this.setsOf(p, it).length) v += this.sell(i); }); return v; },
  learn(k) { const p = this.player(), A = ABILITIES[k]; if (p.level < A.lvl || p.gold < A.train || p.known.includes(k)) return false; p.gold -= A.train; p.known.push(k); for (const sp of p.specs) { const e = sp.bar.indexOf(null); if (e >= 0 && e < 6) sp.bar[e] = k; } this.msg(`You have learned ${A.name}.`, 'good'); return true; },
  rest() { const p = this.player(); p.hp = p.hpMax; p.res = 0; p.bind = { zone: this.s.zoneId, x: p.x, y: p.y }; this.msg(`You rest at the inn. Health restored, progress saved, and your Hearthstone is set to ${AREAS[ZONES[this.s.zoneId].town].name}.`, 'good'); },
  release() { const p = this.player(); const [x, y] = this.townSpawn(); Object.assign(p, { dead: false, x, y, hp: Math.round(p.hpMax * 0.5), res: 0, target: null, auto: false, buffs: p.buffs.filter(b => BUFFS[b.k] && BUFFS[b.k].keep) }); this.recalc(p); const Z = ZONES[this.s.zoneId]; this.msg(Z.dungeon ? 'You wake at the dungeon entrance, weakened but alive.' : `You return to ${AREAS[Z.town].name}, weakened but alive.`, 'info');
    for (const e of this.s.ents) if (e.kind === 'ally') { e.dead = false; e.hp = Math.round(e.hpMax * 0.6); e.x = x + e.slot[0]; e.y = y + e.slot[1]; } for (const m of this.s.ents) if (m.kind === 'mob' && m.state === 'chase') this.evade(m); },

  // ---------- the tick
  update(dt) {
    const s = this.s, p = s.player; s.t += dt;
    if (p && !p.dead) this.updatePlayer(p, dt);
    for (const e of s.ents) if (e.kind === 'mob') this.updateMob(e, dt); else if (e.kind === 'ally') this.updateAlly(e, dt);
    if (p && (s.wt = (s.wt || 0) - dt) <= 0) { s.wt = 2; this.worldTick(p); }
    if (p && !p.dead && p.combatT > 0 && s.key >= 8 && ZONES[s.zoneId].mythicDg) { s.volT = (s.volT ?? 6) - dt; if (s.volT <= 0) { s.volT = rnd(7, 11); const foe = this.attackers(p)[0]; if (foe) this.tele(foe, p.x + rnd(-0.6, 0.6), p.y + rnd(-0.6, 0.6), 1.8, 1.6, (MOBS[foe.type].dmg + MOBS[foe.type].dmgL * foe.level) * 1.2, 'Volcanic: the ground erupts under you!'); } }
    this.updateTeles(dt); if (s.ents.some(e => e.temp && e.state === 'dead' && s.t - e.deadAt > 8)) s.ents = s.ents.filter(e => !(e.temp && e.state === 'dead' && s.t - e.deadAt > 8));
    for (const e of [...s.ents, p]) if (e && e.buffs && e.buffs.length) this.tickBuffs(e, dt);
  },
  tickBuffs(e, dt) {
    for (const b of e.buffs) { b.left -= dt; const B = BUFFS[b.k];
      if (B.hot) { b.tickT -= dt; if (b.tickT <= 0) { b.tickT += B.tick; const h = Math.round(e.hpMax * B.hot); e.hp = Math.min(e.hpMax, e.hp + h); this.float(e.x, e.y - 0.4, `+${h}`, '#6fdc6a'); } continue; }
      if (B.tick && !B.dmg) { b.tickT -= dt; if (b.tickT <= 0) { b.tickT += B.tick; if (b.amt && e.hp > 0 && !e.dead) { const src = this.ent(b.src) || e; this.healUnit(src, e, b.amt, null); } } continue; }
      if (B.tick) { b.tickT -= dt; if (b.tickT <= 0) { b.tickT += B.tick; const src = this.ent(b.src); if (e.hp > 0) { const d = this.hurt(src, e, b.amt !== undefined ? b.amt : B.dmg(src ? src.level : 1), { noCrit: true, color: b.k === 'poison' ? '#9be37a' : '#ff9a9a' }); if (B.leech && src && src.kind === 'player' && d) { src.hp = Math.min(src.hpMax, src.hp + Math.round(d * B.leech)); } } } } }
    const before = e.buffs.length; e.buffs = e.buffs.filter(b => b.left > 0); if (e.kind === 'player' && e.buffs.length !== before) this.recalc(e);
  },
  updatePlayer(p, dt) {
    for (const k in p.cds) p.cds[k] = Math.max(0, p.cds[k] - dt); p.gcd = Math.max(0, p.gcd - dt); p.potionCd = Math.max(0, p.potionCd - dt); p.victoryT = Math.max(0, p.victoryT - dt);
    p.combatT = Math.max(0, p.combatT - dt);
    if (p.autoLoot !== false) { p.lootT = (p.lootT || 0) - dt; if (p.lootT <= 0) { p.lootT = 0.4; this.lootNearby(p, 1.6); } } // walking over your kills picks up what's left
    const res = CLASSES[p.cls].resource, fxr = 1 + ((p.fx && p.fx.regen) || 0) / 100;
    if (res === 'mana') p.res = Math.min(100, p.res + (p.combatT > 0 ? 1.5 : 6) * (1 + (p.stats.spirit || 0) * 0.02) * fxr * dt);
    if (res === 'focus') p.res = Math.min(100, p.res + 7 * (1 + p.haste) * fxr * (this.buff(p, 'wild') ? 2 : 1) * dt);
    if (p.combatT <= 0) { if (res === 'rage') p.res = Math.max(0, p.res - 3 * dt); const rate = p.eat > 0 ? 0.08 : 0.012; p.hp = Math.min(p.hpMax, p.hp + p.hpMax * rate * dt); }
    if (p.eat > 0) { p.eat -= dt; if (p.input && (p.input.x || p.input.y)) p.eat = 0; }
    // exploration (walking up to a waystone discovers it)
    if (!this.s.wayT || this.s.t > this.s.wayT) { this.s.wayT = this.s.t + 0.5; for (const e of this.s.ents) if (e.kind === 'waystone' && dist(p, e) < 3 && !(p.waystones || {})[e.key]) { p.waystones = p.waystones || {}; p.waystones[e.key] = true; this.msg(`Waystone discovered: ${WAYSTONES[e.key].name}.`, 'quest'); this.emit({ t: 'sfx', k: 'quest' }); } }
    const ak = Zone.areaAt(p.x, p.y); if (ak && !p.explored[ak]) { p.explored[ak] = true; this.emit({ t: 'area', name: AREAS[ak].name, first: true }); this.questEvent('explore', ak); }
    if (ak !== p.area) { p.area = ak; if (ak) this.emit({ t: 'area', name: AREAS[ak].name }); }
    if (p.casting) { if ((p.input && (p.input.x || p.input.y)) || (p.combatT > 0 && ['spec', 'hearth', 'mount', 'way', 'gather'].includes(p.casting.k)) || this.stunned(p)) { p.casting = null; this.msg('Interrupted.', 'bad'); } else { p.casting.left -= dt; if (p.casting.left <= 0) { const c = p.casting; p.casting = null; if (c.k === 'spec') this.finishSwitch(c.i); if (c.k === 'spell') this.finishCast(p, c); if (c.k === 'hearth' || c.k === 'mount' || c.k === 'way') this.finishTravelCast(p, c); if (c.k === 'gather') this.finishGather(p, c); } return; } }
    const bs = this.buff(p, 'bladestorm'); if (bs) { bs.tickT = (bs.tickT || 0) - dt; if (bs.tickT <= 0) { bs.tickT = 0.6; let n = 0; for (const m of this.s.ents) if (m.kind === 'mob' && m.state !== 'dead' && m.hp > 0 && dist(m, p) < 2.7) { this.hurt(p, m, this.weaponHit(p) * 0.75, { melee: true, sweep: true }); n++; } this.emit({ t: 'aoe', x: p.x, y: p.y, r: 2.7 }); if (n) p.combatT = 6; } }
    if (this.stunned(p)) return;
    // charge: a fast dash to the target
    if (p.charging) { const t = this.ent(p.charging.tx); if (!t || t.hp <= 0) p.charging = null; else { const d = dist(p, t); if (d <= MELEE && p.charging.leap) { p.charging = null; let n = 0; for (const m of this.s.ents) if (m.kind === 'mob' && m.state !== 'dead' && m.hp > 0 && dist(m, p) < 3.2) { this.hurt(p, m, this.weaponHit(p) * 0.9 + 6 + p.level * 2, { melee: true, sweep: true }); n++; } this.emit({ t: 'aoe', x: p.x, y: p.y, r: 3.2 }); this.emit({ t: 'swing', who: p.id }); }
      else if (d <= MELEE) { p.charging = null; this.addBuff(t, 'stun'); if (t.state === 'idle') this.aggro(t, p); this.float(t.x, t.y - 0.8, 'Stunned', '#ffe9a8'); }
      else { const sp = 22 * dt, ang = Math.atan2(t.y - p.y, t.x - p.x); const nx = p.x + Math.cos(ang) * Math.min(sp, d - MELEE + 0.1), ny = p.y + Math.sin(ang) * Math.min(sp, d - MELEE + 0.1); if (Zone.walk(this.s.zone, nx, ny)) { p.x = nx; p.y = ny; p.facing = Math.cos(ang) >= 0 ? 1 : -1; } else p.charging = null; return; } } }
    // manual movement cancels automatic walking
    const inp = p.input || { x: 0, y: 0 };
    if (inp.x || inp.y) { p.goto = null; p.chase = null; p.pending = null; this.move(p, inp.x, inp.y, dt); }
    else if (p.goto) { const t = this.ent(p.goto.id); if (!t) p.goto = null; else if (dist(p, t) <= 2.2) { p.goto = null; p.moving = false; this.interact(t); } else this.seek(p, t.x, t.y, dt); }
    else if (p.chase) { const t = this.ent(p.chase); const r = p.pending ? (ABILITIES[p.pending].range || MELEE) : this.atkRange(p) * 0.9;
      if (!t || t.hp <= 0 || t.state === 'dead') { p.chase = null; p.pending = null; p.moving = false; }
      else if (dist(p, t) > r) this.seek(p, t.x, t.y, dt);
      else { p.moving = false; p.chase = null; if (p.pending) { const k = p.pending; p.pending = null; this.use(k); } } }
    else p.moving = false;
    // auto-attack: swing whenever a living enemy target is in melee range
    p.swingT = Math.max(0, p.swingT - dt);
    let t = p.target ? this.ent(p.target) : null;
    // fight back: whenever you stand still and something is biting you, turn on it (unless you are already fighting something in reach)
    if (p.autoRetaliate && !p.casting && !p.charging && !(inp.x || inp.y) && !p.goto && !p.chase) {
      const alive = t && t.kind === 'mob' && t.hp > 0 && t.state !== 'dead', busy = alive && p.auto && dist(p, t) <= MELEE + 0.6;
      if (!busy) { const next = this.attackers(p).filter(m => dist(m, p) < MELEE + 1.4).sort((a, b) => dist(a, p) - dist(b, p))[0]; if (next) { p.target = next.id; p.auto = true; t = next; } }
    }
    if (t && t.kind === 'mob' && t.hp > 0 && p.auto && dist(p, t) <= this.atkRange(p) && p.swingT <= 0 && p.eat <= 0) {
      if (this.buff(p, 'mounted')) this.dismount(p); const w = p.gear.weapon || { speed: 2 }; p.swingT = w.speed / (1 + (p.haste || 0)); p.facing = t.x >= p.x ? 1 : -1;
      if (Math.random() < Math.max(0, 0.06 - (p.hit || 0))) this.float(t.x, t.y, 'Miss', '#cfd8ff'); else { const d = this.hurt(p, t, this.weaponHit(p) * (CLASSES[p.cls].main === 'int' ? 0.6 : 1), { melee: p.cls === 'warrior' }); if (p.cls === 'warrior') p.res = Math.min(100, p.res + 4 + d * 0.35 * (w.twoHand ? 0.8 : 1) + (Math.random() < 0.1 * this.tal(p, 'unbridled') ? 4 : 0)); }
      if (p.cls !== 'warrior') this.emit({ t: 'cast', who: p.id, at: t.id, k: p.cls === 'ranger' ? 'arrow' : p.cls === 'mage' ? 'arcane' : 'holy' });
      this.emit({ t: 'swing', who: p.id });
    }
  },
  updateMob(m, dt) {
    const p = this.s.player, M = MOBS[m.type];
    if (m.state === 'dead') { if (this.s.t > m.respawn && !m.ev && !m.rare && !m.wb) { const h = m.home; Object.assign(m, { state: 'idle', hp: m.hpMax, x: h.x, y: h.y, loot: null, buffs: [] }); } else if (m.loot && this.s.t - m.deadAt > CORPSE_TIME) m.loot = null; return; }
    m.swingT = Math.max(0, m.swingT - dt);
    if (this.stunned(m)) { m.moving = false; if (m.casting) this.interruptMob(m, null); return; }
    if (this.buff(m, 'fear') && p) { const dx = m.x - p.x, dy = m.y - p.y, d = Math.hypot(dx, dy) || 1; this.move(m, dx / d, dy / d, dt * 0.75); return; }
    if (m.state === 'evade') { const d = dist(m, m.home); if (d < 0.4) { m.state = 'idle'; m.hp = m.hpMax; m.buffs = []; m.path = null; } else this.seek(m, m.home.x, m.home.y, dt); m.hp = Math.min(m.hpMax, m.hp + m.hpMax * dt); return; }
    if (m.state === 'idle') {
      if (p && !p.dead && !(AREAS[Zone.areaAt(p.x, p.y)] || {}).safe) { const diff = m.level - p.level; const ak = m.dungeon ? 0.5 : 0.6, r = U3.clamp(M.aggro * ak + diff * 0.5, 1.5, M.aggro * ak + 3); if (dist(m, p) < r) { this.aggro(m, p); return; } }
      m.wanderT -= dt; if (m.wanderT <= 0) { m.wanderT = rnd(3, 8); const a = Math.random() * Math.PI * 2; m.wander = { x: m.home.x + Math.cos(a) * 2.5, y: m.home.y + Math.sin(a) * 2.5 }; }
      if (m.wander) { if (dist(m, m.wander) < 0.3) { m.wander = null; m.moving = false; } else { const sp = m.buffs; m.buffs = [...sp, { k: 'slow', left: 1 }]; this.move(m, m.wander.x - m.x, m.wander.y - m.y, dt); m.buffs = sp; } }
      return;
    }
    // chasing and fighting: attack whoever has the most threat (a taunt forces the choice for a few seconds)
    m.tauntT = Math.max(0, (m.tauntT || 0) - dt); m.retT = (m.retT || 0) - dt;
    let t = this.ent(m.target);
    if (m.retT <= 0 || !t || t.dead || t.hp <= 0) { m.retT = 0.4; const pick = this.topThreat(m, t); if (pick && (m.tauntT <= 0 || !t || t.dead || t.hp <= 0)) { m.target = pick.id; t = pick; } }
    if (!t || t.dead || t.hp <= 0) { this.evade(m); return; }
    if (dist(m, m.home) > LEASH) { this.evade(m); return; }
    if (m.boss && (m.mech || M.mech) && this.bossTick(m, M, t, dt)) return;
    const d = dist(m, t);
    if (d > MELEE * 0.85) this.seek(m, t.x, t.y, dt);
    else { m.moving = false; m.facing = t.x >= m.x ? 1 : -1;
      if (m.swingT <= 0) { m.swingT = M.swing * (this.buff(m, 'bossfrenzy') ? 0.6 : 1); let dmg = (M.dmg + M.dmgL * (m.level - 1)) * (m.dmgMult || 1) * rnd(0.8, 1.2) * (m.elite && M.enrage && m.hp < m.hpMax * M.enrage ? 1.5 : 1);
        const r = Math.random(), pl = t.kind === 'player' ? t : null, dg = pl ? pl.dodge : 0.05, pr = pl ? pl.parry : 0;
        if (r < 0.05) this.float(t.x, t.y, 'Miss', '#cfd8ff');
        else if (r < 0.05 + dg) { this.float(t.x, t.y, 'Dodge', '#cfd8ff'); if (pl) this.addBuff(pl, 'revengeok'); }
        else if (r < 0.05 + dg + pr) { this.float(t.x, t.y, 'Parry', '#cfd8ff'); if (pl) this.addBuff(pl, 'revengeok'); }
        else { if (pl && pl.block && Math.random() < pl.block) { dmg = Math.max(0, dmg - pl.blockv); this.float(t.x, t.y - 0.5, 'Block', '#9fd0ff'); this.addBuff(pl, 'revengeok'); pl.res = Math.min(100, pl.res + 2 * this.tal(pl, 'shieldspec')); }
          if (dmg > 0) { this.hurt(m, t, dmg); if (M.poison && Math.random() < M.poison) this.addBuff(t, 'poison', { src: m.id }); } }
        if (M.webber && Math.random() < 0.15) { this.addBuff(t, 'web'); this.msg(`${M.name} spits a web!`, 'bad'); }
        if (m.elite && M.enrage && m.hp < m.hpMax * M.enrage && !m.enraged) { m.enraged = true; this.msg(`${M.name} becomes enraged!`, 'bad'); }
        this.emit({ t: 'swing', who: m.id }); } }
  },
  // ---------- crafting: salvage, upgrades, reforging and the forge
  mobName(m) { return m.name || MOBS[m.type].name; },
  giveMats(p, mats, x, y) { p.mats = p.mats || {}; const got = []; for (const k in mats) if (mats[k] > 0) { p.mats[k] = (p.mats[k] || 0) + mats[k]; got.push(`${mats[k]} ${MATS[k].icon}`); } if (got.length && x !== undefined) this.float(x, y - 1.3, '+' + got.join(' '), '#d9b8ff'); return got.join(' '); },
  salvageYield(it) { if (!it || !it.slot) return null; const y = { ...SALVAGE[Math.min(5, it.rarity || 0)] }, k = Object.keys(y)[0]; y[k] += Math.floor((it.ilvl || 1) / 8); if (it.up) { y.scrap = (y.scrap || 0) + it.up * 2; if (it.rarity >= 2) y.dust = (y.dust || 0) + it.up; } return y; },
  salvage(p, bi) { const it = p.bags[bi]; if (!it || !it.slot) return null; if (p.combatT > 0) { this.msg('You cannot salvage in combat.', 'bad'); return null; } const y = this.salvageYield(it); p.bags[bi] = null; const txt = this.giveMats(p, y); this.msg(`Salvaged ${it.name}: ${txt}`, 'info'); this.emit({ t: 'sfx', k: 'equip' }); return y; },
  afford(p, c) { p.mats = p.mats || {}; return p.gold >= (c.gold || 0) && Object.keys(MATS).every(k => (p.mats[k] || 0) >= (c[k] || 0)); },
  pay(p, c) { if (!this.afford(p, c)) { this.msg('You do not have enough materials or gold.', 'bad'); return false; } p.gold -= c.gold || 0; for (const k in MATS) if (c[k]) p.mats[k] = (p.mats[k] || 0) - c[k]; return true; },
  upgradeCost(it) { const n = it.up || 0, r = it.rarity || 0, i0 = it.base ? it.base.ilvl : it.ilvl; return { gold: Math.round((8 + i0 * 3) * (n + 1)), scrap: 3 + 2 * n, dust: r >= 2 ? 1 + n : 0, shard: r >= 3 ? Math.ceil((n + 1) / 2) : 0, ember: r >= 4 && n >= 3 ? 1 : 0 }; },
  applyUp(it) { if (!it.base) it.base = { stats: { ...it.stats }, dmg: it.dmg ? [...it.dmg] : null, ilvl: it.ilvl, name: it.name, value: it.value };
    const B = it.base, u = it.up || 0, f = 1 + 0.08 * u; it.stats = {}; for (const k in B.stats) { const v = B.stats[k]; it.stats[k] = v > 0 ? Math.max(Math.round(v * f), v + Math.ceil(u / 2)) : v; }
    if (B.dmg) it.dmg = [Math.round(B.dmg[0] * f), Math.round(B.dmg[1] * f)]; it.ilvl = B.ilvl + 2 * u; it.value = Math.round(B.value * (1 + 0.15 * u)); it.name = B.name + (u ? ` +${u}` : ''); },
  upgradeItem(p, it) { if (!it || !it.slot) return false; if ((it.up || 0) >= UPGRADE_MAX) { this.msg('This item cannot be upgraded further.', 'bad'); return false; } if (!this.pay(p, this.upgradeCost(it))) return false;
    it.up = (it.up || 0) + 1; this.applyUp(it); this.recalc(p); this.emit({ t: 'sfx', k: 'level' }); this.msg(`Upgraded: ${it.name}`, 'good'); return true; },
  reforgeStats(p) { const set = new Set(); for (const r of CLASSES[p.cls].roles) for (const k of ROLE[r].secondary) set.add(k); for (const k of ROLE.dps.secondary) set.add(k); if (p.cls !== 'warrior') { set.delete('parry'); set.delete('block'); } return [...set]; },
  reforgeCost(it) { return { gold: 10 + (it.ilvl || 1) * 2, dust: 2 }; },
  reforge(p, it, from, to) { if (!it || !it.stats[from] || from === to || !this.reforgeStats(p).includes(to) || !(PCT_STATS.includes(from) || from === 'spirit')) return false; if (!this.pay(p, this.reforgeCost(it))) return false;
    this.applyUp(it); const B = it.base.stats; B[to] = (B[to] || 0) + (B[from] || 0); delete B[from]; this.applyUp(it); this.recalc(p); this.emit({ t: 'sfx', k: 'equip' }); this.msg(`Reforged ${it.name}: ${STAT_NAME[from]} → ${STAT_NAME[to]}.`, 'good'); return true; },
  craftCost(kind, p) { const L = p.level; return kind === 'epic' ? { gold: 80 + 10 * L, dust: 6, shard: 4, ember: 1 } : kind === 'rare' ? { gold: 30 + 5 * L, scrap: 6, dust: 4, shard: 2 } : { gold: 5, scrap: 3 }; },
  craft(p, kind, slot, role) { const c = this.craftCost(kind, p); if (kind === 'potion') { if (!this.pay(p, c)) return null; this.addItem(p, { cons: 'potion', n: 2 }); this.msg('You brew 2 Healing Draughts.', 'good'); return true; }
    if (!this.hasRoom(p, { slot: 'x', rarity: 2 })) { this.msg('Your gear bag is full.', 'bad'); return null; } if (!CLASS_SLOTS[p.cls].includes(slot) || !CLASSES[p.cls].roles.includes(role)) return null; if (!this.pay(p, c)) return null;
    const it = this.makeItem(slot, p.level + (kind === 'epic' ? 3 : 1), kind === 'epic' ? 4 : 3, role); it.from = 'Forged'; this.addItem(p, it); this.emit({ t: 'sfx', k: 'level' }); this.msg(`You forge: ${it.name}`, 'loot' + it.rarity); return it; },
  // ---------- the living world: rare monsters, world bosses and timed zone events
  killMats(e, p) { let m = null; const d = this.s.diff || 0, Z = ZONES[this.s.zoneId];
    if (e.wb) m = { shard: 3, ember: 1 }; else if (e.rare) m = { dust: 2, shard: 1 };
    else if (e.boss && (Z.raid || Z.mythicDg)) m = { dust: 4 + Math.floor((this.s.key || 0) / 3), shard: 2 + Math.floor((this.s.key || 0) / 4), ember: Z.bosses[Z.bosses.length - 1] === e.type ? 1 + (Z.raid ? 1 : 0) : 0 };
    else if (e.boss && Z.dungeon) m = { dust: 2 + d, shard: d, ember: d >= 2 && Z.bosses[Z.bosses.length - 1] === e.type ? 1 : 0 };
    else if (e.champ && Math.random() < 0.3) m = { dust: 1 }; else if (e.elite && Math.random() < 0.5) m = { scrap: 2, dust: 1 };
    if (m) this.giveMats(p, m, e.x, e.y); },
  rollSpecialLoot(m, p) { const SL = CLASS_SLOTS[p.cls], rl = CLASSES[p.cls].roles, role = this.specRole(p), sl = () => SL[Math.floor(Math.random() * SL.length)], my = rl.includes(role) ? role : rl[0];
    const L = { gold: Math.round(rnd(8, 14) * m.level * (m.wb ? 3 : 1)), items: [] };
    if (m.rare) L.items.push(this.makeItem(sl(), m.level + 1, Math.random() < 0.2 ? 4 : 3, my));
    else { L.items.push(this.makeItem(sl(), m.level + 2, 4, my), this.makeItem(sl(), m.level + 1, 3, rl[rl.length - 1] === my ? rl[0] : rl[rl.length - 1])); if (Math.random() < 0.12) { L.items.push(this.makeLegendary(sl(), m.level + 3, p)); this.msg(`${this.mobName(m)} dropped a LEGENDARY item!`, 'good'); } }
    for (const it of L.items) it.from = this.mobName(m); return L; },
  specialDeath(e, killer) { const p = this.player(), zid = this.s.zoneId; e.respawn = Infinity;
    if (e.rare) { p.rareT = p.rareT || {}; p.rareT[e.rare] = Date.now() + rnd(15, 25) * 60000; this.msg(`${e.name} has been slain!`, 'quest'); }
    if (e.wb) { p.wbT = p.wbT || {}; p.wbT[zid] = Date.now() + WORLD_BOSS_RESPAWN; this.msg(`${e.name} has fallen! It will return in about 30 minutes.`, 'quest'); }
    if (e.ev && this.s.ev && this.s.ev.id === e.ev) { const v = this.s.ev; v.kills++; if (v.kills >= v.n) this.finishEvent(p, true); } },
  spotIn(areaKey, frac = 1) { const A = AREAS[areaKey]; for (let i = 0; i < 30; i++) { const [x, y] = Zone.spotIn(this.s.zone, { x: A.x, y: A.y, r: A.r * frac }, Math.random); if (Zone.walk(this.s.zone, x, y)) return [x, y]; } return this.dryNear(A.x, A.y); },
  // the nearest tile a hero can walk to (an area like Sootmere is mostly lake: never leave a monster standing in water)
  dryNear(x, y) { const z = this.s.zone; if (Zone.walk(z, x, y)) return [x, y];
    for (let r = 1; r < 30; r++) { let best = null, bd = 1e9; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const tx = Math.floor(x) + dx + 0.5, ty = Math.floor(y) + dy + 0.5; if (!Zone.walk(z, tx, ty)) continue; const d = Math.hypot(dx, dy); if (d < bd) { bd = d; best = [tx, ty]; } } if (best) return best; }
    return [x, y]; },
  worldTick(p) { const s = this.s, zid = s.zoneId; if (ZONES[zid].dungeon) return; const now = Date.now(); p.rareT = p.rareT || {}; p.wbT = p.wbT || {};
    const first = !s.worldInit; s.worldInit = true;
    if (first) for (const e of s.ents) if (e.kind === 'mob' && !Zone.walk(s.zone, e.x, e.y)) { [e.x, e.y] = this.dryNear(e.x, e.y); if (e.home) e.home = { ...e.home, x: e.x, y: e.y }; }
    for (const k in RARES) { const R = RARES[k]; if (R.zone !== zid) continue; const cur = s.ents.find(e => e.rare === k); if (cur && (cur.state !== 'dead' || cur.loot)) continue; if (now < (p.rareT[k] || 0)) continue;
      if (first ? Math.random() < 0.35 : Math.random() < 1 / 120) { if (cur) s.ents = s.ents.filter(e => e !== cur); const [x, y] = this.spotIn(R.area, 0.8); this.spawnMob(R.type, R.level, x, y, { rare: k, name: R.name });
        if (!first) { this.msg(`★ A rare monster has been spotted: ${R.name} in ${AREAS[R.area].name}.`, 'quest'); this.emit({ t: 'sfx', k: 'quest' }); } } }
    const W = WORLD_BOSSES[zid]; if (W && !s.ents.some(e => e.wb && (e.state !== 'dead' || e.loot)) && now >= (p.wbT[zid] || 0)) { s.ents = s.ents.filter(e => !e.wb); const [x, y] = this.spotIn(W.area, 0.4);
      this.spawnMob(W.type, W.level, x, y, { world: true, name: W.name, mech: W.mech, adds: W.adds }); this.msg(`☠️ World boss: ${W.name} roams ${AREAS[W.area].name}. Bring your best gear.`, 'quest'); }
    // zone events
    if (s.nextEv === undefined) s.nextEv = s.t + rnd(90, 180);
    const v = s.ev;
    if (v) { if (s.t > v.endT) { this.finishEvent(p, false); return; }
      const E = ZONE_EVENTS[v.key];
      while (v.spawned < v.n + 8 && s.ents.filter(e => e.ev === v.id && e.state !== 'dead').length < 4) { const [x, y] = this.spotIn(E.area, 0.75); this.spawnMob(E.types[Math.floor(Math.random() * E.types.length)], Math.round(rnd(E.lvl[0], E.lvl[1] + 0.99) - 0.49), x, y, { ev: v.id }); v.spawned++; } }
    else if (s.t >= s.nextEv) this.startEvent(p); },
  startEvent(p, key) { const s = this.s, zid = s.zoneId, opts = Object.keys(ZONE_EVENTS).filter(k => ZONE_EVENTS[k].zone === zid); if (!opts.length) return;
    if (!key) { const fit = opts.filter(k => ZONE_EVENTS[k].lvl[1] >= p.level - 4 && ZONE_EVENTS[k].lvl[0] <= p.level + 3); const pool = fit.length ? fit : [opts.reduce((a, b) => ZONE_EVENTS[a].lvl[1] > ZONE_EVENTS[b].lvl[1] ? a : b)]; key = pool[Math.floor(Math.random() * pool.length)]; }
    const E = ZONE_EVENTS[key]; s.ev = { id: 'ev' + NEXT_ID++, key, n: E.n, kills: 0, spawned: 0, endT: s.t + EVENT_TIME }; this.msg(`⚔️ Event: ${E.name}. ${E.text} (${E.n} to defeat in ${EVENT_TIME / 60} minutes)`, 'quest'); this.emit({ t: 'sfx', k: 'quest' }); this.emit({ t: 'event' }); },
  finishEvent(p, won) { const s = this.s, v = s.ev; if (!v) return; const E = ZONE_EVENTS[v.key]; s.ev = null; s.nextEv = s.t + rnd(360, 600);
    s.ents = s.ents.filter(e => !(e.ev === v.id && e.state !== 'dead' && e.state !== 'chase'));
    for (const e of s.ents) if (e.ev === v.id && e.state === 'chase') { e.ev = null; e.respawn = Infinity; }
    if (!won) { this.msg(`Event over: ${E.name} ended before you finished.`, 'bad'); this.emit({ t: 'event' }); return; }
    const lvl = E.lvl[1], gold = 12 * Math.max(lvl, Math.min(p.level, lvl + 3)); p.gold += gold; const xp = p.level < MAX_LEVEL ? Math.round(XP_NEXT[p.level] * (p.level <= lvl + 3 ? 0.15 : 0.05)) : 0; if (xp) this.gainXp(p, xp);
    const mats = this.giveMats(p, { scrap: 3, dust: 2, shard: lvl >= 10 ? 1 : 0 }); const SL = CLASS_SLOTS[p.cls], rl = CLASSES[p.cls].roles, role = this.specRole(p);
    const it = this.makeItem(SL[Math.floor(Math.random() * SL.length)], Math.max(lvl + 1, Math.min(p.level, lvl + 3)), 3, rl.includes(role) ? role : rl[0]); it.from = E.name; const ok = this.addItem(p, it);
    this.msg(`🏆 ${E.name} complete! +${gold} gold${xp ? `, +${xp} XP` : ''}, ${mats}${ok ? `, ${it.name}` : ' (bags full: no item)'}.`, 'quest'); this.emit({ t: 'sfx', k: 'level' }); this.emit({ t: 'event' }); },
  // ---------- saving
  save() {
    const p = this.player(); return JSON.stringify({ v: 1, p: { ...p, input: null, goto: null, chase: null, pending: null, charging: null, casting: null, target: null, auto: false, moving: false, path: null }, nextItem: NEXT_ITEM, savedAt: Date.now() });
  },
  load(json) {
    const d = JSON.parse(json), zl = ZONES[d.p.zone] ? d.p.zone : 'thornvale'; this.newWorld(zl, { party: !!(ZONES[zl].dungeon && d.p.party), diff: d.p.diff || 0, key: d.p.key || 0 }); NEXT_ITEM = d.nextItem || 1000; const p = d.p; p.id = NEXT_ID++; p.buffs = (p.buffs || []).filter(b => BUFFS[b.k]); p.casting = null; if (p.autoRetaliate === undefined) p.autoRetaliate = true; if (p.autoLoot === undefined) p.autoLoot = true; p.waystones = p.waystones || { brightwater: true }; p.buffs = p.buffs.filter(b => b.k !== 'mounted'); if (p.gear.shield && !p.gear.shield.stats.blockv) p.gear.shield.stats.blockv = 4;
    if (p.mats) for (const k in p.mats) if (typeof p.mats[k] !== 'number' || !(p.mats[k] >= 0)) delete p.mats[k];
    p.zone = this.s.zoneId; this.s.player = p; this.splitBags(p); this.recalc(p); if (!Zone.walk(this.s.zone, p.x, p.y)) [p.x, p.y] = this.townSpawn(); this.spawnParty(p); return p;
  },
};
const U3 = { clamp: (v, a, b) => Math.max(a, Math.min(b, v)) };
