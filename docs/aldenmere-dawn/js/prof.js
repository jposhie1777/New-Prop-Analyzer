'use strict';
// ===== Shards of Aldenmere: professions (gathering and crafting), gems and enchants, and the level 50 endgame screens (Mythic+ and the raid). =====
// Loaded after ui.js: it adds to the Sim and UI objects.

// ---------- recipes ----------
const RECIPES = {};
const R_ = (id, o) => { RECIPES[id] = { id, ...o }; };
for (let t = 1; t <= 5; t++) {
  const b = TIER_REQ(t), T = TIER_NAME[t - 1], o = k => k + t;
  R_('arm' + t, { prof: 'armorcraft', t, req: b, kind: 'gear', slots: 'armor', rarity: 3, ilvl: 10 * t, name: `${T} armour`, cost: { [o('ore')]: 6, [o('hide')]: 3, gold: 15 * t * t } });
  R_('armE' + t, { prof: 'armorcraft', t, req: b + 40, kind: 'gear', slots: 'armor', rarity: 4, ilvl: 10 * t + 4, name: `${T} masterwork armour`, cost: { [o('ore')]: 10, [o('hide')]: 6, [o('gem')]: 1, shard: t >= 3 ? 2 : 1, gold: 50 * t * t } });
  R_('wep' + t, { prof: 'weaponcraft', t, req: b, kind: 'gear', slots: 'weapon', rarity: 3, ilvl: 10 * t, name: `${T} weapon or off-hand`, cost: { [o('ore')]: 8, [o('hide')]: 1, gold: 15 * t * t } });
  R_('wepE' + t, { prof: 'weaponcraft', t, req: b + 40, kind: 'gear', slots: 'weapon', rarity: 4, ilvl: 10 * t + 4, name: `${T} masterwork weapon or off-hand`, cost: { [o('ore')]: 14, [o('hide')]: 2, [o('gem')]: 1, shard: t >= 3 ? 2 : 1, gold: 50 * t * t } });
  R_('stone' + t, { prof: 'weaponcraft', t, req: b + 15, kind: 'cons', item: 'stone' + t, n: 3, name: `3 ${CONSUMABLES['stone' + t].name}s`, cost: { [o('ore')]: 2 } });
  R_('pot' + t, { prof: 'alchemy', t, req: b, kind: 'cons', item: t === 1 ? 'potion' : 'potion' + t, n: 3, name: `3 ${CONSUMABLES[t === 1 ? 'potion' : 'potion' + t].name}s`, cost: { [o('herb')]: 2 } });
  R_('mana' + t, { prof: 'alchemy', t, req: b + 10, kind: 'cons', item: 'mana' + t, n: 3, name: `3 ${CONSUMABLES['mana' + t].name}s`, cost: { [o('herb')]: 2 } });
  Object.keys(ELIXIRS).forEach((k, j) => R_(`el_${k}${t}`, { prof: 'alchemy', t, req: b + 20 + j * 4, kind: 'cons', item: `el_${k}${t}`, n: 2, name: `2 ${CONSUMABLES[`el_${k}${t}`].name}s`, cost: { [o('herb')]: 3, gold: 5 * t } }));
  Object.keys(ENCHANTS).forEach((k, j) => R_(`en_${k}${t}`, { prof: 'enchanting', t, req: b + [0, 25, 30, 5, 15, 35][j], kind: 'ench', ench: k, name: `Enchant: ${T} ${ENCHANTS[k].name}`, cost: { dust: 1 + t, shard: t >= 3 ? t - 2 : 0, gold: 8 * t * t } }));
  Object.keys(GEM_CUTS).forEach(c => R_(`gem_${c}${t}`, { prof: 'gemcraft', t, req: b, kind: 'cut', cut: c, name: `${GEM_CUTS[c].name} ${GEM[t - 1]}`, cost: { [o('gem')]: 1 } }));
  R_('drill' + t, { prof: 'gemcraft', t, req: b + 30, kind: 'socket', maxIlvl: 10 * t + 20, name: `${T} socket drill`, cost: { [o('ore')]: 4, [o('gem')]: 1, gold: 25 * t * t } });
  R_('cookf' + t, { prof: 'cooking', t, req: b, kind: 'cons', item: 'food' + t, n: 2, name: `2 ${CONSUMABLES['food' + t].name}`, cost: { [o('fish')]: 2 } });
  R_('cookm' + t, { prof: 'cooking', t, req: b + 5, kind: 'cons', item: 'food' + t, n: 2, name: `2 ${CONSUMABLES['food' + t].name} (from meat)`, cost: { [o('meat')]: 2 } });
}
R_('flask_titan', { prof: 'alchemy', t: 5, req: 270, kind: 'cons', item: 'flask_titan', n: 1, name: 'Flask of the Titans', cost: { herb5: 6, gem5: 1, gold: 200 } });
R_('flask_power', { prof: 'alchemy', t: 5, req: 285, kind: 'cons', item: 'flask_power', n: 1, name: 'Flask of Supreme Power', cost: { herb5: 6, gem5: 1, gold: 200 } });
const GATHER = { mining: { icon: '⛏️', verb: 'Mining', node: t => `${ORE[t - 1]} Vein`, time: 2 }, herbalism: { icon: '🌿', verb: 'Gathering', node: t => HERB[t - 1], time: 2 }, fishing: { icon: '🎣', verb: 'Fishing', node: t => `${FISH[t - 1]} School`, time: 3 } };
const gemName = (c, t) => `${GEM_CUTS[c].name} ${GEM[t - 1]}`;
const tierOfLevel = l => Math.max(1, Math.min(5, Math.ceil(l / 10)));

