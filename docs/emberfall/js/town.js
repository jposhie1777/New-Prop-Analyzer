'use strict';
// ===== Towns: buildings, growth, recruitment, market, tavern, conversion =====
const MARKET = { buy: { wood: 250, ore: 250, crystal: 600 }, sell: { wood: 60, ore: 60, crystal: 180 } };
const HIRE_COST = 2500;
const CONVERT_COST = { gold: 3000, crystal: 5 };

const Town = {
  bName(t, b) {
    const B = BUILDINGS[b];
    if (B.tier) return FACTIONS[t.faction].dwell[B.tier - 1];
    if (B.utier) return FACTIONS[t.faction].dwell[B.utier - 1] + ' II';
    if (b === 'special') return FACTIONS[t.faction].special.name;
    return B.name;
  },
  bDesc(t, b) {
    const B = BUILDINGS[b];
    if (B.tier) { const u = UNITS[FACTIONS[t.faction].units[B.tier - 1]]; return `Recruit ${plural(u.id)} (${u.growth}/week base).`; }
    if (B.utier) { const [a, c] = Town.upgOptions(t, B.utier); return `Upgrades ${plural(Town.unitFor(t, B.utier))} into ${plural(a)} or ${plural(c)}. You pick the default when you build it.`; }
    if (b === 'special') return FACTIONS[t.faction].special.desc;
    if (b.startsWith('mage') && t.guild && t.guild.length) return B.desc + ' Stocked: ' + t.guild.map(id => SPELLS[id].name).join(', ') + '.';
    return B.desc;
  },
  bIcon(t, b) { const B = BUILDINGS[b]; if (B.utier) return '⬆️'; if (B.tier) return UNITS[FACTIONS[t.faction].units[B.tier - 1]].icon; if (b === 'special') return FACTIONS[t.faction].crest; return B.icon; },
  reqsMet(t, b) { return BUILDINGS[b].req.every(r => t.built[r]); },
  missing(t, b) { return BUILDINGS[b].req.filter(r => !t.built[r]).map(r => Town.bName(t, r)); },
  canBuild(t, b) {
    const p = G.players[t.owner];
    if (!p || t.built[b] || t.builtToday || !Town.reqsMet(t, b)) return false;
    return U.canAfford(p.res, BUILDINGS[b].cost);
  },
  build(t, b, choice = 0) {
    const p = G.players[t.owner]; if (!Town.canBuild(t, b)) return false;
    U.pay(p.res, BUILDINGS[b].cost); t.built[b] = true; t.builtToday = true;
    if (BUILDINGS[b].utier) { t.upg = t.upg || {}; t.upg[BUILDINGS[b].utier] = choice; }
    if (b.startsWith('mage')) Town.stockGuild(t, { mage1: 2, mage2: 4, mage3: 7 }[b]);
    if (b === 'lookout') Game.reveal(t.owner, t.x, t.y, 12);
    if (BUILDINGS[b].tier) t.avail[b] = Town.growth(t, BUILDINGS[b].tier);
    return true;
  },
  growth(t, tier) { const u = UNITS[FACTIONS[t.faction].units[tier - 1]]; return Math.max(1, Math.floor(u.growth * ((t.built.fort3 ? 2 : t.built.fort2 ? 1.5 : 1) + (t.built.muster && tier <= 3 ? 0.4 : 0)))); },
  stockGuild(t, maxLvl) {
    t.guild = t.guild || [];
    const pool = Object.keys(SPELLS).filter(k => !SPELLS[k].rep && SPELLS[k].lvl <= maxLvl && !t.guild.includes(k) && (k !== 'sp_raise' || t.faction === 'grave') && (!SPELLS[k].faction || SPELLS[k].faction === t.faction));
    U.shuffle(pool).sort((a, b) => SPELLS[b].lvl - SPELLS[a].lvl); t.guild.push(...pool.slice(0, 2));
  },
  // a hero of the owner visiting the town: guild spells, temple blessing, academy lessons
  visit(t, h) {
    const notes = [];
    const learn = (t.guild || []).filter(id => !h.spells.includes(id) && (!SPELLS[id].faction || SPELLS[id].faction === h.faction));
    if (learn.length) { h.spells.push(...learn); notes.push(`learns ${learn.map(id => SPELLS[id].name).join(' and ')}`); }
    if (t.built.temple && h.templeDay !== G.day) { h.templeDay = G.day; h.mana = Math.max(h.mana, maxMana(h)); h.tempMorale = 1; notes.push('is blessed at the Temple (+1 morale next battle)'); }
    const wk = Math.ceil(G.day / 7);
    if (t.built.academy && h.academyWeek !== wk) { h.academyWeek = wk; const r = gainXp(h, 1000); notes.push('trains at the War Academy (+1,000 XP)'); if (r.ups.length) announceLevel(h, r); }
    return notes;
  },
  // ---- caravans: garrison troops sent between your own towns
  linked(a, b) { return !!(a.built && a.built.waygate && b.built && b.built.waygate); },
  caravanDays(a, b) { return this.linked(a, b) ? 0 : Math.max(1, Math.ceil(U.cheb(a.x, a.y, b.x, b.y) / 12)); },
  sendCaravan(from, to, picks) { // picks: [{ i, n }] slots of from.garrison
    const troops = [];
    for (const { i, n } of picks) { const g = from.garrison[i]; if (!g || n <= 0) continue; const k = Math.min(n, g.n); troops.push({ u: g.u, n: k }); g.n -= k; if (g.n <= 0) from.garrison[i] = null; }
    if (!troops.length) return null;
    const c = { id: G.nextId++, owner: from.owner, from: from.id, to: to.id, troops, arrive: G.day + this.caravanDays(from, to) };
    if (c.arrive === G.day) { // through the Waygate: the troops step out in the other town at once
      c.troops = c.troops.filter(a => !addToArmy(to.garrison, a.u, a.n)); c.instant = true;
      if (!c.troops.length) return c;
      c.arrive = G.day + 1; c.waited = true; // whoever did not fit waits outside for room
    }
    (G.convoys = G.convoys || []).push(c); return c;
  },
  // called each new day: caravans that have arrived join the garrison (or turn back if the town was lost)
  deliverCaravans() {
    const notes = [];
    for (const c of (G.convoys || [])) {
      if (c.arrive > G.day) continue;
      const to = G.objs[c.to], from = G.objs[c.from];
      const desc = c.troops.map(a => `${U.fmt(a.n)} ${a.n === 1 ? UNITS[a.u].name : plural(a.u)}`).join(', ');
      if (!to || to.owner !== c.owner) {
        if (from && from.owner === c.owner && !c.returning) { c.returning = true; [c.from, c.to] = [c.to, c.from]; c.arrive = G.day + this.caravanDays(to || from, from); notes.push({ own: c.owner, text: `🐫 ${to ? to.name : 'The town'} has fallen: the caravan (${desc}) turns back to ${from.name}.` }); continue; }
        c.done = true; notes.push({ own: c.owner, text: `💀 A caravan (${desc}) had nowhere left to go and was lost.` }); continue;
      }
      c.troops = c.troops.filter(a => !addToArmy(to.garrison, a.u, a.n));
      if (c.troops.length) { c.arrive = G.day + 1; if (!c.waited) notes.push({ own: c.owner, text: `🐫 The garrison of ${to.name} is full: part of a caravan waits outside until there is room.` }); c.waited = true; }
      else { c.done = true; notes.push({ own: c.owner, text: `🐫 A caravan reached ${to.name}: ${desc} join the garrison.` }); }
    }
    G.convoys = (G.convoys || []).filter(c => !c.done);
    return notes;
  },
  weekly(t) { for (let k = 1; k <= 5; k++) if (t.built['d' + k]) t.avail['d' + k] = (t.avail['d' + k] || 0) + Town.growth(t, k); },
  income(t) { return { gold: (t.built.hall3 ? 2000 : t.built.hall2 ? 1000 : 500) + (t.built.treasury ? 500 : 0) + (t.built.wonder ? 2000 : 0) + (t.built.special && t.faction === 'dune' ? 750 : 0), wood: t.built.silo ? 1 : 0, ore: t.built.silo ? 1 : 0, crystal: t.built.silo ? 1 : 0 }; },
  defBonus(t) { return t.type === 'town' ? (t.built.fort3 ? 6 : t.built.fort2 ? 3 : 0) + (t.built.lookout ? 2 : 0) : 2; },
  rates(owner) { const g = Object.values(G.objs).some(o => o.type === 'town' && o.owner === owner && o.built.tradeguild); return { buy: r => Math.round(MARKET.buy[r] * (g ? 0.7 : 1)), sell: r => Math.round(MARKET.sell[r] * (g ? 1.6 : 1)) }; },
  unitFor(t, tier) { return FACTIONS[t.faction].units[tier - 1]; },
  upgOptions(t, tier) { return UPGRADE_OF[Town.unitFor(t, tier)] || []; },
  upgraded(t, tier) { return !!t.built['u' + tier]; },
  // what the dwelling offers: the base unit plus both upgrades once the dwelling is upgraded
  recruitOptions(t, tier) { const b = Town.unitFor(t, tier); return Town.upgraded(t, tier) ? [b, ...Town.upgOptions(t, tier)] : [b]; },
  defaultUnit(t, tier) { return Town.upgraded(t, tier) ? Town.upgOptions(t, tier)[(t.upg && t.upg[tier]) || 0] : Town.unitFor(t, tier); },
  upgCost(from, to) { const c = {}; for (const r of RES) { const d = (UNITS[to].cost[r] || 0) - (UNITS[from].cost[r] || 0); if (d > 0) c[r] = d; } return c; },
  // stacks (garrison or visiting hero) this town can upgrade
  upgradable(t) {
    const out = []; const v = Town.visitor(t);
    const scan = (army, who) => army.forEach((a, i) => { if (!a) return; for (let k = 1; k <= 5; k++) if (Town.upgraded(t, k) && Town.unitFor(t, k) === a.u) out.push({ army, i, who, tier: k, opts: Town.upgOptions(t, k) }); });
    scan(t.garrison, 'Garrison'); if (v) scan(v.army, v.name);
    return out;
  },
  upgradeStack(t, army, i, to) {
    const p = G.players[t.owner], a = army[i]; if (!a) return false;
    const c = Town.upgCost(a.u, to); if (!U.canAfford(p.res, c, a.n)) return false;
    U.pay(p.res, c, a.n);
    const same = army.findIndex((x, j) => x && j !== i && x.u === to);
    if (same >= 0) { army[same].n += a.n; army[i] = null; } else army[i] = { u: to, n: a.n };
    return true;
  },
  visitor(t) { return Object.values(G.heroes).find(h => h.alive && h.x === t.x && h.y === t.y && h.owner === t.owner); },
  recruit(t, tier, n, uid) {
    const p = G.players[t.owner]; const u = uid && Town.recruitOptions(t, tier).includes(uid) ? uid : Town.defaultUnit(t, tier); const key = 'd' + tier;
    n = Math.min(n, t.avail[key] || 0, U.maxAfford(p.res, UNITS[u].cost)); if (n <= 0) return 0;
    const v = Town.visitor(t);
    const ok = (v && addToArmy(v.army, u, n)) || addToArmy(t.garrison, u, n);
    if (!ok) return 0;
    U.pay(p.res, UNITS[u].cost, n); t.avail[key] -= n; return n;
  },
  convert(t) {
    const p = G.players[t.owner]; if (!U.canAfford(p.res, CONVERT_COST)) return false;
    U.pay(p.res, CONVERT_COST); t.faction = p.faction; t.avail = {}; t.upg = {};
    t.name = U.pick(FACTIONS[p.faction].towns.filter(n => !Object.values(G.objs).some(o => o.name === n))) || t.name;
    return true;
  },
  tavernOffer(owner, t) {
    G.tavern = G.tavern || {};
    let off = G.tavern[owner];
    const pool = Game.heroPool();
    if (!off || off.some(k => !pool.includes(k))) {
      off = (off || []).filter(k => pool.includes(k));
      const pref = pool.filter(k => k.startsWith(t.faction + ':') && !off.includes(k));
      while (off.length < 2 && pool.length > off.length) {
        const cand = off.length === 0 && pref.length ? U.pick(pref) : U.pick(pool.filter(k => !off.includes(k)));
        off.push(cand);
      }
      G.tavern[owner] = off;
    }
    return off;
  },
  hire(owner, t, key) {
    const p = G.players[owner];
    if (p.res.gold < HIRE_COST || Town.visitor(t) || Game.heroesOf(owner).length >= 4) return null;
    p.res.gold -= HIRE_COST;
    const h = Game.spawnHero(key, owner, t.x, t.y);
    if (Object.values(G.objs).some(o => o.type === 'town' && o.owner === owner && o.built.academy) && h.level < 3) { gainXp(h, XP_TABLE[3] - h.xp); if (!isHuman(owner)) aiSpendPoints(h); }
    G.tavern[owner] = G.tavern[owner].filter(k => k !== key);
    return h;
  },
};

