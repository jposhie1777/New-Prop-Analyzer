'use strict';
// ===== Game controller: state, turns, movement, interactions, battles, HUD, saves =====
let G = null;
const SAVE_KEY = 'emberfall-save-v1';
// Map grids are long runs of the same value: run-length packing keeps saves small
const GRID_KEYS = ['terr', 'obs', 'road', 'bridge', 'region'];
const Pack = {
  grid(a) {
    if (!Array.isArray(a)) return a; const out = []; let i = 0;
    while (i < a.length) { let j = i; while (j < a.length && a[j] === a[i]) j++; out.push(j - i > 1 ? `${a[i]}*${j - i}` : `${a[i]}`); i = j; }
    return { $rle: out.join(','), n: typeof a[0] === 'number' || a[0] === undefined };
  },
  ungrid(v) {
    if (!v || typeof v !== 'object' || typeof v.$rle !== 'string') return v;
    const out = []; for (const part of v.$rle ? v.$rle.split(',') : []) { const k = part.lastIndexOf('*'); const val = k > 0 ? part.slice(0, k) : part, n = k > 0 ? +part.slice(k + 1) : 1; const x = v.n ? +val : val; for (let q = 0; q < n; q++) out.push(x); }
    return out;
  },
  save(G) { return JSON.stringify(G, (k, v) => k === 'anim' ? undefined : GRID_KEYS.includes(k) && Array.isArray(v) ? Pack.grid(v) : k === 'seen' && Array.isArray(v) ? v.map(x => Pack.grid(x)) : v); },
  load(d) { if (!d) return d; for (const k of GRID_KEYS) if (d[k]) d[k] = this.ungrid(d[k]); if (Array.isArray(d.seen)) d.seen = d.seen.map(x => this.ungrid(x)); return d; },
};
const DIFF = { easy: { ai: 0.8, res: { gold: 15000, wood: 25, ore: 25, crystal: 10 } }, normal: { ai: 1, res: { gold: 10000, wood: 15, ore: 15, crystal: 5 } }, hard: { ai: 1.35, res: { gold: 7000, wood: 10, ore: 10, crystal: 3 } }, brutal: { ai: 1.7, res: { gold: 5000, wood: 8, ore: 8, crystal: 2 } } };
const KEY_NAME = { gold: 'Golden', azure: 'Azure' };
const DIFF_IDS = ['easy', 'normal', 'hard', 'brutal'];
const DIFF_INFO = { easy: 'A forgiving foe: cautious, slow to attack, and short on gold.', normal: 'A fair fight: the enemy defends its towns and runs from losing battles.', hard: 'A cunning foe: richer, raids your mines and forts with a second hero, and retakes lost towns.', brutal: 'No mercy: much richer, more heroes, attacks at the first chance and never gives up.' };
function isHuman(o) { return !!(G && G.players[o] && G.players[o].human); }

