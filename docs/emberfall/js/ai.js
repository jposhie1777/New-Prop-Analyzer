'use strict';
// ===== Adventure-map AI: economy, recruiting, hero goals =====
const AI_BUILD = ['d2', 'hall2', 'u1', 'fort2', 'd3', 'u2', 'market', 'd4', 'u3', 'hall3', 'special', 'u4', 'silo', 'd5', 'fort3', 'u5', 'treasury', 'mage1', 'forge', 'temple', 'muster', 'mage2', 'lookout', 'academy', 'tradeguild', 'mage3', 'wonder', 'tavern'];

// How each difficulty plays: power ratios needed before attacking, hero count, and which tricks it uses
const AI_PROFILE = {
  easy:   { town: 1.9, hero: 1.7, mon: 2.0, heroes: [1, 2], defend: 0.5, flee: false, raid: false, retake: false },
  normal: { town: 1.45, hero: 1.35, mon: 1.6, heroes: [2, 3], defend: 1, flee: true, raid: false, retake: true },
  hard:   { town: 1.25, hero: 1.2, mon: 1.45, heroes: [2, 3], defend: 1.4, flee: true, raid: true, retake: true },
  brutal: { town: 1.1, hero: 1.08, mon: 1.3, heroes: [3, 4], defend: 1.6, flee: true, raid: true, retake: true },
};
const AI = {
  get P() { return AI_PROFILE[G && G.difficulty] || AI_PROFILE.normal; },
  async turn(pi) {
    this.manageTowns(pi);
    this.hire(pi); this.assignRoles(pi);
    const heroes = Game.heroesOf(pi);
    for (const h of heroes) {
      if (!h.alive || G.over) continue;
      await this.heroTurn(h);
      if (G.over) return;
    }
    this.manageTowns(pi);
  },
  townsOf(pi) { return Object.values(G.objs).filter(o => o.type === 'town' && o.owner === pi); },
  manageTowns(pi) {
    const p = G.players[pi];
    for (const t of this.townsOf(pi)) {
      if (t.faction !== p.faction && t.built.d3 === undefined && U.canAfford(p.res, { gold: CONVERT_COST.gold + 2000, crystal: CONVERT_COST.crystal })) Town.convert(t);
      if (!t.builtToday) {
        for (const b of AI_BUILD) {
          if (t.built[b] || !Town.reqsMet(t, b)) continue;
          // keep money for troops at week start
          if (Town.canBuild(t, b)) { Town.build(t, b, U.rand(0, 1)); break; }
          if (['d2', 'hall2', 'fort2', 'd3'].includes(b)) break; // save up for key buildings
        }
      }
      for (let k = 5; k >= 1; k--) if (t.built['d' + k]) Town.recruit(t, k, 1e9);
      const v = Town.visitor(t);
      if (v) this.takeGarrison(v, t);
      // upgrade the most valuable stacks first while keeping a small reserve
      for (const x of Town.upgradable(t).sort((a, b) => b.tier - a.tier)) {
        const to = x.opts[(t.upg && t.upg[x.tier]) || 0]; const a = x.army[x.i]; if (!a) continue;
        const c = Town.upgCost(a.u, to), tot = {}; for (const r in c) tot[r] = c[r] * a.n;
        if (U.canAfford(p.res, { ...tot, gold: (tot.gold || 0) + 1500 })) Town.upgradeStack(t, x.army, x.i, to);
      }
    }
  },
  takeGarrison(h, t) {
    for (let i = 0; i < 7; i++) { const g = t.garrison[i]; if (g && addToArmy(h.army, g.u, g.n)) t.garrison[i] = null; }
  },
  hire(pi) {
    const p = G.players[pi]; const heroes = Game.heroesOf(pi);
    const want = G.day < 8 ? this.P.heroes[0] : this.P.heroes[1];
    if (heroes.length >= want || p.res.gold < HIRE_COST + 1500) return;
    const t = this.townsOf(pi).find(t => t.built.tavern && !Town.visitor(t)); if (!t) return;
    const off = Town.tavernOffer(pi, t); if (!off.length) return;
    const h = Town.hire(pi, t, off[0]); if (h) this.takeGarrison(h, t);
    this.assignRoles(pi);
  },
  // with raids on, the second-strongest hero harasses the player's forts, mines and weak towns
  assignRoles(pi) {
    const hs = Game.heroesOf(pi).sort((a, b) => armyPower(b.army, b) - armyPower(a.army, a));
    hs.forEach((h, i) => { h.role = this.P.raid && i === 1 && G.day >= 5 ? 'raider' : 'main'; });
  },
  // strongest enemy hero that could reach this hero soon
  danger(h, power) {
    let worst = null;
    for (const e of Object.values(G.heroes)) {
      if (!e.alive || e.owner === h.owner || e.owner < 0) continue;
      const ep = armyPower(e.army, e); if (ep < power * 1.25) continue;
      if (U.cheb(e.x, e.y, h.x, h.y) * 100 <= maxMp(e) * 1.15 && (!worst || ep > worst.ep)) worst = { e, ep };
    }
    return worst;
  },
  targetValue(h, o, power) {
    const pi = h.owner;
    if (G.aiPassive && pi !== 0 && o.owner === 0 && (o.type === 'town' || o.type === 'fort')) return 0;
    switch (o.type) {
      case 'portal': case 'keytent': case 'vault': case 'caravan': return 0;
      case 'res': return o.res === 'gold' ? o.amount : o.amount * (o.res === 'crystal' ? 450 : 180);
      case 'chest': return 1300;
      case 'artifact': return 2400;
      case 'mine': {
        if (o.owner === pi) return 0;
        const cp = G.cps[G.region[o.y * G.W + o.x]]; const cpo = G.objs[cp.obj];
        if (cpo.owner >= 0 && cpo.owner !== pi) return h.role === 'raider' && o.owner >= 0 ? 2600 : 300;
        return o.res === 'gold' ? 4000 : o.res === 'crystal' ? 3000 : 2200;
      }
      case 'shrine': case 'rep': return o.visited.includes(h.id) ? 0 : 1500;
      case 'tree': return o.visited.includes(h.id) ? 0 : 2500;
      case 'well': return h.mana < maxMana(h) * 0.5 && h.spells.length ? 600 : 0;
      case 'stable': return 0;
      case 'tower': return o.visited.includes(pi) ? 0 : 300;
      case 'refugees': return 900;
      case 'monster': {
        const mp = o.count * UNITS[o.unit].val; const r = power / Math.max(1, mp);
        if (r < this.P.mon) return 0;
        return (800 + mp * 0.6 + (o.guard ? 1500 : 0)) * (h.role === 'raider' ? 0.3 : 1);
      }
      case 'town': case 'fort': {
        if (o.owner === pi) {
          const gp = armyPower(o.garrison); const threat = Object.values(G.heroes).some(e => e.alive && e.owner !== pi && U.cheb(e.x, e.y, o.x, o.y) <= 8);
          const roomy = o.garrison.some(g => g && (h.army.some(a => a && a.u === g.u) || h.army.some(a => !a)));
          let v = 0; if (roomy && gp > power * 0.2) v += gp * 1.6; if (threat && !Game.heroAt(o.x, o.y)) v += 6000 * this.P.defend;
          if (h.x === o.x && h.y === o.y) return 0;
          return v;
        }
        const dp = Game.defensePower(o);
        if (power < dp * this.P.town) return 0;
        let v = o.type === 'town' ? 12000 : 6000;
        if (this.P.retake && o.lostBy === pi) v *= 1.6; // take back what was lost
        if (h.role === 'raider' && o.owner >= 0) v *= 2;
        return v;
      }
    }
    return 0;
  },
  async heroTurn(h) {
    for (let iter = 0; iter < 12 && h.alive && h.mp > 0 && !G.over; iter++) {
      const power = armyPower(h.army, h);
      const D = Game.dijkstra(h);
      // a much stronger enemy is close: fall back to the nearest safe town
      if (this.P.flee && this.danger(h, power)) {
        const safe = this.townsOf(h.owner).filter(t => isFinite(D.dist[t.y * G.W + t.x]) && !(Game.heroAt(t.x, t.y) && Game.heroAt(t.x, t.y) !== h)).sort((a, b) => D.dist[a.y * G.W + a.x] - D.dist[b.y * G.W + b.x])[0];
        if (safe && (safe.x !== h.x || safe.y !== h.y) && D.dist[safe.y * G.W + safe.x] <= h.mp * 2.2) {
          const path = Game.pathFromDijkstra(D, safe.x, safe.y); const before = h.mp;
          if (path && path.length > 1) { const ok = await Game.moveAlong(h, path.slice(1)); if (!ok || h.mp === before) break; continue; }
        }
        if (safe && safe.x === h.x && safe.y === h.y) break; // hold the walls
      }
      let best = null, bs = 0;
      const maxmp = maxMp(h);
      const consider = (x, y, val, ref) => {
        if (val <= 0) return; const d = D.dist[y * G.W + x]; if (!isFinite(d)) return;
        let s = val / (1 + (d / maxmp) * 1.6); if (d <= h.mp) s *= 1.4;
        if (s > bs) { bs = s; best = { x, y, ref }; }
      };
      const PICKUP = ['res', 'chest', 'artifact', 'shrine', 'tree', 'well', 'refugees', 'rep', 'tower'];
      for (const o of Object.values(G.objs)) consider(o.x, o.y, this.targetValue(h, o, power) * (h.role === 'raider' && PICKUP.includes(o.type) ? 0.35 : 1), o);
      for (const e of Object.values(G.heroes)) {
        if (!e.alive || e.owner === h.owner || (G.aiPassive && e.owner === 0)) continue;
        const ep = armyPower(e.army, e) * (Game.townAt(e.x, e.y) ? 1.3 : 1);
        if (power >= ep * this.P.hero) consider(e.x, e.y, (9000 + ep) * (h.role === 'raider' ? 0.6 : 1), e);
      }
      if (!best) break;
      const path = Game.pathFromDijkstra(D, best.x, best.y);
      if (!path || path.length < 2) break;
      const before = h.mp;
      const reached = await Game.moveAlong(h, path.slice(1));
      if (!reached || h.mp === before) break;
    }
  },
};
