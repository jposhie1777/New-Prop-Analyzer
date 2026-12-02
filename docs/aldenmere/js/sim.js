'use strict';
// ===== Simulation: the game's rules. No drawing here, so a 3D renderer can replace the 2D one. =====
const GCD = 1.5, MELEE = 1.6, LEASH = 26, CORPSE_TIME = 70;
const rnd = (a, b) => a + Math.random() * (b - a);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
let NEXT_ID = 1, NEXT_ITEM = 1;

const Sim = {
  s: null, // { zone, player, ents, t, events }
  emit(e) { this.s.events.push(e); },
  float(x, y, text, color, big) { this.emit({ t: 'float', x, y, text, color, big }); },
  msg(text, kind) { this.emit({ t: 'msg', text, kind }); },

  // ---------- setup
  newWorld(zid = 'thornvale', opts = {}) {
    const zone = Zone.build(zid);
    this.s = { zone, zoneId: zid, player: null, ents: [], t: 0, events: [], partyRun: !!opts.party };
    for (const d of DUNGEONS) if (ZONES[d].parent === zid) this.s.ents.push({ id: NEXT_ID++, kind: 'portal', dest: d, x: ZONES[d].entrance[0], y: ZONES[d].entrance[1] });
    if (ZONES[zid].dungeon) this.s.ents.push({ id: NEXT_ID++, kind: 'portal', dest: ZONES[zid].parent, exit: true, x: ZONES[zid].exitAt[0], y: ZONES[zid].exitAt[1] });
    for (const k in NPCS) if (zoneOf(NPCS[k]) === zid) this.s.ents.push({ id: NEXT_ID++, kind: 'npc', key: k, x: NPCS[k].x, y: NPCS[k].y, facing: 1 });
    for (const k in AREAS) { const a = AREAS[k]; if (zoneOf(a) !== zid) continue;
      for (const [type, n, l0, l1] of a.spawns || []) for (let i = 0; i < n; i++) { let x, y; for (let tries = 0; tries < 14; tries++) { [x, y] = Zone.spotIn(zone, a, Math.random); if (!this.s.ents.some(e => e.kind === 'mob' && Math.hypot(e.x - x, e.y - y) < 3.5)) break; } this.spawnMob(type, Math.round(rnd(l0, l1 + 0.99) - 0.49), x, y); }
      if (a.boss) this.spawnMob(a.boss[0], a.boss[1], a.boss[2], a.boss[3]);
    }
    // stolen supply crates in the bandit camp
    if (zid === 'thornvale') for (let i = 0; i < 9; i++) { const [x, y] = Zone.spotIn(zone, AREAS.camp, Math.random); this.s.ents.push({ id: NEXT_ID++, kind: 'node', item: 'Temple Supply Crate', quest: 'q6', art: 'decals/chest.webp', x, y, ready: 0 }); }
    if (zid === 'emberreach') for (let i = 0; i < 10; i++) { const [x, y] = Zone.spotIn(zone, AREAS.rift, Math.random); this.s.ents.push({ id: NEXT_ID++, kind: 'node', item: 'Rift Shard', quest: 'q31', art: 'decals/mine_crystal.webp', m3: 'crystal_cluster', x, y, ready: 0 }); }
    return this.s;
  },
  spawnMob(type, level, x, y) {
    const M = MOBS[type], dz = ZONES[this.s.zoneId].dungeon, party = this.s.partyRun;
    const hpMax = Math.round((M.hp + M.hpL * (level - 1)) * (dz ? (party ? (M.elite ? 3.5 : 2.6) : 1.3) : 1));
    const m = { id: NEXT_ID++, kind: 'mob', type, level, x, y, home: { x, y }, hp: hpMax, hpMax, state: 'idle', target: null, swingT: 0, buffs: [], facing: Math.random() < 0.5 ? -1 : 1, wanderT: rnd(1, 6), elite: !!M.elite, dungeon: !!dz, dmgMult: dz ? (party ? (M.elite ? 1.7 : 1.5) : 1.12) : 1, threat: {} };
    this.s.ents.push(m); return m;
  },
  newPlayer(name, cls = 'warrior') {
    // (players start with auto-retaliate on; it can be switched off in the menu)
    const C = CLASSES[cls]; const sp = this.townSpawn();
    const p = { id: NEXT_ID++, kind: 'player', name, cls, level: 1, xp: 0, x: sp[0], y: sp[1], facing: 1, gold: 0, res: 0, hp: 1, hpMax: 1,
      known: [...C.start], bar: ['strike', 'charge', null, null, null, null, null, null, 'bread', 'potion'], cds: {}, gcd: 0, buffs: [], target: null, auto: false, swingT: 0, combatT: 0,
      gear: {}, bags: new Array(16).fill(null), quests: {}, explored: {}, eat: 0, victoryT: 0, potionCd: 0, kills: 0, autoRetaliate: true, autoLoot: true };
    p.gear.weapon = { id: NEXT_ITEM++, name: 'Worn Shortsword', slot: 'weapon', rarity: 1, ilvl: 1, stats: {}, dmg: [3, 6], speed: 2.2, value: 3 };
    p.gear.shield = { id: NEXT_ITEM++, name: 'Battered Buckler', slot: 'shield', rarity: 1, ilvl: 1, stats: { armor: 18 }, value: 2 };
    p.gear.chest = { id: NEXT_ITEM++, name: 'Recruit\'s Jerkin', slot: 'chest', rarity: 1, ilvl: 1, stats: { armor: 24, sta: 1 }, value: 2 };
    this.addItem(p, { cons: 'potion', n: 3 }); this.addItem(p, { cons: 'bread', n: 4 });
    p.gear.shield.stats.blockv = 4;
    this.s.player = p; this.recalc(p); p.hp = p.hpMax; return p;
  },
  leaveDungeon() { const p = this.player(), Z = ZONES[this.s.zoneId]; if (!Z.dungeon) return; const r = p.returnTo || { zone: Z.parent, x: Z.entrance[0], y: Z.entrance[1] + 2.2 }; p.returnTo = null; p.dead = false; this.travel(r.zone, { at: [r.x, r.y] }); },
  // the Dungeon Finder: you take one role, four companions take the rest (1 tank, 1 healer, 3 damage)
  makeParty(role) {
    const pick = a => a[Math.floor(Math.random() * a.length)], dps = ['ranger', 'rogue', 'mage'].sort(() => Math.random() - 0.5);
    const kits = role === 'tank' ? ['cleric', ...dps] : ['guardian', 'cleric', dps[0], dps[1]];
    return kits.map(k => ({ kit: k, name: pick(ALLY_NAMES[k]) }));
  },
  spawnParty(p) {
    if (!p.party || !ZONES[this.s.zoneId].dungeon) return;
    const offs = [[-1.4, 1.2], [1.4, 1.2], [-2.2, 2.4], [2.2, 2.4]];
    p.party.forEach((m, i) => { const K = ALLY_KIT[m.kit], lv = p.level, hpMax = Math.round(K.hp0 + K.hpL * lv);
      this.s.ents.push({ id: NEXT_ID++, kind: 'ally', kit: m.kit, role: K.role, name: m.name, level: lv, x: p.x + offs[i][0], y: p.y + offs[i][1], slot: offs[i], hp: hpMax, hpMax, buffs: [], facing: 1,
        dmg: K.dmg0 ? K.dmg0 + K.dmgL * lv : 0, heal: K.heal0 ? K.heal0 + K.healL * lv : 0, swing: K.swing || 2, swingT: 0, castT: 0, tauntCd: 0, ranged: !!K.ranged, target: null, dead: false }); });
  },
  // a companion's turn: tanks protect, healers heal, damage dealers assist and never pull
  updateAlly(a, dt) {
    const p = this.s.player; if (!p) return; a.swingT = Math.max(0, a.swingT - dt); a.tauntCd = Math.max(0, a.tauntCd - dt); a.castT = Math.max(0, a.castT - dt);
    const fighting = this.s.ents.filter(m => m.kind === 'mob' && m.state === 'chase' && m.hp > 0 && this.partyAlive().some(e => e.id === m.target));
    if (a.dead) { if (!fighting.length && !p.dead) { a.deadT += dt; if (a.deadT > 4) { a.dead = false; a.hp = Math.round(a.hpMax * 0.6); a.x = p.x + a.slot[0]; a.y = p.y + a.slot[1]; this.float(a.x, a.y, 'Back on their feet', '#9cff9c'); } } return; }
    if (this.stunned(a)) { a.moving = false; return; }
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
    if (D.dungeon && opts.party) { p.returnTo = { zone: from, x: p.x, y: p.y }; p.partyRole = opts.role || 'dps'; p.party = opts.members || this.makeParty(p.partyRole); }
    else if (D.dungeon) { p.party = null; p.partyRole = null; p.returnTo = { zone: D.parent, x: D.entrance[0], y: D.entrance[1] + 2.2 }; }
    else { p.party = null; p.partyRole = null; }
    this.newWorld(dest, { party: !!(D.dungeon && p.party) }); this.s.player = p; p.zone = dest; [p.x, p.y] = opts.at || D.arrive; this.spawnParty(p);
    Object.assign(p, { target: null, goto: null, chase: null, pending: null, charging: null, auto: false, area: null, path: null, combatT: 0 });
    this.recalc(p); this.msg(`You arrive in ${ZONES[dest].name}.`, 'quest'); this.emit({ t: 'zone', id: dest }); this.emit({ t: 'area', name: ZONES[dest].name, first: true });
  },
  player() { return this.s.player; },
  ent(id) { return this.s.ents.find(e => e.id === id) || (this.s.player && this.s.player.id === id ? this.s.player : null); },

  // ---------- stats
  recalc(p) {
    this.ensureSpecs(p);
    const C = CLASSES[p.cls]; const st = { str: 0, agi: 0, sta: 0, armor: 0, crit: 0, hit: 0, haste: 0, dodge: 0, parry: 0, block: 0, blockv: 0 };
    for (const k in C.base) st[k] = C.base[k] + C.perLevel[k] * (p.level - 1);
    for (const s of SLOTS) { const it = p.gear[s]; if (it) for (const k in it.stats) st[k] = (st[k] || 0) + it.stats[k]; }
    if (this.buff(p, 'wellfed')) st.sta += BUFFS.wellfed.sta;
    st.armor = Math.round(st.armor * (1 + 0.06 * this.tal(p, 'toughness')) * (this.buff(p, 'bashed') ? 1.3 : 1)); st.sta = Math.round(st.sta * (1 + 0.05 * this.tal(p, 'vitality'))); st.str = Math.round(st.str * (1 + 0.03 * this.tal(p, 'rampage')));
    const frac = p.hpMax ? p.hp / p.hpMax : 1, shield = p.gear.shield, weapon = p.gear.weapon;
    p.stats = st; p.hpMax = Math.round((30 + st.sta * 10) * (this.buff(p, 'laststand') ? BUFFS.laststand.hpMult : 1)); p.hp = Math.min(p.hpMax, Math.max(1, Math.round(p.hpMax * frac)));
    p.ap = st.str * 2 * (1 + (this.buff(p, 'shout') ? BUFFS.shout.ap + 0.05 * this.tal(p, 'boomingvoice') : 0));
    p.crit = 0.05 + st.agi * 0.002 + st.crit / 100 + this.tal(p, 'cruelty') / 100 + (this.buff(p, 'reckless') ? BUFFS.reckless.crit : 0); p.hit = st.hit / 100 + 0.02 * this.tal(p, 'weaponmastery');
    p.haste = st.haste / 100 + (this.buff(p, 'flurry') ? 0.08 * this.tal(p, 'flurry') : 0) + (this.buff(p, 'enrage') && this.tal(p, 'frenzy') ? 0.1 : 0);
    p.dodge = 0.03 + st.agi * 0.0006 + st.dodge / 100 + this.tal(p, 'anticipation') / 100;
    p.parry = weapon ? 0.03 + st.parry / 100 : 0;
    p.block = shield ? 0.05 + st.block / 100 + this.tal(p, 'shieldspec') * 0.02 : 0; p.blockv = shield ? Math.round((st.blockv + st.str / 2) * (1 + 0.15 * this.tal(p, 'shieldmastery'))) : 0;
  },
  weaponHit(p) { const w = p.gear.weapon || { dmg: [1, 2], speed: 2 }; return (rnd(w.dmg[0], w.dmg[1]) + p.ap / 14 * w.speed) * (w.twoHand ? 1 + 0.04 * this.tal(p, 'twohand') : 1) * (1 + 0.05 * this.tal(p, 'weaponmastery')); },
  // ---------- talents and the two saved setups (talents, action bar and gear for each)
  ensureSpecs(p) {
    if (p.specs) { for (const sp of p.specs) { while (sp.bar.length < 10) sp.bar.push(null); if (!sp.bar.includes('bread')) { const e = [8, 7, 6, 5].find(i => !sp.bar[i]); if (e !== undefined) sp.bar[e] = 'bread'; } } p.bar = p.specs[p.spec].bar; return; }
    p.specs = [{ name: 'Setup 1', pts: {}, bar: p.bar || ['strike', 'charge', null, null, null, 'potion'], gear: {} }, { name: 'Setup 2', pts: {}, bar: [...(p.bar || ['strike', 'charge', null, null, null, 'potion'])], gear: {} }];
    p.spec = 0; p.bar = p.specs[0].bar;
  },
  tal(p, id) { return p.specs ? p.specs[p.spec].pts[id] || 0 : 0; },
  talentPoints(p) { return Math.max(0, p.level - TALENT_START + 1); },
  spentIn(p, tree, spec = p.spec) { return TREES[tree].talents.reduce((n, t) => n + (p.specs[spec].pts[t.id] || 0), 0); },
  spent(p, spec = p.spec) { return Object.keys(TREES).reduce((n, k) => n + this.spentIn(p, k, spec), 0); },
  mainTree(p, spec = p.spec) { let best = null, bn = 0; for (const k in TREES) { const n = this.spentIn(p, k, spec); if (n > bn) { bn = n; best = k; } } return best; },
  knows(p, k) { if (p.known.includes(k)) return true; for (const tk in TREE_SKILLS) for (const [a, n] of TREE_SKILLS[tk]) if (a === k && this.spentIn(p, tk) >= n) return true; for (const tk in TREES) for (const t of TREES[tk].talents) if (t.ability === k && this.tal(p, t.id)) return true; return false; },
  canLearnTalent(p, tree, t) { const r = this.tal(p, t.id); return r < t.max && this.spent(p) < this.talentPoints(p) && this.spentIn(p, tree) >= (t.tier - 1) * 2; },
  treeSkillsUnlocked(p, tree) { return (TREE_SKILLS[tree] || []).filter(([a, n]) => this.spentIn(p, tree) >= n).map(([a]) => a); },
  learnTalent(tree, id) {
    const p0 = this.player(), before = this.treeSkillsUnlocked(p0, tree), ok = this.learnTalentRaw(tree, id);
    if (ok) for (const a of this.treeSkillsUnlocked(p0, tree)) if (!before.includes(a)) { const bar = p0.specs[p0.spec].bar; if (!bar.includes(a)) { const usable = k => !k || k === 'bread' || k === 'potion' || this.knows(p0, k); let e = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].find(i => !bar[i]); if (e === undefined) e = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].find(i => !usable(bar[i])); if (e !== undefined) bar[e] = a; } this.msg(`New ${TREES[tree].name} skill: ${ABILITIES[a].name}!`, 'good'); }
    return ok;
  },
  learnTalentRaw(tree, id) {
    const p = this.player(), t = TREES[tree].talents.find(x => x.id === id); if (!t || !this.canLearnTalent(p, tree, t)) return false;
    const pts = p.specs[p.spec].pts; pts[id] = (pts[id] || 0) + 1;
    if (t.ability && pts[id] === 1) { const e = p.bar.indexOf(null); if (e >= 0) p.bar[e] = t.ability; }
    this.recalc(p); this.emit({ t: 'sfx', k: 'buff' }); return true;
  },
  resetTalents() {
    const p = this.player(), sp = p.specs[p.spec];
    for (const tk in TREES) for (const t of TREES[tk].talents) if (t.ability) sp.bar = sp.bar.map(k => k === t.ability ? null : k);
    for (const tk in TREE_SKILLS) for (const [a] of TREE_SKILLS[tk]) sp.bar = sp.bar.map(k => k === a ? null : k);
    sp.pts = {}; p.bar = sp.bar; this.recalc(p); this.msg('Your talents have been reset. Spend your points again from the talent screen.', 'info');
  },
  startSwitch(i) {
    const p = this.player(); if (i === p.spec || p.dead) return;
    if (p.combatT > 0) { this.msg('You cannot change setups in combat.', 'bad'); return; }
    p.casting = { k: 'spec', i, left: 2.5, total: 2.5, name: `Switching to ${this.specName(p, i)}` }; p.auto = false;
  },
  specName(p, i) { const t = this.mainTree(p, i); return t ? `${TREES[t].name} (${TREES[t].role === 'tank' ? 'tank' : 'damage'})` : p.specs[i].name; },
  finishSwitch(i) {
    const p = this.player(), old = p.specs[p.spec];
    old.gear = {}; for (const s of SLOTS) if (p.gear[s]) old.gear[s] = p.gear[s].id; // remember what this setup wears
    p.spec = i; const sp = p.specs[i]; p.bar = sp.bar;
    for (const s of SLOTS) { const id = sp.gear[s]; if (!id || (p.gear[s] && p.gear[s].id === id)) continue; const bi = p.bags.findIndex(b => b && b.id === id); if (bi >= 0) this.equip(p, bi, true); }
    this.recalc(p); this.msg(`You are now using ${this.specName(p, i)}.`, 'good'); this.emit({ t: 'sfx', k: 'buff' }); this.emit({ t: 'equip' });
  },
  armorCut(armor, lvl) { return armor / (armor + 60 + 45 * lvl); },
  buff(e, k) { return e.buffs.find(b => b.k === k); },
  addBuff(e, k, extra = {}) { const B = BUFFS[k]; const old = this.buff(e, k); if (old) { old.left = B.dur; Object.assign(old, extra); return old; } const b = { k, left: B.dur, tickT: B.tick || 0, ...extra }; e.buffs.push(b); if (e.kind === 'player') this.recalc(e); return b; },
  speedOf(e) { let s = e.kind === 'player' ? 5 : e.kind === 'ally' ? 5.3 : MOBS[e.type].speed * (e.state === 'evade' ? 1.8 : 1); for (const b of e.buffs) if (BUFFS[b.k].speed) s *= BUFFS[b.k].speed; return s; },
  stunned(e) { return !!this.buff(e, 'stun'); },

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
  findPath(sx, sy, tx, ty, limit = 4000) {
    const z = this.s.zone, W = z.W, H = z.H, s = Math.floor(sy) * W + Math.floor(sx); let t = Math.floor(ty) * W + Math.floor(tx);
    const free = i => !z.obs[i];
    if (!free(t)) { let best = -1, bd = 1e9; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const x = Math.floor(tx) + dx, y = Math.floor(ty) + dy; if (x < 0 || y < 0 || x >= W || y >= H) continue; const i = y * W + x; if (free(i) && Math.hypot(dx, dy) < bd) { bd = Math.hypot(dx, dy); best = i; } } if (best < 0) return null; t = best; }
    const g = new Map([[s, 0]]), prev = new Map(), open = [[0, s]], tX = t % W, tY = (t / W) | 0; let n = 0;
    while (open.length && n++ < limit) {
      let bi = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i; const [, cur] = open.splice(bi, 1)[0];
      if (cur === t) { const out = []; let c = t; while (c !== s && c !== undefined) { out.push([(c % W) + 0.5, ((c / W) | 0) + 0.5]); c = prev.get(c); } return out.reverse(); }
      const cx = cur % W, cy = (cur / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const ni = ny * W + nx; if (!free(ni)) continue;
        if (dx && dy && (!free(cy * W + nx) || !free(ny * W + cx))) continue;
        const ng = g.get(cur) + (dx && dy ? 1.414 : 1); if (ng < (g.has(ni) ? g.get(ni) : 1e9)) { g.set(ni, ng); prev.set(ni, cur); open.push([ng + Math.hypot(nx - tX, ny - tY), ni]); }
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
    if (dst.kind === 'player') { dmg *= 1 - this.armorCut(dst.stats.armor, src ? src.level : 1); for (const k of ['block', 'wall', 'reckless', 'deathwish']) if (this.buff(dst, k)) dmg *= BUFFS[k].dmgTaken; }
    if (dst.kind === 'mob') { const sd = this.buff(dst, 'sunder'); if (sd) dmg *= 1 + 0.04 * (sd.n || 1); if (src && src.kind === 'player' && this.buff(dst, 'smash')) dmg *= 1.15; }
    if (src && src.buffs) { for (const k of ['deathwish', 'demo']) if (this.buff(src, k)) dmg *= BUFFS[k].dmgDealt; if (src.kind === 'player' && this.buff(src, 'enrage')) dmg *= 1 + 0.04 * this.tal(src, 'enrage'); }
    const raw = dmg;
    const crit = !opts.noCrit && Math.random() < (src && src.kind === 'player' ? src.crit + (opts.critBonus || 0) : 0.05);
    if (crit) dmg *= src && src.kind === 'player' ? 2 + 0.15 * this.tal(src, 'impale') : 2; dmg = Math.max(1, Math.round(dmg));
    if (crit && src && src.kind === 'player' && dst.kind === 'mob') {
      if (this.tal(src, 'enrage')) this.addBuff(src, 'enrage'); if (this.tal(src, 'flurry')) this.addBuff(src, 'flurry');
      const bc = this.tal(src, 'bloodcraze'); if (bc) { const h = Math.round(src.hpMax * 0.02 * bc); src.hp = Math.min(src.hpMax, src.hp + h); }
      if (this.tal(src, 'frenzy')) src.res = Math.min(100, src.res + 6);
    }
    if (src && src.kind === 'player' && dst.kind === 'mob' && opts.melee) {
      const dw = this.tal(src, 'deepwounds'); if (crit && dw) this.addBuff(dst, 'deepwounds', { src: src.id, amt: Math.max(1, Math.round(dmg * dw * 0.25 / 3)) });
      const sw = this.buff(src, 'sweeping'); if (sw && !opts.sweep) { const o = this.s.ents.find(m => m.kind === 'mob' && m !== dst && m.state !== 'dead' && m.hp > 0 && dist(m, dst) < 2.6); if (o) { sw.n = (sw.n ?? 5) - 1; if (sw.n <= 0) sw.left = 0; this.hurt(src, o, raw, { melee: true, sweep: true }); } }
    }
    if (dst.kind === 'mob' && !opts.noCrit && dst.buffs.length) dst.buffs = dst.buffs.filter(b => b.k !== 'fear');
    dst.hp = Math.max(0, dst.hp - dmg);
    const p = this.player();
    if (dst.kind === 'mob' && src && (src.kind === 'player' || src.kind === 'ally')) { this.addThreat(dst, src, dmg); if (src.kind === 'ally' && dst.state === 'idle') this.aggro(dst, src); }
    if (dst.kind === 'ally') { this.float(dst.x, dst.y, `-${dmg}`, '#ff9a8a', false); if (dst.hp <= 0) { dst.dead = true; dst.deadT = 0; dst.buffs = []; this.msg(`${dst.name} has fallen!`, 'bad'); } return dmg; }
    if (dst.kind === 'player') { this.retaliate(dst, src); p.combatT = 6; p.res = Math.min(100, p.res + dmg / Math.max(1, p.hpMax) * 60 * (1 + 0.15 * this.tal(p, 'defiance'))); this.float(dst.x, dst.y, `-${dmg}`, '#ff6b5a', crit); }
    else { this.float(dst.x, dst.y, `${dmg}${crit ? '!' : ''}`, opts.color || (crit ? '#ffd76a' : '#ffffff'), crit); if (src === p) { p.combatT = 6; if (dst.state === 'idle') this.aggro(dst, p); } }
    if (dst.hp <= 0) this.die(dst, src);
    return dmg;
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
    let mate = null, md = 2.8; for (const o of this.s.ents) if (o.kind === 'mob' && o !== m && o.state === 'idle' && o.type === m.type && !this.buff(o, 'fear')) { const d = dist(o, m); if (d < md) { md = d; mate = o; } }
    if (mate) { mate.state = 'chase'; mate.target = p.id; } // one packmate joins in, not the whole camp
  },
  die(e, killer) {
    if (e.kind === 'player') { e.dead = true; e.auto = false; e.target = null; this.msg(`You have died. Release your spirit to return to ${AREAS[ZONES[this.s.zoneId].town].name}.`, 'bad');
      for (const m of this.s.ents) if (m.kind === 'mob' && m.target === e.id) this.evade(m); return; }
    e.state = 'dead'; e.deadAt = this.s.t; e.buffs = [];
    const p = this.player(); if (!p || (killer !== p && !(killer && killer.kind === 'ally'))) { e.respawn = this.s.t + (e.dungeon ? 3600 : 120); return; }
    p.kills++; p.victoryT = BUFFS.victory.dur;
    const xp = this.mobXp(e, p); if (xp) { this.gainXp(p, xp); this.float(e.x, e.y - 1.6, `+${xp} XP`, '#b48cff'); }
    e.loot = this.rollLoot(e, p); e.respawn = this.s.t + (e.dungeon ? 3600 : e.elite ? 420 : 120);
    if (p.autoLoot !== false && dist(p, e) < 4) this.lootCorpse(e, 4); // auto-loot: your own kills go straight into your bags
    this.questEvent('kill', e.type, e);
    if (p.target === e.id) { p.auto = false; }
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
  addThreat(m, src, amt) { if (!m.threat) m.threat = {}; m.threat[src.id] = (m.threat[src.id] || 0) + amt * (this.isTank(src) ? (src.kind === 'ally' ? 3 : 2.5) : 1); },
  evade(m) { m.state = 'evade'; m.target = null; m.threat = {}; this.float(m.x, m.y, 'Evade', '#cfd8ff'); },
  mobXp(m, p) { const diff = p.level - m.level; if (diff >= 6) return 0; const base = 45 + 5 * m.level + Math.max(0, m.level - 9) * 14; return Math.round(base * Math.max(0.15, 1 - diff * 0.15) * (diff < 0 ? 1 + -diff * 0.1 : 1) * (m.elite ? 2.5 : 1)); },
  gainXp(p, n) {
    if (p.level >= MAX_LEVEL) return; p.xp += n;
    while (p.level < MAX_LEVEL && p.xp >= XP_NEXT[p.level]) {
      p.xp -= XP_NEXT[p.level]; p.level++; this.recalc(p); p.hp = p.hpMax;
      this.emit({ t: 'level', level: p.level }); const learn = Object.entries(ABILITIES).filter(([k, A]) => A.lvl === p.level && A.train).map(([, A]) => A.name);
      this.msg(`You reached level ${p.level}!${learn.length ? ` New skills await at the trainer: ${learn.join(', ')}.` : ''}`, 'good');
    }
    if (p.level >= MAX_LEVEL) p.xp = 0;
  },
  // ---------- loot
  rollLoot(m, p) {
    if (m.dungeon) return this.rollDungeonLoot(m, p);
    const M = MOBS[m.type], L = { gold: Math.round(rnd(1, 3) * m.level * (m.elite ? 6 : 1)), items: [] };
    if (Math.random() < 0.55) { const j = JUNK[M.loot][Math.floor(Math.random() * JUNK[M.loot].length)]; L.items.push({ name: j.n, junk: true, value: j.v + m.level, n: 1 }); }
    const gearChance = m.elite ? 1 : 0.1;
    if (Math.random() < gearChance) L.items.push(this.makeItem(SLOTS[Math.floor(Math.random() * SLOTS.length)], m.level, m.elite ? (Math.random() < 0.3 ? 3 : 2) : this.rollRarity()));
    if (m.elite) L.items.push(this.makeItem(SLOTS[Math.floor(Math.random() * SLOTS.length)], m.level, 2, L.items.some(i => i.role === 'tank') ? 'dps' : 'tank')); // elites drop one piece for each role
    if (Math.random() < 0.08) L.items.push({ cons: 'potion', n: 1 });
    for (const qk in p.quests) { const q = QUESTS[qk], st = p.quests[qk]; if (st.state === 'active' && q.kind === 'collect' && q.mob === m.type && st.count < q.n && Math.random() < q.chance) L.items.push({ quest: qk, name: q.item, n: 1 }); }
    return L;
  },
  rollDungeonLoot(m, p) {
    const M = MOBS[m.type], Z = ZONES[this.s.zoneId], L = { gold: Math.round(rnd(2, 5) * m.level * (m.elite ? 8 : 1)), items: [] }, tag = it => { it.from = Z.name; return it; };
    if (Math.random() < 0.45) { const j = JUNK[M.loot][Math.floor(Math.random() * JUNK[M.loot].length)]; L.items.push({ name: j.n, junk: true, value: j.v + m.level * 2, n: 1 }); }
    if (m.elite) { // every boss: two rare pieces, one for each role; a chance that one of them is epic
      const final = Z.bosses[Z.bosses.length - 1] === m.type, epic = Math.random() < (final ? 0.33 : 0.15), slots = [...SLOTS].sort(() => Math.random() - 0.5);
      L.items.push(tag(this.makeItem(slots[0], m.level + 1, epic ? 4 : 3, 'dps')), tag(this.makeItem(slots[1], m.level + 1, 3, 'tank')));
      if (epic) this.msg(`${M.name} dropped something epic!`, 'good');
    } else if (Math.random() < 0.3) L.items.push(tag(this.makeItem(SLOTS[Math.floor(Math.random() * SLOTS.length)], m.level, Math.max(2, this.rollRarity()))));
    if (Math.random() < 0.12) L.items.push({ cons: 'potion', n: 1 });
    for (const qk in p.quests) { const q = QUESTS[qk], st = p.quests[qk]; if (st.state === 'active' && q.kind === 'collect' && q.mob === m.type && st.count < q.n && Math.random() < q.chance) L.items.push({ quest: qk, name: q.item, n: 1 }); }
    return L;
  },
  rollRarity() { const r = Math.random(); return r < 0.08 ? 3 : r < 0.4 ? 2 : r < 0.85 ? 1 : 0; },
  makeItem(slot, ilvl, rarity, role) {
    role = slot === 'shield' ? 'tank' : role || (Math.random() < 0.5 ? 'tank' : 'dps');
    const R = RARITY[rarity], O = ROLE[role], budget = (4 + ilvl * 2.2) * R.mult, pick = a => a[Math.floor(Math.random() * a.length)];
    const it = { id: NEXT_ITEM++, slot, rarity, ilvl, role, stats: {}, value: Math.round((3 + ilvl * 4) * R.mult * R.mult) };
    const armorBase = { head: 14, chest: 26, legs: 20, hands: 10, feet: 12, shield: 30 }[slot];
    if (armorBase) it.stats.armor = Math.round(armorBase * (1 + ilvl * 0.35) * (0.8 + R.mult * 0.2) * (role === 'tank' ? 1.25 : 0.9));
    let base = ITEM_NAMES[slot];
    if (slot === 'weapon') {
      it.twoHand = role === 'dps' && Math.random() < 0.55; if (it.twoHand) base = ITEM_NAMES.twohand;
      const sp = it.twoHand ? pick([3.3, 3.5, 3.7]) : pick([1.8, 2.2, 2.6]); const avg = (3 + ilvl * 1.6) * R.mult * sp / 2.2 * (it.twoHand ? 1.5 : 1);
      it.dmg = [Math.max(1, Math.round(avg * 0.75)), Math.round(avg * 1.25)]; it.speed = sp;
    }
    if (slot === 'shield') it.stats.blockv = Math.round((4 + ilvl * 1.6) * R.mult);
    const pct = () => Math.max(1, Math.round((0.6 + ilvl * 0.12) * R.mult));
    let suffixStat = O.main;
    if (rarity >= 2) { it.stats[O.main] = Math.max(1, Math.round(budget * 0.35)); const sec = pick(O.secondary.filter(k => k !== 'block' || slot === 'shield' || Math.random() < 0.3)); it.stats[sec] = (it.stats[sec] || 0) + pct(); suffixStat = sec;
      if (rarity >= 3) { it.stats.sta = (it.stats.sta || 0) + Math.max(1, Math.round(budget * 0.2)); const s2 = pick(O.secondary); it.stats[s2] = (it.stats[s2] || 0) + pct(); } }
    else if (rarity === 1 && Math.random() < 0.45) it.stats[O.main] = Math.max(1, Math.round(budget * 0.15));
    it.name = `${pick(ilvl >= 11 && ITEM_ADJ_HI[rarity] ? ITEM_ADJ_HI[rarity] : ITEM_ADJ[rarity])} ${pick(base)}${rarity >= 2 ? ' ' + ROLE_SUFFIX[role][suffixStat] : ''}`;
    return it;
  },
  addItem(p, it) {
    if (it.quest) { const st = p.quests[it.quest]; if (st && st.state === 'active') { st.count = Math.min(QUESTS[it.quest].n, st.count + it.n); this.msg(`${it.name}: ${st.count}/${QUESTS[it.quest].n}`, 'quest'); this.checkReady(p, it.quest); } return true; }
    if (it.cons || it.junk) { const same = p.bags.find(b => b && ((it.cons && b.cons === it.cons) || (it.junk && b.junk && b.name === it.name))); if (same) { same.n += it.n || 1; return true; } }
    const i = p.bags.findIndex(b => !b); if (i < 0) { this.msg('Your bags are full.', 'bad'); return false; }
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
    const old = p.gear[it.slot]; p.gear[it.slot] = it; p.bags[bagIdx] = old || null;
    // a two-handed weapon needs both hands: the shield goes to your bags (and the other way round)
    const clash = it.twoHand ? 'shield' : it.slot === 'shield' && p.gear.weapon && p.gear.weapon.twoHand ? 'weapon' : null;
    if (clash && p.gear[clash]) { const free = p.bags.findIndex(b => !b); if (free >= 0) { p.bags[free] = p.gear[clash]; p.gear[clash] = null; if (!quiet) this.msg(it.twoHand ? 'Your shield goes to your bags: two-handed weapons need both hands.' : 'Your two-handed weapon goes to your bags.', 'info'); } else { p.gear[it.slot] = old || null; p.bags[bagIdx] = it; this.msg('No room in your bags to swap.', 'bad'); return; } }
    this.recalc(p); this.emit({ t: 'equip' });
  },
  useItem(p, bagIdx) {
    const it = p.bags[bagIdx]; if (!it) return;
    if (it.slot) return this.equip(p, bagIdx);
    if (it.cons === 'potion') return this.usePotion(p);
    if (it.cons === 'bread') { if (p.combatT > 0) { this.msg('You cannot eat in combat.', 'bad'); return; } p.eat = 12; p.auto = false; it.n--; if (it.n <= 0) p.bags[bagIdx] = null; this.addBuff(p, 'wellfed'); this.msg('You sit down to eat.', 'info'); }
  },
  usePotion(p) {
    if (p.potionCd > 0) { this.msg('The draught is not ready yet.', 'bad'); return; }
    const i = p.bags.findIndex(b => b && b.cons === 'potion'); if (i < 0) { this.msg('You have no Healing Draughts.', 'bad'); return; }
    const h = Math.round(p.hpMax * CONSUMABLES.potion.heal); p.hp = Math.min(p.hpMax, p.hp + h); p.potionCd = CONSUMABLES.potion.cd; this.float(p.x, p.y, `+${h}`, '#6fdc6a', true);
    p.bags[i].n--; if (p.bags[i].n <= 0) p.bags[i] = null; this.emit({ t: 'sfx', k: 'heal' });
  },
  // ---------- abilities
  canUse(p, key) {
    if (key === 'potion') return p.potionCd <= 0 && p.bags.some(b => b && b.cons === 'potion');
    if (key === 'bread') return p.combatT <= 0 && p.eat <= 0 && !p.dead && p.bags.some(b => b && b.cons === 'bread');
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
    if (key === 'potion') return this.usePotion(p);
    if (key === 'bread') { const i = p.bags.findIndex(b => b && b.cons === 'bread'); if (i < 0) { this.msg('You have no Honey Bread. Buy some from Gamlin at the inn.', 'bad'); return; } return this.useItem(p, i); }
    const A = ABILITIES[key]; if (!A || !this.knows(p, key) || p.casting) return;
    if ((p.cds[key] || 0) > 0 || (!A.offGcd && p.gcd > 0)) return;
    const cost = this.cost(p, key); if (p.res < cost) { this.msg('Not enough rage.', 'bad'); return; }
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
  cost(p, k) { const A = ABILITIES[k]; return Math.max(0, A.cost - (k === 'strike' ? 2 * this.tal(p, 'impstrike') : 0) - (k === 'thunder' ? 4 * this.tal(p, 'impthunder') : 0)); },
  nearestEnemy(p, range) { let best = null, bd = range; for (const m of this.s.ents) if (m.kind === 'mob' && m.state !== 'dead' && m.state !== 'evade') { const d = dist(m, p); if (d < bd) { bd = d; best = m; } } return best; },
  // ---------- interaction: NPCs, corpses, quest objects
  interact(e) {
    const p = this.player(); if (!e || p.dead) return;
    if (e.kind === 'mob' && e.state === 'dead') { if (e.loot) { if (dist(p, e) > 2.4) { p.goto = { id: e.id }; return; } this.lootNearby(p, 3.5); } return; }
    if (e.kind === 'mob') { p.target = e.id; p.auto = true; p.chase = e.id; return; }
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
    if (!p.offers[k]) p.offers[k] = ['tank', 'dps'].map(r => this.makeItem(q.reward === 'shield' && r === 'dps' ? 'weapon' : q.reward, q.lvl + 1, q.rarity || 2, r));
    return p.offers[k];
  },
  turnIn(k, choice = 0) {
    const p = this.player(), q = QUESTS[k]; p.quests[k].state = 'done'; p.gold += q.gold; this.gainXp(p, q.xp);
    let reward = null; if (q.reward) { reward = this.rewardChoices(k)[choice] || this.rewardChoices(k)[0]; this.addItem(p, reward); delete p.offers[k]; }
    this.msg(`Quest complete: ${q.name}. +${q.xp} XP${q.gold ? `, +${q.gold} gold` : ''}${reward ? `, ${reward.name}` : ''}`, 'quest'); this.emit({ t: 'sfx', k: 'complete' }); return reward;
  },
  // ---------- vendor, trainer, inn
  // tidy the bags: everything packed to the front, like items together
  sortBags(p) {
    const rank = it => it.cons ? 0 : it.quest ? 1 : it.slot ? 2 : it.junk ? 4 : 3;
    const items = p.bags.filter(Boolean).sort((a, b) => rank(a) - rank(b) || (a.cons || '').localeCompare(b.cons || '') || (SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot)) || ((b.rarity || 0) - (a.rarity || 0)) || ((b.ilvl || 0) - (a.ilvl || 0)) || (a.name || '').localeCompare(b.name || ''));
    p.bags = [...items, ...new Array(p.bags.length - items.length).fill(null)];
  },
  nextBag(p) { return BAG_UPGRADES.find(b => b.slots > p.bags.length) || null; },
  buyBag() { const p = this.player(), b = this.nextBag(p); if (!b) return false; if (p.gold < b.price) { this.msg('Not enough gold.', 'bad'); return false; }
    p.gold -= b.price; while (p.bags.length < b.slots) p.bags.push(null); this.msg(`You equip a ${b.name}: ${b.slots} bag slots.`, 'good'); return true; },
  buy(k) { const p = this.player(), C = CONSUMABLES[k]; if (p.gold < C.price) { this.msg('Not enough gold.', 'bad'); return false; } if (!this.addItem(p, { cons: k, n: 1 })) return false; p.gold -= C.price; return true; },
  sell(i) { const p = this.player(), it = p.bags[i]; if (!it) return; const v = it.cons ? CONSUMABLES[it.cons].sell * it.n : (it.value || 1) * (it.n || 1); p.gold += v; p.bags[i] = null; this.emit({ t: 'sfx', k: 'coin' }); return v; },
  sellJunk() { const p = this.player(); let v = 0; p.bags.forEach((it, i) => { if (it && (it.junk || it.rarity === 0)) v += this.sell(i); }); return v; },
  learn(k) { const p = this.player(), A = ABILITIES[k]; if (p.level < A.lvl || p.gold < A.train || p.known.includes(k)) return false; p.gold -= A.train; p.known.push(k); for (const sp of p.specs) { const e = sp.bar.indexOf(null); if (e >= 0 && e < 5) sp.bar[e] = k; } this.msg(`You have learned ${A.name}.`, 'good'); return true; },
  rest() { const p = this.player(); p.hp = p.hpMax; p.res = 0; this.msg('You rest at the inn. Health restored and your progress is saved.', 'good'); },
  release() { const p = this.player(); const [x, y] = this.townSpawn(); Object.assign(p, { dead: false, x, y, hp: Math.round(p.hpMax * 0.5), res: 0, target: null, auto: false, buffs: [] }); this.recalc(p); const Z = ZONES[this.s.zoneId]; this.msg(Z.dungeon ? 'You wake at the dungeon entrance, weakened but alive.' : `You return to ${AREAS[Z.town].name}, weakened but alive.`, 'info');
    for (const e of this.s.ents) if (e.kind === 'ally') { e.dead = false; e.hp = Math.round(e.hpMax * 0.6); e.x = x + e.slot[0]; e.y = y + e.slot[1]; } for (const m of this.s.ents) if (m.kind === 'mob' && m.state === 'chase') this.evade(m); },

  // ---------- the tick
  update(dt) {
    const s = this.s, p = s.player; s.t += dt;
    if (p && !p.dead) this.updatePlayer(p, dt);
    for (const e of s.ents) if (e.kind === 'mob') this.updateMob(e, dt); else if (e.kind === 'ally') this.updateAlly(e, dt);
    for (const e of [...s.ents, p]) if (e && e.buffs && e.buffs.length) this.tickBuffs(e, dt);
  },
  tickBuffs(e, dt) {
    for (const b of e.buffs) { b.left -= dt; const B = BUFFS[b.k];
      if (B.hot) { b.tickT -= dt; if (b.tickT <= 0) { b.tickT += B.tick; const h = Math.round(e.hpMax * B.hot); e.hp = Math.min(e.hpMax, e.hp + h); this.float(e.x, e.y - 0.4, `+${h}`, '#6fdc6a'); } continue; }
      if (B.tick) { b.tickT -= dt; if (b.tickT <= 0) { b.tickT += B.tick; const src = this.ent(b.src); if (e.hp > 0) this.hurt(src, e, b.amt !== undefined ? b.amt : B.dmg(src ? src.level : 1), { noCrit: true, color: b.k === 'poison' ? '#9be37a' : '#ff9a9a' }); } } }
    const before = e.buffs.length; e.buffs = e.buffs.filter(b => b.left > 0); if (e.kind === 'player' && e.buffs.length !== before) this.recalc(e);
  },
  updatePlayer(p, dt) {
    for (const k in p.cds) p.cds[k] = Math.max(0, p.cds[k] - dt); p.gcd = Math.max(0, p.gcd - dt); p.potionCd = Math.max(0, p.potionCd - dt); p.victoryT = Math.max(0, p.victoryT - dt);
    p.combatT = Math.max(0, p.combatT - dt);
    if (p.autoLoot !== false) { p.lootT = (p.lootT || 0) - dt; if (p.lootT <= 0) { p.lootT = 0.4; this.lootNearby(p, 1.6); } } // walking over your kills picks up what's left
    if (p.combatT <= 0) { p.res = Math.max(0, p.res - 3 * dt); const rate = p.eat > 0 ? 0.08 : 0.012; p.hp = Math.min(p.hpMax, p.hp + p.hpMax * rate * dt); }
    if (p.eat > 0) { p.eat -= dt; if (p.input && (p.input.x || p.input.y)) p.eat = 0; }
    // exploration
    const ak = Zone.areaAt(p.x, p.y); if (ak && !p.explored[ak]) { p.explored[ak] = true; this.emit({ t: 'area', name: AREAS[ak].name, first: true }); this.questEvent('explore', ak); }
    if (ak !== p.area) { p.area = ak; if (ak) this.emit({ t: 'area', name: AREAS[ak].name }); }
    if (p.casting) { if ((p.input && (p.input.x || p.input.y)) || p.combatT > 0) { p.casting = null; this.msg('Interrupted.', 'bad'); } else { p.casting.left -= dt; if (p.casting.left <= 0) { const c = p.casting; p.casting = null; if (c.k === 'spec') this.finishSwitch(c.i); } return; } }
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
    else if (p.chase) { const t = this.ent(p.chase); const r = p.pending ? (ABILITIES[p.pending].range || MELEE) : MELEE * 0.9;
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
    if (t && t.kind === 'mob' && t.hp > 0 && p.auto && dist(p, t) <= MELEE && p.swingT <= 0 && p.eat <= 0) {
      const w = p.gear.weapon || { speed: 2 }; p.swingT = w.speed / (1 + (p.haste || 0)); p.facing = t.x >= p.x ? 1 : -1;
      if (Math.random() < Math.max(0, 0.06 - (p.hit || 0))) this.float(t.x, t.y, 'Miss', '#cfd8ff'); else { const d = this.hurt(p, t, this.weaponHit(p), { melee: true }); p.res = Math.min(100, p.res + 4 + d * 0.35 * (w.twoHand ? 0.8 : 1) + (Math.random() < 0.1 * this.tal(p, 'unbridled') ? 4 : 0)); }
      this.emit({ t: 'swing', who: p.id });
    }
  },
  updateMob(m, dt) {
    const p = this.s.player, M = MOBS[m.type];
    if (m.state === 'dead') { if (this.s.t > m.respawn) { const h = m.home; Object.assign(m, { state: 'idle', hp: m.hpMax, x: h.x, y: h.y, loot: null, buffs: [] }); } else if (m.loot && this.s.t - m.deadAt > CORPSE_TIME) m.loot = null; return; }
    m.swingT = Math.max(0, m.swingT - dt);
    if (this.stunned(m)) { m.moving = false; return; }
    if (this.buff(m, 'fear') && p) { const dx = m.x - p.x, dy = m.y - p.y, d = Math.hypot(dx, dy) || 1; this.move(m, dx / d, dy / d, dt * 0.75); return; }
    if (m.state === 'evade') { const d = dist(m, m.home); if (d < 0.4) { m.state = 'idle'; m.hp = m.hpMax; m.buffs = []; m.path = null; } else this.seek(m, m.home.x, m.home.y, dt); m.hp = Math.min(m.hpMax, m.hp + m.hpMax * dt); return; }
    if (m.state === 'idle') {
      if (p && !p.dead && !(AREAS[Zone.areaAt(p.x, p.y)] || {}).safe) { const diff = m.level - p.level; const r = U3.clamp(M.aggro * 0.6 + diff * 0.5, 1.5, M.aggro * 0.6 + 3); if (dist(m, p) < r) { this.aggro(m, p); return; } }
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
    const d = dist(m, t);
    if (d > MELEE * 0.85) this.seek(m, t.x, t.y, dt);
    else { m.moving = false; m.facing = t.x >= m.x ? 1 : -1;
      if (m.swingT <= 0) { m.swingT = M.swing; let dmg = (M.dmg + M.dmgL * (m.level - 1)) * (m.dmgMult || 1) * rnd(0.8, 1.2) * (m.elite && M.enrage && m.hp < m.hpMax * M.enrage ? 1.5 : 1);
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
  // ---------- saving
  save() {
    const p = this.player(); return JSON.stringify({ v: 1, p: { ...p, input: null, goto: null, chase: null, pending: null, charging: null, casting: null, target: null, auto: false, moving: false, path: null }, nextItem: NEXT_ITEM, savedAt: Date.now() });
  },
  load(json) {
    const d = JSON.parse(json), zl = ZONES[d.p.zone] ? d.p.zone : 'thornvale'; this.newWorld(zl, { party: !!(ZONES[zl].dungeon && d.p.party) }); NEXT_ITEM = d.nextItem || 1000; const p = d.p; p.id = NEXT_ID++; p.buffs = (p.buffs || []).filter(b => BUFFS[b.k]); p.casting = null; if (p.autoRetaliate === undefined) p.autoRetaliate = true; if (p.autoLoot === undefined) p.autoLoot = true; if (p.gear.shield && !p.gear.shield.stats.blockv) p.gear.shield.stats.blockv = 4;
    p.zone = this.s.zoneId; this.s.player = p; this.recalc(p); if (!Zone.walk(this.s.zone, p.x, p.y)) [p.x, p.y] = this.townSpawn(); this.spawnParty(p); return p;
  },
};
const U3 = { clamp: (v, a, b) => Math.max(a, Math.min(b, v)) };
