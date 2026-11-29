'use strict';
// ===== Tactical combat engine (pure logic) + combat AI =====
const BCOLS = 11, BROWS = 8;
const has = (st, ab) => UNITS[st.u].ab.includes(ab);

function spreadRows(n) {
  if (n <= 0) return [];
  const rows = []; for (let k = 0; k < n; k++) rows.push(Math.min(BROWS - 1, Math.round((k + 0.5) * BROWS / n - 0.5)));
  return [...new Set(rows)].length === n ? rows : [...Array(n).keys()];
}

class Battle {
  // sides: [{hero, army, owner, ctrl, label, mods, defBonus}]
  constructor({ sides, terrain = 'grass' }) {
    this.terrain = terrain;
    this.sides = sides.map((s, i) => Object.assign({ idx: i, heroActed: false, moraleBonus: 0, defBonus: 0, mods: {} }, s));
    this.stacks = [];
    let id = 1;
    this.sides.forEach((s, si) => {
      const filled = s.army.map((a, slot) => a ? { ...a, slot } : null).filter(Boolean);
      const rows = spreadRows(filled.length);
      filled.forEach((a, k) => {
        const u = UNITS[a.u];
        this.stacks.push({ id: id++, side: si, u: a.u, slot: a.slot, count: a.n, start: a.n, hp: u.hp, x: si === 0 ? 0 : BCOLS - 1, y: rows[k], retal: 0, shots: u.shots || 0, fx: [], alive: true, waited: false, defending: false, frenzy: 0, moraled: false });
      });
    });
    this.obstacles = new Set();
    const nObs = U.rand(3, 7);
    for (let k = 0; k < nObs * 4 && this.obstacles.size < nObs; k++) {
      const x = U.rand(2, BCOLS - 3), y = U.rand(0, BROWS - 1); this.obstacles.add(x + y * BCOLS);
    }
    this.round = 0; this.queue = []; this.over = false; this.winner = -1; this.retreated = -1;
    this.lostHp = [0, 0]; this.lostLivingHp = [0, 0];
  }
  byId(id) { return this.stacks.find(s => s.id === id); }
  at(x, y) { return this.stacks.find(s => s.alive && s.x === x && s.y === y); }
  alive(side) { return this.stacks.filter(s => s.alive && (side === undefined || s.side === side)); }
  blocked(x, y) { return x < 0 || y < 0 || x >= BCOLS || y >= BROWS || this.obstacles.has(x + y * BCOLS); }
  heroOf(side) { return this.sides[side].hero; }

  eff(st, key) {
    const u = UNITS[st.u], side = this.sides[st.side], m = side.mods;
    let v = (u[key] || 0) + (m[key] || 0);
    for (const f of st.fx) if (f.stat === key) v += f.amt;
    if (key === 'atk') v += st.frenzy;
    if (key === 'def') { v += side.defBonus; if (st.defending) v = Math.round(v * 1.3) + 2; }
    return Math.max(key === 'spd' ? 1 : 0, v);
  }
  morale(st) { if (has(st, 'undead')) return 0; const s = this.sides[st.side]; return U.clamp((s.mods.morale || 0) + s.moraleBonus, -3, 3); }
  luck(st) { return U.clamp(this.sides[st.side].mods.luck || 0, -3, 3); }
  totalHp(st) { return (st.count - 1) * UNITS[st.u].hp + st.hp; }

