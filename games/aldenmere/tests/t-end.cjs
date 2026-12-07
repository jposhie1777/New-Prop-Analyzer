const { chromium } = require('playwright');
const url = process.argv[2] || 'http://localhost:8766/aldenmere/', tag = url.includes('3d') ? '3d' : '2d', cls = process.argv[3] || 'warrior';
(async () => { const b = await chromium.launch(tag === '3d' ? { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } : {}); const errs = [];
  const p = await b.newPage({ viewport: { width: 390, height: 760 } }); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto(url); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.click('#t-new'); await p.waitForTimeout(2500);
  const ev = (f, a) => p.evaluate(f, a).then(r => { if (r !== undefined) console.log(r); });
  // a level 50 hero of the class under test
  await ev(c => { const pl = Sim.player(); if (pl.cls !== c) { const np = Sim.newPlayer(pl.name, c); } const q = Sim.player(); q.level = 50; q.gold = 999999; Sim.recalc(q); q.hp = q.hpMax;
    const learnt = Object.keys(ABILITIES).filter(k => ABILITIES[k].cls === c && ABILITIES[k].train !== undefined && ABILITIES[k].lvl <= 50); for (const k of learnt) Sim.learn(k);
    return `class ${c} lvl ${q.level} known ${q.known.length} hp ${q.hpMax} ap ${Math.round(q.ap)} sp ${Math.round(q.sp)} new skills ${['mightyblow', 'avatar', 'blackarrow', 'deadeye', 'arcaneblast', 'timewarp', 'holylight', 'ascension'].filter(k => q.known.includes(k)).join(',')}`; }, cls);
  // talents: fill the main tree to the capstone, check the tier-8 ability and the 20-point signature skill
  await ev(() => { const q = Sim.player(), T = treesOf(q), tk = Object.keys(T)[0]; let n = 0; for (let tier = 1; tier <= TALENT_TIERS; tier++) for (const t of T[tk].talents.filter(t => t.tier === tier)) while (Sim.canLearnTalent(q, tk, t)) { Sim.learnTalentRaw(tk, t.id); n++; }
    Sim.recalc(q); const abil = T[tk].talents.find(t => t.ability && t.tier === 8), sig = SIGNATURE_20[tk];
    return `talents ${tk}: spent ${Sim.spentIn(q, tk)} of ${Sim.talentPoints(q)}; capstone ${T[tk].talents.filter(t => t.tier === 11).map(t => t.id + ':' + Sim.tal(q, t.id))}; tier-8 ability ${abil && abil.ability} known ${abil && Sim.knows(q, abil.ability)}; signature ${sig} known ${Sim.knows(q, sig)}; dr ${q.dr}`; });
  // each new zone: build, walk the town, NPCs, portals and nodes
  for (const z of ['frostspire', 'mirewood', 'dreadlands']) {
    await ev(z => { Sim.travel(z); const s = Sim.s, q = Sim.player(), Z = ZONES[z]; const walk = (x, y) => Zone.walk(s.zone, x, y);
      const npcs = s.ents.filter(e => e.kind === 'npc'), stuck = npcs.filter(e => !walk(e.x, e.y + 0.6) && !walk(e.x + 0.6, e.y) && !walk(e.x - 0.6, e.y)).map(e => e.key);
      const portals = s.ents.filter(e => e.kind === 'portal').map(e => e.dest + (Sim.findPath(q.x, q.y, e.x, e.y + 1.5, 60000) ? ':ok' : ':NOPATH'));
      const nodes = s.ents.filter(e => e.kind === 'node'); const mobs = s.ents.filter(e => e.kind === 'mob'); const wet = mobs.filter(m => !walk(m.x, m.y)).length;
      const areas = Object.keys(AREAS).filter(k => AREAS[k].zone === z && !AREAS[k].safe).map(k => k + (Sim.findPath(q.x, q.y, ...Sim.spotIn(k, 0.5), 60000) ? '' : ':NOPATH')).join(' ');
      return `${Z.name}: spawn walkable ${walk(q.x, q.y)}, npcs ${npcs.length} stuck [${stuck}], portals ${portals.join(' ')}, nodes ${nodes.map(n => n.gather[0]).join('')}, mobs ${mobs.length} (in water ${wet}), areas ${areas}`; }, z);
    await p.waitForTimeout(tag === '3d' ? 5000 : 800); await p.screenshot({ path: `e-${z}-${tag}.png` });
  }
  // professions: learn, gather, skin, craft every kind, socket, enchant
  await ev(() => { const q = Sim.player(); q.x = ZONES.dreadlands.spawn[0]; q.y = ZONES.dreadlands.spawn[1]; for (const k of Object.keys(PROFS)) for (let r = 0; r < 5; r++) Sim.learnProf(q, k);
    const ranks = Object.keys(PROFS).map(k => k + ':' + Sim.profOf(q, k).rank).join(' '); for (const k in q.prof) q.prof[k].skill = 300;
    const node = Sim.s.ents.find(e => e.kind === 'node' && e.gather === 'mining'); q.x = node.x + 1; q.y = node.y; Sim.interact(node); const cast = q.casting && q.casting.name; Sim.finishGather(q, { id: node.id });
    const fish = Sim.s.ents.find(e => e.kind === 'node' && e.gather === 'fishing'); if (fish) Sim.finishGather(q, { id: fish.id });
    const herb = Sim.s.ents.find(e => e.kind === 'node' && e.gather === 'herbalism'); Sim.finishGather(q, { id: herb.id });
    const hound = Sim.spawnMob('plaguehound', 44, q.x + 2, q.y); hound.hp = 0; Sim.die(hound, q);
    return `ranks ${ranks}\ngather cast "${cast}" mats ${JSON.stringify(q.mats)}`; });
  await ev(() => { const q = Sim.player(); q.combatT = 0; q.mats = {}; for (const k in MATS) q.mats[k] = 60; q.bags = q.bags.map(() => null); const out = []; const fails = [];
    for (const R of Object.values(RECIPES)) { const ok = R.kind === 'ench' ? Sim.craftRecipe(q, R.id, { item: Object.values(q.gear).find(it => it && ENCHANTS[R.ench].slots.includes(it.slot)) }) : R.kind === 'socket' ? true : Sim.craftRecipe(q, R.id, { slot: 'chest', role: 'dps' });
      if (!ok && R.kind !== 'ench') fails.push(R.id); if ([0, 1, 2].some(b => q.bags.slice(b * BAG_N, (b + 1) * BAG_N).filter(Boolean).length > BAG_N - 2)) q.bags = q.bags.map(() => null); }
    const drill = Object.values(RECIPES).find(R => R.kind === 'socket' && R.t === 5); q.gear.chest.ilvl = 40; delete q.gear.chest.drilled; const okd = Sim.craftRecipe(q, drill.id, { item: q.gear.chest });
    const before = JSON.stringify(Sim.itemStats(q.gear.chest)); const gk = Object.keys(q.cut)[0]; const oks = Sim.socketGem(q, q.gear.chest, 0, gk); Sim.recalc(q);
    out.push(`recipes ${Object.keys(RECIPES).length} failed [${fails}]; drill ${okd}, socket ${oks} ${gk}: chest ${before} -> ${JSON.stringify(Sim.itemStats(q.gear.chest))}; cut gems ${Object.keys(q.cut).length} kinds`);
    out.push('tooltip ' + UI.itemTip(q.gear.chest).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 300)); return out.join('\n'); });
  // consumables: elixirs, flasks, food, potions
  await ev(() => { const q = Sim.player(); q.bags = q.bags.map(() => null); const s0 = q.stats.sta, a0 = Math.round(q.ap), sp0 = Math.round(q.sp);
    for (const c of ['el_fortitude5', 'el_might5', 'el_defense5', 'flask_titan', 'stone5', 'food5', 'potion5', 'mana5']) Sim.addItem(q, { cons: c, n: 2 });
    const use = c => Sim.useItem(q, q.bags.findIndex(b => b && b.cons === c)); use('el_fortitude5'); use('el_might5'); const s1 = q.stats.sta; use('el_defense5'); const guard1 = q.buffs.map(b => b.k).join(',');
    use('flask_titan'); const fl = q.buffs.map(b => b.k).join(','); use('stone5'); q.combatT = 0; Sim.use('bread'); const fed = q.buffs.map(b => b.k).join(','); q.hp = 10; q.potionCd = 0; Sim.use('potion'); const hp = q.hp;
    const a1 = Math.round(q.ap), sp1 = Math.round(q.sp); q.hp = 0; Sim.die(q, null); Sim.release(); return `sta ${s0} -> ${s1} (elixir); after defense: ${guard1}; after flask: ${fl}; whetstone+food: ${fed}; ap ${a0} -> ${a1} sp ${sp0} -> ${sp1}; potion5 healed to ${hp}/${q.hpMax}; after death kept: ${q.buffs.map(b => b.k)}`; });
  // Mythic+: enter +7 with a group; affixes, scaling; clear; loot
  await ev(() => { const q = Sim.player(); q.dead = false; Sim.travel('obsidian', { party: true, role: 'dps', diff: 2, key: 7 }); const s = Sim.s, trash = s.ents.find(e => e.kind === 'mob' && !e.boss), boss = s.ents.find(e => e.boss);
    const r = `obsidian +${s.key} affixes ${Sim.affixes()} party ${s.ents.filter(e => e.kind === 'ally').length} trash ${trash.type} lv${trash.level} hp${trash.hpMax} raging ${trash.raging} | boss ${boss.type} lv${boss.level} hp${boss.hpMax}`;
    const fin = s.ents.filter(e => e.boss).pop(); fin.hp = 0; Sim.die(fin, q); const L = fin.loot ? fin.loot.items : []; return r + `\nfinal boss down: best key ${JSON.stringify(q.mythic)}; loot ${L.filter(b => b && b.slot).map(b => b.name + ' i' + b.ilvl + ' r' + b.rarity + (b.sockets ? ' s' + b.sockets : '')).join(' | ')}`; });
  await ev(() => { const s = Sim.s, q = Sim.player(), boss = s.ents.find(e => e.boss && e.hp > 0); q.x = boss.x - 2; q.y = boss.y; const out = [];
    for (const k of ['nova', 'meteor', 'void', 'slam', 'summon']) { boss.mech = [k]; boss.mechT = 0; boss.mechI = -1; boss.state = 'chase'; boss.target = q.id; Sim.bossTick(boss, MOBS[boss.type], q, 0.1); out.push(k + ':' + s.teles.length); }
    for (let i = 0; i < 40; i++) Sim.update(0.1); s.volT = 0; q.combatT = 5; const before = s.teles.length; Sim.update(0.1); return 'mechs ' + out.join(' ') + ` | volcanic tele ${s.teles.length > 0 || before > 0}`; });
  await p.evaluate(() => UI.endgame()); await p.waitForTimeout(300); await p.screenshot({ path: `e-endgame-${tag}.png` });
  // the raid: ten players, six bosses
  await ev(() => { const q = Sim.player(); Sim.leaveDungeon(); Sim.travel('eclipse', { party: true, role: 'tank', diff: 0 }); const s = Sim.s, al = s.ents.filter(e => e.kind === 'ally'), bosses = s.ents.filter(e => e.boss);
    const path = Sim.findPath(q.x, q.y, bosses[bosses.length - 1].x, bosses[bosses.length - 1].y + 2, 200000);
    const fin = bosses[bosses.length - 1]; fin.hp = 0; Sim.die(fin, q);
    return `raid: allies ${al.length} (${al.map(a => a.role[0]).join('')}), bosses ${bosses.map(b => b.type + ':' + b.hpMax).join(' ')}, path to last boss ${!!path}, clears ${JSON.stringify(q.clears)}`; });
  await p.waitForTimeout(tag === '3d' ? 5000 : 800); await p.screenshot({ path: `e-raid-${tag}.png` });
  await ev(() => { UI.close(); UI.profs('all'); }); await p.waitForTimeout(200); await p.screenshot({ path: `e-prof-${tag}.png` });
  await ev(() => { UI.close(); UI.profs('alchemy'); }); await p.waitForTimeout(200); await p.screenshot({ path: `e-alch-${tag}.png` });
  await ev(() => { UI.close(); UI.profs('sockets'); }); await p.waitForTimeout(200); await p.screenshot({ path: `e-sock-${tag}.png` });
  await ev(() => { UI.close(); UI.talents(); }); await p.waitForTimeout(200); await p.screenshot({ path: `e-tal-${tag}.png`, fullPage: false });
  // save and load in a keystone
  await ev(() => { UI.close(); Sim.leaveDungeon(); Sim.travel('lichvault', { party: true, role: 'dps', diff: 2, key: 3 }); Main.save(); const j = Sim.save(); Sim.load(j); return `reload: zone ${Sim.s.zoneId} key ${Sim.s.key} party ${Sim.s.ents.filter(e => e.kind === 'ally').length} prof ${Object.keys(Sim.player().prof).length}`; });
  console.log('errors', JSON.stringify(errs)); await b.close();
})();