// ---------- Town screen UI ----------
const TownUI = {
  el: null, t: null, tab: 'build',
  open(t) {
    this.t = t; this.el = document.getElementById('town'); this.el.hidden = false; Sound.music('town'); setTimeout(() => Tips.show('town'), 400);
    this.tab = this.tab || 'build';
    this.render();
    return new Promise(r => this._close = r);
  },
  close() { Sound.music('map'); this.el.hidden = true; Game.refreshHud(); MapView.dirty = true; Game.save(); const r = this._close; this._close = null; r && r(); },
  render() {
    const t = this.t, p = G.players[t.owner], F = FACTIONS[t.faction];
    const v = Town.visitor(t);
    const tabs = [['build', 'Build'], ['recruit', 'Recruit'], ['army', 'Army'], ['market', 'Market'], ['tavern', 'Tavern']];
    this.el.innerHTML = `<div class="town-top"><button class="btn icon" data-act="close" aria-label="Back to map">←</button>
      <div class="town-title"><h2>${t.name}</h2><small>${F.name}${t.builtToday ? ' · Built today' : ' · Can build today'}</small></div>
      <div class="town-res">${RES.map(r => `<span>${Royal.icon(r)} ${U.fmt(p.res[r])}</span>`).join('')}</div></div>
      <canvas class="town-view" id="townview"></canvas>
      <nav class="tabs">${tabs.map(([k, l]) => `<button class="tab${this.tab === k ? ' on' : ''}" data-tab="${k}">${l}</button>`).join('')}</nav>
      <div class="town-body" id="townbody"></div>`;
    this.el.querySelector('[data-act=close]').onclick = () => this.close();
    this.el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { this.tab = b.dataset.tab; this.render(); });
    const body = this.el.querySelector('#townbody');
    this['tab_' + this.tab](body, t, p, v);
    requestAnimationFrame(() => drawTownView(this.el.querySelector('#townview'), t));
  },
  // compact cost: gold first, then other resources as small chips
  costMini(cost, res) {
    const parts = RES.filter(r => cost[r]).map(r => `<span class="cm${(res[r] || 0) < cost[r] ? ' short' : ''}">${Royal.icon(r)}${cost[r] >= 1000 ? (cost[r] / 1000).toFixed(cost[r] % 1000 ? 1 : 0) + 'k' : cost[r]}</span>`);
    return parts.join('') || '<span class="cm">Free</span>';
  },
  bIconHtml(t, b) {
    const B = BUILDINGS[b];
    if (B.utier) return pimg(t.built[b] ? Town.defaultUnit(t, B.utier) : Town.upgOptions(t, B.utier)[0]) + '<span class="up-badge">⬆</span>';
    return B.tier ? pimg(Town.unitFor(t, B.tier)) : Royal.building(t.faction,b) || `<span class="t-emo">${Town.bIcon(t, b)}</span>`;
  },
  // compact stats with changes relative to the base unit
  statLine(uid, base) {
    const u = UNITS[uid], b = base ? UNITS[base] : null;
    const d = (k, v, bv) => b && v !== bv ? `<i class="${v > bv ? 'up' : 'down'}">${v > bv ? '+' : ''}${v - bv}</i>` : '';
    const dm = (u.dmg[0] + u.dmg[1]) / 2, bdm = b ? (b.dmg[0] + b.dmg[1]) / 2 : dm;
    return `<span>⚔️${u.atk}${d('a', u.atk, b && b.atk)}</span><span>🛡️${u.def}${d('d', u.def, b && b.def)}</span><span>❤️${u.hp}${d('h', u.hp, b && b.hp)}</span><span>💥${u.dmg[0]}–${u.dmg[1]}${b && dm !== bdm ? `<i class="${dm > bdm ? 'up' : 'down'}">${dm > bdm ? '▲' : '▼'}</i>` : ''}</span><span>👣${u.spd}${d('s', u.spd, b && b.spd)}</span>${u.shots ? `<span>🏹${u.shots}</span>` : ''}`;
  },
  abilityChips(uid, base) {
    const had = base ? UNITS[base].ab : [];
    return UNITS[uid].ab.filter(a => ABILITY_TEXT[a]).map(a => `<span class="ab-chip${had.includes(a) ? '' : ' new'}" title="${U.esc(ABILITY_TEXT[a])}">${had.includes(a) ? '' : '★ '}${ABILITY_TEXT[a]}</span>`).join('');
  },
  chooseUpgrade(t, tier, title) {
    const base = Town.unitFor(t, tier), opts = Town.upgOptions(t, tier);
    const pnl = UI.panel(`<h2>${title}</h2><p class="muted" style="margin:0">Pick the default upgrade for ${plural(base)}. You can still recruit or upgrade to the other one later.</p>
      <div class="upg-choice">${opts.map((uid, i) => { const u = UNITS[uid]; return `<button class="upg-card" data-c="${i}">${pimg(uid, 'big')}<b>${u.name}</b><small>${u.role || ''}</small><span class="rec-stats">${this.statLine(uid, base)}</span><span class="ab-list">${this.abilityChips(uid, base)}</span><span class="cost-mini">${this.costMini(u.cost, G.players[t.owner].res)} <span class="muted">each</span></span></button>`; }).join('')}</div>
      <div class="modal-actions"><button class="btn" data-c="x">Cancel</button></div>`, 'wide sheet');
    pnl.el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => pnl.close(b.dataset.c === 'x' ? null : +b.dataset.c));
    return pnl.promise;
  },
  tab_build(body, t, p) {
    const list = BUILD_ORDER.filter(b => !(['hall1', 'fort1', 'd1'].includes(b) && t.built[b]));
    const ready = list.filter(b => !t.built[b] && Town.reqsMet(t, b));
    const locked = list.filter(b => !t.built[b] && !Town.reqsMet(t, b));
    const built = list.filter(b => t.built[b]);
    const tile = (b, kind) => {
      const can = Town.canBuild(t, b);
      const foot = kind === 'built' ? '<span class="tb ok">✓ Built</span>' : kind === 'locked' ? '<span class="tb">🔒 Locked</span>' : `<span class="cost-mini">${this.costMini(BUILDINGS[b].cost, p.res)}</span>`;
      return `<button class="tile ${kind}${kind === 'ready' && can ? ' can' : ''}" data-b="${b}"><span class="t-ic">${this.bIconHtml(t, b)}</span><span class="t-name">${Town.bName(t, b)}</span>${foot}</button>`;
    };
    let html = '';
    if (t.builtToday) html += '<div class="note">🔨 You already built here today. New construction is possible tomorrow.</div>';
    if (t.faction !== p.faction) html += `<button class="note action" data-convert>${FACTIONS[p.faction].crest} Convert this town to ${FACTIONS[p.faction].name} · ${U.costStr(CONVERT_COST, p.res)}</button>`;
    if (ready.length) html += `<h3 class="sect-h">Ready to build</h3><div class="tiles">${ready.map(b => tile(b, 'ready')).join('')}</div>`;
    if (locked.length) html += `<h3 class="sect-h">Needs other buildings first</h3><div class="tiles">${locked.map(b => tile(b, 'locked')).join('')}</div>`;
    if (built.length) html += `<details class="built-list"${this.showBuilt ? ' open' : ''}><summary class="sect-h">Built (${built.length})</summary><div class="tiles">${built.map(b => tile(b, 'built')).join('')}</div></details>`;
    body.innerHTML = html;
    const det = body.querySelector('.built-list'); if (det) det.ontoggle = () => { this.showBuilt = det.open; };
    body.querySelectorAll('[data-b]').forEach(el => el.onclick = () => this.buildSheet(t, el.dataset.b));
    const c = body.querySelector('[data-convert]'); if (c) c.onclick = async () => {
      const ok = await UI.dialog({ title: 'Convert town?', body: `<p>${t.name} becomes a ${FACTIONS[p.faction].name} town. Buildings keep their level; unhired creatures are lost.</p><p>${U.costStr(CONVERT_COST, p.res)}</p>`, buttons: [{ label: 'Cancel', value: false }, { label: 'Convert', value: true, primary: true, disabled: !U.canAfford(p.res, CONVERT_COST) }] });
      if (ok && Town.convert(t)) { UI.toast(`${t.name} now flies your banner.`); this.render(); }
    };
  },
  async buildSheet(t, b) {
    const p = G.players[t.owner]; const B = BUILDINGS[b];
    const built = t.built[b], reqOk = Town.reqsMet(t, b), can = Town.canBuild(t, b);
    const why = built ? 'Already built.' : !reqOk ? `Requires ${Town.missing(t, b).join(' and ')}.` : t.builtToday ? 'You already built in this town today.' : !U.canAfford(p.res, B.cost) ? 'Not enough resources.' : '';
    const unit = B.tier ? Town.unitFor(t, B.tier) : B.utier ? Town.upgOptions(t, B.utier)[0] : null;
    const v = await UI.dialog({
      title: Town.bName(t, b), cls: 'sheet',
      body: `<div class="sheet-top"><span class="sheet-ic">${unit ? pimg(unit, 'big') : this.bIconHtml(t,b)}</span><div><p>${Town.bDesc(t, b)}</p>${built ? '' : `<p>${U.costStr(B.cost, p.res)}</p>`}${why ? `<p class="muted">${why}</p>` : ''}</div></div>`,
      buttons: [...(unit ? [{ label: 'Creature info', value: 'info' }] : []), { label: 'Close', value: 0 }, ...(built ? [] : [{ label: '🔨 Build', value: 'build', primary: true, disabled: !can }])],
    });
    if (v === 'info') { await showUnitInfo(unit); return this.buildSheet(t, b); }
    if (v === 'build' && B.utier) {
      const c = await this.chooseUpgrade(t, B.utier, `Build ${Town.bName(t, b)}`);
      if (c === null) return;
      if (Town.build(t, b, c)) { Sound.play('build'); UI.toast(`${Town.bName(t, b)} built. ${plural(Town.defaultUnit(t, B.utier))} are now the default.`, 3000); this.render(); }
      return;
    }
    if (v === 'build' && Town.build(t, b)) { Sound.play('build'); UI.toast(`${Town.bName(t, b)} built.`); this.render(); }
  },
  tab_recruit(body, t, p) {
    let tiles = '', any = false, total = 0;
    for (let k = 1; k <= 5; k++) {
      if (!t.built['d' + k]) continue; any = true;
      const uid = Town.defaultUnit(t, k), u = UNITS[uid], av = t.avail['d' + k] || 0; total += av;
      const mx = Math.min(av, U.maxAfford(p.res, u.cost));
      tiles += `<button class="tile rec${av ? '' : ' empty'}${mx ? ' can' : ''}" data-rec="${k}"><span class="t-ic big">${pimg(uid)}<span class="t-av">${av}</span></span><span class="t-name">${u.name}${Town.upgraded(t, k) ? ' <span class="up-mini">⬆</span>' : ''}</span><span class="cost-mini">${this.costMini(u.cost, p.res)}</span><span class="t-sub">${av ? (mx < av ? `can afford ${mx}` : 'all affordable') : `+${Town.growth(t, k)} next week`}</span></button>`;
    }
    if (!any) { body.innerHTML = '<p class="muted pad">No dwellings yet. Build one on the Build tab.</p>'; return; }
    const v = Town.visitor(t);
    body.innerHTML = `<div class="rec-bar"><span>${total} creatures available · joining ${v ? v.name : 'the garrison'}</span><button class="btn primary" data-recall ${total ? '' : 'disabled'}>Recruit all I can afford</button></div><div class="tiles wide">${tiles}</div>`;
    body.querySelectorAll('[data-rec]').forEach(el => el.onclick = () => this.recruitDialog(t, +el.dataset.rec));
    body.querySelector('[data-recall]').onclick = () => {
      let got = 0; for (let k = 5; k >= 1; k--) if (t.built['d' + k]) got += Town.recruit(t, k, 1e9);
      UI.toast(got ? `Recruited ${got} creatures.` : 'Nothing affordable, or no free army slots.'); this.render();
    };
  },
  recruitDialog(t, tier, pick) {
    const p = G.players[t.owner]; const opts = Town.recruitOptions(t, tier); const base = Town.unitFor(t, tier);
    const uid = pick && opts.includes(pick) ? pick : Town.defaultUnit(t, tier), u = UNITS[uid];
    const av = t.avail['d' + tier] || 0, mx = Math.min(av, U.maxAfford(p.res, u.cost));
    const chooser = opts.length > 1 ? `<div class="unit-pick">${opts.map(o => `<button class="up-opt${o === uid ? ' on' : ''}" data-u="${o}">${pimg(o, 'tiny')}<span>${UNITS[o].name}</span></button>`).join('')}</div>` : '';
    const pnl = UI.panel(`<h2>${plural(u.id)}</h2>${chooser}
      <div class="rec-head">${pimg(uid, 'big')}<div><div class="rec-stats">${this.statLine(uid, uid === base ? null : base)}<button class="linkbtn" data-info>Details</button></div>${u.role ? `<small class="muted">${u.role}</small>` : ''}<div class="ab-list">${this.abilityChips(uid, uid === base ? null : base)}</div></div></div>
      ${mx ? `<div class="rec-dlg"><div class="stepper"><button class="btn icon" data-d="-10">−10</button><button class="btn icon" data-d="-1">−</button><b id="recv">${mx}</b><button class="btn icon" data-d="1">+</button><button class="btn icon" data-d="10">+10</button></div>
      <input type="range" id="recn" min="1" max="${mx}" value="${mx}" aria-label="Number to recruit"><div class="muted">${av} available · you can afford ${mx}</div><div id="reccost"></div></div>`
      : `<p class="muted">${av ? 'You cannot afford any right now.' : `None available. ${Town.growth(t, tier)} more arrive at the start of next week.`}</p>`}
      <div class="modal-actions"><button class="btn" data-x>Close</button>${mx ? '<button class="btn primary" data-ok>Recruit</button>' : ''}</div>`, 'sheet');
    pnl.el.querySelector('[data-x]').onclick = () => pnl.close();
    pnl.el.querySelector('[data-info]').onclick = () => showUnitInfo(uid);
    pnl.el.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { pnl.close(); this.recruitDialog(t, tier, b.dataset.u); });
    if (!mx) return;
    const rng = pnl.el.querySelector('#recn'), upd = () => {
      const n = +rng.value; pnl.el.querySelector('#recv').textContent = n;
      const c = {}; for (const r of RES) if (u.cost[r]) c[r] = u.cost[r] * n; pnl.el.querySelector('#reccost').innerHTML = U.costStr(c, p.res);
      pnl.el.querySelector('[data-ok]').textContent = `Recruit ${n}`;
    };
    rng.oninput = upd; upd();
    pnl.el.querySelectorAll('[data-d]').forEach(bt => bt.onclick = () => { rng.value = U.clamp(+rng.value + +bt.dataset.d, 1, mx); upd(); });
    pnl.el.querySelector('[data-ok]').onclick = () => {
      const got = Town.recruit(t, tier, +rng.value, uid); pnl.close();
      UI.toast(got ? `${got} ${plural(uid)} join ${Town.visitor(t) ? Town.visitor(t).name : 'the garrison'}.` : 'No free army slot for that creature.'); this.render();
    };
  },
  tab_army(body, t, p, v) {
    body.innerHTML = '<div id="tx"></div>';
    const rows = [{ label: '🏰 Garrison', army: t.garrison }];
    if (v) rows.push({ label: `${v.pic} ${v.name}`, army: v.army, keepOne: true });
    armyExchange(body.querySelector('#tx'), rows, () => Game.refreshHud());
    const ups = Town.upgradable(t);
    if (ups.length) {
      body.insertAdjacentHTML('beforeend', `<h3 class="sect-h">Upgrade troops</h3><div class="upg-list">${ups.map((x, n) => { const a = x.army[x.i];
        return `<div class="upg-row"><span class="upg-from">${pimg(a.u, 'tiny')} ${U.fmt(a.n)} ${plural(a.u)} <small class="muted">· ${U.esc(x.who)}</small></span><span class="upg-btns">${x.opts.map(o => { const c = Town.upgCost(a.u, o); const tot = {}; for (const r in c) tot[r] = c[r] * a.n;
          return `<button class="btn" data-up="${n}" data-to="${o}" ${U.canAfford(p.res, tot) ? '' : 'disabled'}>${pimg(o, 'tiny')} ${UNITS[o].name}<small class="cost-mini">${this.costMini(tot, p.res)}</small></button>`; }).join('')}</span></div>`; }).join('')}</div>`);
      body.querySelectorAll('[data-up]').forEach(btn => btn.onclick = () => { const x = ups[+btn.dataset.up]; const before = x.army[x.i]; if (Town.upgradeStack(t, x.army, x.i, btn.dataset.to)) { UI.toast(`${U.fmt(before.n)} ${plural(before.u)} became ${plural(btn.dataset.to)}.`); this.render(); } });
    }
    this.caravanSection(body, t);
    if (!v) body.insertAdjacentHTML('beforeend', '<p class="muted pad">No hero is visiting. Move a hero into the town to swap troops.</p>');
    else body.insertAdjacentHTML('beforeend', `<div class="row-end"><button class="btn" data-hero>View ${v.name}</button></div>`);
    const hb = body.querySelector('[data-hero]'); if (hb) hb.onclick = async () => { await openHeroPanel(v); this.render(); };
  },
  caravanSection(body, t) {
    const others = AI.townsOf(t.owner).filter(o => o.type === 'town' && o !== t);
    const moving = (G.convoys || []).filter(c => c.owner === t.owner && (c.to === t.id || c.from === t.id));
    const line = c => `${c.troops.map(a => `${pimg(a.u, 'tiny')} ${U.fmt(a.n)}`).join(' ')} <small class="muted">${c.to === t.id ? `from ${U.esc((G.objs[c.from] || {}).name || '?')}, arriving day ${c.arrive}` : `to ${U.esc((G.objs[c.to] || {}).name || '?')}, arriving day ${c.arrive}`}${c.returning ? ' (returning)' : ''}</small>`;
    body.insertAdjacentHTML('beforeend', `<h3 class="sect-h">🐫 Send troops</h3>
      ${moving.length ? `<ul class="cv-list">${moving.map(c => `<li>${line(c)}</li>`).join('')}</ul>` : ''}
      ${others.length ? `<div class="row-end"><button class="btn primary" data-cv ${t.garrison.some(Boolean) ? '' : 'disabled'}>Send troops to another town</button></div>` : '<p class="muted pad">Capture another town to send troops between them by caravan.</p>'}
      ${others.length && !t.built.waygate ? '<p class="muted pad">Build a 🌀 Waygate here and in another town to move troops between them instantly.</p>' : ''}`);
    const b = body.querySelector('[data-cv]'); if (b) b.onclick = () => this.caravanDialog(t, others);
  },
  caravanDialog(t, others) {
    const stacks = t.garrison.map((g, i) => g && { g, i }).filter(Boolean);
    let dest = others.slice().sort((a, b) => Town.caravanDays(t, a) - Town.caravanDays(t, b))[0];
    const pnl = UI.panel(`<h2>🐫 Send troops</h2><p class="muted">Troops leave ${U.esc(t.name)}'s garrison and join the garrison where they arrive. Towns that both have a Waygate send them instantly; otherwise they travel by caravan.</p>
      <h3>Destination</h3><div class="cv-dest">${others.map(o => `<button class="btn${o === dest ? ' on' : ''}" data-to="${o.id}">${FACTIONS[o.faction].crest} ${U.esc(o.name)} <small>${Town.linked(t, o) ? '🌀 Instant' : `${Town.caravanDays(t, o)} day${Town.caravanDays(t, o) > 1 ? 's' : ''}`}</small></button>`).join('')}</div>
      <h3>Troops</h3><div class="cv-stacks">${stacks.map(({ g, i }) => `<div class="cv-row"><span class="cv-u">${pimg(g.u, 'tiny')} ${UNITS[g.u].name}</span><input type="range" min="0" max="${g.n}" value="${g.n}" data-i="${i}"><b class="cv-n" data-n="${i}">${g.n}</b><small class="muted">/ ${g.n}</small></div>`).join('')}</div>
      <div class="modal-actions"><button class="btn" data-x>Cancel</button><button class="btn primary" data-go>Send troops</button></div>`, 'wide');
    pnl.el.querySelectorAll('input[type=range]').forEach(r => r.oninput = () => { pnl.el.querySelector(`[data-n="${r.dataset.i}"]`).textContent = r.value; });
    pnl.el.querySelectorAll('[data-to]').forEach(btn => btn.onclick = () => { dest = G.objs[btn.dataset.to]; pnl.el.querySelectorAll('[data-to]').forEach(x => x.classList.toggle('on', x === btn)); });
    pnl.el.querySelector('[data-x]').onclick = () => pnl.close();
    pnl.el.querySelector('[data-go]').onclick = () => {
      const picks = [...pnl.el.querySelectorAll('input[type=range]')].map(r => ({ i: +r.dataset.i, n: +r.value }));
      const c = Town.sendCaravan(t, dest, picks); if (!c) { UI.toast('Choose some troops to send.'); return; }
      pnl.close(); Sound.play(c.instant ? 'spell' : 'coin');
      UI.toast(c.instant ? (c.troops.length ? `🌀 Through the Waygate to ${dest.name}. Its garrison is full, so some troops wait outside for room.` : `🌀 The troops step through the Waygate and join the garrison of ${dest.name}.`) : `🐫 Caravan on its way to ${dest.name}, arriving on day ${c.arrive}.`, 3500); Game.save(); this.render();
    };
  },
  tab_market(body, t, p) {
    const own = Object.values(G.objs).some(o => o.type === 'town' && o.owner === t.owner && o.built.market);
    if (!own) { body.innerHTML = '<p class="muted pad">Build a Marketplace in any of your towns to trade.</p>'; return; }
    body.innerHTML = `<div class="market">${['wood', 'ore', 'crystal'].map(r => `<div class="mk-row"><span class="mk-res">${Royal.icon(r)} ${RES_NAME[r]} <small class="muted">you have ${p.res[r]}</small></span>
      <button class="btn" data-buy="${r}" data-n="1">Buy 1 · ${Town.rates(t.owner).buy(r)}g</button><button class="btn" data-buy="${r}" data-n="5">Buy 5</button>
      <button class="btn" data-sell="${r}" data-n="1">Sell 1 · ${Town.rates(t.owner).sell(r)}g</button><button class="btn" data-sell="${r}" data-n="5">Sell 5</button></div>`).join('')}</div>`;
    body.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => { const r = b.dataset.buy, n = +b.dataset.n; const pr = Town.rates(t.owner).buy(r); if (p.res.gold >= pr * n) { p.res.gold -= pr * n; p.res[r] += n; this.render(); } else UI.toast('Not enough gold.'); });
    body.querySelectorAll('[data-sell]').forEach(b => b.onclick = () => { const r = b.dataset.sell, n = +b.dataset.n; if (p.res[r] >= n) { p.res[r] -= n; p.res.gold += Town.rates(t.owner).sell(r) * n; this.render(); } else UI.toast(`Not enough ${RES_NAME[r].toLowerCase()}.`); });
  },
  tab_tavern(body, t, p, v) {
    if (!t.built.tavern) { body.innerHTML = '<p class="muted pad">This town has no Tavern.</p>'; return; }
    const count = Object.values(G.heroes).filter(h => h.alive && h.owner === t.owner).length;
    const offer = Town.tavernOffer(t.owner, t);
    body.innerHTML = `<p class="muted pad">Heroes for hire this week. You lead ${count} of 4 possible heroes.${v ? ' A hero is in town, so a new one cannot arrive until they leave.' : ''}</p><div class="cards">${offer.map(k => {
      const [f, i] = k.split(':'); const tpl = HEROES[f][+i]; const fallen = G.fallen && G.fallen[k];
      return `<div class="card"><div class="c-ic">${heroKeyImg(k)}</div><div class="c-tx"><b>${tpl.name}</b><small>${CLASS_NAME[f][tpl.cls]} of ${FACTIONS[f].name}${fallen ? ` · Level ${fallen.level} veteran` : ''}<br>Starts with: ${CLASS_START[f][tpl.cls].map(s => pickInfo(s).name).join(', ')}</small><div>${U.costStr({ gold: HIRE_COST }, p.res)}</div></div>
        <button class="btn primary" data-hire="${k}" ${p.res.gold >= HIRE_COST && !v && count < 4 ? '' : 'disabled'}>Hire</button></div>`;
    }).join('')}</div>`;
    body.querySelectorAll('[data-hire]').forEach(b => b.onclick = () => { const h = Town.hire(t.owner, t, b.dataset.hire); if (h) { UI.toast(`${h.name} joins your cause.`); Game.selectHero(h); this.render(); } });
  },
};