const Game = {
  sel: null, busy: false, objAt: new Map(),
  viewer() { return 0; },
  // ---------- setup
  newGame({ faction, size, difficulty, mission }) {
    let aiF, M = null;
    const realRandom = Math.random;
    const gameId = 'g' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
    if (mission) { // each mission always has the same map
      M = CAMPAIGNS[mission.fid].missions[mission.idx]; faction = mission.fid; aiF = M.enemy; size = Campaign.mapSize(M, mission.idx); difficulty = Campaign.diffFor(mission.fid, M);
      Math.random = U.seeded(7919 * (FACTION_IDS.indexOf(mission.fid) + 1) + 104729 * (mission.idx + 1));
    } else aiF = U.pick(FACTION_IDS.filter(f => f !== faction));
    try {
    const map = generateMap({ size, factions: [faction, aiF] });
    G = Object.assign(map, {
      seed: U.rand(1, 1e9), heroes: {}, nextHeroId: 1, day: 1, cur: 0, fallen: {}, tavern: {}, over: false, difficulty,
      players: [
        { id: 0, name: 'You', human: true, faction, res: { ...DIFF[difficulty].res }, alive: true, noTown: 0 },
        { id: 1, name: FACTIONS[aiF].name, human: false, faction: aiF, res: { ...DIFF.normal.res, gold: DIFF.normal.res.gold + (difficulty === 'brutal' ? 6000 : difficulty === 'hard' ? 2500 : 0) }, alive: true, noTown: 0 },
      ],
      seen: [new Array(map.W * map.H).fill(0), new Array(map.W * map.H).fill(0)],
    });
    this.indexObjs();
    for (let pi = 0; pi < 2; pi++) {
      const t = Object.values(G.objs).find(o => o.type === 'town' && o.owner === pi);
      const f = G.players[pi].faction;
      const idx = HEROES[f].findIndex(x => x.cls === 'might') + (Math.random() < 0.5 ? 0 : 1);
      const h = this.spawnHero(f + ':' + idx, pi, t.x, t.y);
      const fu = FACTIONS[f].units; h.army[0] = { u: fu[0], n: U.rand(22, 30) }; h.army[1] = { u: fu[1], n: U.rand(7, 10) }; h.army[2] = { u: fu[0], n: U.rand(8, 12) };
      t.garrison[0] = null;
      Town.weekly(t);
    }
    G.gameId = gameId;
    Object.values(G.objs).forEach(o => { if (o.type === 'town' && o.owner < 0) Town.weekly(o); });
    if (mission) Campaign.setup(mission.fid, mission.idx);
    Events.setup();
    for (let pi = 0; pi < 2; pi++) this.revealAll(pi);
    } finally { Math.random = realRandom; }
    this.startUI();
    this.startTurn();
    Campaign.refreshBar();
  },
  indexObjs() { this.objAt = new Map(); for (const o of Object.values(G.objs)) this.objAt.set(o.y * G.W + o.x, o); },
  removeObj(o) { delete G.objs[o.id]; this.objAt.delete(o.y * G.W + o.x); MapView.dirty = true; },
  heroKeys() { const l = []; for (const f of FACTION_IDS) HEROES[f].forEach((_, i) => l.push(f + ':' + i)); return l; },
  heroPool() { const used = new Set(Object.values(G.heroes).filter(h => h.alive).map(h => h.key)); return this.heroKeys().filter(k => !used.has(k)); },
  spawnHero(key, owner, x, y) {
    const [f, i] = key.split(':'); let h;
    if (G.fallen[key]) { h = G.fallen[key]; delete G.fallen[key]; Object.assign(h, { owner, x, y, alive: true, army: new Array(7).fill(null), mp: maxMp(h), mana: maxMana(h) }); G.heroes[h.id] = h; }
    else { h = createHero(HEROES[f][+i], f, owner, x, y); h.key = key; G.heroes[h.id] = h; }
    const fu = FACTIONS[f].units; if (!armyCount(h.army)) h.army[0] = { u: fu[0], n: U.rand(8, 14) + Math.floor(G.day / 7) * 6 };
    this.reveal(h.owner, x, y, heroVision(h));
    return h;
  },
  heroesOf(pi) { return Object.values(G.heroes).filter(h => h.alive && h.owner === pi); },
  heroAt(x, y) { return Object.values(G.heroes).find(h => h.alive && h.x === x && h.y === y); },
  townAt(x, y) { const o = this.objAt.get(y * G.W + x); return o && (o.type === 'town' || o.type === 'fort') ? o : null; },
  killHero(h) { if (G.campaign && h.owner === 0) G.campaign.heroLost = true; h.alive = false; h.army = new Array(7).fill(null); delete G.heroes[h.id]; G.fallen[h.key] = h; if (this.sel === h) this.sel = null; MapView.dirty = true; },
  // ---------- vision
  reveal(pi, x, y, r) {
    const s = G.seen[pi]; let ch = false;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r + r) continue; const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= G.W || ny >= G.H) continue; const i = ny * G.W + nx; if (!s[i]) { s[i] = 1; ch = true; }
    }
    if (ch && pi === this.viewer()) MapView.updateFog();
  },
  revealAll(pi) {
    for (const h of this.heroesOf(pi)) this.reveal(pi, h.x, h.y, heroVision(h));
    for (const o of Object.values(G.objs)) if ((o.type === 'town' || o.type === 'fort') && o.owner === pi) this.reveal(pi, o.x, o.y, o.type === 'town' ? (o.built.lookout ? 12 : 7) : 5);
    for (const o of Object.values(G.objs)) if (o.type === 'mine' && o.owner === pi) this.reveal(pi, o.x, o.y, 2);
  },
  // ---------- pathfinding
  // movement cost of a tile; heroes of some factions move faster on their home ground
  stepCost(x, y, h) {
    const i = y * G.W + x; const T = h && MAP_TRAITS[h.faction];
    if (G.obs[i] === OBS.WATER) return 150; // only fliers get here
    if (G.road[i]) return T && T.road || 70;
    let c = TERRAIN[G.terr[i]].cost;
    if (T && T.native && T.native.includes(G.terr[i])) c = Math.min(c, 85);
    if (T && T.flat) c = Math.min(c, 100);
    return c;
  },
  passable(i, h) { const o = G.obs[i]; return !o || (o === OBS.WATER && h && MAP_TRAITS[h.faction] && MAP_TRAITS[h.faction].fly); },
  blocking(x, y, self) {
    const i = y * G.W + x; if (G.obs[i] && !this.passable(i, self)) return 2;
    if (this.objAt.has(i)) return 1; const h = this.heroAt(x, y); if (h && h !== self) return 1; return 0;
  },
  dijkstra(h, stopAt) {
    const W = G.W, N = W * G.H; const dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1);
    const s = h.y * W + h.x; dist[s] = 0; const hp = new Heap(); hp.push(s, 0);
    while (hp.size) {
      const cur = hp.pop(); if (stopAt !== undefined && cur === stopAt) break;
      const cx = cur % W, cy = (cur / W) | 0;
      if (cur !== s && this.blocking(cx, cy, h)) continue; // destination-only tile
      for (const [dx, dy] of DIRS8) {
        const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= G.H) continue;
        const ni = ny * W + nx; if (!this.passable(ni, h)) continue;
        if (dx && dy && (!this.passable(cy * W + nx, h) || !this.passable(ny * W + cx, h))) continue;
        const nd = dist[cur] + this.stepCost(nx, ny, h) * (dx && dy ? 1.41 : 1);
        if (nd < dist[ni]) { dist[ni] = nd; prev[ni] = cur; hp.push(ni, nd); }
      }
    }
    return { dist, prev };
  },
  pathFromDijkstra(D, x, y) {
    const i = y * G.W + x; if (!isFinite(D.dist[i])) return null;
    const p = []; let c = i; while (c !== -1) { p.push([c % G.W, (c / G.W) | 0]); c = D.prev[c]; } return p.reverse();
  },
  findPath(h, x, y) { const D = this.dijkstra(h, y * G.W + x); return this.pathFromDijkstra(D, x, y); },
  // ---------- movement
  async moveAlong(h, steps) {
    let watchedOnce = false;
    const human = isHuman(h.owner);
    for (let k = 0; k < steps.length; k++) {
      const [x, y] = steps[k]; const last = k === steps.length - 1;
      if (k === 0) watchedOnce = false;
      const other = this.heroAt(x, y); const obj = this.objAt.get(y * G.W + x);
      const stopAdj = (other && other !== h) || (obj && obj.type === 'monster');
      if (stopAdj) { if (!last) return false; await this.interactAdjacent(h, other || obj); return true; }
      if (!last && (obj || other)) return false;
      const cost = Math.round(this.stepCost(x, y, h) * (x !== h.x && y !== h.y ? 1.41 : 1));
      if (h.mp < cost) return false;
      h.mp -= cost;
      const visible = G.seen[this.viewer()][y * G.W + x] || G.seen[this.viewer()][h.y * G.W + h.x];
      const watch = !human && visible && Settings.watchEnemy;
      if (human || watch) {
        if (watch && !watchedOnce) { watchedOnce = true; MapView.centerOn(h.x, h.y, true); await U.sleep(450); }
        const dur = human ? 150 : 210;
        h.anim = { fx: h.x, fy: h.y, tx: x, ty: y, t0: performance.now(), dur };
        MapView.centerOn(x, y, true);
        h.x = x; h.y = y; await U.sleep(dur); h.anim = null;
      } else { h.x = x; h.y = y; }
      this.reveal(h.owner, x, y, heroVision(h)); MapView.dirty = true;
      if (human) this.refreshHud();
      if (last && obj) { await this.interact(h, obj); return true; }
    }
    return true;
  },
  // ---------- interactions
  addRes(pi, r, n) { G.players[pi].res[r] += n; },
  async say(h, title, body, buttons) { if (!isHuman(h.owner)) return buttons ? buttons[buttons.length - 1].value : true; return UI.dialog({ title, body, buttons: buttons || [{ label: 'Continue', value: true, primary: true }] }); },
  async interact(h, o) {
    const pi = h.owner, human = isHuman(pi);
    switch (o.type) {
      case 'res': this.addRes(pi, o.res, o.amount); if (human) Sound.play('coin'); if (human) MapView.addFloat(o.x, o.y, `+${U.fmt(o.amount)} ${RES_ICON[o.res]}`); this.removeObj(o); break;
      case 'chest': {
        const gold = U.rand(10, 18) * 100, xp = gold - 400;
        let v = 'gold';
        if (human) v = await UI.dialog({ title: 'Treasure chest', body: `<p>You pry open an old chest. Keep the gold, or give it to local peasants in exchange for stories of the land?</p>`, buttons: [{ label: `🪙 ${U.fmt(gold)} gold`, value: 'gold', primary: true }, { label: `📜 ${U.fmt(xp)} experience`, value: 'xp' }] });
        else v = h.level < 4 && Math.random() < 0.5 ? 'xp' : 'gold';
        this.removeObj(o);
        if (v === 'gold') { this.addRes(pi, 'gold', gold); if (human) MapView.addFloat(o.x, o.y, `+${U.fmt(gold)} 🪙`); }
        else await announceLevel(h, gainXp(h, xp));
        break;
      }
      case 'artifact': {
        const A = ARTIFACTS[o.art]; h.arts.push(o.art); this.removeObj(o); if (human) Sound.play('treasure');
        if (o.relic && G.campaign && h.owner === 0) { G.campaign.relicTaken = true; await this.say(h, `✨ ${o.name}`, `<p>${h.name} recovers ${o.name}!</p>`); }
        if (A.mp) h.mp += A.mp;
        const set = A.set && heroSets(h).find(s => s.id === A.set);
        await this.say(h, `${A.icon} ${A.name}`, `<p>${h.name} claims the ${A.name}: ${A.desc}.</p>${set ? `<p class="muted">Part of the <b>${set.S.name}</b> (${set.n}/3 worn). ${set.n >= 2 ? `Set bonus active: ${set.on.map(b => b.desc).join('; ')}.` : `Wear 2 pieces for ${set.S.b2.desc}, all 3 for ${set.S.b3.desc}.`}</p>` : ''}`); break;
      }
      case 'mine': {
        if (o.owner !== pi) {
          o.owner = pi; this.reveal(pi, o.x, o.y, 2);
          const cp = G.cps[G.region[o.y * G.W + o.x]], cpo = G.objs[cp.obj];
          if (human) {
            const inc = o.res === 'gold' ? '500 gold' : o.res === 'crystal' ? '1 crystal' : `2 ${o.res}`;
            await UI.dialog({ title: `${RES_ICON[o.res]} ${this.mineName(o)} claimed`, body: `<p>It produces ${inc} per day.</p>${cpo.owner >= 0 && cpo.owner !== pi ? `<p class="warn">This mine lies in land controlled by ${cpo.type === 'town' ? cpo.name : 'an enemy fort'}. It will return to its owner tomorrow unless you capture that ${cpo.type}.</p>` : ''}` });
          }
        }
        break;
      }
      case 'shrine': {
        if (o.visited.includes(h.id)) { await this.say(h, 'Shrine', '<p>You have already prayed here.</p>'); break; }
        o.visited.push(h.id); h[o.stat]++;
        if (o.stat === 'kn') h.mana += 10;
        await this.say(h, `${STAT_ICON[o.stat]} Shrine of ${STAT_NAME[o.stat]}`, `<p>${h.name} meditates at the shrine and gains +1 ${STAT_NAME[o.stat]}.</p>`); break;
      }
      case 'tree': {
        if (o.visited.includes(h.id)) { await this.say(h, 'Ancient Oak', '<p>The oak has nothing more to teach you.</p>'); break; }
        o.visited.push(h.id); const need = Math.max(500, (XP_TABLE[h.level + 1] || h.xp + 1000) - h.xp);
        if (human) await UI.dialog({ title: '🌳 Ancient Oak', body: '<p>The whispering leaves share their wisdom.</p>' });
        await announceLevel(h, gainXp(h, need / (1 + skVal(h, 'learning')))); break;
      }
      case 'well': {
        if (h.wellDay === G.day) { await this.say(h, 'Well', '<p>You already drank here today.</p>'); break; }
        h.wellDay = G.day; h.mana = Math.max(h.mana, maxMana(h)); await this.say(h, '⛲ Mystic Well', '<p>Your mana is fully restored.</p>'); break;
      }
      case 'stable': {
        const wk = Math.ceil(G.day / 7);
        if (h.stableWeek === wk) { await this.say(h, 'Stables', '<p>Your horses are already fresh this week.</p>'); break; }
        h.stableWeek = wk; h.mp += 500; await this.say(h, '🐴 Stables', '<p>Fresh horses! +5 movement today.</p>'); break;
      }
      case 'tower': { if (!o.visited.includes(pi)) o.visited.push(pi); this.reveal(pi, o.x, o.y, 11); await this.say(h, '🗼 Watchtower', '<p>From the top you survey the surrounding lands.</p>'); break; }
      case 'refugees': {
        const t1 = FACTIONS[h.faction].units[0]; const n = U.rand(12, 20) + G.day;
        let v;
        if (human) v = await UI.dialog({ title: '⛺ Refugees', body: '<p>A camp of families fleeing the war blocks the road. They beg for help.</p>', buttons: [{ label: '🕊️ Give 500 gold (+30 Mercy)', value: 'mercy', primary: true, disabled: G.players[pi].res.gold < 500 }, { label: `🩸 Press ${n} into service as ${plural(t1)} (+30 Wrath)`, value: 'wrath' }, { label: 'Leave them', value: 'leave' }] });
        else v = G.players[pi].res.gold > 3000 && Math.random() < 0.5 ? 'mercy' : 'wrath';
        if (v === 'leave') break;
        if (v === 'mercy') { G.players[pi].res.gold -= 500; h.mercy += 30; }
        else { h.wrath += 30; if (!addToArmy(h.army, t1, n) && human) UI.toast('No free slot: the conscripts desert.'); }
        this.removeObj(o); this.refreshHud(); break;
      }
      case 'rep': {
        if (o.visited.includes(h.id)) { await this.say(h, 'Shrine', '<p>You have already been here.</p>'); break; }
        o.visited.push(h.id); h[o.kind] += 40;
        await this.say(h, o.kind === 'mercy' ? '🕊️ Shrine of Mercy' : '🩸 Altar of Wrath', `<p>${o.kind === 'mercy' ? 'A quiet vigil steadies your heart.' : 'You spill blood on the altar and feel fury rise.'} +40 ${o.kind === 'mercy' ? 'Mercy' : 'Wrath'}.</p>`); break;
      }
      case 'caravan': if (human) await Events.caravan(h, o); break;
      case 'portal': {
        const to = G.objs[o.to]; if (!to) break;
        const [nx, ny] = Campaign.freeTileNear(to.x, to.y);
        if (human) { await UI.dialog({ title: '🌀 Portal', body: `<p>The air shimmers and folds. ${h.name} steps through and emerges far away.</p>`, buttons: [{ label: 'Step through', value: 1, primary: true }] }); Sound.play('spell'); }
        h.x = nx; h.y = ny; this.reveal(pi, nx, ny, heroVision(h)); if (human) MapView.centerOn(nx, ny, false);
        break;
      }
      case 'keytent': {
        G.keys = G.keys || {}; const ks = G.keys[pi] = G.keys[pi] || [];
        const nm = KEY_NAME[o.color];
        if (ks.includes(o.color)) { await this.say(h, `${nm} Keymaster`, '<p>The keymaster nods: you already carry the key.</p>'); break; }
        ks.push(o.color);
        if (human) await UI.dialog({ title: `🗝️ The ${nm} Keymaster`, body: `<p>An old keeper hands ${h.name} a ${nm.toLowerCase()} key. "It opens the ${nm.toLowerCase()} vault. Mind what guards it."</p>`, buttons: [{ label: 'Take the key', value: 1, primary: true }] });
        break;
      }
      case 'vault': {
        const nm = KEY_NAME[o.color]; const ks = (G.keys && G.keys[pi]) || [];
        if (o.opened) { await this.say(h, `${nm} vault`, '<p>The vault stands empty.</p>'); break; }
        if (!ks.includes(o.color)) { await this.say(h, `🔒 ${nm} vault`, `<p>A heavy door, sealed with a ${nm.toLowerCase()} lock. Somewhere a ${nm.toLowerCase()} keymaster keeps the key.</p>`); break; }
        o.opened = true; const gold = 3000 + Math.floor(G.day / 7) * 1000; this.addRes(pi, 'gold', gold);
        const owned = new Set(Object.values(G.heroes).flatMap(x => x.arts)); Object.values(G.objs).forEach(x => { if (x.type === 'artifact') owned.add(x.art); });
        const pool = Object.keys(ARTIFACTS).filter(k => ARTIFACTS[k].set && !owned.has(k)); const art = pool.length ? U.pick(pool) : U.pick(Object.keys(ARTIFACTS));
        h.arts.push(art); if (ARTIFACTS[art].mp) h.mp += ARTIFACTS[art].mp;
        if (human) { Sound.play('treasure'); await UI.dialog({ title: `✨ The ${nm} vault opens`, cls: 'victory', body: `<p>Inside: <b>${U.fmt(gold)} gold</b> and the <b>${ARTIFACTS[art].icon} ${ARTIFACTS[art].name}</b> (${ARTIFACTS[art].desc}).</p>${ARTIFACTS[art].set ? `<p class="muted">Part of the ${ART_SETS[ARTIFACTS[art].set].name}.</p>` : ''}`, buttons: [{ label: 'Wonderful', value: 1, primary: true }] }); }
        MapView.dirty = true; break;
      }
      case 'town': case 'fort': {
        if (o.owner === pi) {
          if (o.type === 'town') { h.mana = maxMana(h); const notes = Town.visit(o, h); if (human) { if (notes.length) UI.toast(`${h.name} ${notes.join('; ')}.`, 4000); await TownUI.open(o); } else AI.takeGarrison(h, o); }
          else if (human) UI.toast('Your fort holds this region.');
          break;
        }
        const defender = Object.values(G.heroes).find(e => e.alive && e !== h && e.x === o.x && e.y === o.y);
        const hasDef = defender || armyCount(o.garrison);
        let won = true;
        if (hasDef) {
          const def = defender ? { kind: 'hero', hero: defender, town: o } : { kind: 'town', obj: o };
          let v = 'fight';
          if (human) v = await this.preBattle(h, def, { title: `⚔️ Assault ${o.type === 'town' ? o.name : 'the fort'}?`, body: `<p>${defender ? `${defender.name} defends it.` : 'Its garrison stands ready on the walls.'}</p>` });
          if (v === 'no') break;
          won = await this.battle(h, def, v === 'quick');
        }
        if (won && h.alive) await this.capture(o, h);
        break;
      }
    }
    this.refreshHud(); MapView.dirty = true;
    await Campaign.check();
  },
  async interactAdjacent(h, t) {
    if (t.type === 'monster') return this.fightMonster(h, t);
    if (t.owner === h.owner) { if (isHuman(h.owner)) await heroMeet(h, t); return; }
    const town = this.townAt(t.x, t.y);
    const def = { kind: 'hero', hero: t, town };
    let v = 'fight';
    if (isHuman(h.owner)) v = await this.preBattle(h, def, { title: `⚔️ Attack ${t.name}?`, body: `<p>${t.name} (level ${t.level}) leads an army of ${U.fmt(armyCount(t.army) ? t.army.reduce((n, a) => n + (a ? a.n : 0), 0) : 0)} troops.</p>` });
    if (v === 'no') return;
    const won = await this.battle(h, def, v === 'quick');
    if (won && town && town.owner !== h.owner && !armyCount(town.garrison) && !this.heroAt(town.x, town.y)) {
      h.x = town.x; h.y = town.y; this.reveal(h.owner, h.x, h.y, heroVision(h)); await this.capture(town, h);
    }
  },
  mineName(o) { return { gold: 'Gold Mine', wood: 'Sawmill', ore: 'Ore Pit', crystal: 'Crystal Cavern' }[o.res]; },
  async capture(o, h) {
    const prev = o.owner; if (prev >= 0) o.lostBy = prev; if (G.campaign && prev === 0 && o.type === 'town') G.campaign.townLost = true; o.owner = h.owner; o.garrison = new Array(7).fill(null);
    if (o.type === 'town') o.builtToday = false;
    this.flipRegion(o);
    this.reveal(h.owner, o.x, o.y, o.type === 'town' ? 7 : 5);
    MapView.dirty = true; this.refreshHud();
    if (isHuman(h.owner)) {
      await UI.dialog({ title: o.type === 'town' ? `🏰 ${o.name} captured!` : '🚩 Fort captured!', body: `<p>${o.type === 'town' ? `The banners of ${o.name} now fly your colours.` : 'The fort is yours.'} Every mine in the surrounding region now answers to you.</p>${o.type === 'town' && o.faction !== G.players[h.owner].faction ? '<p class="muted">You can convert this town to your faction from its Build tab.</p>' : ''}` });
      if (o.type === 'town') await TownUI.open(o);
    } else if (isHuman(prev)) UI.toast(`⚠️ The enemy has taken ${o.type === 'town' ? o.name : 'one of your forts'}!`, 3500);
    const what = o.type === 'town' ? o.name : 'a fort';
    if (isHuman(h.owner)) this.logEvent(`🏰 You took ${what}.`); else if (isHuman(prev)) this.logEvent(`⚠️ The enemy took ${what} from you.`); else if (G.seen[0][o.y * G.W + o.x]) this.logEvent(`👁️ The enemy took ${what}.`);
    this.checkElimination();
  },
  flipRegion(o) {
    for (const m of Object.values(G.objs)) if (m.type === 'mine' && G.region[m.y * G.W + m.x] === o.cp) m.owner = o.owner;
  },
  defensePower(o) {
    const hero = this.heroAt(o.x, o.y);
    let p = armyPower(o.garrison) + (hero && hero.owner === o.owner ? armyPower(hero.army, hero) : 0);
    return p * (1 + Town.defBonus(o) * 0.04);
  },
  // ---------- battles
  splitMonster(o) {
    const n = o.count; const k = n < 4 ? 1 : n < 10 ? 2 : n < 25 ? 3 : n < 60 ? 4 : 5;
    const army = new Array(7).fill(null); let left = n;
    for (let i = 0; i < k; i++) { const c = i === k - 1 ? left : Math.max(1, Math.round(n / k)); army[i] = { u: o.unit, n: c }; left -= c; if (left <= 0) break; }
    return army.filter(Boolean).concat(new Array(7).fill(null)).slice(0, 7);
  },
  async fightMonster(h, o) {
    const mp = o.count * UNITS[o.unit].val, hp = armyPower(h.army, h);
    const human = isHuman(h.owner);
    const name = UNITS[o.unit].name;
    if (hp >= mp * 4) {
      let v = 'hunt';
      if (human) v = await UI.dialog({ title: `${UNITS[o.unit].icon} The ${plural(o.unit)} flee!`, body: `<p>${U.countWord(o.count)} ${plural(o.unit)} see your army and scatter in panic.</p>`, buttons: [{ label: '🕊️ Let them go (+20 Mercy)', value: 'mercy', primary: true }, { label: '🩸 Hunt them down (+20 Wrath, gain experience)', value: 'hunt' }, { label: '⚔️ Fight a proper battle', value: 'fight' }] });
      if (v === 'mercy') { h.mercy += 20; this.removeObj(o); this.refreshHud(); return true; }
      if (v === 'hunt') { h.wrath += 20; this.removeObj(o); await announceLevel(h, gainXp(h, o.count * UNITS[o.unit].hp)); this.refreshHud(); return true; }
    } else if (human) {
      const def = { kind: 'monster', obj: o }; const pr = await this.predict(h, def);
      // easy fights resolve on their own when the player chose that
      if (Settings.autoEasy && pr.win >= 0.99 && pr.share < 0.08) return this.battle(h, def, 'silent');
      const v = await UI.dialog({ title: `${UNITS[o.unit].icon} ${U.countWord(o.count)} ${plural(o.unit)}`, body: `<div class="pre-battle">${unitInfoHtml(o.unit, 0)}${this.predictHtml(pr)}</div>`, buttons: [{ label: 'Retreat', value: 'no' }, { label: '⚡ Quick battle', value: 'quick' }, { label: '⚔️ Fight', value: 'fight', primary: true }] });
      if (v === 'no') return false;
      if (v === 'quick') return this.battle(h, def, true);
    }
    return this.battle(h, { kind: 'monster', obj: o });
  },
  // the two sides of a battle (sim: copies of the heroes, for predictions)
  buildSides(att, def, sim) {
    if (sim) { att = { ...att }; if (def.kind === 'hero') def = { ...def, hero: { ...def.hero } }; }
    const attOwner = att.owner;
    const sides = [{ hero: att, army: att.army.map(a => a ? { ...a } : null), owner: attOwner, ctrl: isHuman(attOwner) ? 'human' : 'ai', label: att.name, mods: battleMods(att, attOwner), canFlee: true }];
    let defSide, defMap = null, terrainTile, title;
    if (def.kind === 'monster') {
      const o = def.obj; terrainTile = o; title = `${plural(o.unit)}`;
      defSide = { hero: null, army: this.splitMonster(o), owner: -1, ctrl: 'ai', label: `${plural(o.unit)}`, icon: UNITS[o.unit].icon, iconUnit: o.unit, mods: {} };
    } else if (def.kind === 'hero') {
      const d = def.hero; terrainTile = d; title = d.name;
      const combined = d.army.map((a, i) => a ? { ...a, src: 'h', si: i } : null);
      if (def.town && def.town.owner === d.owner) for (let i = 0; i < 7; i++) { const g = def.town.garrison[i]; if (!g) continue; const e = combined.findIndex(c => !c); if (e < 0) break; combined[e] = { ...g, src: 'g', si: i }; }
      defMap = combined;
      defSide = { hero: d, army: combined, owner: d.owner, ctrl: isHuman(d.owner) ? 'human' : 'ai', label: d.name, mods: battleMods(d, d.owner), canFlee: true, defBonus: def.town && def.town.owner === d.owner ? Town.defBonus(def.town) : 0 };
    } else {
      const o = def.obj; terrainTile = o; title = o.type === 'town' ? o.name : 'Fort garrison';
      defSide = { hero: null, army: o.garrison.map(a => a ? { ...a } : null), owner: o.owner, ctrl: isHuman(o.owner) ? 'human' : 'ai', label: o.type === 'town' ? `${o.name} garrison` : 'Fort garrison', icon: o.type === 'town' ? FACTIONS[o.faction].crest : '🚩', mods: battleMods(null, o.owner, o.garrison), defBonus: Town.defBonus(o) };
    }
    sides.push(defSide);
    return { sides, defSide, defMap, terrainTile, title };
  },
  // run a few silent battles on copies to estimate the outcome
  async predict(att, def, runs = 4) {
    let wins = 0; const loss = {}; const before = {}; att.army.forEach(a => { if (a) before[a.u] = (before[a.u] || 0) + a.n; });
    const rnd = Math.random; Math.random = U.seeded(G.day * 977 + att.x * 31 + att.y);
    try {
      for (let k = 0; k < runs; k++) {
        const { sides } = this.buildSides(att, def, true); sides.forEach(sd => { sd.ctrl = 'ai'; });
        const b = new Battle({ sides, terrain: 'grass' }); const res = await runBattle(b, null);
        if (res.winner === 0) wins++;
        const left = {}; for (const st of res.survivors[0]) left[st.u] = (left[st.u] || 0) + st.n;
        for (const u in before) loss[u] = (loss[u] || 0) + (before[u] - (left[u] || 0)) / runs;
      }
    } catch (e) { Diag.report('prediction', e); } finally { Math.random = rnd; }
    const lostVal = Object.entries(loss).reduce((s2, [u, n]) => s2 + n * UNITS[u].val, 0), totVal = Object.entries(before).reduce((s2, [u, n]) => s2 + n * UNITS[u].val, 0);
    return { win: wins / runs, loss, share: totVal ? lostVal / totVal : 0 };
  },
  predictHtml(pr) {
    const l = Object.entries(pr.loss).filter(([, n]) => n >= 0.5).map(([u, n]) => `<span class="loss">${pimg(u, 'tiny')} ~${U.fmt(Math.round(n))}</span>`).join(' ');
    const odds = pr.win >= 0.99 ? 'a certain victory' : pr.win >= 0.7 ? 'a likely victory' : pr.win >= 0.4 ? 'a coin toss' : pr.win > 0 ? 'a likely defeat' : 'a hopeless fight';
    return `<div class="predict"><p>Your scouts expect <b>${odds}</b> (${Math.round(pr.win * 100)}% in quick battles).</p><p class="muted">Expected losses: ${l || 'none'}</p></div>`;
  },
  // ask before a human-led attack: fight, quick battle, or back off
  async preBattle(h, def, intro) {
    const pr = await this.predict(h, def);
    return UI.dialog({ title: intro.title, body: `${intro.body || ''}${this.predictHtml(pr)}`, buttons: [{ label: 'Retreat', value: 'no' }, { label: '⚡ Quick battle', value: 'quick' }, { label: '⚔️ Fight', value: 'fight', primary: true }] });
  },
  async battle(att, def, quick = false) {
    const attOwner = att.owner;
    const { sides, defSide, defMap, terrainTile, title } = this.buildSides(att, def);
    const terrain = G.terr[terrainTile.y * G.W + terrainTile.x];
    const b = new Battle({ sides, terrain });
    const interactive = !quick && (sides[0].ctrl === 'human' || sides[1].ctrl === 'human');
    if (interactive && !isHuman(attOwner)) await UI.dialog({ title: '⚔️ You are under attack!', body: `<p>${att.pic} ${att.name} attacks ${def.kind === 'hero' ? def.hero.name : title}!</p>`, buttons: [{ label: 'To battle', value: 1, primary: true }] });
    const before0 = att.army.map(a => a ? { ...a } : null), before1 = defSide.army.map(a => a ? { ...a } : null);
    const res = interactive ? await BattleView.run(b, { title: `${att.name} vs ${title}`, siege: def.kind === 'town' || !!(def.kind === 'hero' && def.town && def.town.owner === def.hero.owner) }) : await runBattle(b, null);
    // write back survivors
    const surv = (si) => { const arr = new Array(7).fill(null); for (const s of res.survivors[si]) arr[s.slot] = { u: s.u, n: s.n }; return arr; };
    const s0 = surv(0), s1 = surv(1);
    att.army = s0.map(a => a);
    if (def.kind === 'monster') { const tot = s1.reduce((s, a) => s + (a ? a.n : 0), 0); if (tot > 0) def.obj.count = tot; }
    else if (def.kind === 'hero') {
      const d = def.hero; const na = new Array(7).fill(null);
      defMap.forEach((c, i) => { if (!c) return; const sv = s1[i]; if (c.src === 'h') na[c.si] = sv; else def.town.garrison[c.si] = sv; });
      d.army = na;
    } else def.obj.garrison = s1;
    const attWon = res.winner === 0;
    if (isHuman(attOwner) || isHuman(defSide.owner)) { const w = this.wlog(); if ((attWon && isHuman(attOwner)) || (!attWon && isHuman(defSide.owner))) w.won++; else w.lost++; if (attWon && isHuman(attOwner) && def.kind === 'monster') w.cleared++; }
    const winnerHero = attWon ? att : (def.kind === 'hero' ? def.hero : null);
    const loserIdx = attWon ? 1 : 0;
    let xpRes = null, raised = 0, raisedUnit = 'skeleton', revived = 0, loot = 0;
    if (winnerHero) {
      xpRes = gainXp(winnerHero, res.lostHp[loserIdx] + (def.kind === 'hero' && attWon ? 500 : 0));
      const necro = skVal(winnerHero, 'necromancy');
      if (necro && res.lostLivingHp[loserIdx] > 0) {
        raisedUnit = skRank(winnerHero, 'necromancy') >= 3 ? 'revenant' : 'skeleton';
        raised = Math.floor(res.lostLivingHp[loserIdx] * necro * (playerSpecial(winnerHero.owner, 'grave') ? 1.5 : 1) / UNITS[raisedUnit].hp);
        if (raised > 0 && !addToArmy(winnerHero.army, raisedUnit, raised)) raised = 0;
      }
      if (skRank(winnerHero, 'raider')) { loot = Math.round(skVal(winnerHero, 'raider') * 2000); G.players[winnerHero.owner].res.gold += loot; }
      const grace = skVal(winnerHero, 'grace');
      if (grace) { // fallen living creatures return
        const winBefore = winnerHero === att ? before0 : before1, winArmy = winnerHero.army;
        const lost = {}; winBefore.forEach(a => { if (a && !UNITS[a.u].ab.includes('undead')) lost[a.u] = (lost[a.u] || 0) + a.n; });
        winArmy.forEach(a => { if (a && lost[a.u] !== undefined) lost[a.u] -= a.n; });
        for (const u in lost) { const back = Math.floor(Math.max(0, lost[u]) * grace); if (back > 0 && addToArmy(winArmy, u, back)) revived += back; }
      }
    }
    // summary for the human
    const humanSide = sides[0].ctrl === 'human' ? 0 : sides[1].ctrl === 'human' ? 1 : -1;
    if (humanSide >= 0) {
      const lossList = (bef, aft) => { const m = {}; bef.forEach(a => { if (a) m[a.u] = (m[a.u] || 0) + a.n; }); aft.forEach(a => { if (a) m[a.u] = (m[a.u] || 0) - a.n; }); const e = Object.entries(m).filter(([, n]) => n > 0); return e.length ? e.map(([u, n]) => `<span class="loss">${pimg(u, 'tiny')} ${U.fmt(n)}</span>`).join(' ') : '<span class="muted">None</span>'; };
      const won = res.winner === humanSide; Sound.play(won ? 'win' : 'lose'); Sound.music(TownUI.el && !TownUI.el.hidden ? 'town' : 'map');
      if (quick === 'silent' && won) {
        const m = {}; before0.forEach(a => { if (a) m[a.u] = (m[a.u] || 0) + a.n; }); s0.forEach(a => { if (a) m[a.u] = (m[a.u] || 0) - a.n; });
        const l = Object.entries(m).filter(([, n]) => n > 0).map(([u, n]) => `${n} ${n === 1 ? UNITS[u].name : plural(u)}`).join(', ');
        UI.toast(`⚡ Quick victory over the ${title}${l ? `. Lost: ${l}` : ' without losses'}.${xpRes ? ` +${U.fmt(xpRes.amt)} XP` : ''}${raised ? `, ${raised} raised` : ''}`, 3500);
      } else await UI.dialog({
        title: won ? '🏆 Victory!' : res.retreated === humanSide ? '🏳️ You fled the field' : '💀 Defeat',
        cls: won ? 'victory' : 'defeat',
        body: `<div class="summary"><div><h3>${sides[0].label} lost</h3>${lossList(before0, s0)}</div><div><h3>${sides[1].label} lost</h3>${lossList(before1, s1)}</div></div>
        ${winnerHero && isHuman(winnerHero.owner) ? `<p>${winnerHero.name} gains <b>${U.fmt(xpRes.amt)}</b> experience.${raised ? ` ${raised} ${plural(raisedUnit)} rise to join your army.` : ''}${revived ? ` Divine Grace restores ${revived} fallen soldiers.` : ''}${loot ? ` Your raiders loot ${loot} gold.` : ''}</p>` : ''}
        ${!won && humanSide === 0 ? '<p>Your hero has fallen. They may return later at a Tavern.</p>' : ''}`,
        buttons: [{ label: 'Continue', value: 1, primary: true }],
      });
    }
    if (xpRes) await announceLevel(winnerHero, xpRes);
    // losers
    if (attWon) {
      if (def.kind === 'monster') { this.removeObj(def.obj); if (G.campaign && att.owner === 0) G.campaign.cleared = (G.campaign.cleared || 0) + 1; }
      if (def.kind === 'hero') this.killHero(def.hero);
    } else {
      this.killHero(att);
    }
    if (armyCount(att.army) === 0 && att.alive) this.killHero(att);
    MapView.dirty = true; this.refreshHud(); this.checkElimination();
    att.tempMorale = 0; if (def.kind === 'hero') def.hero.tempMorale = 0;
    if (!G.over && isHuman(0)) this.save();
    await Campaign.check();
    return attWon && att.alive;
  },
  // ---------- turn flow
  startTurn() {
    const p = G.players[G.cur];
    if (p.human) {
      this.busy = false;
      const hs = this.heroesOf(0);
      if (!this.sel || !this.sel.alive) this.sel = hs[0] || null;
      if (this.sel) MapView.centerOn(this.sel.x, this.sel.y);
      else { const t = AI.townsOf(0)[0]; if (t) MapView.centerOn(t.x, t.y); }
      MapView.path = null; this.refreshHud(); this.save();
    }
  },
  async endDay() {
    if (this.busy || G.over) return; this.busy = true; MapView.path = null; this.setInfo('');
    document.getElementById('aiturn').hidden = false;
    try {
      G.cur = 1;
      if (G.players[1].alive) await AI.turn(1);
    } catch (e) { console.error(e); }
    document.getElementById('aiturn').hidden = true;
    if (G.over) return;
    G.cur = 0; await this.newDay();
    this.busy = false; if (G.over) return; this.startTurn(); await Events.check('day'); await Campaign.check();
  },
  // a running log for the end-of-week report
  wlog() { if (!G.wk) G.wk = { res: {}, won: 0, lost: 0, cleared: 0, xp: 0, events: [] }; return G.wk; },
  logEvent(t) { const w = this.wlog(); w.events.push(t); if (w.events.length > 12) w.events.shift(); },
  async newDay() {
    const res0 = { ...G.players[0].res };
    G.day++;
    const week = (G.day - 1) % 7 === 0;
    for (const h of Object.values(G.heroes)) {
      if (!h.alive) continue;
      h.mp = maxMp(h);
      const inTown = this.townAt(h.x, h.y); if (inTown && inTown.type === 'town' && inTown.owner === h.owner) h.mana = maxMana(h);
      else h.mana = Math.min(maxMana(h), h.mana + Math.max(1, heroTotal(h, 'kn')) * (1 + skRank(h, 'wisdom')));
      G.players[h.owner].res.gold += skVal(h, 'estates');
      if (skRank(h, 'mining')) { G.players[h.owner].res.ore += skVal(h, 'mining'); G.players[h.owner].res.crystal += skVal(h, 'mining'); }
      G.players[h.owner].res.gold += artSum(h, 'gold');
    }
    for (const o of Object.values(G.objs)) {
      if (o.type === 'town') o.builtToday = false;
      if (o.type === 'mine') { const cpo = G.objs[G.cps[G.region[o.y * G.W + o.x]].obj]; if (cpo.owner >= 0) o.owner = cpo.owner; }
    }
    for (const p of G.players) {
      if (!p.alive) continue; const mult = p.human ? 1 : DIFF[G.difficulty].ai;
      for (const o of Object.values(G.objs)) {
        if (o.owner !== p.id) continue;
        if (o.type === 'town') { const inc = Town.income(o); for (const r of RES) p.res[r] += Math.round(inc[r] * (r === 'gold' ? mult : 1)); }
        if (o.type === 'mine') p.res[o.res] += o.res === 'gold' ? Math.round(500 * mult) : o.res === 'crystal' ? 1 : 2;
      }
    }
    { const w = this.wlog(); for (const r of RES) w.res[r] = (w.res[r] || 0) + Math.max(0, G.players[0].res[r] - res0[r]); }
    const growth = {};
    if (week) {
      for (const o of Object.values(G.objs)) {
        if (o.type === 'town' && o.owner === 0) for (let k = 1; k <= 5; k++) if (o.built['d' + k]) { const u = Town.defaultUnit(o, k); growth[u] = (growth[u] || 0) + Town.growth(o, k); }
        if (o.type === 'town') Town.weekly(o);
        if (o.type === 'monster') o.count = Math.ceil(o.count * 1.1);
      }
      G.tavern = {};
    }
    for (const p of G.players) {
      if (!p.alive) continue;
      const towns = AI.townsOf(p.id).length;
      p.noTown = towns ? 0 : p.noTown + 1;
      if (p.noTown >= 7) this.eliminate(p.id, 'held no town for seven days');
    }
    for (const n of Town.deliverCaravans()) if (isHuman(n.own)) { UI.toast(n.text, 4000); this.logEvent(n.text); }
    for (let pi = 0; pi < 2; pi++) this.revealAll(pi);
    if (week && !G.over) await this.weekReport(growth);
    if (!G.over && G.players[0].noTown > 0) UI.toast(`⚠️ You hold no town. Capture one within ${7 - G.players[0].noTown} days or lose.`, 4000);
  },
  async weekReport(growth) {
    Sound.play('week');
    const w = this.wlog(); G.wk = null;
    const res = RES.filter(r => w.res[r]).map(r => `<span class="r">${RES_ICON[r]} +${U.fmt(w.res[r])}</span>`).join(' ');
    const gr = Object.entries(growth).map(([u, n]) => `<span class="loss">${pimg(u, 'tiny')} +${n}</span>`).join(' ');
    const me = { towns: AI.townsOf(0).filter(t => t.type === 'town').length, forts: AI.townsOf(0).filter(t => t.type === 'fort').length, mines: Object.values(G.objs).filter(o => o.type === 'mine' && o.owner === 0).length };
    const foe = { towns: AI.townsOf(1).filter(t => t.type === 'town').length, heroes: this.heroesOf(1).length };
    await UI.dialog({ title: `📜 Week ${Math.ceil(G.day / 7) - 1} report`, cls: 'week', body: `
      <div class="wk-grid"><div><h3>Income</h3>${res || '<span class="muted">Nothing</span>'}</div>
      <div><h3>Battles</h3><p>${w.won} won · ${w.lost} lost${w.cleared ? ` · ${w.cleared} monster groups cleared` : ''}</p></div>
      <div><h3>Your realm</h3><p>🏰 ${me.towns} town${me.towns === 1 ? '' : 's'} · 🚩 ${me.forts} fort${me.forts === 1 ? '' : 's'} · ⛏️ ${me.mines} mine${me.mines === 1 ? '' : 's'}</p></div>
      <div><h3>The enemy</h3><p>🏰 ${foe.towns} town${foe.towns === 1 ? '' : 's'} · 🧙 ${foe.heroes} hero${foe.heroes === 1 ? '' : 'es'}</p></div></div>
      ${w.events.length ? `<h3>News</h3><ul class="wk-news">${w.events.map(e => `<li>${e}</li>`).join('')}</ul>` : ''}
      <h3>New recruits this week</h3><div class="chips">${gr || '<span class="muted">Build dwellings to raise troops.</span>'}</div>
      <p class="muted">Wild monsters grow bolder: their numbers rise each week.</p>`, buttons: [{ label: 'Onward', value: 1, primary: true }] });
  },
  checkElimination() {
    for (const p of G.players) if (p.alive && !this.heroesOf(p.id).length && !AI.townsOf(p.id).length) this.eliminate(p.id, 'lost every hero and town');
  },
  async eliminate(pi, why) {
    if (!G.players[pi].alive || G.over) return;
    if (G.campaign) { if (pi === 0) return Campaign.fail(`You ${why}.`); G.players[pi].alive = false; return Campaign.check(); }
    G.players[pi].alive = false;
    const alive = G.players.filter(p => p.alive);
    if (alive.length <= 1) {
      G.over = true; this.save(); Store.found = undefined; Store.all = null;
      const won = alive[0] && alive[0].human;
      await UI.dialog({ title: won ? '👑 Victory!' : '💀 Your realm has fallen', cls: won ? 'victory' : 'defeat', body: `<p>${won ? `The ${G.players[pi].name} ${why}. Ashen lands bow to your crown on day ${G.day}.` : `You ${why}.`}</p>`, buttons: [{ label: 'Main menu', value: 1, primary: true }] });
      Menu.show();
    }
  },
  // ---------- input
  onTileTap(x, y) {
    if (this.busy || G.over || G.cur !== 0) return;
    const i = y * G.W + x; const seen = G.seen[0][i];
    const hero = seen && this.heroAt(x, y);
    if (hero && hero.owner === 0) {
      if (this.sel && hero !== this.sel && U.cheb(hero.x, hero.y, this.sel.x, this.sel.y) <= 1) { heroMeet(this.sel, hero).then(() => this.refreshHud()); return; }
      if (hero === this.sel) { const t = this.townAt(x, y); if (t && t.type === 'town') TownUI.open(t); else openHeroPanel(hero).then(() => this.refreshHud()); }
      else this.selectHero(hero);
      return;
    }
    const h = this.sel;
    if (!seen) { this.setInfo('Unexplored land.'); }
    if (h) {
      if (MapView.path && MapView.path.x === x && MapView.path.y === y) { this.go(); return; }
      if (!this.passable(i, h)) { MapView.path = null; MapView.dirty = true; this.setInfo(seen ? this.describe(x, y) : 'Unexplored land.'); return; }
      const path = this.findPath(h, x, y);
      if (!path || path.length < 2) { MapView.path = null; MapView.dirty = true; this.setInfo((seen ? this.describe(x, y) + ' · ' : '') + 'No route.'); return; }
      let mp = h.mp; const steps = path.map(([px, py], k) => { if (k > 0) mp -= Math.round(this.stepCost(px, py, h) * (px !== path[k - 1][0] && py !== path[k - 1][1] ? 1.41 : 1)); return [px, py, mp >= 0]; });
      const target = this.objAt.get(i) || this.heroAt(x, y);
      if (target && (target.type === 'monster' || target.owner !== undefined && target.alive !== undefined)) steps[steps.length - 1][2] = steps.length > 1 ? steps[steps.length - 2][2] : true;
      MapView.path = { x, y, steps }; MapView.dirty = true;
      let total = 0; for (let k = 1; k < path.length; k++) total += this.stepCost(path[k][0], path[k][1], h);
      const days = 1 + Math.max(0, Math.ceil((total - h.mp) / maxMp(h)));
      this.setInfo(`${seen ? this.describe(x, y) : 'Unexplored'} · ${days > 1 ? `${days} days away` : 'reachable today'} · tap again to march`);
      document.getElementById('gobtn').hidden = false;
    } else {
      const t = this.townAt(x, y); if (t && t.owner === 0 && t.type === 'town') { TownUI.open(t); return; }
      this.setInfo(seen ? this.describe(x, y) : 'Unexplored land.');
    }
  },
  async go() {
    const h = this.sel, p = MapView.path; if (!h || !p || this.busy) return;
    this.busy = true; document.getElementById('gobtn').hidden = true;
    const path = this.findPath(h, p.x, p.y);
    MapView.path = null; this.setInfo('');
    try { if (path && path.length > 1) { const ok = await this.moveAlong(h, path.slice(1)); if (!ok && h.alive && (h.x !== p.x || h.y !== p.y) && h.mp < 150) UI.toast(`${h.name} is out of movement for today.`); } }
    catch (e) { console.error(e); }
    this.busy = false;
    if (h.alive && (h.x !== p.x || h.y !== p.y) && !this.heroAt(p.x, p.y) && this.objAt.get(p.y * G.W + p.x)?.type !== 'monster') {
      const np = this.findPath(h, p.x, p.y);
      if (np) { h.dest = { x: p.x, y: p.y }; this.onTileTap(p.x, p.y); } else delete h.dest;
    } else delete h.dest;
    if (!h.alive) { this.sel = this.heroesOf(0)[0] || null; }
    this.refreshHud(); MapView.dirty = true;
    if (!this.busy && !G.over) { await Events.check('move'); this.refreshHud(); }
  },
  selectHero(h) {
    this.sel = h; MapView.path = null; document.getElementById('gobtn').hidden = true; MapView.centerOn(h.x, h.y, true); this.refreshHud(); this.setInfo(`${h.pic} ${h.name} selected. Tap the map to plan a route.`); MapView.dirty = true;
    if (h.dest && h.mp > 0) this.onTileTap(h.dest.x, h.dest.y);
  },
  // heroes still on a journey from earlier days
  travellers() { return this.heroesOf(0).filter(h => h.dest && h.mp >= 100 && (h.x !== h.dest.x || h.y !== h.dest.y)); },
  async continueRoutes() {
    if (this.busy || G.over) return;
    for (const h of this.travellers()) {
      if (G.over || this.busy || !h.alive || !h.dest) continue;
      this.sel = h; const d = h.dest;
      if (!this.findPath(h, d.x, d.y)) { delete h.dest; continue; }
      MapView.path = { x: d.x, y: d.y, steps: [] }; await this.go();
      if (this.busy) break;
    }
    MapView.path = null; document.getElementById('gobtn').hidden = true; this.refreshHud();
  },
  describe(x, y) {
    const o = this.objAt.get(y * G.W + x); const h = this.heroAt(x, y);
    if (h) return `${h.pic} ${h.name} (${h.owner === 0 ? 'yours' : 'enemy'}, level ${h.level})`;
    const reg = G.cps[G.region[y * G.W + x]]; const ro = G.objs[reg.obj]; const land = TERRAIN[G.terr[y * G.W + x]].name;
    if (!o) return `${land}${G.road[y * G.W + x] ? ' road' : ''}${G.obs[y * G.W + x] ? ' (impassable)' : ''} · ${ro && ro.owner === 0 ? 'your territory' : ro && ro.owner === 1 ? 'enemy territory' : 'unclaimed territory'}`;
    const own = v => v === 0 ? 'yours' : v === 1 ? 'enemy' : 'unclaimed';
    switch (o.type) {
      case 'town': return `${FACTIONS[o.faction].crest} ${o.name} (${own(o.owner)})${o.owner !== 0 && armyCount(o.garrison) ? ' · guarded' : ''}`;
      case 'fort': return `🚩 Fort (${own(o.owner)}) · controls the region's mines`;
      case 'mine': return `${RES_ICON[o.res]} ${this.mineName(o)} (${own(o.owner)})`;
      case 'res': return `${RES_ICON[o.res]} ${U.fmt(o.amount)} ${RES_NAME[o.res]}`;
      case 'chest': return '🧰 Treasure chest';
      case 'monster': return `${UNITS[o.unit].icon} ${U.countWord(o.count)} ${plural(o.unit)}${o.guard ? ' guarding the pass' : ''}`;
      case 'artifact': return `${ARTIFACTS[o.art].icon} ${ARTIFACTS[o.art].name} (${ARTIFACTS[o.art].desc})`;
      case 'shrine': return `${STAT_ICON[o.stat]} Shrine of ${STAT_NAME[o.stat]} (+1)`;
      case 'well': return '⛲ Mystic Well (restores mana)';
      case 'stable': return '🐴 Stables (+5 movement once a week)';
      case 'tower': return '🗼 Watchtower (reveals the area)';
      case 'tree': return '🌳 Ancient Oak (gain a level)';
      case 'refugees': return '⛺ Refugee camp';
      case 'caravan': return `🐫 Merchant caravan (leaves after day ${o.until})`;
      case 'portal': return '🌀 Portal (step through to travel far)';
      case 'keytent': return `🗝️ ${KEY_NAME[o.color]} Keymaster's tent${(G.keys && (G.keys[0] || []).includes(o.color)) ? ' (key taken)' : ''}`;
      case 'vault': return `🔒 ${KEY_NAME[o.color]} treasure vault${o.opened ? ' (empty)' : (G.keys && (G.keys[0] || []).includes(o.color)) ? ' · you hold the key' : ' · needs a key'}`;
      case 'rep': return o.kind === 'mercy' ? '🕊️ Shrine of Mercy (+40 Mercy)' : '🩸 Altar of Wrath (+40 Wrath)';
    }
    return '';
  },
  setInfo(t) { const el = document.getElementById('tileinfo'); if (el) { el.innerHTML = t; el.hidden = !t; } },
  // ---------- HUD
  startUI() {
    document.getElementById('menu').hidden = true; document.getElementById('hud').hidden = false;
    MapView.cam.zSet = false; MapView.resize(); MapView.buildTerrain(); this.refreshHud();
    G.hasPortals = Object.values(G.objs).some(o => o.type === 'portal'); Sound.music('map'); setTimeout(() => Tips.show('map'), 1200);
  },
  refreshHud() {
    if (!G) return; const p = G.players[0];
    const wk = Math.ceil(G.day / 7), dy = (G.day - 1) % 7 + 1;
    document.getElementById('res').innerHTML = RES.map(r => `<span class="r"><i>${RES_ICON[r]}</i>${U.fmt(p.res[r])}</span>`).join('') + `<span class="r date">Week ${wk} · Day ${dy}</span>`;
    const hs = this.heroesOf(0);
    document.getElementById('heroes').innerHTML = hs.map(h => `<button class="hbtn${h === this.sel ? ' on' : ''}" data-h="${h.id}" aria-label="${U.esc(h.name)}">${himg(h)}<i style="width:${Math.min(100, h.mp / maxMp(h) * 100)}%"></i>${h.points ? '<b class="pt">+</b>' : ''}</button>`).join('')
      + AI.townsOf(0).filter(t => t.type === 'town').map(t => `<button class="hbtn town" data-t="${t.id}" aria-label="${U.esc(t.name)}"><span>${FACTIONS[t.faction].crest}</span>${!t.builtToday ? '<b class="pt">●</b>' : ''}</button>`).join('');
    document.querySelectorAll('#heroes [data-h]').forEach(b => b.onclick = () => { const h = G.heroes[b.dataset.h]; if (h === this.sel) openHeroPanel(h).then(() => this.refreshHud()); else this.selectHero(h); });
    document.querySelectorAll('#heroes [data-t]').forEach(b => b.onclick = () => { if (this.busy) return; const t = G.objs[b.dataset.t]; MapView.centerOn(t.x, t.y, true); TownUI.open(t); });
    const sh = this.sel && this.sel.alive ? this.sel : null;
    const rb = document.getElementById('routebtn'); if (rb) { const n = this.travellers().length; rb.hidden = !n || G.cur !== 0; rb.textContent = `🚶 Continue ${n > 1 ? n + ' journeys' : 'journey'}`; }
    document.getElementById('selhero').innerHTML = sh ? `<b>${sh.name}</b> <small>Lv ${sh.level} · 🐎 ${Math.floor(sh.mp / 100)} · 🔷 ${sh.mana} · ⚔️ ${U.fmt(armyPower(sh.army, sh))}</small>` : '<small>No hero selected</small>';
    MapView.dirty = true;
  },
  // ---------- save / load
  // Saves go to the viewer's private cloud document (db capability) with a browser copy as backup.
  save(manual) {
    if (!G) return Promise.resolve(false);
    if (!G.gameId) G.gameId = 'g' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
    const json = Pack.save(G);
    return Store.save(json, { id: G.gameId, label: this.saveLabel(), day: G.day, over: !!G.over }, manual);
  },
  saveLabel() { return this.labelOf(G); },
  labelOf(G) {
    const me = G.players[0], hero = Object.values(G.heroes || {}).find(h => h.alive && h.owner === 0);
    if (G.campaign) { const C = CAMPAIGNS[G.campaign.fid]; return `${C.name} · ${G.campaign.idx + 1}. ${C.missions[G.campaign.idx].name}`; }
    return `Skirmish · ${FACTIONS[me.faction].name} vs ${G.players.slice(1).map(p => FACTIONS[p.faction].name).join(', ')}${hero ? ' · ' + hero.name : ''}`;
  },
  load(data) {
    if (!data) return false;
    G = Pack.load(data);
    this.indexObjs(); this.sel = null; this.busy = false; G.cur = 0; setTimeout(() => Campaign.refreshBar(), 50);
    Object.values(G.heroes).forEach(migrateHero); Object.values(G.fallen || {}).forEach(migrateHero);
    this.startUI(); this.startTurn(); return true;
  },
  autoFollow: false,
};

