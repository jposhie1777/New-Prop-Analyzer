'use strict';
// ===== First-time tips, mid-game story events and optional bonus goals =====

// ---- tips: a small card the first time something new appears
const TIPS = {
  map: ['The adventure map', 'Tap a tile to plan a route, then tap it again (or ▶ March) to move. Long routes carry on over several days: press 🚶 Continue journey each morning. 🗺️ shows the whole kingdom.'],
  town: ['Your town', 'You may build one structure per day. Dwellings raise new troops every week; upgrading a dwelling lets you pick between two upgraded units. Recruit from the Army tab.'],
  battle: ['Battle', 'Tap a lit tile to move, tap an enemy to preview the attack, and tap again to confirm. Your hero can strike or cast one spell each round. ⚡ Auto lets the battle finish itself.'],
  skills: ['Hero skills', 'Each level brings a skill point. Skills have several ranks; the toggle shows only the ones you can learn right now.'],
  campaign: ['Campaign goals', 'Every 🎯 goal must be met to win. ⭐ Bonus goals are optional: each one met rewards your heroes in the next mission. Tap the 🎯 bar for details.'],
  event: ['Story events', 'Now and then something happens on the road: pleas for help, rivals, merchants. Side quests appear under 🎯 Objectives.'],
};
const Tips = {
  queue: [], showing: false,
  show(k) {
    if (!Settings.tips || !TIPS[k] || Settings.seenTips.includes(k) || this.queue.includes(k)) return;
    this.queue.push(k); this.next();
  },
  next() {
    if (this.showing || !this.queue.length) return;
    const k = this.queue.shift(); this.showing = true;
    Settings.set('seenTips', [...Settings.seenTips, k]);
    const el = document.createElement('div'); el.className = 'tipcard'; el.setAttribute('role', 'status');
    el.innerHTML = `<b>💡 ${TIPS[k][0]}</b><p>${TIPS[k][1]}</p><div class="tip-act"><button class="btn small" data-off>Hide all tips</button><button class="btn small primary" data-ok>Got it</button></div>`;
    document.body.appendChild(el);
    const done = () => { el.remove(); this.showing = false; setTimeout(() => this.next(), 300); };
    el.querySelector('[data-ok]').onclick = done; setTimeout(() => { if (el.isConnected) done(); }, 15000);
    el.querySelector('[data-off]').onclick = () => { Settings.set('tips', false); this.queue = []; done(); };
  },
  reset() { Settings.set('seenTips', []); Settings.set('tips', true); },
};

