'use strict';
// ===== Campaigns: mission setup, objectives, hero carry-over, progress =====
const CAMP_KEY = 'emberfall-campaigns-v1';
const Campaign = {
  progress: null, // { faction: { done, roster: [heroData] } }
  async load() {
    let local = null, cloud = null;
    try { local = JSON.parse(localStorage.getItem(CAMP_KEY) || 'null'); } catch (e) { /* storage unavailable */ }
    try {
      if (await Store.init()) {
        const snap = await Promise.race([Store.db.doc('data/users/' + Store.uid + '/campaigns').get(), new Promise(r => setTimeout(() => r(null), 8000))]);
        if (snap && snap.exists) cloud = Store.copy(snap.data());
      }
    } catch (e) { /* offline */ }
    const pick = [cloud, local].filter(Boolean).sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0))[0];
    this.progress = (pick && pick.p) || {};
    return this.progress;
  },
  async save() {
    const rec = { p: this.progress, savedAt: Date.now() };
    try { localStorage.setItem(CAMP_KEY, JSON.stringify(rec)); } catch (e) { /* storage unavailable */ }
    try { if (await Store.init()) await Store.db.doc('data/users/' + Store.uid + '/campaigns').set(rec); } catch (e) { UI.toast('Campaign progress is saved in this browser only for now.'); }
  },
  prog(fid) { this.progress = this.progress || {}; return this.progress[fid] || (this.progress[fid] = { done: 0, roster: [] }); },
  heroData(h) { const d = {}; for (const k of ['key', 'name', 'pic', 'faction', 'cls', 'level', 'xp', 'atk', 'def', 'sp', 'kn', 'sk', 'spells', 'spr', 'arts', 'mercy', 'wrath', 'points']) d[k] = JSON.parse(JSON.stringify(h[k] ?? null)); return d; },
  restoreHero(d, owner, x, y) {
    const [f, i] = d.key.split(':');
    const h = createHero(HEROES[f][+i], f, owner, x, y); h.key = d.key;
    for (const k in d) if (d[k] !== null && k !== 'key') h[k] = JSON.parse(JSON.stringify(d[k]));
    migrateHero(h); h.mana = maxMana(h); h.mp = maxMp(h);
    G.heroes[h.id] = h; return h;
  },
  freeTileNear(x, y) {
    for (let r = 1; r < 4; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= G.W || ny >= G.H) continue;
      const i = ny * G.W + nx; if (!G.obs[i] && !Game.objAt.has(i) && !Game.heroAt(nx, ny)) return [nx, ny];
    }
    return [x, y];
  },
  // ---- build a mission (called from Game.newGame)
  setup(fid, idx) {
    const C = CAMPAIGNS[fid], M = C.missions[idx], P = this.prog(fid);
    const st = { fid, idx, obj: M.obj.map(o => this.scaleObj(o)), by: M.by ? Math.round(M.by * 1.5) : 0, mainKey: C.hero, relicTaken: false, cleared: 0 };
    G.campaign = st; G.aiPassive = !!M.passive;
    const mult = 1 + idx * 0.35;
    // monster strength for this mission
    for (const o of Object.values(G.objs)) if (o.type === 'monster') o.count = Math.max(1, Math.round(o.count * (M.mm || 1) * (0.9 + idx * 0.12)));
    // starting buildings grow along the campaign
    const extra = [[], ['d3'], ['hall2', 'd3'], ['hall2', 'd3', 'fort2'], ['hall2', 'd3', 'fort2', 'd4', 'u1'], ['hall2', 'd3', 'fort2', 'd4', 'u1', 'u2', 'market'], ['hall2', 'd3', 'fort2', 'd4', 'u1', 'u2', 'market', 'u3']][idx] || [];
    for (let pi = 0; pi < 2; pi++) {
      const t = Object.values(G.objs).find(o => o.type === 'town' && o.owner === pi);
      for (const b of extra) t.built[b] = true;
      if (extra.length) { for (let k = 1; k <= 5; k++) if (t.built['d' + k] && !t.avail['d' + k]) t.avail['d' + k] = Town.growth(t, k); }
    }
    // player heroes: main hero and companion carry over between missions
    const home = Object.values(G.objs).find(o => o.type === 'town' && o.owner === 0);
    for (const h of Game.heroesOf(0)) { delete G.heroes[h.id]; }
    const roster = P.roster || [];
    const mainData = roster.find(d => d.key === C.hero);
    const main = mainData ? this.restoreHero(mainData, 0, home.x, home.y) : Game.spawnHero(C.hero, 0, home.x, home.y);
    const army = (h, scale) => { const fu = FACTIONS[h.faction].units; h.army = new Array(7).fill(null);
      h.army[0] = { u: fu[0], n: Math.round(24 * scale) }; h.army[1] = { u: fu[1], n: Math.round(9 * scale) };
      if (idx >= 2) h.army[2] = { u: fu[2], n: Math.round(3 * scale) }; if (idx >= 4) h.army[3] = { u: fu[3], n: Math.round(1.5 * scale) }; if (idx >= 6) h.army[4] = { u: fu[4], n: 1 }; };
    if (!mainData && idx > 0) gainXp(main, XP_TABLE[Math.min(1 + idx, XP_TABLE.length - 1)] - main.xp); // fresh hero: catch up to the mission
    army(main, mult * 1.1);
    const compData = roster.find(d => d.key === C.companion);
    if (compData || (M.companion) || idx > 2 && roster.length > 1) {
      const [cx, cy] = this.freeTileNear(home.x, home.y);
      const comp = compData ? this.restoreHero(compData, 0, cx, cy) : Game.spawnHero(C.companion, 0, cx, cy);
      if (!compData) gainXp(comp, XP_TABLE[Math.min(main.level, 2 + idx)] || 0);
      army(comp, mult * 0.5);
    }
    if (M.obj.some(o => o.t === 'survive')) { // a garrison to hold the walls with
      const fu = FACTIONS[home.faction].units; home.garrison = [{ u: fu[0], n: Math.round(40 * mult) }, { u: fu[1], n: Math.round(16 * mult) }, { u: fu[2], n: Math.round(6 * mult) }, { u: fu[3], n: Math.round(2 * mult) }, null, null, null];
      home.built.fort2 = true;
    }
    Game.revealAll(0);
    this.addGoals(st, idx, main); Bonus.setup(st, idx, M);
    // enemy heroes grow stronger along the campaign
    const eLv = M.eLv || 1 + idx;
    for (const h of Game.heroesOf(1)) { gainXp(h, XP_TABLE[Math.min(eLv, XP_TABLE.length - 1)] - h.xp); aiSpendPoints(h); army(h, mult * { easy: 0.75, normal: 0.9, hard: 1.05, brutal: 1.2 }[G.difficulty]); }
    G.players[1].res.gold += { easy: 0, normal: 0, hard: 5000, brutal: 9000 }[G.difficulty];
    // special objects
    for (const o of M.obj) {
      if (o.t === 'boss') {
        const c = G.cps.find(cp => cp.kind === 'fort' && cp.danger >= 3) || G.cps[4];
        const [bx, by] = this.freeTileNear(c.x, c.y);
        const mon = { id: G.nextId++, type: 'monster', x: bx, y: by, unit: o.unit, count: Math.round(o.count * (0.9 + idx * 0.15)), guard: true, boss: true, name: o.name };
        G.objs[mon.id] = mon; Game.objAt.set(by * G.W + bx, mon); st.bossId = mon.id;
      }
      if (o.t === 'relic') {
        const c = G.cps.slice(2).sort((a, b) => b.danger - a.danger)[0];
        const [rx, ry] = this.freeTileNear(c.x, c.y);
        const art = { id: G.nextId++, type: 'artifact', x: rx, y: ry, art: o.art, relic: true, name: o.name };
        G.objs[art.id] = art; Game.objAt.set(ry * G.W + rx, art); st.relicId = art.id;
        const [gx, gy] = this.freeTileNear(rx, ry); const m2 = monsterFromPower(4000 + idx * 1500);
        const g = { id: G.nextId++, type: 'monster', x: gx, y: gy, unit: m2.unit, count: m2.count, guard: true };
        G.objs[g.id] = g; Game.objAt.set(gy * G.W + gx, g);
      }
    }
  },
  // ---- mission length: bigger maps and several goals per mission
  // the player's chosen campaign difficulty shifts each mission's own difficulty
  diffFor(fid, M) {
    const shift = { easy: -1, normal: 0, hard: 1, brutal: 2 }[this.prog(fid).diff || 'normal'] || 0;
    return DIFF_IDS[U.clamp(Math.max(0, DIFF_IDS.indexOf(M.diff)) + shift, 0, DIFF_IDS.length - 1)];
  },
  // mission briefs mention the original hero level goal: keep them in step with the longer missions
  brief(M) { let b = M.brief; for (const o of M.obj) if (o.t === 'level') b = b.replace(new RegExp('level ' + o.n + '\\b', 'g'), 'level ' + this.scaleObj(o).n); return b; },
  mapSize(M, idx) { return Math.max(M.size, [44, 48, 52, 56, 56, 60, 64][idx] || 64); },
  scaleObj(o) {
    o = { ...o };
    if (o.t === 'towns') o.n = Math.min(o.n + 1, 4);
    if (o.t === 'gold') o.n = Math.round(o.n * 1.6 / 1000) * 1000;
    if (o.t === 'level') o.n = Math.min(20, o.n + 2);
    if (o.t === 'survive') o.days = Math.round(o.days * 4 / 3);
    return o;
  },
  BUILD_GOAL: ['d4', 'hall3', 'd5', 'u4', 'fort3', 'u5', 'wonder'],
  addGoals(st, idx, main) {
    const has = t => st.obj.some(o => o.t === t);
    const monsters = Object.values(G.objs).filter(o => o.type === 'monster' && !o.boss).length;
    st.obj.push({ t: 'clear', n: Math.min(Math.max(3, Math.floor(monsters * 0.6)), 5 + idx * 2) });
    const b = this.BUILD_GOAL[idx]; const home = Object.values(G.objs).find(o => o.type === 'town' && o.owner === 0);
    if (b && !home.built[b]) st.obj.push({ t: 'build', b });
    if (!has('level')) st.obj.push({ t: 'level', n: Math.min(20, Math.max(5, main.level + 4)) });
  },
  // ---- objectives
  status(o) {
    const st = G.campaign; const towns = AI.townsOf(0).length;
    switch (o.t) {
      case 'towns': return { done: towns >= o.n, text: `Hold ${o.n} towns`, prog: `${towns}/${o.n}` };
      case 'clear': { const c = st.cleared || 0; return { done: c >= o.n, text: `Defeat ${o.n} monster groups`, prog: `${Math.min(c, o.n)}/${o.n}` }; }
      case 'build': { const ts = AI.townsOf(0).filter(t => t.type === 'town'); const ok = ts.some(t => t.built && t.built[o.b]); const home = ts.find(t => t.faction === st.fid) || ts[0]; const nm = home ? Town.bName(home, o.b) : (BUILDINGS[o.b].name || o.b); return { done: ok, text: `Build ${nm} in one of your towns`, prog: ok ? 'Built' : 'Not yet' }; }
      case 'boss': { const alive = st.bossId && G.objs[st.bossId]; return { done: !alive, text: `Defeat ${o.name}`, prog: alive ? 'Alive' : 'Slain' }; }
      case 'relic': return { done: !!st.relicTaken, text: `Recover ${o.name}`, prog: st.relicTaken ? 'Found' : 'Missing' };
      case 'gold': { const g = G.players[0].res.gold; return { done: g >= o.n, text: `Amass ${U.fmt(o.n)} gold`, prog: `${U.fmt(g)}/${U.fmt(o.n)}` }; }
      case 'level': { const l = Math.max(0, ...Game.heroesOf(0).map(h => h.level)); return { done: l >= o.n, text: `A hero reaches level ${o.n}`, prog: `${l}/${o.n}` }; }
      case 'survive': return { done: G.day >= o.days && towns > 0, text: `Hold your town until day ${o.days}`, prog: `Day ${G.day}/${o.days}` };
      case 'forts': { const all = Object.values(G.objs).filter(x => x.type === 'fort'); const mine = all.filter(x => x.owner === 0).length; return { done: mine === all.length, text: 'Capture every fort', prog: `${mine}/${all.length}` }; }
      case 'conquer': { const et = AI.townsOf(1).length, eh = Game.heroesOf(1).length; return { done: !et && !eh, text: `Conquer the ${G.players[1].name}`, prog: `${et} towns, ${eh} heroes left` }; }
    }
    return { done: false, text: '?', prog: '' };
  },
  objectivesHtml() {
    const st = G.campaign; const M = CAMPAIGNS[st.fid].missions[st.idx];
    return `<ul class="obj-list">${st.obj.map(o => { const s = this.status(o); return `<li class="${s.done ? 'done' : ''}"><span>${s.done ? '✅' : '🎯'} ${s.text}</span><b>${s.prog}</b></li>`; }).join('')}
      ${st.by ? `<li><span>⏳ Deadline</span><b>Day ${G.day}/${st.by}</b></li>` : ''}
      <li><span>🛡️ ${HEROES[st.mainKey.split(':')[0]][+st.mainKey.split(':')[1]].name} must survive</span><b></b></li></ul>${Bonus.html()}${M.passive ? '<p class="muted">The enemy is not looking for a fight here.</p>' : ''}`;
  },
  refreshBar() {
    const el = document.getElementById('objbar'); if (!el) return;
    if (!G || !G.campaign || G.over) { el.hidden = true; return; }
    const st = G.campaign; const done = st.obj.filter(o => this.status(o).done).length;
    el.hidden = false; el.innerHTML = `🎯 ${done}/${st.obj.length}${st.by ? ` · ⏳ ${Math.max(0, st.by - G.day + 1)}d` : ''}`;
  },
  async showObjectives() {
    const st = G.campaign; const M = CAMPAIGNS[st.fid].missions[st.idx];
    await UI.dialog({ title: `${M.name}`, body: `<p>${this.brief(M)}</p>${this.objectivesHtml()}`, buttons: [{ label: 'Continue', value: 1, primary: true }] });
  },
  checking: false,
  async check() {
    if (!G || !G.campaign || G.over || this.checking) return;
    const st = G.campaign;
    const mainAlive = Game.heroesOf(0).some(h => h.key === st.mainKey);
    if (!mainAlive) return this.fail(`${HEROES[st.mainKey.split(':')[0]][+st.mainKey.split(':')[1]].name} has fallen.`);
    if (!AI.townsOf(0).length && !Game.heroesOf(0).length) return this.fail('Your army has been destroyed.');
    if (st.obj.every(o => this.status(o).done)) return this.win();
    if (st.by && G.day > st.by) return this.fail('You ran out of time.');
    if (st.obj.some(o => o.t === 'survive') && !AI.townsOf(0).length) return this.fail('Your town has fallen.');
    this.refreshBar();
  },
  async win() {
    this.checking = true; G.over = true;
    const st = G.campaign, C = CAMPAIGNS[st.fid], M = C.missions[st.idx], P = this.prog(st.fid);
    const heroes = Game.heroesOf(0).sort((a, b) => (b.key === st.mainKey) - (a.key === st.mainKey) || b.level - a.level);
    const keep = [heroes.find(h => h.key === st.mainKey), heroes.find(h => h.key === C.companion) || heroes.find(h => h.key !== st.mainKey)].filter(Boolean);
    const bonusLines = Bonus.reward(st, keep);
    P.roster = keep.map(h => this.heroData(h)); P.done = Math.max(P.done, st.idx + 1);
    await this.save(); Game.save(); Store.found = undefined; Store.all = null;
    const last = st.idx === C.missions.length - 1;
    await UI.dialog({ title: last ? `👑 ${C.name}: complete!` : '🏆 Mission complete', cls: 'victory',
      body: `<p class="lead">${M.outro}</p>${bonusLines.length ? `<h3>Bonus goals met</h3><ul class="obj-list bonus">${bonusLines.map(l => `<li class="done"><span>${l}</span></li>`).join('')}</ul>` : ''}<h3>Heroes carried forward</h3><div class="roster">${keep.map(h => `<span class="ros">${himg(h, 'tiny')} ${h.name} <b>Lv ${h.level}</b></span>`).join('')}</div>${last ? '<p>You have finished this campaign. Every mission can be replayed.</p>' : `<p>Next: <b>${C.missions[st.idx + 1].name}</b></p>`}`,
      buttons: [{ label: 'Campaign', value: 1, primary: true }] });
    this.checking = false; this.screen(st.fid, Math.min(st.idx + 1, C.missions.length - 1));
  },
  async fail(why) {
    this.checking = true; G.over = true; Store.found = undefined; Store.all = null; Game.save();
    const st = G.campaign;
    const v = await UI.dialog({ title: '💀 Mission failed', cls: 'defeat', body: `<p>${why}</p><p class="muted">Your heroes keep the experience they had before this mission.</p>`, buttons: [{ label: 'Campaign', value: 'menu' }, { label: 'Try again', value: 'retry', primary: true }] });
    this.checking = false;
    if (v === 'retry') this.start(st.fid, st.idx); else this.screen(st.fid, st.idx);
  },
  start(fid, idx) {
    const m = document.getElementById('menu'); m.hidden = false; m.innerHTML = '<div class="loading">Preparing the mission…</div>';
    setTimeout(async () => { Game.newGame({ mission: { fid, idx } }); await this.showObjectives(); this.refreshBar(); Tips.show('campaign'); }, 30);
  },
  // ---- campaign menu screen
  async screen(fid, sel) {
    if (!this.progress) await this.load();
    const C = CAMPAIGNS[fid], P = this.prog(fid), F = FACTIONS[fid];
    sel = sel ?? Math.min(P.done, C.missions.length - 1);
    document.getElementById('hud').hidden = true; document.getElementById('town').hidden = true; document.getElementById('objbar').hidden = true;
    const m = document.getElementById('menu'); m.hidden = false;
    const M = C.missions[sel], unlocked = sel <= P.done;
    const objText = M.obj.map(o => this.scaleObj(o)).map(o => ({ towns: `Hold ${o.n} towns`, boss: `Defeat ${o.name}`, relic: `Recover ${o.name}`, gold: `Amass ${U.fmt(o.n || 0)} gold`, level: `Reach hero level ${o.n}`, survive: `Hold your town until day ${o.days}`, forts: 'Capture every fort', conquer: `Conquer the ${FACTIONS[M.enemy].name}` }[o.t])).concat(['Defeat monster groups, raise a key building and grow your hero', ...(M.by ? [`Before day ${Math.round(M.by * 1.5) + 1}`] : [])]);
    m.innerHTML = `<div class="menu-inner camp" style="--city:url(art/royal/${fid}-city.webp)">
      <div class="camp-head"><button class="btn icon" id="c-back" aria-label="Back">←</button><div><span class="t-small">${F.name} campaign</span><h2>${C.name}</h2></div></div>
      <p class="camp-intro">${C.intro}</p>
      ${P.roster && P.roster.length ? `<div class="roster">${P.roster.map(d => `<span class="ros">${heroKeyImg(d.key, 'tiny')} ${d.name} <b>Lv ${d.level}</b></span>`).join('')}</div>` : ''}
      <ol class="mission-list">${C.missions.map((x, i) => `<li><button class="mis${i === sel ? ' on' : ''}${i < P.done ? ' done' : ''}" data-i="${i}" ${i > P.done ? 'disabled' : ''}><span class="mis-n">${i < P.done ? '✓' : i > P.done ? '🔒' : i + 1}</span><span class="mis-t">${x.name}</span><span class="mis-d">${this.diffFor(fid, x)}</span></button></li>`).join('')}</ol>
      <div class="menu-card mis-card"><h3>${sel + 1}. ${M.name}</h3><p>${this.brief(M)}</p>
        <ul class="obj-list">${objText.map(t => `<li><span>🎯 ${t}</span></li>`).join('')}</ul>
        <p class="muted">Enemy: ${FACTIONS[M.enemy].crest} ${FACTIONS[M.enemy].name} · Map: ${this.mapSize(M, sel)}×${this.mapSize(M, sel)} · This mission: ${this.diffFor(fid, M)}</p>
        <div class="opt-row"><h3>Campaign difficulty</h3><div class="seg">${DIFF_IDS.map(d => `<button class="${(P.diff || 'normal') === d ? 'on' : ''}" data-cd="${d}">${d[0].toUpperCase() + d.slice(1)}</button>`).join('')}</div><p class="muted diff-note">${DIFF_INFO[P.diff || 'normal']} Each mission's own challenge is shifted by this choice.</p></div>
        <button class="btn primary big" id="c-start" ${unlocked ? '' : 'disabled'}>${sel < P.done ? 'Replay mission' : 'Start mission'}</button></div></div>`;
    m.scrollTop = 0;
    m.querySelector('#c-back').onclick = () => Menu.show();
    m.querySelectorAll('.mis[data-i]').forEach(b => b.onclick = () => this.screen(fid, +b.dataset.i));
    m.querySelector('#c-start').onclick = () => this.start(fid, sel);
    m.querySelectorAll('[data-cd]').forEach(b => b.onclick = () => { P.diff = b.dataset.cd; this.save(); this.screen(fid, sel); });
  },
};