// ---------- Main menu ----------
// ---------- Player settings (kept in this browser) ----------
const Settings = {
  watchEnemy: true, onlyUpgradable: true, autoEasy: false, sound: true, music: true, tips: true, seenTips: [],
  KEYS: ['watchEnemy', 'onlyUpgradable', 'autoEasy', 'sound', 'music', 'tips', 'seenTips'],
  load() { try { const o = JSON.parse(localStorage.getItem('emberfall-settings') || '{}'); for (const k of this.KEYS) if (o[k] !== undefined && typeof o[k] === typeof this[k]) this[k] = o[k]; } catch (e) { /* storage unavailable */ } },
  set(k, v) { this[k] = v; try { const o = {}; for (const k of this.KEYS) o[k] = this[k]; localStorage.setItem('emberfall-settings', JSON.stringify(o)); } catch (e) { /* storage unavailable */ } },
};
Settings.load();

// ---------- Kingdom overview map ----------
const Overview = {
  income(pi) {
    const inc = { gold: 0, wood: 0, ore: 0, crystal: 0 };
    for (const o of Object.values(G.objs)) {
      if (o.owner !== pi) continue;
      if (o.type === 'town') { const t = Town.income(o); for (const r of RES) inc[r] += t[r]; }
      if (o.type === 'mine') inc[o.res] += o.res === 'gold' ? 500 : o.res === 'crystal' ? 1 : 2;
    }
    for (const h of Game.heroesOf(pi)) { inc.gold += skVal(h, 'estates'); inc.gold += artSum(h, 'gold'); }
    return inc;
  },
  open() {
    if (!G || Game.busy) return;
    const pi = 0, objs = Object.values(G.objs);
    const mine = t => objs.filter(o => o.type === t && o.owner === pi);
    const towns = mine('town'), forts = mine('fort'), mines = mine('mine');
    const byRes = r => mines.filter(m => m.res === r).length;
    const inc = this.income(pi);
    const side = `<div class="ov-legend"><span><i style="background:${PLAYER_COLORS[0]}"></i>Yours</span><span><i style="background:${PLAYER_COLORS[1]}"></i>Enemy</span><span><i style="background:${NEUTRAL_COLOR}"></i>Unclaimed</span><span>■ town · ◆ fort · ● mine · ▲ hero · ▢ your view</span></div>
      <div class="ov-stats">
        <div class="ov-stat"><b>Holdings</b><span>🏰 ${towns.length} town${towns.length === 1 ? '' : 's'} · 🚩 ${forts.length} fort${forts.length === 1 ? '' : 's'}</span><span>⛏️ ${mines.length} mine${mines.length === 1 ? '' : 's'}: ${RES.map(r => `${RES_ICON[r]}${byRes(r)}`).join(' ')}</span></div>
        <div class="ov-stat"><b>Daily income</b><span>${RES.filter(r => inc[r]).map(r => `${RES_ICON[r]} +${U.fmt(inc[r])}`).join(' · ') || 'None'}</span></div>
        <div class="ov-stat"><b>Heroes</b><span>${Game.heroesOf(pi).map(h => `${U.esc(h.name)} (Lv ${h.level})`).join(', ') || 'None'}</span></div>
      </div><p class="muted" style="margin:0;font-size:12px">Tap the map to jump there.</p>`;
    const pnl = UI.panel(`<h2>Kingdom map</h2><div class="ov-wrap"><canvas id="ovcv" aria-label="Overview of the whole map"></canvas></div><div class="ov-side">${side}<div class="modal-actions"><button class="btn primary" data-x>Close</button></div></div>`, 'ov');
    const cv = pnl.el.querySelector('#ovcv');
    requestAnimationFrame(() => this.draw(cv));
    cv.addEventListener('pointerup', e => {
      const r = cv.getBoundingClientRect(); const tx = Math.floor((e.clientX - r.left) / r.width * G.W), ty = Math.floor((e.clientY - r.top) / r.height * G.H);
      MapView.centerOn(U.clamp(tx, 0, G.W - 1), U.clamp(ty, 0, G.H - 1)); MapView.dirty = true; pnl.close();
    });
    pnl.el.querySelector('[data-x]').onclick = () => pnl.close();
  },
  draw(cv) {
    const dpr = Math.min(2, window.devicePixelRatio || 1); const w = cv.clientWidth, h = cv.clientHeight; if (!w) return;
    cv.width = w * dpr; cv.height = h * dpr; const x = cv.getContext('2d'); x.scale(dpr, dpr);
    const k = w / G.W, seen = G.seen[0];
    x.imageSmoothingEnabled = true;
    if (MapView.terr) x.drawImage(MapView.terr, 0, 0, w, h);
    // territory tint for claimed regions
    for (let ty = 0; ty < G.H; ty++) for (let tx = 0; tx < G.W; tx++) {
      const i = ty * G.W + tx; if (!seen[i] || G.obs[i]) continue;
      const cpo = G.objs[G.cps[G.region[i]].obj]; if (!cpo || cpo.owner < 0) continue;
      x.fillStyle = cpo.owner === 0 ? 'rgba(61,127,240,0.16)' : 'rgba(224,69,58,0.16)'; x.fillRect(tx * k, ty * k, k + 0.5, k + 0.5);
    }
    const col = o => o >= 0 ? PLAYER_COLORS[o] : NEUTRAL_COLOR;
    const mark = (tx, ty, shape, c, size) => {
      const cx = (tx + 0.5) * k, cy = (ty + 0.5) * k, r = Math.max(3, k * size);
      x.fillStyle = c; x.strokeStyle = '#120c06'; x.lineWidth = 1.5; x.beginPath();
      if (shape === 'sq') x.rect(cx - r, cy - r, r * 2, r * 2);
      else if (shape === 'dia') { x.moveTo(cx, cy - r * 1.2); x.lineTo(cx + r, cy); x.lineTo(cx, cy + r * 1.2); x.lineTo(cx - r, cy); x.closePath(); }
      else if (shape === 'tri') { x.moveTo(cx, cy - r * 1.2); x.lineTo(cx + r, cy + r * 0.8); x.lineTo(cx - r, cy + r * 0.8); x.closePath(); }
      else x.arc(cx, cy, r, 0, 7);
      x.fill(); x.stroke();
    };
    for (const o of Object.values(G.objs)) {
      if (!seen[o.y * G.W + o.x]) continue;
      if (o.type === 'town') mark(o.x, o.y, 'sq', col(o.owner), 0.9);
      else if (o.type === 'fort') mark(o.x, o.y, 'dia', col(o.owner), 0.75);
      else if (o.type === 'mine') mark(o.x, o.y, 'dot', col(o.owner), 0.45);
    }
    for (const hh of Object.values(G.heroes)) if (hh.alive && (hh.owner === 0 || seen[hh.y * G.W + hh.x])) mark(hh.x, hh.y, 'tri', col(hh.owner), 0.7);
    // fog over unexplored land
    if (MapView.fog) { x.globalAlpha = 0.92; x.drawImage(MapView.fog, 0, 0, w, h); x.globalAlpha = 1; }
    // current view rectangle
    const z = MapView.cam.z, vw = MapView.vw / z / TS, vh = MapView.vh / z / TS;
    const cxT = MapView.cam.x / TS, cyT = MapView.cam.y / TS;
    x.strokeStyle = '#ffe9a8'; x.lineWidth = 2; x.strokeRect((cxT - vw / 2) * k, (cyT - vh / 2) * k, vw * k, vh * k);
  },
};