// ---------- the simulation side ----------
Object.assign(Sim, {
  profOf(p, k) { p.prof = p.prof || {}; return p.prof[k] || { rank: -1, skill: 0 }; },
  profCap(p, k) { const P = this.profOf(p, k); return P.rank >= 0 ? PROF_RANKS[P.rank].cap : 0; },
  // the chance a craft or gather raises your skill: orange always, yellow half the time, green rarely, grey never
  skillChance(p, k, req) { const s = this.profOf(p, k).skill; return s < req + 25 ? 1 : s < req + 50 ? 0.5 : s < req + 75 ? 0.2 : 0; },
  skillColor(p, k, req) { const s = this.profOf(p, k).skill; return s < req ? '#ff4a3a' : s < req + 25 ? '#ff8c2a' : s < req + 50 ? '#ffe14a' : s < req + 75 ? '#42d442' : '#a0a0a0'; },
  skillUp(p, k, req) { const P = this.profOf(p, k); if (P.rank < 0 || P.skill >= this.profCap(p, k)) return; if (Math.random() < this.skillChance(p, k, req)) { P.skill++; p.prof[k] = P; this.msg(`Your skill in ${PROFS[k].name} has increased to ${P.skill}.`, 'good'); if (P.skill === this.profCap(p, k) && P.rank < PROF_RANKS.length - 1) this.msg(`${PROFS[k].name} has reached its cap. Learn ${PROF_RANKS[P.rank + 1].name} rank from a trainer (level ${PROF_RANKS[P.rank + 1].lvl}).`, 'info'); } },
  learnProf(p, k) { const P = this.profOf(p, k), R = PROF_RANKS[P.rank + 1]; if (!R) return false;
    if (!this.inTown(p)) { this.msg('Professions are taught in towns. Visit any trainer.', 'bad'); return false; }
    if (p.level < R.lvl) { this.msg(`${R.name} ${PROFS[k].name} needs level ${R.lvl}.`, 'bad'); return false; } if (p.gold < R.cost) { this.msg('Not enough gold.', 'bad'); return false; }
    p.gold -= R.cost; p.prof[k] = { rank: P.rank + 1, skill: Math.max(1, P.skill) }; this.msg(`You learn ${R.name} ${PROFS[k].name} (skill cap ${R.cap}).`, 'quest'); this.emit({ t: 'sfx', k: 'level' }); return true; },
  // gathering: tap a node, channel for a moment, get materials
  gather(e) { const p = this.player(), k = e.gather, P = this.profOf(p, k), req = TIER_REQ(e.t);
    if (e.ready > this.s.t) return; if (P.rank < 0) { this.msg(`You need ${PROFS[k].name} to gather this. Learn it from any town trainer (⚒️ in the menu).`, 'bad'); return; }
    if (P.skill < req) { this.msg(`${e.name} needs ${PROFS[k].name} skill ${req} (you have ${P.skill}).`, 'bad'); return; }
    if (p.combatT > 0) { this.msg('You cannot do that in combat.', 'bad'); return; } if (this.buff(p, 'mounted')) this.dismount(p);
    const tm = GATHER[k].time; p.casting = { k: 'gather', id: e.id, left: tm, total: tm, name: `${GATHER[k].verb}: ${e.name}` }; p.auto = false; p.moving = false; },
  finishGather(p, c) { const e = this.ent(c.id); if (!e || e.ready > this.s.t) return; const t = e.t, got = {};
    if (e.gather === 'mining') { got['ore' + t] = 1 + Math.floor(Math.random() * 3); if (Math.random() < 0.12) got['gem' + t] = 1; }
    if (e.gather === 'herbalism') got['herb' + t] = 1 + Math.floor(Math.random() * 3);
    if (e.gather === 'fishing') { got['fish' + t] = 1 + Math.floor(Math.random() * 2); if (Math.random() < 0.05) got['gem' + t] = 1; }
    const txt = this.giveMats(p, got, e.x, e.y); this.msg(`You gather: ${Object.keys(got).map(k => `${got[k]} ${MATS[k].name}`).join(', ')}.`, 'loot'); this.skillUp(p, e.gather, TIER_REQ(t));
    e.ready = this.s.t + (e.gather === 'fishing' ? 45 : 90); this.emit({ t: 'sfx', k: 'loot' }); return txt; },
  // place ore veins, herbs and fishing pools around a zone
  placeNodes(zid) { const t0 = PROF_ZONE_TIER[zid]; if (!t0) return; const z = this.s.zone, rnd01 = rngSeed(zid.length * 131 + 7), safe = (x, y) => !!(AREAS[Zone.areaAt(x, y, zid)] || {}).safe;
    const near = (x, y, r, test) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const xi = Math.floor(x) + dx, yi = Math.floor(y) + dy; if (xi >= 0 && yi >= 0 && xi < z.W && yi < z.H && test(z.obs[yi * z.W + xi])) return true; } return false; };
    const busy = (x, y) => this.s.ents.some(e => (e.kind === 'node' || e.kind === 'npc' || e.kind === 'portal' || e.kind === 'waystone') && Math.hypot(e.x - x, e.y - y) < 4);
    const put = (k, n, want) => { let placed = 0; for (let tries = 0; tries < n * 120 && placed < n; tries++) { const x = 6 + rnd01() * (z.W - 12), y = 6 + rnd01() * (z.H - 12);
        if (!Zone.walk(z, x, y) || safe(x, y) || busy(x, y)) continue; if (tries < n * 90 && !want(x, y)) continue;
        const t = t0 > 1 && rnd01() < 0.25 ? t0 - 1 : t0; this.s.ents.push({ id: NEXT_ID++, kind: 'node', gather: k, t, icon: GATHER[k].icon, name: GATHER[k].node(t), x: Math.floor(x) + 0.5, y: Math.floor(y) + 0.5, ready: 0 }); placed++; } };
    put('mining', 14, (x, y) => near(x, y, 2, o => o === OB.ROCK || o === OB.MOUNTAIN)); put('herbalism', 16, (x, y) => near(x, y, 2, o => o === OB.TREE)); put('fishing', 7, (x, y) => near(x, y, 1, o => o === OB.WATER)); },
  // crafting
  recipeOk(p, R) { return this.profOf(p, R.prof).skill >= R.req && this.profCap(p, R.prof) >= R.req; },
  craftRecipe(p, id, opt = {}) { const R = RECIPES[id]; if (!R) return false;
    if (!this.recipeOk(p, R)) { this.msg(`Needs ${PROFS[R.prof].name} ${R.req}.`, 'bad'); return false; } if (p.combatT > 0) { this.msg('You cannot craft in combat.', 'bad'); return false; }
    if ((R.kind === 'gear' || R.kind === 'cons') && !this.hasRoom(p, R.kind === 'cons' ? { cons: R.item } : { slot: 'x', rarity: 2 }) && !(R.kind === 'cons' && p.bags.some(b => b && b.cons === R.item))) { this.msg('Your bags are full.', 'bad'); return false; }
    let it = opt.item; if (R.kind === 'ench') { if (!it || !it.slot || !ENCHANTS[R.ench].slots.includes(it.slot)) return false; }
    if (R.kind === 'socket') { if (!it || !it.slot || it.drilled || it.slot === 'shield' || (it.ilvl || 1) > R.maxIlvl) { this.msg('That item cannot take a drilled socket.', 'bad'); return false; } }
    if (!this.pay(p, R.cost)) return false;
    if (R.kind === 'gear') { const SL = CLASS_SLOTS[p.cls], ok = R.slots === 'armor' ? SL.filter(s => s !== 'weapon' && s !== 'shield') : SL.filter(s => s === 'weapon' || s === 'shield'); const slot = ok.includes(opt.slot) ? opt.slot : ok[0];
      const role = CLASSES[p.cls].roles.includes(opt.role) ? opt.role : this.specRole(p); it = this.makeItem(slot, R.ilvl, R.rarity, role); it.from = 'Crafted'; if (slot !== 'shield') it.sockets = R.rarity >= 4 ? (R.t >= 4 ? 2 : 1) : R.t >= 3 ? 1 : 0; if (!it.sockets) delete it.sockets; this.addItem(p, it); this.msg(`You craft: ${it.name}`, 'loot' + it.rarity); }
    if (R.kind === 'cons') { this.addItem(p, { cons: R.item, n: R.n }); this.msg(`You make ${R.name}.`, 'good'); }
    if (R.kind === 'ench') { it.ench = { k: R.ench, t: R.t }; this.recalc(p); this.msg(`${it.name} is enchanted: +${ENCHANTS[R.ench].vals[R.t - 1]} ${STAT_NAME[ENCHANTS[R.ench].stat] || 'main stat'}.`, 'good'); }
    if (R.kind === 'cut') { p.cut = p.cut || {}; p.cut[R.cut + R.t] = (p.cut[R.cut + R.t] || 0) + 1; this.msg(`You cut a ${R.name}.`, 'good'); }
    if (R.kind === 'socket') { it.sockets = (it.sockets || 0) + 1; it.drilled = true; this.msg(`You drill a socket into ${it.name}.`, 'good'); }
    this.skillUp(p, R.prof, R.req); this.emit({ t: 'sfx', k: R.kind === 'gear' ? 'level' : 'equip' }); return true; },
  socketGem(p, it, i, key) { p.cut = p.cut || {}; if (!it || !(it.sockets > i) || !(p.cut[key] > 0)) return false; const cut = key.replace(/\d+$/, ''), t = +key.match(/\d+$/)[0];
    it.gems = it.gems || []; it.gems[i] = { cut, t }; p.cut[key]--; if (!p.cut[key]) delete p.cut[key]; this.recalc(p); this.emit({ t: 'sfx', k: 'equip' }); this.msg(`${gemName(cut, t)} set into ${it.name}.`, 'good'); return true; },
});
// heroes never fall behind: every profession is known at the rank your level allows, with skill at least 6 per level
Sim.profCatchUp = function (p, quiet) { p.prof = p.prof || {}; const want = Math.min(300, p.level * 6); let up = 0;
  for (const k in PROFS) { const P = this.profOf(p, k); let r = P.rank; while (r + 1 < PROF_RANKS.length && PROF_RANKS[r + 1].lvl <= p.level) r++;
    const sk = Math.max(P.skill, Math.min(PROF_RANKS[r].cap, want)); if (r !== P.rank || sk !== P.skill) { p.prof[k] = { rank: r, skill: sk }; up++; } }
  if (up && !quiet) this.msg(`⚒️ Your professions keep pace with you: all ${Object.keys(PROFS).length} are now skill ${want} or better.`, 'good'); };
{ const ld = Sim.load; Sim.load = function (...a) { const r = ld.apply(this, a); const p = this.player(); if (p) this.profCatchUp(p); return r; }; }
// hook the new systems into the existing flow
{ const nw = Sim.newWorld; Sim.newWorld = function (zid = 'thornvale', opts = {}) { const s = nw.call(this, zid, opts); if (!ZONES[zid].dungeon) this.placeNodes(zid); return s; }; }
{ const tn = Sim.takeNode; Sim.takeNode = function (e) { if (e.gather) return this.gather(e); return tn.call(this, e); }; }
// beasts: anyone may carve some meat; skinners also take leather
{ const die = Sim.die; Sim.die = function (e, killer) { die.call(this, e, killer); const p = this.player();
  if (!p || e.kind !== 'mob' || e.temp || !(killer === p || (killer && killer.kind === 'ally'))) return; const fam = MOBS[e.type].loot; if (fam !== 'beast' && fam !== 'dragon') return;
  const t = tierOfLevel(e.level), got = {}; if (Math.random() < 0.4) got['meat' + t] = 1; const P = this.profOf(p, 'skinning');
  if (P.rank >= 0 && P.skill >= TIER_REQ(t)) { got['hide' + t] = 1 + (Math.random() < 0.4 ? 1 : 0) + (e.elite ? 1 : 0); this.skillUp(p, 'skinning', TIER_REQ(t)); }
  if (Object.keys(got).length) this.giveMats(p, got, e.x, e.y + 0.6); }; }