// ---- story events
const Events = {
  // picked when a game is made (Math.random is seeded for campaign missions, so each mission has its own story)
  setup() {
    const pool = U.shuffle(['plea', 'caravan', 'deserters', 'festival']);
    const list = [{ k: 'ambush', day: 3 }, { k: 'rival', day: U.rand(9, 13) }, ...pool.slice(0, 2).map(k => ({ k, day: k === 'plea' ? U.rand(3, 6) : U.rand(5, 11) }))];
    G.events = list.map(e => ({ ...e, state: 'wait' }));
  },
  active() { return (G.events || []).filter(e => e.state === 'active'); },
  quests() { return (G.events || []).filter(e => e.quest); },
  home() { return AI.townsOf(0).find(t => t.type === 'town') || AI.townsOf(0)[0]; },
  busy: false,
  // called at the start of each player day and after moves
  async check(trigger) {
    if (!G || G.over || !G.events || this.busy || G.cur !== 0) return;
    this.busy = true;
    try {
      for (const e of G.events) {
        if (G.over) break;
        if (e.state === 'wait') {
          if (e.k === 'ambush') { if (trigger === 'move') await this.ambush(e); continue; }
          if (G.day >= e.day && trigger === 'day') await this.start(e);
        } else if (e.state === 'active') await this.progress(e);
      }
    } catch (err) { Diag.report('event', err); }
    this.busy = false;
  },
  intro(title, body, buttons) { Sound.play('event'); Tips.show('event'); return UI.dialog({ title, body, cls: 'event', buttons: buttons || [{ label: 'Continue', value: 1, primary: true }] }); },
  async start(e) {
    const home = this.home();
    switch (e.k) {
      case 'plea': {
        const towns = Object.values(G.objs).filter(o => o.type === 'town' && o.owner < 0);
        if (!towns.length || !home) { e.state = 'done'; return; }
        const t = towns.sort((a, b) => U.cheb(a.x, a.y, home.x, home.y) - U.cheb(b.x, b.y, home.x, home.y))[0];
        Object.assign(e, { state: 'active', quest: true, town: t.id, until: G.day + 12, gold: 3000 + G.day * 150 });
        await this.intro(`📨 A plea from ${t.name}`, `<p>Riders from ${t.name} bring word: bandit lords hold the town and its people suffer. "Free us within twelve days and our coffers are yours."</p><p class="muted">Side quest: capture ${t.name} by day ${e.until}. Reward: ${U.fmt(e.gold)} gold and volunteers.</p>`);
        break;
      }
      case 'rival': {
        const et = AI.townsOf(1).find(t => t.type === 'town');
        if (!et || !G.players[1].alive) { e.state = 'done'; return; }
        const key = Game.heroPool().find(k => k.startsWith(G.players[1].faction)) || Game.heroPool()[0];
        if (!key) { e.state = 'done'; return; }
        const [x, y] = Campaign.freeTileNear(et.x, et.y);
        const r = Game.spawnHero(key, 1, x, y); r.rival = true;
        const mine = Math.max(...Game.heroesOf(0).map(h => armyPower(h.army, h)), 2000);
        const fu = FACTIONS[r.faction].units; r.army = new Array(7).fill(null);
        const target = mine * { easy: 0.6, normal: 0.75, hard: 0.9, brutal: 1.05 }[G.difficulty || 'normal'];
        [0.35, 0.3, 0.2, 0.15].forEach((sh, k) => { r.army[k] = { u: fu[k], n: Math.max(1, Math.round(target * sh / UNITS[fu[k]].val)) }; });
        gainXp(r, XP_TABLE[Math.min(19, Math.max(...Game.heroesOf(0).map(h => h.level)) + 1)] - r.xp); aiSpendPoints(r);
        Object.assign(e, { state: 'active', quest: true, hero: r.id, name: r.name, gold: 4000 + G.day * 100 });
        await this.intro(`⚔️ A rival rides out`, `<p>${r.name}, champion of the ${G.players[1].name}, has sworn to bring you down and rides from ${et.name} with a hand-picked army.</p><p class="muted">Side quest: defeat ${r.name}. Reward: ${U.fmt(e.gold)} gold and a trophy.</p>`);
        break;
      }
      case 'caravan': {
        if (!home) { e.state = 'done'; return; }
        let spot = null;
        for (let r = 2; r < 6 && !spot; r++) for (let k = 0; k < 30 && !spot; k++) { const x = home.x + U.rand(-r, r), y = home.y + U.rand(-r, r); if (x < 0 || y < 0 || x >= G.W || y >= G.H) continue; const i = y * G.W + x; if (!G.obs[i] && !Game.objAt.has(i) && !Game.heroAt(x, y) && Game.findPath({ x: home.x, y: home.y, faction: G.players[0].faction }, x, y)) spot = [x, y]; }
        if (!spot) { e.state = 'done'; return; }
        const owned = new Set(Object.values(G.heroes).flatMap(h => h.arts));
        const pool = U.shuffle(Object.keys(ARTIFACTS).filter(k => !owned.has(k)));
        const wares = pool.sort((a, b) => !!ARTIFACTS[b].set - !!ARTIFACTS[a].set).slice(0, 2).map(k => ({ k, price: ARTIFACTS[k].set ? 4500 : 3500 }));
        const o = { id: G.nextId++, type: 'caravan', x: spot[0], y: spot[1], wares, until: G.day + 7 };
        G.objs[o.id] = o; Game.objAt.set(spot[1] * G.W + spot[0], o); MapView.dirty = true;
        Object.assign(e, { state: 'active', obj: o.id, until: o.until });
        await this.intro('🐫 A merchant caravan', `<p>A caravan of far-travelled merchants has set up camp near ${home.name}. They have rare goods, and they leave in seven days.</p>`);
        MapView.centerOn(spot[0], spot[1], true);
        break;
      }
      case 'deserters': {
        const others = FACTION_IDS.filter(f => f !== G.players[0].faction);
        const f = U.pick(others), u = FACTIONS[f].units[U.rand(1, 2)];
        const n = Math.max(3, Math.round((1400 + G.day * 160) / UNITS[u].val)), cost = Math.round(n * (UNITS[u].cost.gold || 100) * 0.6 / 100) * 100;
        e.state = 'done';
        const can = G.players[0].res.gold >= cost;
        const v = await this.intro('🏳️ Deserters at the gate', `<p>${n} ${plural(u)} have abandoned a lost war and offer you their swords for ${U.fmt(cost)} gold.</p><p class="muted">Troops of another faction can lower your army's morale.</p>`,
          [{ label: 'Send them away', value: 'no' }, { label: `Hire them (${U.fmt(cost)} 🪙)`, value: 'yes', primary: true, disabled: !can }]);
        if (v !== 'yes') return;
        const h = Game.sel && Game.sel.alive ? Game.sel : Game.heroesOf(0)[0];
        if (h && addToArmy(h.army, u, n)) { G.players[0].res.gold -= cost; UI.toast(`${n} ${plural(u)} join ${h.name}.`); }
        else if (home && addToArmy(home.garrison, u, n)) { G.players[0].res.gold -= cost; UI.toast(`${n} ${plural(u)} join the garrison of ${home.name}.`); }
        else UI.toast('No room in any army: the deserters move on.');
        break;
      }
      case 'festival': {
        e.state = 'done'; let total = 0;
        for (const t of AI.townsOf(0)) if (t.type === 'town') for (let k = 1; k <= 5; k++) if (t.built['d' + k]) { const extra = Math.ceil(Town.growth(t, k) * 0.5); t.avail['d' + k] = (t.avail['d' + k] || 0) + extra; total += extra; }
        await this.intro('🎉 Harvest festival', `<p>A rich harvest fills the granaries and young people flock to your banners. ${total ? `${total} extra recruits wait in your dwellings.` : 'Build dwellings to make the most of times like these.'}</p>`);
        break;
      }
    }
    Game.refreshHud();
  },
  async progress(e) {
    switch (e.k) {
      case 'plea': {
        const t = G.objs[e.town];
        if (t && t.owner === 0) {
          e.state = 'done'; e.won = true; G.players[0].res.gold += e.gold;
          const u = FACTIONS[t.faction].units[1], n = Math.max(4, Math.round(900 / UNITS[u].val) + G.day);
          if (!addToArmy(t.garrison, u, n)) addToArmy((Game.heroesOf(0)[0] || {}).army || [], u, n);
          Sound.play('treasure'); await UI.dialog({ title: `🎉 ${t.name} is free`, cls: 'victory', body: `<p>The people of ${t.name} cheer their liberators and open their coffers: <b>${U.fmt(e.gold)} gold</b>, and ${n} ${plural(u)} volunteer for your cause.</p>`, buttons: [{ label: 'Onward', value: 1, primary: true }] });
        } else if (G.day > e.until || (t && t.owner === 1)) { e.state = 'done'; e.failed = true; UI.toast(`📨 ${t ? t.name : 'The town'} no longer waits for you. The plea went unanswered.`, 4000); }
        break;
      }
      case 'rival': {
        const r = G.heroes[e.hero];
        if (!r || !r.alive) {
          e.state = 'done'; e.won = true; G.players[0].res.gold += e.gold;
          const h = Game.heroesOf(0).sort((a, b) => b.level - a.level)[0];
          const trophy = U.pick(['amulet', 'charm', 'banner', 'sword', 'shield']);
          if (h) h.arts.push(trophy);
          Sound.play('treasure'); await UI.dialog({ title: `🏆 ${e.name} is defeated`, cls: 'victory', body: `<p>The rival champion has fallen. Their war chest of <b>${U.fmt(e.gold)} gold</b> is yours${h ? `, and ${h.name} takes the ${ARTIFACTS[trophy].icon} ${ARTIFACTS[trophy].name} as a trophy` : ''}.</p>`, buttons: [{ label: 'Onward', value: 1, primary: true }] });
        }
        break;
      }
      case 'caravan': {
        const o = G.objs[e.obj];
        if (!o) { e.state = 'done'; break; }
        if (G.day > e.until) { Game.removeObj(o); e.state = 'done'; UI.toast('🐫 The merchant caravan has moved on.', 3000); }
        break;
      }
    }
  },
  async ambush(e) {
    if (G.day < 3) return;
    const h = Game.sel; if (!h || !h.alive || h.owner !== 0) return;
    const cp = G.cps[G.region[h.y * G.W + h.x]]; const own = cp && G.objs[cp.obj];
    if (!cp || cp.danger < 2 || (own && own.owner === 0)) return;
    const spots = DIRS8.map(([dx, dy]) => [h.x + dx, h.y + dy]).filter(([x, y]) => x >= 0 && y >= 0 && x < G.W && y < G.H && !G.obs[y * G.W + x] && !Game.objAt.has(y * G.W + x) && !Game.heroAt(x, y));
    if (!spots.length) return;
    e.state = 'done';
    const [x, y] = U.pick(spots); const m = monsterFromPower(Math.max(600, armyPower(h.army, h) * 0.5));
    const o = { id: G.nextId++, type: 'monster', x, y, unit: m.unit, count: m.count };
    G.objs[o.id] = o; Game.objAt.set(y * G.W + x, o); MapView.dirty = true;
    const toll = 500 + Math.floor(G.day / 7) * 500, can = G.players[0].res.gold >= toll;
    const v = await this.intro('⚠️ Ambush!', `<p>${U.countWord(o.count)} ${plural(o.unit)} burst from cover around ${h.name}!</p>`,
      [{ label: `Pay them off (${U.fmt(toll)} 🪙)`, value: 'pay', disabled: !can }, { label: '⚡ Quick battle', value: 'quick' }, { label: '⚔️ Fight', value: 'fight', primary: true }]);
    if (v === 'pay') { G.players[0].res.gold -= toll; Game.removeObj(o); UI.toast('The ambushers take the gold and melt away.'); Game.refreshHud(); return; }
    await Game.battle(h, { kind: 'monster', obj: o }, v === 'quick');
  },
  // the caravan's market
  async caravan(h, o) {
    const p = G.players[0];
    const v = await UI.dialog({ title: '🐫 Merchant caravan', body: `<p>"Rare goods from distant lands, friend. We leave on day ${o.until + 1}."</p>${o.wares.length ? '' : '<p class="muted">They have sold everything.</p>'}`,
      buttons: [...o.wares.map((w, i) => ({ label: `${ARTIFACTS[w.k].icon} ${ARTIFACTS[w.k].name} <small>${ARTIFACTS[w.k].desc}${ARTIFACTS[w.k].set ? ` · ${ART_SETS[ARTIFACTS[w.k].set].name}` : ''}</small> · ${U.fmt(w.price)} 🪙`, value: i, disabled: p.res.gold < w.price })), { label: 'Leave', value: 'x', primary: true }] });
    if (v === 'x' || v === undefined) return;
    const w = o.wares[v]; if (!w || p.res.gold < w.price) return;
    p.res.gold -= w.price; h.arts.push(w.k); if (ARTIFACTS[w.k].mp) h.mp += ARTIFACTS[w.k].mp; o.wares.splice(v, 1);
    Sound.play('coin'); UI.toast(`${h.name} buys the ${ARTIFACTS[w.k].name}.`); Game.refreshHud();
    return this.caravan(h, o);
  },
  // text lines for the objectives screen
  questLines() {
    return this.quests().map(e => {
      const st = e.state === 'done' ? (e.won ? '✅' : '❌') : '📜';
      if (e.k === 'plea') { const t = G.objs[e.town]; return `<li class="${e.won ? 'done' : ''}"><span>${st} Free ${t ? t.name : 'the town'}</span><b>${e.state === 'active' ? `by day ${e.until}` : e.won ? 'Done' : 'Missed'}</b></li>`; }
      if (e.k === 'rival') return `<li class="${e.won ? 'done' : ''}"><span>${st} Defeat ${e.name}</span><b>${e.won ? 'Done' : 'At large'}</b></li>`;
      return '';
    }).join('');
  },
};