// ---------- Save storage ----------
// Save slots: one slot per game (each skirmish and each campaign mission), kept in the viewer's private
// account storage (db capability) with a browser copy as backup. An index doc lists the slots.
const SLOT_MAX = 30;
const Store = {
  ready: null, db: null, uid: null, found: undefined, warned: false, chain: Promise.resolve(),
  init() {
    if (!this.ready) this.ready = (async () => {
      try {
        const c = window.claude; if (!c || !c.use) return false;
        const [db, user] = await Promise.all([c.use('db'), c.use('user')]);
        if (!db || !user) return false;
        const uid = await user.id(); if (!uid) return false;
        this.db = db; this.uid = uid; return true;
      } catch (e) { return false; }
    })();
    return this.ready;
  },
  get cloud() { return !!this.db; },
  // documents read from account storage are read-only: copy before changing anything
  copy(d) { return d == null ? d : JSON.parse(JSON.stringify(d)); },
  doc(name) { return this.db.doc('data/users/' + this.uid + '/' + name); },
  timed(p, ms = 9000) { return Promise.race([p, new Promise(r => setTimeout(() => r('timeout'), ms))]); },
  lget(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } },
  lset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  ldel(k) { try { localStorage.removeItem(k); } catch (e) { /* storage unavailable */ } },
  // merged list of slots from the account and this browser, newest first
  async list() {
    const local = (this.lget('emberfall-slots') || { list: [] }).list;
    let cloud = [];
    if (await this.init()) { try { await this.recover(); cloud = (await this.cloudIndex()).list; } catch (e) { /* offline */ } }
    const byId = {};
    for (const e of [...cloud, ...local]) if (!byId[e.id] || byId[e.id].savedAt < e.savedAt) byId[e.id] = e;
    // a save from before slots existed becomes a slot of its own
    const legacy = this.lget(SAVE_KEY);
    if (legacy && !byId.legacy) { const o = typeof legacy.json === 'string' ? JSON.parse(legacy.json) : legacy; if (o && o.W && !o.over) byId.legacy = { id: 'legacy', label: 'Earlier game', day: o.day, savedAt: legacy.savedAt || 1, over: false }; }
    const ts = this.tombstones();
    return Object.values(byId).filter(e => !e.deleted && !ts.has(e.id)).sort((x, y) => y.savedAt - x.savedAt);
  },
  async find() { const l = await this.list(); this.found = l.find(e => !e.over) || null; this.all = l; return this.found; },
  async loadSlot(id) {
    if (id === 'legacy') { const lg = this.lget(SAVE_KEY); return lg ? (typeof lg.json === 'string' ? lg.json : JSON.stringify(lg)) : null; }
    const local = this.lget('emberfall-slot-' + id);
    let cloud = null;
    if (await this.init()) { try { const sn = await this.timed(this.doc('slot_' + id).get(), 12000); if (sn !== 'timeout' && sn.exists) cloud = Store.copy(sn.data()); } catch (e) { /* offline */ } }
    const best = [cloud, local].filter(x => x && typeof x.json === 'string').sort((x, y) => (y.savedAt || 0) - (x.savedAt || 0))[0];
    return best ? best.json : null;
  },
  // the account copy of the slot list, cached after the first read
  // one shared read: callers at the same moment get the same list object
  cloudIndex() {
    if (this.idx) return Promise.resolve(this.idx);
    if (!this.idxP) this.idxP = (async () => {
      const sn = await this.timed(this.doc('slots').get());
      if (sn === 'timeout') throw Object.assign(new Error('timeout'), { code: 'unavailable' });
      const idx = sn.exists ? Store.copy(sn.data()) : { list: [] }; if (!Array.isArray(idx.list)) idx.list = [];
      this.idx = idx; return idx;
    })().finally(() => { this.idxP = null; });
    return this.idxP;
  },
  async writeIndex(update) {
    const li = this.lget('emberfall-slots') || { list: [] }; update(li.list); this.lset('emberfall-slots', li);
    if (!(await this.init())) return;
    const ci = await this.cloudIndex(); update(ci.list); ci.list = ci.list.slice(0, 60);
    await this.doc('slots').set({ list: ci.list });
  },
  entryUpdate(meta) {
    return list => {
      const i = list.findIndex(e => e.id === meta.id); if (i >= 0) list.splice(i, 1);
      list.unshift(meta); list.sort((x, y) => y.savedAt - x.savedAt);
      while (list.length > SLOT_MAX) list.pop();
    };
  },
  // retry rate limits and dropped connections with growing pauses
  async retry(fn) {
    const waits = [1500, 4000, 9000];
    for (let i = 0; ; i++) {
      try { return await fn(); }
      catch (e) { const c = e && e.code; if (i >= waits.length || !(c === 'resource_exhausted' || c === 'unavailable' || !c)) throw e; await U.sleep(waits[i] + Math.random() * 800); }
    }
  },
  pending: null, timer: null, busy: false, failed: false,
  save(json, meta, manual) {
    const rec = { json, savedAt: Date.now(), day: meta.day, over: meta.over, v: 2 };
    const entry = { id: meta.id, label: meta.label, day: meta.day, over: meta.over, savedAt: rec.savedAt };
    // the browser copy is written straight away
    let local = this.lset('emberfall-slot-' + meta.id, rec);
    const li = this.lget('emberfall-slots') || { list: [] }; this.entryUpdate(entry)(li.list);
    if (!local && this.localOk()) { // browser storage is full: drop the browser copies of finished and old games, then try again
      const keep = new Set(li.list.filter(e => !e.over).slice(0, 6).map(e => e.id)); keep.add(meta.id);
      for (const e of li.list) if (!keep.has(e.id)) this.ldel('emberfall-slot-' + e.id);
      this.ldel(SAVE_KEY); local = this.lset('emberfall-slot-' + meta.id, rec);
    }
    this.localSaved = local;
    try { for (const k of Object.keys(localStorage)) if (k.startsWith('emberfall-slot-') && !li.list.some(e => 'emberfall-slot-' + e.id === k)) this.ldel(k); } catch (e) { /* storage unavailable */ }
    this.lset('emberfall-slots', li);
    // the account copy: only the latest state is written; quick bursts of autosaves are combined
    this.pending = { rec, entry, local, manual: manual || (this.pending && this.pending.manual) };
    clearTimeout(this.timer);
    return new Promise(resolve => { this.timer = setTimeout(() => this.flush().then(resolve), manual ? 0 : 2500); });
  },
  async flush() {
    if (this.busy) { this.again = true; return true; }
    const job = this.pending; if (!job) return true; this.pending = null; this.busy = true;
    let ok = false;
    try {
      if (!(await this.init())) { if (!job.local) UI.toast('⚠️ This game could not be saved: browser storage is unavailable and you are not signed in.', 6000); else if (job.manual) UI.toast(window.claude ? 'Saved in this browser only. Sign in to Claude to keep saves safely.' : '💾 Game saved on this device. Use 📂 Saved games › Export to back it up.', 3000); return false; }
      await this.syncDeletes();
      await this.retry(() => this.doc('slot_' + job.entry.id).set(job.rec));
      // the slot list changes rarely: update it for new slots, finished games, manual saves, or every few minutes
      const known = this.idx && this.idx.list.find(e => e.id === job.entry.id);
      if (!known || job.manual || job.entry.over || known.label !== job.entry.label || job.entry.savedAt - known.savedAt > 180000)
        await this.retry(() => this.writeIndex(this.entryUpdate(job.entry)));
      ok = true;
      if (job.manual) UI.toast('☁️ Game saved to your account.');
      else if (this.failed) UI.toast('☁️ Saving to your account works again.');
      this.failed = false;
    } catch (e) {
      const code = (e && e.code) || (e && e.name) || 'unknown', why = Diag.msg(e);
      this.lastError = code + (why ? ': ' + why : '');
      if (!job.local) UI.toast(`⚠️ This game could not be saved anywhere: your account refused it (${this.lastError}) and this browser's storage is ${this.localOk() ? 'full' : 'blocked'}. Keep playing; saving is retried with every autosave.`, 8000);
      else if (job.manual || !this.failed) UI.toast(code === 'quota_exceeded' ? 'Your save storage is full. Delete some old saves from Saved games.' : `Could not save to your account (${this.lastError}). Your progress is kept in this browser and will be retried.`, 6000);
      this.failed = true;
      if (!this.pending) this.pending = job; // try again with the next save
    } finally {
      this.busy = false;
      if (this.again) { this.again = false; setTimeout(() => this.flush(), 500); }
    }
    return ok;
  },
  localOk() { try { const k = '__emberfall_probe'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return true; } catch (e) { return false; } },
  deleted: new Set(),
  tombstones() { const t = new Set(this.lget('emberfall-deleted') || []); for (const id of this.deleted) t.add(id); return t; },
  async remove(id) {
    if (id === 'legacy') { this.ldel(SAVE_KEY); return; }
    this.deleted.add(id); const ts = this.tombstones(); this.lset('emberfall-deleted', [...ts].slice(-200));
    this.ldel('emberfall-slot-' + id);
    const li = this.lget('emberfall-slots') || { list: [] }; li.list = li.list.filter(e => e.id !== id); this.lset('emberfall-slots', li);
    if (this.pending && this.pending.entry.id === id) this.pending = null;
    await this.syncDeletes();
  },
  // saves written to the account but missing from its list (an older bug) are found and listed again, once per visit
  recover() { if (!this.recoverP) this.recoverP = this.recoverOnce(); return this.recoverP; },
  async recoverOnce() {
    try {
      const ci = await this.cloudIndex(), ts = this.tombstones(), known = new Set(ci.list.map(e => e.id));
      const q = this.db.collection('data/users/' + this.uid).orderBy('savedAt', 'desc').limit(30);
      const snap = await this.timed(q.get(), 12000); if (snap === 'timeout') return;
      const found = [];
      for (const d of snap.docs) {
        if (!d.id.startsWith('slot_')) continue; const id = d.id.slice(5); if (known.has(id) || ts.has(id)) continue;
        const r = d.data(); if (!r || typeof r.json !== 'string') continue;
        let label = 'Recovered game'; try { label = Game.labelOf(Pack.load(JSON.parse(r.json))) + ' (recovered)'; } catch (e) { /* unreadable label */ }
        found.push({ id, label, day: r.day || 1, over: !!r.over, savedAt: r.savedAt || 1 });
      }
      if (!found.length) return;
      for (const e of found) this.entryUpdate(e)(ci.list);
      await this.doc('slots').set({ list: ci.list.slice(0, 60) });
      const li = this.lget('emberfall-slots') || { list: [] }; for (const e of found) this.entryUpdate(e)(li.list); this.lset('emberfall-slots', li);
      UI.toast(`📂 Found ${found.length} saved game${found.length > 1 ? 's' : ''} that had gone missing from your list.`, 5000);
    } catch (e) { Diag.report('save recovery', e, true); }
  },
  // remove deleted games from the account copy; quietly tried again later if the account is unreachable
  async syncDeletes() {
    const ts = this.tombstones(); if (!ts.size || !(await this.init())) return;
    try {
      const ci = await this.cloudIndex(); const gone = ci.list.filter(e => ts.has(e.id));
      if (gone.length) { ci.list = ci.list.filter(e => !ts.has(e.id)); await this.doc('slots').set({ list: ci.list }); }
      for (const e of gone) { try { await this.doc('slot_' + e.id).delete(); } catch (x) { /* retried later */ } }
    } catch (e) { /* account unreachable: the tombstones keep these games hidden meanwhile */ }
  },
};