// ---------- the interface ----------
Object.assign(UI, {
  socketLines(it) { let h = ''; for (let i = 0; i < (it.sockets || 0); i++) { const g = (it.gems || [])[i]; h += g ? `<span style="color:${GEM_CUTS[g.cut].col}">◆ +${GEM_CUTS[g.cut].vals[g.t - 1]} ${g.cut === 'bold' ? 'main stat' : STAT_NAME[GEM_CUTS[g.cut].stat]} <small class="muted">${gemName(g.cut, g.t)}</small></span>` : '<span class="muted">◇ Empty socket</span>'; }
    if (it.ench) { const E = ENCHANTS[it.ench.k]; h += `<span style="color:#7fe8ff">✨ +${E.vals[it.ench.t - 1]} ${E.stat === 'main' ? 'main stat' : STAT_NAME[E.stat]} <small class="muted">${TIER_NAME[it.ench.t - 1]} ${E.name}</small></span>`; } return h; },
  profMats(p) { const m = p.mats || {}, have = Object.keys(MATS).filter(k => MATS[k].prof && m[k] > 0); const cut = Object.entries(p.cut || {});
    return `<div class="mats">${this.matsLine(p)}</div>${have.length ? `<div class="mats">${have.map(k => `<span title="${MATS[k].name}">${MATS[k].icon} <small>${esc(MATS[k].name)}</small> <b>${m[k]}</b></span>`).join('')}</div>` : ''}${cut.length ? `<div class="mats">${cut.map(([k, n]) => { const c = k.replace(/\d+$/, ''), t = +k.match(/\d+$/)[0]; return `<span style="color:${GEM_CUTS[c].col}">◆ <small>${gemName(c, t)}</small> <b>${n}</b></span>`; }).join('')}</div>` : ''}`; },
  profs(tab) {
    const p = Sim.player(); this.panelOpen = 'prof'; this.profTab = tab || this.profTab || 'all'; const town = Sim.inTown(p); let body = '';
    const crafts = ['armorcraft', 'weaponcraft', 'enchanting', 'alchemy', 'gemcraft', 'cooking'];
    const bar = (k) => { const P = Sim.profOf(p, k), cap = Sim.profCap(p, k); return `<span class="pbar"><i style="width:${cap ? P.skill / 300 * 100 : 0}%"></i><i class="cap" style="left:${cap / 300 * 100}%"></i></span><small>${P.rank >= 0 ? `${PROF_RANKS[P.rank].name} · ${P.skill} / ${cap}` : 'Not learned'}</small>`; };
    if (this.profTab === 'all') body = `<p class="muted">Gather materials in the wild (⛏️ ore veins, 🌿 herbs, 🎣 fishing pools; 🔪 skinning happens when you kill beasts), then craft gear, enchants, potions, gems and food. Every zone has stronger materials: skill 0–60 Thornvale, 60–120 Emberreach, 120–180 Frostspire, 180–240 Mirewood, 240–300 the Dreadlands. Learn ranks from any town trainer.${town ? '' : ' <b>You are not in a town right now.</b>'}</p>` +
      Object.keys(PROFS).map(k => { const P = Sim.profOf(p, k), R = PROF_RANKS[P.rank + 1], ok = R && town && p.level >= R.lvl && p.gold >= R.cost;
        return `<div class="frow prof"><span class="fic">${PROFS[k].icon}</span><span class="fnm"><b>${PROFS[k].name}</b>${bar(k)}<small class="muted">${esc(PROFS[k].desc)}</small></span>${R ? `<button class="btn sm${ok ? ' primary' : ''}" data-learn="${k}" ${ok ? '' : 'disabled'}>${P.rank < 0 ? 'Learn' : R.name}<small>${R.cost}🪙${p.level < R.lvl ? ` · lv ${R.lvl}` : ''}</small></button>` : '<small class="muted">Master</small>'}</div>`; }).join('');
    else if (this.profTab === 'sockets') { const gear = SLOTS.map(s => p.gear[s]).filter(it => it && it.sockets); const cut = Object.keys(p.cut || {});
      body = `<p class="muted">Set cut gems into socketed gear. Anyone can set gems; Gemcrafting cuts them (and can drill one extra socket). Setting a new gem destroys the old one.</p>` + (gear.length ? gear.map(it => `<div class="frow"><span class="fic" style="border-color:${this.itemColor(it)}">${SLOT_ICON[it.slot]}</span><span class="fnm"><b style="color:${this.itemColor(it)}">${esc(it.name)}</b>${Array.from({ length: it.sockets }, (_, i) => { const g = (it.gems || [])[i];
        return `<span class="sock">${g ? `<b style="color:${GEM_CUTS[g.cut].col}">◆ ${gemName(g.cut, g.t)}</b>` : '<span class="muted">◇ Empty</span>'} ${cut.length ? `<select data-gs="${it.id}:${i}"><option value="">Set a gem…</option>${cut.map(k => { const c = k.replace(/\d+$/, ''), t = +k.match(/\d+$/)[0]; return `<option value="${k}">${gemName(c, t)} (+${GEM_CUTS[c].vals[t - 1]} ${c === 'bold' ? 'main' : STAT_NAME[GEM_CUTS[c].stat]}) ×${p.cut[k]}</option>`; }).join('')}</select>` : ''}</span>`; }).join('')}</span></div>`).join('') : '<p class="muted">None of your equipped gear has sockets. Crafted rare and masterwork gear, Mythic+ and raid loot often do.</p>'); }
    else { const k = this.profTab, P = Sim.profOf(p, k), cap = Sim.profCap(p, k), list = Object.values(RECIPES).filter(R => R.prof === k).sort((a, b) => a.req - b.req);
      const SL = CLASS_SLOTS[p.cls], RL = CLASSES[p.cls].roles; this.craftRole = RL.includes(this.craftRole) ? this.craftRole : (RL.includes(Sim.specRole(p)) ? Sim.specRole(p) : RL[0]);
      const slotsFor = R => R.slots === 'armor' ? SL.filter(s => s !== 'weapon' && s !== 'shield') : SL.filter(s => s === 'weapon' || s === 'shield');
      if (k === 'armorcraft' || k === 'weaponcraft') { const ok = slotsFor({ slots: k === 'armorcraft' ? 'armor' : 'weapon' }); this.profSlot = ok.includes(this.profSlot) ? this.profSlot : ok[0];
        body += `<div class="setrow">${ok.map(s => `<button class="st${s === this.profSlot ? ' on' : ''}" data-ps="${s}">${SLOT_ICON[s]} ${SLOT_NAME[s]}</button>`).join('')}</div>${RL.length > 1 ? `<div class="setrow">${RL.map(r => `<button class="st${r === this.craftRole ? ' on' : ''}" data-pr="${r}">${ROLE[r].icon} ${ROLE[r].name}</button>`).join('')}</div>` : ''}`; }
      if (P.rank < 0) body += `<p class="warnd">You have not learned ${PROFS[k].name}. Learn it from any town trainer (Overview tab).</p>`;
      const shown = list.filter(R => R.req <= Math.max(cap, 60)).filter((R, i, a) => R.req <= P.skill || a.filter(x => x.req > P.skill && x.req < R.req).length < 4);
      body += shown.map(R => { const can = Sim.recipeOk(p, R), col = can ? Sim.skillColor(p, k, R.req) : '#777';
        const what = R.kind === 'gear' ? `item level ${R.ilvl} · ${RARITY[R.rarity].name}${R.rarity >= 4 ? (R.t >= 4 ? ' · 2 sockets' : ' · 1 socket') : R.t >= 3 ? ' · 1 socket' : ''}` : R.kind === 'ench' ? `+${ENCHANTS[R.ench].vals[R.t - 1]} ${ENCHANTS[R.ench].stat === 'main' ? 'main stat' : STAT_NAME[ENCHANTS[R.ench].stat]} · ${ENCHANTS[R.ench].slots.map(s => SLOT_NAME[s]).join(', ')}` : R.kind === 'cut' ? `+${GEM_CUTS[R.cut].vals[R.t - 1]} ${R.cut === 'bold' ? 'main stat' : STAT_NAME[GEM_CUTS[R.cut].stat]}` : R.kind === 'socket' ? `adds a socket to gear up to item level ${R.maxIlvl}` : CONSUMABLES[R.item].desc;
        return `<div class="frow"><span class="fnm"><b style="color:${col}">● ${esc(R.name)}</b><small class="muted">${esc(what)}${can ? '' : ` · needs skill ${R.req}`}</small></span><span class="fcost">${this.costText(R.cost, p)}</span><button class="btn sm primary" data-rc="${R.id}" ${can && Sim.afford(p, R.cost) ? '' : 'disabled'}>${R.kind === 'ench' ? 'Enchant' : R.kind === 'socket' ? 'Drill' : R.kind === 'cut' ? 'Cut' : 'Make'}</button></div>`; }).join('');
      body += `<p class="muted small">● colour: <b style="color:#ff8c2a">orange</b> always raises your skill, <b style="color:#ffe14a">yellow</b> often, <b style="color:#42d442">green</b> rarely, <b style="color:#a0a0a0">grey</b> never.</p>`; }
    const w = this.panel(`<h2>⚒️ Professions <small class="muted">🪙 ${p.gold}</small></h2>${this.profMats(p)}
      <div class="setrow">${[['all', '📋 Overview'], ...crafts.map(k => [k, `${PROFS[k].icon} ${PROFS[k].name}`]), ['sockets', '◆ Sockets']].map(([k, n]) => `<button class="st${k === this.profTab ? ' on' : ''}" data-pt="${k}">${n}${k !== 'all' && k !== 'sockets' ? ` <small>${Sim.profOf(p, k).rank >= 0 ? Sim.profOf(p, k).skill : '–'}</small>` : ''}</button>`).join('')}</div>${body}`, 'wide');
    const redo = () => { const y = w.querySelector('.panel').scrollTop; Main.save(); this.profs(); this.cur.querySelector('.panel').scrollTop = y; };
    w.querySelectorAll('[data-pt]').forEach(b => b.onclick = () => { this.profTab = b.dataset.pt; this.profs(); });
    w.querySelectorAll('[data-learn]').forEach(b => b.onclick = () => { if (Sim.learnProf(p, b.dataset.learn)) redo(); });
    w.querySelectorAll('[data-ps]').forEach(b => b.onclick = () => { this.profSlot = b.dataset.ps; this.profs(); });
    w.querySelectorAll('[data-pr]').forEach(b => b.onclick = () => { this.craftRole = b.dataset.pr; this.profs(); });
    w.querySelectorAll('[data-gs]').forEach(sel => sel.onchange = () => { if (!sel.value) return; const [id, i] = sel.dataset.gs.split(':'), it = Object.values(p.gear).find(g => g && String(g.id) === id); if (Sim.socketGem(p, it, +i, sel.value)) redo(); });
    w.querySelectorAll('[data-rc]').forEach(b => b.onclick = () => { const R = RECIPES[b.dataset.rc];
      if (R.kind === 'ench' || R.kind === 'socket') return this.pickItem(R, it => { if (Sim.craftRecipe(p, R.id, { item: it })) { this.profs(); Main.save(); } });
      if (Sim.craftRecipe(p, R.id, { slot: this.profSlot, role: this.craftRole })) redo(); });
  },
  // choose the item to enchant or drill
  pickItem(R, done) { const p = Sim.player(), eq = SLOTS.map(s => p.gear[s]).filter(Boolean), bag = p.bags.filter(it => it && it.slot && it.cls === p.cls);
    const ok = it => R.kind === 'ench' ? ENCHANTS[R.ench].slots.includes(it.slot) : !it.drilled && it.slot !== 'shield' && (it.ilvl || 1) <= R.maxIlvl, list = [...eq, ...bag].filter(ok);
    const w = this.panel(`<h2>${R.kind === 'ench' ? '✨' : '🔩'} ${esc(R.name)}</h2><p class="muted">${R.kind === 'ench' ? 'Pick the item to enchant. An existing enchant is replaced.' : 'Pick the item to drill. Each item can be drilled once.'}</p>
      <div class="opts">${list.length ? list.map((it, i) => `<button class="opt" data-pi="${i}"><span class="vic">${SLOT_ICON[it.slot]}</span><span><b style="color:${this.itemColor(it)}">${esc(it.name)}</b> <small>${eq.includes(it) ? 'equipped · ' : ''}item level ${it.ilvl}${it.ench ? ` · ${TIER_NAME[it.ench.t - 1]} ${ENCHANTS[it.ench.k].name}` : ''}</small></span></button>`).join('') : '<p class="muted">You have no item this works on.</p>'}
      <button class="opt" data-back>← Back</button></div>`, 'talk');
    w.querySelectorAll('[data-pi]').forEach(b => b.onclick = () => { const it = list[+b.dataset.pi]; if (R.kind === 'ench' && it.ench && !confirm(`Replace the enchant on ${it.name}?`)) return; done(it); });
    w.querySelector('[data-back]').onclick = () => this.profs(); },
  // ---------- the endgame: Mythic+ keystone dungeons and the raid ----------
  endgame(focus) {
    const p = Sim.player(), inside = ZONES[Sim.s.zoneId].dungeon, myth = DUNGEONS.filter(k => ZONES[k].mythicDg), raid = DUNGEONS.find(k => ZONES[k].raid), RD = ZONES[raid]; this.keySel = this.keySel || {};
    const roles = (k, extra) => `${CLASSES[p.cls].roles.includes('tank') ? `<button class="btn primary" data-q="${k}" data-r="tank"${extra}>🛡️ Queue as tank</button>` : ''}${CLASSES[p.cls].roles.includes('heal') ? `<button class="btn primary" data-q="${k}" data-r="heal"${extra}>✚ Queue as healer</button>` : ''}<button class="btn primary" data-q="${k}" data-r="dps"${extra}>⚔️ Queue as damage</button>`;
    const rd = this.raidDiff || 0, rcl = (p.clears || {})[raid] || 0;
    const w = this.panel(`<h2>💀 Mythic+ and the Raid <small class="muted">level 50</small></h2>
      <p class="muted">Mythic dungeons are built for level 50 and start harder than any normal dungeon. Each one has a <b>keystone level</b>: every level adds about 8% monster health and 6% damage, and adds <b>affixes</b>; clear it to unlock the next level (up to +${MYTHIC_MAX}). Higher keys drop higher item levels, more epics, more sockets and more legendaries. The entrances are in the Dreadlands, but you can queue from anywhere.</p>
      <div class="dlist">${myth.map(k => { const D = ZONES[k], best = (p.mythic || {})[k] || 0, sel = Math.min(best, this.keySel[k] ?? best), mm = mythicMult(sel), il = 52 + 1 + DIFF[2].ilvl + 6 + Math.min(20, sel) * 2;
        return `<div class="dg${focus === k ? ' focus' : ''}" style="border-color:#ff8000"><div class="dgh"><b>${esc(D.name)}</b><span class="dlv" style="color:#ff8000">Best +${Math.max(0, best - 1)}${best ? '' : ' (none yet)'}</span></div>
          <p>${esc(D.blurb)}</p><small class="muted">📍 ${esc(D.where)}<br>👑 ${D.bosses.map(b => esc(MOBS[b].name)).join(', ')}</small>
          <div class="keyrow"><button class="btn sm" data-kd="${k}" ${sel <= 0 ? 'disabled' : ''}>−</button><b class="keylv">+${sel}</b><button class="btn sm" data-ku="${k}" ${sel >= best || sel >= MYTHIC_MAX ? 'disabled' : ''}>+</button>
            <small>Bosses ×${(MYTHIC_BASE.hp * mm.hp).toFixed(1)} health · ×${(MYTHIC_BASE.dmg * mm.dmg).toFixed(1)} damage vs Normal · loot item level ~${il}</small></div>
          <div class="affs">${AFFIXES.map(a => `<span class="aff${sel >= a.at ? ' on' : ''}" title="${esc(a.desc)}">${a.icon} ${a.name}<small>+${a.at}</small></span>`).join('')}</div>
          ${AFFIXES.filter(a => sel >= a.at).map(a => `<small class="muted">${a.icon} <b>${a.name}</b>: ${esc(a.desc)}</small><br>`).join('')}
          <div class="acts">${inside ? '' : `<button class="btn" data-solo="${k}">🗡️ Enter alone</button>${roles(k, ` data-key="${sel}"`)}`}${D.parent === Sim.s.zoneId && !inside ? `<button class="btn" data-show="${k}">🗺️ Show entrance</button>` : ''}</div></div>`; }).join('')}
      <div class="dg${focus === raid ? ' focus' : ''}" style="border-color:#b24dff"><div class="dgh"><b>⚔️ ${esc(RD.name)} <small>Raid · 10 players</small></b><span class="dlv" style="color:#b24dff">Lv ${RD.levels}</span></div>
        <p>${esc(RD.blurb)} Six bosses, each with several deadly mechanics. Your raid: two tanks, three healers and five damage dealers, including you.</p>
        <small class="muted">📍 ${esc(RD.where)}<br>👑 ${RD.bosses.map(b => esc(MOBS[b].name)).join(', ')}<br>🏆 Cleared: ${rcl ? DIFF.slice(0, rcl).map(x => `<b style="color:${x.color}">${x.name}</b>`).join(', ') : 'not yet'}</small>
        <div class="diffs">${DIFF.map((D, d) => `<button class="dff${d === rd ? ' on' : ''}" data-rdf="${d}" style="--dc:${D.color}">${D.name}</button>`).join('')}</div>
        <small class="muted">Every boss drops epics with sockets (item level ~${50 + DIFF[rd].lv + 1 + DIFF[rd].ilvl + 14}); the last boss drops more, and legendaries drop on every difficulty.</small>
        <div class="acts">${inside ? '' : `<button class="btn" data-solo="${raid}">🗡️ Enter alone</button>${roles(raid, '')}`}${RD.parent === Sim.s.zoneId && !inside ? `<button class="btn" data-show="${raid}">🗺️ Show entrance</button>` : ''}</div></div></div>
      ${inside ? '<div class="acts"><button class="btn" data-leave>🚪 Leave this dungeon</button></div>' : ''}<div class="acts"><button class="btn" data-back>← All dungeons</button></div>`, 'wide');
    const redo = () => { const y = w.querySelector('.panel').scrollTop; this.endgame(focus); this.cur.querySelector('.panel').scrollTop = y; };
    w.querySelectorAll('[data-kd]').forEach(b => b.onclick = () => { const k = b.dataset.kd, best = (p.mythic || {})[k] || 0; this.keySel[k] = Math.max(0, Math.min(best, this.keySel[k] ?? best) - 1); redo(); });
    w.querySelectorAll('[data-ku]').forEach(b => b.onclick = () => { const k = b.dataset.ku, best = (p.mythic || {})[k] || 0; this.keySel[k] = Math.min(best, (this.keySel[k] ?? best) + 1); redo(); });
    w.querySelectorAll('[data-rdf]').forEach(b => b.onclick = () => { this.raidDiff = +b.dataset.rdf; redo(); });
    w.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { const k = b.dataset.q; if (ZONES[k].raid) this.queue(k, b.dataset.r, rd); else this.queue(k, b.dataset.r, 2, +b.dataset.key); });
    w.querySelectorAll('[data-solo]').forEach(b => b.onclick = () => { const k = b.dataset.solo, D = ZONES[k], best = (p.mythic || {})[k] || 0, key = Math.min(best, this.keySel[k] ?? best); if (p.dead) return;
      if (!confirm(`Enter ${D.name}${D.raid ? ` (${DIFF[rd].name})` : ` +${key}`} alone? It is built for a ${D.raid ? 'raid of ten' : 'group of five'}.`)) return; this.close(); Sim.travel(k, D.raid ? { diff: rd } : { diff: 2, key }); Main.save(); });
    w.querySelectorAll('[data-show]').forEach(b => b.onclick = () => { this.mapFocusPortal = b.dataset.show; this.worldMap(); });
    const lv = w.querySelector('[data-leave]'); if (lv) lv.onclick = () => { this.close(); Sim.leaveDungeon(); Main.save(); };
    w.querySelector('[data-back]').onclick = () => this.dungeonGuide();
  },
  endCleared(ev) { const p = Sim.player(), D = ZONES[ev.zone];
    const txt = D.raid ? `<b style="color:${DIFF[ev.diff].color}">${DIFF[ev.diff].name}</b> conquered! The Eclipse is broken and Aldenmere sees the sun again.${ev.diff < 2 ? ` <b style="color:${DIFF[ev.diff + 1].color}">${DIFF[ev.diff + 1].name}</b> is now open.` : ''}`
      : `Keystone <b style="color:#ff8000">+${ev.key}</b> complete!${ev.key < MYTHIC_MAX ? ` <b style="color:#ff8000">+${ev.key + 1}</b> is unlocked: tougher monsters, better loot.` : ' You have beaten the highest keystone.'}`;
    const w = this.panel(`<h2>🏆 ${esc(D.name)} cleared!</h2><p>${txt}</p><p class="muted">Loot the final boss, then head out.</p><div class="acts"><button class="btn primary" data-go>🚪 Leave</button><button class="btn" data-no>Stay a while</button></div>`, 'talk');
    w.querySelector('[data-go]').onclick = () => { this.close(); Sim.lootNearby(p, 6); Sim.leaveDungeon(); Main.save(); }; w.querySelector('[data-no]').onclick = () => this.close(); },
});