// Painted town skyline for the town screen
function drawTownView(cv, t) {
  if (!cv) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1); const w = cv.clientWidth, h = cv.clientHeight;
  cv.width = w * dpr; cv.height = h * dpr; const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
  const F = FACTIONS[t.faction]; const tb = TERRAIN[F.terrain].base;
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  if (t.faction === 'grave') { sky.addColorStop(0, '#2a2338'); sky.addColorStop(1, '#6b5d73'); }
  else if (t.faction === 'iron') { sky.addColorStop(0, '#5c2a1c'); sky.addColorStop(1, '#d98a4e'); }
  else { sky.addColorStop(0, '#5d8fc9'); sky.addColorStop(1, '#f1d9a8'); }
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  // distant hills
  ctx.fillStyle = `rgba(${tb[0] * 0.6},${tb[1] * 0.6},${tb[2] * 0.6},0.8)`;
  ctx.beginPath(); ctx.moveTo(0, h * 0.7); for (let x = 0; x <= w; x += 20) ctx.lineTo(x, h * 0.62 + Math.sin(x * 0.013 + t.x) * h * 0.06); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill();
  ctx.fillStyle = `rgb(${tb[0]},${tb[1]},${tb[2]})`; ctx.fillRect(0, h * 0.8, w, h * 0.2);
  // buildings as a skyline
  const order = ['d1', 'd2', 'tavern', 'd3', 'market', 'special', 'd4', 'silo', 'd5'];
  const built = order.filter(b => t.built[b]);
  const cx = w / 2, gy = h * 0.84;
  const lvl = t.built.fort3 ? 3 : t.built.fort2 ? 2 : 1;
  if (Art.ok) {
    const f = t.faction; const D = k => Art.get('d:' + k);
    const scale = Math.min(1.05, h / 165, w / 430);
    const city=Royal[f];
    if(city){
      const band=Math.min(city.height,city.width*h/w);
      ctx.drawImage(city,0,(city.height-band)*.45,city.width,band,0,0,w,h);
      const haze=ctx.createLinearGradient(0,0,0,h);
      haze.addColorStop(0,'#10213700');haze.addColorStop(1,'#091727bb');
      ctx.fillStyle=haze;ctx.fillRect(0,0,w,h);
    }
    // ground texture strip
    const pat = Art.pattern(ctx, F.terrain, 0.8); if (pat) { ctx.fillStyle = pat; ctx.fillRect(0, h * 0.78, w, h * 0.22); }
    const back = [], front = [];
    built.forEach((b, i) => {
      const off = (i >> 1) + 1, sideX = i % 2 === 0 ? cx - off * 62 * scale - 40 * scale : cx + off * 62 * scale + 40 * scale;
      const key = BUILDINGS[b].tier ? `bld_${f}${((BUILDINGS[b].tier - 1) % 4) + 1}` : b === 'special' ? (f === 'grave' ? 'bld_grave3' : 'shrine') : b === 'market' ? 'stable' : b === 'tavern' ? `bld_${f}2` : `bld_${f}4`;
      (i % 4 < 2 ? back : front).push({ key, x: sideX, y: gy - (i % 4 < 2 ? 10 * scale : -4 * scale), lbl: b });
    });
    for (const it of back) drawImg(ctx, D(it.key), it.x, it.y, 78 * scale, 70 * scale);
    if (lvl >= 2) { drawImg(ctx, D('fort'), cx - 70 * scale, gy - 8 * scale, 60 * scale, 105 * scale); drawImg(ctx, D('fort'), cx + 70 * scale, gy - 8 * scale, 60 * scale, 105 * scale); }
    drawImg(ctx, D(`town_${f}2`), cx - 34 * scale, gy - 4 * scale, 96 * scale, 90 * scale);
    drawImg(ctx, D(`town_${f}`), cx + 22 * scale, gy + 6 * scale, 118 * scale, 110 * scale);
    for (const it of front) drawImg(ctx, D(it.key), it.x, it.y, 78 * scale, 70 * scale);
    drawFlag(ctx, cx + 22 * scale, gy - 90 * scale, G.players[t.owner] ? PLAYER_COLORS[t.owner] : NEUTRAL_COLOR, 60 * scale);
    return;
  }
  built.forEach((b, i) => {
    const sideX = i % 2 === 0 ? cx - 90 - (i >> 1) * 52 : cx + 90 + (i >> 1) * 52;
    const bh = 34 + (BUILDINGS[b].tier || 2) * 7;
    ctx.fillStyle = F.stone; ctx.fillRect(sideX - 18, gy - bh, 36, bh);
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(sideX + 6, gy - bh, 12, bh);
    ctx.fillStyle = F.roof; ctx.beginPath(); ctx.moveTo(sideX - 22, gy - bh); ctx.lineTo(sideX, gy - bh - 22); ctx.lineTo(sideX + 22, gy - bh); ctx.fill();
    ctx.font = '16px ' + EMOJI_FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(Town.bIcon(t, b), sideX, gy - bh / 2);
  });
  drawCastle(ctx, cx, gy + 4, 70 + lvl * 14, G.players[t.owner] ? PLAYER_COLORS[t.owner] : NEUTRAL_COLOR, t.faction, lvl);
}