  // reachable cells: Map(index -> {d, prev})
  reach(st) {
    const spd = this.eff(st, 'spd'), fly = has(st, 'flying');
    const res = new Map(); const s0 = st.x + st.y * BCOLS; res.set(s0, { d: 0, prev: -1 });
    const q = [s0];
    while (q.length) {
      const cur = q.shift(); const c = res.get(cur); if (c.d >= spd) continue;
      const cx = cur % BCOLS, cy = (cur / BCOLS) | 0;
      for (const [dx, dy] of DIRS8) {
        const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= BCOLS || ny >= BROWS) continue;
        const ni = nx + ny * BCOLS; if (res.has(ni)) continue;
        const occ = this.at(nx, ny); const obst = this.obstacles.has(ni);
        if (!fly && (occ || obst)) continue;
        res.set(ni, { d: c.d + 1, prev: cur, transit: occ || obst }); q.push(ni);
      }
    }
    for (const [k, v] of [...res]) if (v.transit) res.delete(k);
    return res;
  }
  pathTo(reach, i) { const p = []; let c = i; while (c !== -1 && c !== undefined) { p.push([c % BCOLS, (c / BCOLS) | 0]); c = reach.get(c)?.prev; } return p.reverse(); }
  enemyAdjacent(st) { return this.alive(1 - st.side).some(e => U.cheb(e.x, e.y, st.x, st.y) === 1); }
  canShoot(st) { return has(st, 'ranged') && st.shots > 0 && !this.enemyAdjacent(st); }

  dmgRange(att, def, { ranged = false, moved = 0 } = {}) {
    const u = UNITS[att.u], sa = this.sides[att.side].mods, sd = this.sides[def.side].mods;
    let mn = u.dmg[0] * att.count, mx = u.dmg[1] * att.count;
    const diff = this.eff(att, 'atk') - this.eff(def, 'def');
    let mult = diff >= 0 ? 1 + 0.05 * Math.min(diff, 60) : 1 / (1 + 0.05 * Math.min(-diff, 60));
    if (ranged) {
      if (!has(att, 'noRangePenalty') && U.cheb(att.x, att.y, def.x, def.y) > 6) mult *= 0.5;
      if (has(def, 'shieldwall')) mult *= 0.5;
      if (sd.mirage) mult *= 1 - sd.mirage;
      mult *= sa.ranged || 1;
    } else {
      if (has(att, 'ranged') && !has(att, 'noMeleePenalty')) mult *= 0.5;
      mult *= sa.melee || 1;
      if (has(att, 'charge')) mult *= 1 + 0.06 * moved;
    }
    if (has(att, 'holy') && has(def, 'undead')) mult *= 1.5;
    if (sa.zeal && has(def, 'undead')) mult *= 1 + sa.zeal;
    if (sa.warcry && this.round <= 2) mult *= 1 + sa.warcry;
    for (const f of att.fx) if (f.stat === 'dmgMul') mult *= 1 + f.amt;
    mult *= sd.armor || 1;
    return [Math.max(1, Math.floor(mn * mult)), Math.max(1, Math.floor(mx * mult))];
  }

  applyDamage(st, dmg) {
    const u = UNITS[st.u]; const before = st.count;
    let total = this.totalHp(st) - dmg;
    const lost = Math.min(dmg, this.totalHp(st));
    this.lostHp[st.side] += lost; if (!has(st, 'undead')) this.lostLivingHp[st.side] += lost;
    if (total <= 0) { st.count = 0; st.hp = 0; st.alive = false; }
    else { st.count = Math.ceil(total / u.hp); st.hp = total - (st.count - 1) * u.hp; }
    return before - st.count;
  }
  heal(st, amt) {
    const u = UNITS[st.u]; const maxT = st.start * u.hp; const before = st.count;
    const total = Math.min(maxT, this.totalHp(st) + amt);
    st.count = Math.ceil(total / u.hp); st.hp = total - (st.count - 1) * u.hp;
    return { revived: st.count - before };
  }

  strike(att, def, opts, ev) {
    if (!opts.ranged && has(def, 'evasion') && U.chance(0.25)) { ev.push({ t: 'miss', id: def.id }); return 0; }
    const [mn, mx] = this.dmgRange(att, def, opts);
    let dmg = U.rand(mn, mx);
    const lucky = this.luck(att) > 0 && U.chance(this.luck(att) * 0.06);
    if (lucky) dmg = Math.round(dmg * 1.5);
    const kills = this.applyDamage(def, dmg);
    ev.push({ t: 'hit', id: def.id, by: att.id, dmg, kills, count: def.count, lucky, ranged: opts.ranged });
    if (!def.alive) ev.push({ t: 'die', id: def.id });
    if (has(att, 'lifeDrain') && att.alive) { const r = this.heal(att, Math.round(dmg * 0.5)); ev.push({ t: 'heal', id: att.id, amt: Math.round(dmg * 0.5), count: att.count, revived: r.revived }); }
    if (def.alive) {
      if (has(att, 'web')) this.addFx(def, 'spd', -2, 2);
      if (has(att, 'poison')) { def.fx = def.fx.filter(f => f.stat !== 'poison'); def.fx.push({ stat: 'poison', amt: Math.max(3, att.count * 3), rounds: 2 }); }
      if (has(def, 'frenzy') && def.frenzy < 9) def.frenzy += 3;
    }
    return dmg;
  }
  addFx(st, stat, amt, rounds) {
    st.fx = st.fx.filter(f => f.stat !== stat); st.fx.push({ stat, amt, rounds });
    if (stat === 'spd') { st.fx = st.fx.filter(f => f.stat !== 'init'); st.fx.push({ stat: 'init', amt: amt * 2, rounds }); }
  }

  moveTo(st, x, y, ev) {
    if (st.x === x && st.y === y) return 0;
    const r = this.reach(st); const i = x + y * BCOLS;
    if (!r.has(i)) return 0;
    const fly = has(st, 'flying');
    const path = fly ? [[st.x, st.y], [x, y]] : this.pathTo(r, i);
    const moved = r.get(i).d;
    st.x = x; st.y = y; ev.push({ t: 'move', id: st.id, path, fly });
    return moved;
  }
  melee(att, def, moved, ev) {
    ev.push({ t: 'lunge', id: att.id, target: def.id });
    this.strike(att, def, { moved }, ev);
    if (def.alive && att.alive && !has(att, 'noRetal') && def.retal < (has(def, 'doubleRetal') ? 2 : 1)) {
      def.retal++; ev.push({ t: 'lunge', id: def.id, target: att.id, retal: true });
      this.strike(def, att, { retal: true }, ev);
    }
    if (has(att, 'doubleStrike') && att.alive && def.alive) { ev.push({ t: 'lunge', id: att.id, target: def.id }); this.strike(att, def, {}, ev); }
  }
  shoot(att, def, ev) {
    att.shots--; ev.push({ t: 'shot', id: att.id, target: def.id });
    this.strike(att, def, { ranged: true }, ev);
    if (has(att, 'splash')) for (const e of this.alive(def.side)) if (e !== def && U.cheb(e.x, e.y, def.x, def.y) === 1) this.strike(att, e, { ranged: true }, ev);
  }

  // ----- turn flow
  newRound() {
    this.round++;
    for (const s of this.alive()) {
      s.retal = 0; s.waited = false; s.moraled = false;
      s.fx.forEach(f => { if (f.stat !== 'poison') f.rounds--; }); s.fx = s.fx.filter(f => f.rounds > 0);
    }
    this.sides.forEach(s => s.heroActed = false);
    this.queue = this.alive().map(s => ({ s, k: this.eff(s, 'init') + Math.random() * 0.5 + (s.side === 0 ? 0.25 : 0) }))
      .sort((a, b) => b.k - a.k).map(o => o.s.id);
    if (this.round > 60) { this.over = true; this.winner = 1; }
  }
  nextActor() {
    for (let guard = 0; guard < 500; guard++) {
      if (this.over) return null;
      if (!this.queue.length) { this.newRound(); if (this.over) return null; }
      const st = this.byId(this.queue.shift()); if (st && st.alive) return st;
    }
    return null;
  }
  upcoming(n = 10) {
    const list = this.queue.map(id => this.byId(id)).filter(s => s && s.alive);
    if (list.length < n) {
      const next = this.alive().slice().sort((a, b) => this.eff(b, 'init') - this.eff(a, 'init'));
      list.push(null, ...next);
    }
    return list.slice(0, n);
  }
  beginTurn(st, ev) {
    st.defending = false; st.waitedNow = false;
    const u = UNITS[st.u];
    if (has(st, 'regen') && st.hp < u.hp) { st.hp = u.hp; ev.push({ t: 'heal', id: st.id, amt: 0, count: st.count, label: 'Regenerates' }); }
    const nat = this.sides[st.side].mods.nature;
    if (nat && !has(st, 'undead') && this.totalHp(st) < st.start * u.hp) { const amt = Math.max(1, Math.round(st.start * u.hp * nat)); const r = this.heal(st, amt); ev.push({ t: 'heal', id: st.id, amt, count: st.count, revived: r.revived }); }
    if (has(st, 'healer')) for (const al of this.alive(st.side)) {
      if (al === st || has(al, 'undead') || U.cheb(al.x, al.y, st.x, st.y) !== 1 || this.totalHp(al) >= al.start * UNITS[al.u].hp) continue;
      const amt = Math.max(5, Math.round(st.count * u.tier * 3)); const r = this.heal(al, amt); ev.push({ t: 'heal', id: al.id, amt, count: al.count, revived: r.revived });
    }
    const p = st.fx.find(f => f.stat === 'poison');
    if (p) { const k = this.applyDamage(st, p.amt); ev.push({ t: 'hit', id: st.id, dmg: p.amt, kills: k, count: st.count, poison: true }); p.rounds--; if (p.rounds <= 0) st.fx = st.fx.filter(f => f !== p); if (!st.alive) ev.push({ t: 'die', id: st.id }); }
    this.checkEnd();
    if (!st.alive || this.over) return false;
    const mo = this.morale(st);
    if (mo < 0 && U.chance(-mo * 0.07)) { ev.push({ t: 'msg', text: `${plural(st.u)} freeze in fear!`, id: st.id, kind: 'bad' }); return false; }
    return true;
  }
  endTurn(st, ev) {
    if (!st.alive || this.over || st.waitedNow || st.moraled) return;
    const mo = this.morale(st);
    if (mo > 0 && U.chance(mo * 0.06)) { st.moraled = true; this.queue.unshift(st.id); ev.push({ t: 'msg', text: `High morale! ${plural(st.u)} act again.`, id: st.id, kind: 'good' }); }
  }
  checkEnd() {
    if (this.over) return;
    for (let s = 0; s < 2; s++) if (!this.alive(s).length) { this.over = true; this.winner = 1 - s; }
  }

  perform(st, a) {
    const ev = [];
    if (a.hero) { this.heroAct(a, ev); this.checkEnd(); return ev; }
    switch (a.type) {
      case 'move': this.moveTo(st, a.x, a.y, ev); break;
      case 'melee': { const tgt = this.byId(a.target); const moved = this.moveTo(st, a.fx, a.fy, ev); this.melee(st, tgt, moved, ev); break; }
      case 'shoot': this.shoot(st, this.byId(a.target), ev); break;
      case 'wait': st.waited = true; st.waitedNow = true; this.queue.push(st.id); ev.push({ t: 'msg', text: `${plural(st.u)} wait.`, id: st.id }); break;
      case 'defend': st.defending = true; ev.push({ t: 'msg', text: `${plural(st.u)} defend.`, id: st.id }); break;
      case 'retreat': this.over = true; this.winner = 1 - st.side; this.retreated = st.side; break;
    }
    this.checkEnd();
    return ev;
  }

  // ----- hero actions
  canHeroAct(side) { const h = this.heroOf(side); return !!h && !this.sides[side].heroActed && !this.over; }
  heroSpells(side) { const h = this.heroOf(side); if (!h) return []; return heroSpellList(h); }
  strikeDamage(side) {
    const h = this.heroOf(side); const m = this.sides[side].mods;
    return Math.round((15 + 6 * h.level) * (1 + 0.05 * heroTotal(h, 'atk')) * (h.cls === 'might' ? 1.5 : 1) * (m.fury || 1));
  }
  spellPower(side, sp) { const h = this.heroOf(side); return Math.round((sp.base + sp.per * heroTotal(h, 'sp')) * spellMult(h, sp.id) * (sp.fire ? 1 + (this.sides[side].mods.fire || 0) : 1) * (sp.t === 'dmg' || sp.t === 'area' || sp.t === 'drain' ? (this.sides[side].mods.sorcery || 1) : 1)); }
  validSpellTarget(side, spId, st) {
    const sp = SPELLS[spId];
    if (sp.t === 'dmg' || sp.t === 'debuff' || sp.t === 'drain') return st.side !== side;
    if (sp.t === 'heal') { if (st.side !== side) return false; if (sp.undeadOnly) return has(st, 'undead'); return !has(st, 'undead'); }
    if (sp.t === 'buff') return st.side === side;
    return false;
  }
  heroAct(a, ev) {
    const side = a.side, h = this.heroOf(side); const s = this.sides[side];
    s.heroActed = true;
    if (a.type === 'strike') {
      const t = this.byId(a.target); const dmg = this.strikeDamage(side);
      ev.push({ t: 'herostrike', side, target: t.id });
      const k = this.applyDamage(t, dmg); ev.push({ t: 'hit', id: t.id, dmg, kills: k, count: t.count });
      if (!t.alive) ev.push({ t: 'die', id: t.id });
      return;
    }
    if (a.type !== 'cast') return;
    const sp = SPELLS[a.spell]; h.mana -= spellCost(h, a.spell); const rk = Math.max(1, spellRank(h, a.spell));
    const pw = sp.base !== undefined ? this.spellPower(side, sp) : 0;
    ev.push({ t: 'spell', side, spell: a.spell, target: a.target, cell: a.cell });
    if (sp.t === 'drain') {
      const t = this.byId(a.target); const k = this.applyDamage(t, pw); ev.push({ t: 'hit', id: t.id, dmg: pw, kills: k, count: t.count }); if (!t.alive) ev.push({ t: 'die', id: t.id });
      const mine = this.alive(side).filter(x => has(x, 'undead')).sort((x, y) => (y.start * UNITS[y.u].hp - this.totalHp(y)) - (x.start * UNITS[x.u].hp - this.totalHp(x)))[0];
      if (mine) { const r = this.heal(mine, pw); ev.push({ t: 'heal', id: mine.id, amt: pw, count: mine.count, revived: r.revived }); }
    }
    else if (sp.t === 'dmg') { const t = this.byId(a.target); const dm = sp.holy && has(t, 'undead') ? pw * 2 : pw; const k = this.applyDamage(t, dm); ev.push({ t: 'hit', id: t.id, dmg: dm, kills: k, count: t.count }); if (!t.alive) ev.push({ t: 'die', id: t.id }); }
    else if (sp.t === 'heal') { const t = this.byId(a.target); const r = this.heal(t, pw); ev.push({ t: 'heal', id: t.id, amt: pw, count: t.count, revived: r.revived }); }
    else if (sp.t === 'buff' || sp.t === 'debuff') { const t = this.byId(a.target); this.addFx(t, sp.fx, Math.round(sp.amt * (1 + 0.5 * (rk - 1))), 2 + rk); ev.push({ t: 'msg', text: `${sp.name} on ${plural(t.u)}.`, id: t.id, kind: sp.t === 'buff' ? 'good' : 'bad' }); }
    else if (sp.t === 'area') {
      const [cx, cy] = a.cell;
      for (const e of this.alive(1 - side)) if (U.cheb(e.x, e.y, cx, cy) <= 1) { const k = this.applyDamage(e, pw); ev.push({ t: 'hit', id: e.id, dmg: pw, kills: k, count: e.count }); if (!e.alive) ev.push({ t: 'die', id: e.id }); }
    } else if (sp.t === 'mass') {
      s.moraleBonus = 1;
      for (const st of this.alive(side)) if (!has(st, 'undead')) { const r = this.heal(st, pw); ev.push({ t: 'heal', id: st.id, amt: pw, count: st.count, revived: r.revived }); }
    } else if (sp.t === 'massbuff') {
      for (const st of this.alive(side)) { if (sp.fx) this.addFx(st, sp.fx, Math.round(sp.amt * (1 + 0.5 * (rk - 1))), 1 + rk); else this.addFx(st, 'dmgMul', 0.3, 1 + rk); }
      ev.push({ t: 'msg', text: 'Bloodfury! Your creatures thirst for battle.', kind: 'good' });
    }
  }

  // ----- AI
  stackValue(st) { return st.count * UNITS[st.u].val; }
  dmgValue(t, dmg) { const tot = this.totalHp(t); const frac = Math.min(1, dmg / tot); return frac * this.stackValue(t) + (dmg >= tot ? this.stackValue(t) * 0.3 : 0); }
  avg(r) { return (r[0] + r[1]) / 2; }

  aiAction(st) {
    const enemies = this.alive(1 - st.side);
    if (!enemies.length) return { type: 'defend' };
    if (this.canShoot(st)) {
      let best = null, bs = -1;
      for (const e of enemies) { const v = this.dmgValue(e, this.avg(this.dmgRange(st, e, { ranged: true }))) * (1 + UNITS[e.u].tier * 0.05); if (v > bs) { bs = v; best = e; } }
      return { type: 'shoot', target: best.id };
    }
    const r = this.reach(st);
    let best = null, bs = -Infinity;
    for (const e of enemies) {
      for (const [dx, dy] of DIRS8) {
        const fx = e.x + dx, fy = e.y + dy; if (fx < 0 || fy < 0 || fx >= BCOLS || fy >= BROWS) continue;
        const i = fx + fy * BCOLS; const here = fx === st.x && fy === st.y;
        if (!here && !r.has(i)) continue;
        const moved = here ? 0 : r.get(i).d;
        const ox = st.x, oy = st.y; st.x = fx; st.y = fy;
        const d = this.avg(this.dmgRange(st, e, { moved }));
        let v = this.dmgValue(e, d) * (has(st, 'doubleStrike') ? 1.8 : 1);
        if (!has(st, 'noRetal') && d < this.totalHp(e)) {
          const left = { ...e, count: Math.max(1, Math.ceil((this.totalHp(e) - d) / UNITS[e.u].hp)) };
          v -= 0.5 * this.dmgValue(st, this.avg(this.dmgRange(left, st, {})));
        }
        if (has(e, 'ranged')) v *= 1.25;
        st.x = ox; st.y = oy;
        v -= moved * 0.01;
        if (v > bs) { bs = v; best = { type: 'melee', target: e.id, fx, fy }; }
      }
    }
    if (best && (bs > 0 || !has(st, 'ranged'))) return best;
    if (has(st, 'ranged') && st.shots > 0) {
      // blocked shooter: step away if possible
      let cell = null, bd = -1;
      for (const [i] of r) { const x = i % BCOLS, y = (i / BCOLS) | 0; const nd = Math.min(...enemies.map(e => U.cheb(e.x, e.y, x, y))); if (nd > bd) { bd = nd; cell = [x, y]; } }
      if (cell && bd > 1) return { type: 'move', x: cell[0], y: cell[1] };
      if (best) return best;
    }
    // advance toward the most valuable reachable-ish enemy
    let target = enemies.reduce((a, b) => (this.stackValue(b) / (1 + U.cheb(st.x, st.y, b.x, b.y)) > this.stackValue(a) / (1 + U.cheb(st.x, st.y, a.x, a.y)) ? b : a));
    let cell = null, bd = Infinity;
    for (const [i] of r) { const x = i % BCOLS, y = (i / BCOLS) | 0; const d = U.cheb(x, y, target.x, target.y) + Math.abs(x - target.x) * 0.01; if (d < bd) { bd = d; cell = [x, y]; } }
    // defensive sides with shooters hold position early
    const myShooters = this.alive(st.side).filter(s => has(s, 'ranged') && s.shots > 0).length;
    const theirShooters = enemies.filter(s => has(s, 'ranged') && s.shots > 0).length;
    if (myShooters > theirShooters && this.round <= 2 && !has(st, 'flying') && UNITS[st.u].spd < 6) return { type: 'defend' };
    if (!cell || (cell[0] === st.x && cell[1] === st.y)) return { type: 'defend' };
    return { type: 'move', x: cell[0], y: cell[1] };
  }

  aiHeroAction(side) {
    const h = this.heroOf(side); if (!h) return null;
    const enemies = this.alive(1 - side), allies = this.alive(side);
    if (!enemies.length) return null;
    let best = null, bs = 0;
    const sd = this.strikeDamage(side);
    for (const e of enemies) { const v = this.dmgValue(e, sd); if (v > bs) { bs = v; best = { hero: true, side, type: 'strike', target: e.id }; } }
    for (const id of this.heroSpells(side)) {
      const sp = SPELLS[id]; if (h.mana < spellCost(h, id)) continue;
      let v = 0, act = null;
      if (sp.t === 'dmg' || sp.t === 'drain') for (const e of enemies) { const x = this.dmgValue(e, this.spellPower(side, sp) * (sp.holy && has(e, 'undead') ? 2 : 1)) * (sp.t === 'drain' ? 1.2 : 1); if (x > v) { v = x; act = { target: e.id }; } }
      if (sp.t === 'area') for (const c of enemies) {
        let x = 0; for (const e of enemies) if (U.cheb(e.x, e.y, c.x, c.y) <= 1) x += this.dmgValue(e, this.spellPower(side, sp));
        if (x > v) { v = x; act = { cell: [c.x, c.y] }; }
      }
      if (sp.t === 'heal') for (const a of allies) {
        if (!this.validSpellTarget(side, id, a)) continue;
        const missing = a.start * UNITS[a.u].hp - this.totalHp(a); if (missing <= 0) continue;
        const x = Math.min(missing, this.spellPower(side, sp)) / UNITS[a.u].hp * UNITS[a.u].val; if (x > v) { v = x; act = { target: a.id }; }
      }
      if (sp.t === 'buff') for (const a of allies) { if (a.fx.some(f => f.stat === sp.fx)) continue; const x = this.stackValue(a) * 0.18; if (x > v) { v = x; act = { target: a.id }; } }
      if (sp.t === 'debuff') for (const e of enemies) { if (e.fx.some(f => f.stat === sp.fx)) continue; const x = this.stackValue(e) * 0.15; if (x > v) { v = x; act = { target: e.id }; } }
      if (sp.t === 'mass') { let x = 0; for (const a of allies) { const missing = a.start * UNITS[a.u].hp - this.totalHp(a); x += Math.min(missing, this.spellPower(side, sp)) / UNITS[a.u].hp * UNITS[a.u].val; } x += allies.length * 20; v = x; act = {}; }
      if (sp.t === 'massbuff') { if (allies.some(a => a.fx.some(f => f.stat === (sp.fx || 'dmgMul')))) continue; v = allies.reduce((s, a) => s + this.stackValue(a), 0) * 0.2; act = {}; }
      v -= spellCost(h, id) * 3;
      if (act && v > bs) { bs = v; best = Object.assign({ hero: true, side, type: 'cast', spell: id }, act); }
    }
    return best;
  }

  result() {
    const surv = [[], []];
    for (const s of this.stacks) if (s.alive) surv[s.side].push({ slot: s.slot, u: s.u, n: s.count });
    return { winner: this.winner, retreated: this.retreated, survivors: surv, lostHp: this.lostHp, lostLivingHp: this.lostLivingHp, rounds: this.round };
  }
}

// Drives a battle to completion. With a view, animates and asks the human for actions.
async function runBattle(b, view) {
  while (!b.over) {
    const st = b.nextActor(); if (!st) break;
    if (view) { view.cur = st; view.updateHud(); }
    let ev = []; const ok = b.beginTurn(st, ev);
    if (view) await view.play(ev);
    if (b.over) break; if (!ok) continue;
    const side = b.sides[st.side];
    let acted = false, safety = 0;
    while (!acted && !b.over && safety++ < 6) {
      let action = null;
      const human = side.ctrl === 'human' && view && !view.auto;
      if (human) {
        action = await view.askAction(st);
        if (action.type === 'auto') { view.auto = true; continue; }
      } else {
        if (b.canHeroAct(st.side)) action = b.aiHeroAction(st.side);
        if (!action) { if (b.canHeroAct(st.side)) b.sides[st.side].heroActed = true; action = b.aiAction(st); }
        if (view) await U.sleep(view.fast ? 20 : 220);
      }
      ev = b.perform(st, action);
      if (view) await view.play(ev);
      if (!action.hero) acted = true;
    }
    if (!b.over) { ev = []; b.endTurn(st, ev); if (view) await view.play(ev); }
  }
  return b.result();
}