// ---------- the world map: every land of Aldenmere, fast travel to towns and waystones you have found ----------
const REALM = {
  thornvale: { at: [70, 245], col: '#5f9a48', icon: '🌳', town: 'brightwater' },
  emberreach: { at: [190, 238], col: '#a0603a', icon: '🔥', town: 'fort' },
  frostspire: { at: [108, 128], col: '#cfdbe8', icon: '❄️', town: 'rimeholt' },
  mirewood: { at: [252, 150], col: '#3f7a3a', icon: '🍄', town: 'stilthaven' },
  dreadlands: { at: [278, 58], col: '#5a4a58', icon: '💀', town: 'bastion' },
};
const REALM_ROADS = [['thornvale', 'emberreach'], ['emberreach', 'frostspire'], ['frostspire', 'mirewood'], ['mirewood', 'dreadlands']];
// visiting a land unlocks its town on the world map
Sim.markTown = function (p) { const zid = this.s.zoneId, Z = ZONES[zid]; p.waystones = p.waystones || {}; p.waystones.brightwater = true; if (!Z.dungeon && REALM[zid]) p.waystones[REALM[zid].town] = true; };
{ const tr = Sim.travel; Sim.travel = function (...a) { const r = tr.apply(this, a); const p = this.player(); if (p) this.markTown(p); return r; }; }
{ const ld = Sim.load; Sim.load = function (...a) { const r = ld.apply(this, a); const p = this.player(); if (p) this.markTown(p); return r; }; }
Object.assign(UI, {
  realm(sel) {
    const p = Sim.player(), here = ZONES[Sim.s.zoneId].dungeon ? ZONES[Sim.s.zoneId].parent : Sim.s.zoneId, ws = p.waystones || {}; sel = sel || this.realmSel || here; this.realmSel = sel;
    const lvOf = z => ZONES[z].minLvl || 0, seen = z => !!ws[REALM[z].town], con = z => { const L = (ZONES[z].levels || '').split(/[–-]/).map(Number); return L.length ? R2.conColor((L[1] || L[0]) - p.level) : '#ccc'; };
    const blob = (z, i) => { const [x, y] = REALM[z].at, r = 44, pts = []; for (let k = 0; k < 28; k++) { const a = k / 28 * 6.283, rr = r * (0.82 + 0.12 * Math.sin(k * 0.9 + i * 1.7) + 0.06 * Math.cos(k * 1.6 + i)); pts.push(`${(x + Math.cos(a) * rr * 1.25).toFixed(1)},${(y + Math.sin(a) * rr * 0.85).toFixed(1)}`); } return pts.join(' '); };
    const svg = `<svg class="realm" viewBox="0 0 360 300"><defs><radialGradient id="rg-sea" cx="50%" cy="50%" r="70%"><stop offset="0" stop-color="#2d4a5c"/><stop offset="1" stop-color="#14222c"/></radialGradient>
      <filter id="rf" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.2"/></filter></defs>
      <rect width="360" height="300" fill="url(#rg-sea)"/>
      <path d="M20,280 C10,200 30,120 60,80 C90,30 170,20 230,18 C300,14 345,40 348,90 C352,150 330,200 300,240 C270,280 200,292 130,290 C80,290 30,295 20,280Z" fill="#6b6046" opacity=".55" filter="url(#rf)"/>
      ${REALM_ROADS.map(([a, b]) => { const [x1, y1] = REALM[a].at, [x2, y2] = REALM[b].at; return `<path d="M${x1},${y1} Q${(x1 + x2) / 2 + (y2 - y1) * 0.15},${(y1 + y2) / 2 - (x2 - x1) * 0.15} ${x2},${y2}" stroke="#e8d4a0" stroke-width="2.5" stroke-dasharray="5 5" fill="none" opacity=".7"/>`; }).join('')}
      ${Object.keys(REALM).map((z, i) => { const R = REALM[z], [x, y] = R.at, s = seen(z); return `<g class="rz${z === sel ? ' on' : ''}" data-rz="${z}"><polygon points="${blob(z, i)}" fill="${R.col}" opacity="${s ? 0.95 : 0.45}" stroke="${z === sel ? '#ffd76a' : 'rgba(0,0,0,.5)'}" stroke-width="${z === sel ? 3 : 1.5}"/>
        <text x="${x}" y="${y - 6}" text-anchor="middle" font-size="20">${s ? R.icon : '❔'}</text><text x="${x}" y="${y + 14}" text-anchor="middle" class="rzn">${esc(ZONES[z].name)}</text><text x="${x}" y="${y + 27}" text-anchor="middle" class="rzl" fill="${con(z)}">Lv ${ZONES[z].levels}</text>
        ${z === here ? `<g class="rhere"><circle cx="${x + 34}" cy="${y - 22}" r="9" fill="#ffd76a"/><text x="${x + 34}" y="${y - 18}" text-anchor="middle" font-size="11">📍</text></g>` : ''}</g>`; }).join('')}</svg>`;
    const Z = ZONES[sel], R = REALM[sel], stones = Object.keys(WAYSTONES).filter(k => WAYSTONES[k].zone === sel), dng = Object.keys(ZONES).filter(k => ZONES[k].dungeon && ZONES[k].parent === sel);
    const from = REALM_ROADS.find(([a, b]) => b === sel); const s = seen(sel);
    const w = this.panel(`<h2>🌍 World of Aldenmere</h2><p class="muted">Tap a land. Fast travel takes 3 seconds out of combat, to any town you have visited and any waystone you have found.</p>${svg}
      <div class="rinfo"><h3>${R.icon} ${esc(Z.name)} <small class="muted">levels ${Z.levels}${sel === here ? ' · you are here' : ''}</small></h3>
      ${s ? '' : `<p class="muted">Not visited yet.${from ? ` Reach it by caravan from ${esc(ZONES[from[0]].name)}${lvOf(sel) ? ` (meant for level ${lvOf(sel)}+)` : ''}.` : ''}</p>`}
      <div class="opts">${stones.map(k => { const ok = ws[k], town = k === R.town; return `<button class="opt way" data-rw="${k}" ${ok ? '' : 'disabled'}><span class="vic">${ok ? (town ? '🏘️' : '🗿') : '❔'}</span><span>${ok ? esc(WAYSTONES[k].name) : 'Undiscovered waystone'}<small>${town ? 'Town · inn, trainers, merchants' : ok ? 'Waystone' : 'Find it in the wild to unlock it'}</small></span><b class="price">${ok ? 'Go' : ''}</b></button>`; }).join('')}</div>
      ${dng.length ? `<p class="muted">🏰 ${dng.map(k => `${esc(ZONES[k].name)} <small>(${ZONES[k].raid ? 'raid' : ZONES[k].mythicDg ? 'Mythic+' : 'Lv ' + ZONES[k].levels})</small>`).join(' · ')}</p>` : ''}</div>`, 'wide');
    w.querySelectorAll('[data-rz]').forEach(g => g.onclick = () => this.realm(g.dataset.rz));
    w.querySelectorAll('[data-rw]').forEach(b => b.onclick = () => { if (Sim.waystoneTravel(b.dataset.rw)) this.close(); });
  },
});