const Menu = {
  opts: { faction: 'dawn', size: 40, difficulty: 'normal' },
  show() {
    Sound.music('town');
    document.getElementById('hud').hidden = true; document.getElementById('town').hidden = true;
    const m = document.getElementById('menu'); m.hidden = false;
    const found = Store.found;
    const has = !!found;
    m.innerHTML = `<div class="menu-inner"><div class="title"><span class="t-small">Crowns of</span><span class="t-big">Emberfall</span><span class="t-sub">A turn-based fantasy strategy game</span></div>
      <div class="menu-card">
        <div id="m-contwrap">${has ? `<button class="btn primary big" id="m-cont">Continue <small class="cont-day">${U.esc(found.label || 'Saved game')} · Week ${Math.ceil(found.day / 7)}, day ${(found.day - 1) % 7 + 1}</small></button>${(Store.all || []).length ? `<button class="btn big" id="m-load">📂 Saved games (${Store.all.length}): load or delete</button>` : ''}` : found === undefined ? '<p class="muted m-check">Looking for your saved games…</p>' : ''}</div>
        <h3>Campaigns</h3>
        <div class="camp-grid">${FACTION_IDS.map(f => { const P = (Campaign.progress || {})[f] || { done: 0 }; const n = CAMPAIGNS[f].missions.length; return `<button class="camp-tile" data-c="${f}"><span class="ct-crest">${FACTIONS[f].crest}</span><span class="ct-t"><b>${CAMPAIGNS[f].name}</b><small>${FACTIONS[f].name} · ${P.done >= n ? '✓ Complete' : `${P.done}/${n}`}</small></span><i style="width:${P.done / n * 100}%"></i></button>`; }).join('')}</div>
        <h3>Skirmish: choose your faction</h3>
        <div class="fac-grid">${FACTION_IDS.map(f => `<button class="fac${this.opts.faction === f ? ' on' : ''}" data-f="${f}"><span class="fac-crest">${FACTIONS[f].crest}</span><b>${FACTIONS[f].name}</b><small>${FACTIONS[f].blurb}</small><small class="trait">🗺️ ${MAP_TRAITS[f].desc}</small><span class="fac-units">${FACTIONS[f].units.map(u => pimg(u, 'tiny')).join('')}</span></button>`).join('')}</div>
        <div class="opt-row"><h3>Map size</h3><div class="seg">${[[32, 'Small'], [40, 'Medium'], [52, 'Large']].map(([s, l]) => `<button class="${this.opts.size === s ? 'on' : ''}" data-s="${s}">${l}</button>`).join('')}</div></div>
        <div class="opt-row"><h3>Difficulty</h3><div class="seg">${DIFF_IDS.map(d => `<button class="${this.opts.difficulty === d ? 'on' : ''}" data-d="${d}">${d[0].toUpperCase() + d.slice(1)}</button>`).join('')}</div><p class="muted diff-note">${DIFF_INFO[this.opts.difficulty]}</p></div>
        <button class="btn primary big" id="m-new">Start skirmish</button>
        <details class="howto"><summary>How to play</summary>
          <ul><li><b>Map:</b> tap a tile to plan a route, tap it again (or press March) to move. Drag to pan, pinch to zoom.</li>
          <li><b>Territory:</b> each town and fort controls the land around it. Capture them to claim every mine in the region.</li>
          <li><b>Towns:</b> build one structure per day. Creatures grow in their dwellings every week.</li>
          <li><b>Battle:</b> tap a tile to move, tap an enemy to attack. Each tap shows a preview; tap again to confirm. Your hero can strike or cast once per round.</li>
          <li><b>Reputation:</b> mercy and cruelty both lead to power. Reach 150 on either path for a hero ability.</li>
          <li><b>Win</b> by defeating every enemy hero and taking every enemy town.</li></ul></details>
        <p class="credits">Unit, portrait and terrain art by the artists of <a href="https://www.wesnoth.org" target="_blank" rel="noopener">Battle for Wesnoth</a>, used under the GNU GPL v2 or later.</p>
      </div></div>`;
    m.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { this.opts.faction = b.dataset.f; this.show(); });
    m.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { this.opts.size = +b.dataset.s; this.show(); });
    m.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { this.opts.difficulty = b.dataset.d; this.show(); });
    m.querySelectorAll('[data-c]').forEach(b => b.onclick = () => Campaign.screen(b.dataset.c));
    if (!Campaign.progress) Campaign.load().then(() => { if (!m.hidden && m.querySelector('.camp-grid')) this.show(); });
    m.querySelector('#m-new').onclick = () => { m.innerHTML = '<div class="loading">Forging the realm…</div>'; setTimeout(() => Game.newGame(this.opts), 30); };
    const c = m.querySelector('#m-cont'); if (c) c.onclick = () => this.loadSlot(found.id);
    const ld = m.querySelector('#m-load'); if (ld) ld.onclick = () => this.loadList();
    if (found === undefined) Store.find().then(() => { if (!m.hidden && m.querySelector('#m-contwrap')) this.show(); });
  },
  async loadSlot(id) {
    const m = document.getElementById('menu'); m.innerHTML = '<div class="loading">Loading your game…</div>';
    const json = await Store.loadSlot(id);
    try { if (!json || !Game.load(JSON.parse(json))) throw new Error('empty'); } catch (e) { UI.toast('That save could not be read.'); Store.found = undefined; this.show(); }
  },
  async loadList() {
    const list = Store.all || await Store.list();
    const ago = t => { const m2 = Math.round((Date.now() - t) / 60000); return m2 < 60 ? `${m2} min ago` : m2 < 1440 ? `${Math.round(m2 / 60)} h ago` : `${Math.round(m2 / 1440)} days ago`; };
    const pnl = UI.panel(`<h2>Saved games</h2><div class="slot-list">${list.map(e => `<div class="slot-row${e.over ? ' over' : ''}"><div class="sr-t"><b>${U.esc(e.label || 'Saved game')}</b><small class="muted">Week ${Math.ceil(e.day / 7)}, day ${(e.day - 1) % 7 + 1} · ${ago(e.savedAt)}${e.over ? ' · finished' : ''}</small></div>
      <div class="sr-b"><button class="btn sm" data-exp="${e.id}" aria-label="Export">⬇️</button><button class="btn sm" data-del="${e.id}" aria-label="Delete">🗑️</button>${e.over ? '' : `<button class="btn primary sm" data-load="${e.id}">Load</button>`}</div></div>`).join('') || '<p class="muted">No saved games yet.</p>'}</div>
      <p class="muted sl-note">Export a save to keep a backup or to move it to another device; import it there.</p>
      <div class="modal-actions"><button class="btn" data-imp>⬆️ Import save</button><button class="btn" data-x>Close</button></div>`, 'wide');
    pnl.el.querySelector('[data-x]').onclick = () => pnl.close();
    pnl.el.querySelectorAll('[data-exp]').forEach(b => b.onclick = () => this.exportSave(b.dataset.exp, list.find(e => e.id === b.dataset.exp)));
    pnl.el.querySelector('[data-imp]').onclick = () => this.importSave(() => { pnl.close('game'); });
    pnl.el.querySelectorAll('[data-load]').forEach(b => b.onclick = () => { pnl.close('game'); this.loadSlot(b.dataset.load); });
    pnl.el.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      if (b.dataset.confirm !== '1') { b.dataset.confirm = '1'; b.textContent = 'Delete?'; b.classList.add('danger'); return; }
      b.closest('.slot-row').remove(); await Store.remove(b.dataset.del); Store.found = undefined; Store.all = null;
    });
    const how = await pnl.promise; Store.found = undefined; Store.all = null; if (how !== 'game') this.show();
  },
  // a painted dusk scene behind the main menu, made from the game's own art
  backdrop() {
    if (!Art.ok) return;
    const w = 900, h = 640, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); const rng = U.seeded(2024);
    const sky = x.createLinearGradient(0, 0, 0, h * 0.62); sky.addColorStop(0, '#1b1530'); sky.addColorStop(0.55, '#6b3a3a'); sky.addColorStop(1, '#e0915a');
    x.fillStyle = sky; x.fillRect(0, 0, w, h);
    const sun = x.createRadialGradient(w * 0.5, h * 0.6, 4, w * 0.5, h * 0.6, h * 0.5); sun.addColorStop(0, 'rgba(255,214,140,0.9)'); sun.addColorStop(0.25, 'rgba(255,170,90,0.35)'); sun.addColorStop(1, 'rgba(255,170,90,0)');
    x.fillStyle = sun; x.fillRect(0, 0, w, h);
    for (let k = 0; k < 60; k++) { x.fillStyle = `rgba(255,240,220,${0.2 + rng() * 0.5})`; x.fillRect(rng() * w, rng() * h * 0.3, 1.5, 1.5); }
    const ridge = (base, amp, col, seed) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, h); for (let px = 0; px <= w + 10; px += 10) { const t = px / w; x.lineTo(px, base - amp * (0.5 + 0.5 * Math.sin(t * 6.1 + seed) * Math.sin(t * 2.3 + seed * 3) + 0.15 * Math.sin(t * 29 + seed))); } x.lineTo(w, h); x.closePath(); x.fill(); };
    ridge(h * 0.62, h * 0.22, '#4a2f3c', 1.1); ridge(h * 0.7, h * 0.16, '#2f1f2a', 3.7);
    const ground = x.createLinearGradient(0, h * 0.68, 0, h); ground.addColorStop(0, '#2a1d18'); ground.addColorStop(1, '#0d0806'); x.fillStyle = ground; x.fillRect(0, h * 0.7, w, h * 0.3);
    const D = k => Art.get('d:' + k);
    drawImg(x, D('town_dawn2') || D('town_dawn'), w * 0.5, h * 0.8, 300, 230);
    drawImg(x, D('town_grave2'), w * 0.14, h * 0.76, 170, 130); drawImg(x, D('town_iron2'), w * 0.86, h * 0.77, 170, 130);
    for (let k = 0; k < 16; k++) { const px = rng() * w, py = h * (0.82 + rng() * 0.2); drawImg(x, D(`tree_${U.pick(['grass', 'dead', 'dirt'])}${1 + Math.floor(rng() * 3)}`), px, py, 90 + rng() * 50, 100 + rng() * 60); }
    const fade = x.createLinearGradient(0, 0, 0, h); fade.addColorStop(0, 'rgba(11,8,6,0.15)'); fade.addColorStop(0.55, 'rgba(11,8,6,0.25)'); fade.addColorStop(1, 'rgba(11,8,6,1)'); x.fillStyle = fade; x.fillRect(0, 0, w, h);
    const url = c.toDataURL('image/jpeg', 0.82); c.width = c.height = 0;
    document.getElementById('menu').style.backgroundImage = `url(${url}), radial-gradient(ellipse at 50% 0%, #4a2a16 0%, #1a110b 55%, #0b0806 100%)`;
  },
  async exportSave(id, entry) {
    const json = await Store.loadSlot(id); if (!json) { UI.toast('That save could not be read.'); return; }
    const file = JSON.stringify({ emberfall: 1, label: entry && entry.label, day: entry && entry.day, json });
    const name = `emberfall-${(entry && entry.label || 'save').replace(/[^a-z0-9]+/gi, '-').toLowerCase().slice(0, 40)}-day${entry ? entry.day : ''}.json`;
    const blob = new Blob([file], { type: 'application/json' });
    try {
      const dl = window.claude && await window.claude.use('downloads');
      if (dl) { await dl.save({ filename: name, data: blob }); return; }
    } catch (e) { /* fall back to a plain download link */ }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  },
  importSave(done) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = async () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      try {
        const o = JSON.parse(await f.text()); if (!o || o.emberfall !== 1 || typeof o.json !== 'string') throw new Error('not an Emberfall save');
        const data = JSON.parse(o.json); data.gameId = 'g' + Date.now().toString(36) + 'i'; // a fresh slot, never overwriting
        if (!Game.load(data)) throw new Error('unreadable'); done && done(); await Game.save(true); UI.toast(`Imported: ${o.label || 'saved game'}.`, 3000);
      } catch (e) { UI.toast('That file is not an Emberfall save.', 3000); }
    };
    inp.click();
  },
  async settings() {
    const on = b => b ? 'On' : 'Off';
    const v = await UI.dialog({ title: '⚙️ Settings', body: '<p class="muted">Changes are remembered on this device.</p>', buttons: [
      { label: `🔊 Sound effects: ${on(Settings.sound)}`, value: 'sound' }, { label: `🎵 Music: ${on(Settings.music)}`, value: 'music' },
      { label: `👁️ Watch enemy moves: ${Settings.watchEnemy ? 'Shown' : 'Hidden'}`, value: 'watch' },
      { label: `⚡ Auto-resolve easy fights: ${on(Settings.autoEasy)}`, value: 'auto' },
      { label: `💡 Tips: ${on(Settings.tips)}${Settings.tips ? '' : ' (tap to show them again)'}`, value: 'tips' },
      { label: 'Done', value: 'x', primary: true }] });
    if (v === 'x' || v === undefined) return;
    if (v === 'sound') Sound.setSound(!Settings.sound);
    if (v === 'music') Sound.setMusic(!Settings.music);
    if (v === 'watch') Settings.set('watchEnemy', !Settings.watchEnemy);
    if (v === 'auto') { Settings.set('autoEasy', !Settings.autoEasy); if (Settings.autoEasy) UI.toast('Sure victories with almost no losses now resolve on their own.', 3200); }
    if (v === 'tips') { if (Settings.tips) Settings.set('tips', false); else Tips.reset(); }
    return this.settings();
  },
  async gameMenu() {
    if (Game.busy) return;
    const v = await UI.dialog({ title: 'Menu', body: '<p class="muted">The game saves automatically at the start of each day.</p>', buttons: [...(G && G.campaign ? [{ label: '🎯 Objectives', value: 'obj' }] : []), { label: '⚙️ Settings', value: 'settings' }, { label: 'Save now', value: 'save' }, { label: 'Save as new slot', value: 'saveas' }, ...(Diag.log.length || Store.lastError ? [{ label: '🩺 Problem log', value: 'diag' }] : []), { label: 'Main menu', value: 'menu' }, { label: 'Resume', value: 'x', primary: true }] });
    if (v === 'diag') { await UI.dialog({ title: 'Problem log', body: `<p class="muted">Account saving: ${Store.cloud ? (Store.failed ? 'failing' : 'working') : 'not connected'}${Store.lastError ? ' · last error ' + U.esc(Store.lastError) : ''}</p><pre class="diaglog">${U.esc(Diag.log.slice(-8).map(d => new Date(d.t).toLocaleTimeString() + ' ' + d.line + (d.stack ? '\n  ' + d.stack.split('\n').slice(1, 3).join('\n  ') : '')).join('\n') || 'No display errors.')}</pre>`, buttons: [{ label: 'Close', value: 1, primary: true }] }); return this.gameMenu(); }
    if (v === 'settings') { await Menu.settings(); return this.gameMenu(); }
    if (v === 'watch') { Settings.set('watchEnemy', !Settings.watchEnemy); UI.toast(Settings.watchEnemy ? 'You will watch enemy heroes move through land you have explored.' : 'Enemy turns will play out instantly.', 3000); return this.gameMenu(); }
    if (v === 'obj') return Campaign.showObjectives();
    if (v === 'save') Game.save(true);
    if (v === 'saveas') { G.gameId = 'g' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36); Game.save(true); UI.toast('Saved as a new slot. You are now playing in the new slot.', 3000); }
    if (v === 'menu') { Game.save(); clearTimeout(Store.timer); await Store.flush(); Store.found = undefined; Store.all = null; Menu.show(); }
  },
};