// ---- optional bonus goals in campaign missions
const Bonus = {
  setup(st, idx, M) {
    const survive = M.obj.some(o => o.t === 'survive');
    st.bonus = [survive ? { t: 'keep' } : { t: 'fast', by: 28 + idx * 4 }, { t: 'nolose' }, { t: 'quests' }];
  },
  status(b) {
    const st = G.campaign;
    switch (b.t) {
      case 'fast': return { done: G.day <= b.by, failed: G.day > b.by, text: `Win by day ${b.by}`, prog: `Day ${G.day}/${b.by}` };
      case 'keep': return { done: !st.townLost, failed: !!st.townLost, text: 'Never lose a town', prog: st.townLost ? 'Lost' : 'Holding' };
      case 'nolose': return { done: !st.heroLost, failed: !!st.heroLost, text: 'No hero falls in battle', prog: st.heroLost ? 'A hero fell' : 'All alive' };
      case 'quests': { const q = Events.quests(); const won = q.filter(e => e.won).length, failed = q.some(e => e.failed); return { done: q.length > 0 && won === q.length, failed, text: 'Complete every side quest', prog: q.length ? `${won}/${q.length}` : 'None yet' }; }
    }
    return { done: false, text: '?', prog: '' };
  },
  html() {
    const st = G.campaign; if (!st || !st.bonus) return '';
    return `<h3 class="bonus-h">⭐ Bonus goals <small class="muted">optional: each rewards your heroes</small></h3><ul class="obj-list bonus">${st.bonus.map(b => { const s = this.status(b); return `<li class="${s.done && !s.failed ? 'done' : s.failed ? 'failed' : ''}"><span>${s.failed ? '✖' : '⭐'} ${s.text}</span><b>${s.prog}</b></li>`; }).join('')}${Events.questLines()}</ul>`;
  },
  // applied when a mission is won, before heroes are carried forward
  reward(st, keep) {
    if (!st.bonus) return [];
    const got = st.bonus.filter(b => { const s = this.status(b); return !s.failed && (b.t === 'fast' ? G.day <= b.by : s.done); });
    const xp = 700 * (st.idx + 1), lines = [];
    for (const b of got) {
      const s = this.status(b);
      if (b.t === 'quests' && keep[0]) {
        const owned = new Set(keep.flatMap(h => h.arts)); const pool = Object.keys(ARTIFACTS).filter(k => ARTIFACTS[k].set && !owned.has(k));
        const art = pool.length ? U.pick(pool) : 'crown'; keep[0].arts.push(art); lines.push(`⭐ ${s.text}: ${keep[0].name} receives the ${ARTIFACTS[art].icon} ${ARTIFACTS[art].name}`);
      } else { for (const h of keep) gainXp(h, xp); lines.push(`⭐ ${s.text}: +${U.fmt(xp)} experience for each hero`); }
    }
    return lines;
  },
};