async function boot(data) {
  const m = document.getElementById('menu'); m.hidden = false; m.innerHTML = '<div class="loading">Gathering the armies… <span id="ldp">0%</span></div>';
  await Art.load(p => { const el = document.getElementById('ldp'); if (el) el.textContent = Math.round(p * 100) + '%'; });
  MapView.init(document.getElementById('map'));
  try { Menu.backdrop(); } catch (e) { Diag.report('menu art', e, true); }
  document.getElementById('endday').onclick = () => Game.endDay();
  document.getElementById('menubtn').onclick = () => Menu.gameMenu();
  document.getElementById('gobtn').onclick = () => Game.go();
  document.getElementById('routebtn').onclick = () => Game.continueRoutes();
  document.getElementById('mapbtn').onclick = () => Overview.open();
  document.getElementById('objbar').onclick = () => { if (G && G.campaign && !Game.busy) Campaign.showObjectives(); };
  document.getElementById('centerbtn').onclick = () => { if (Game.sel) MapView.centerOn(Game.sel.x, Game.sel.y, true); };
  // save when the player leaves the app (switching apps, locking the phone, closing the tab)
  document.addEventListener('visibilitychange', () => { if (document.hidden && G && !G.over && document.getElementById('menu').hidden) { Game.save(); clearTimeout(Store.timer); Store.flush(); } });
  Store.init();
  if (data && data.save) { if (Game.load(data.save)) return; }
  Menu.show();
}
window.claude?.hot?.snapshot?.(() => (G && !G.over ? { save: JSON.parse(JSON.stringify(G, (k, v) => k === 'anim' ? undefined : v)) } : {}));
window.addEventListener('DOMContentLoaded', () => { window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {}); });
