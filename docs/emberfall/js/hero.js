'use strict';
// ===== Heroes: stats, progression, reputation, hero screen, army exchange =====

function createHero(tpl, faction, owner, x, y) {
  const might = tpl.cls === 'might';
  const h = {
    id: 'h' + (G.nextHeroId++), name: tpl.name, pic: tpl.pic, faction, cls: tpl.cls, owner, x, y,
    level: 1, xp: 0, atk: might ? 2 : 0, def: might ? 2 : 1, sp: might ? 1 : 2, kn: might ? 1 : 2,
    mana: 0, sk: {}, spells: [], spr: {}, points: 0, army: new Array(7).fill(null), arts: [], mercy: 0, wrath: 0,
    mp: 0, alive: true, visited: {},
  };
  for (const s of CLASS_START[faction][tpl.cls]) { if (s.startsWith('sp_')) { h.spells.push(s); h.spr[s] = 1; } else h.sk[s] = 1; }
  const fl = (FACTIONS[faction].lines || [])[0]; if (fl) h.sk[fl] = Math.max(1, h.sk[fl] || 0); // faction specialty
  h.mana = maxMana(h); h.mp = maxMp(h);
  return h;
}
// older saves stored skills as a flat list
function migrateHero(h) {
  if (!h.sk) { h.sk = {}; for (const k of h.skills || []) if (SKILL_LINES[k]) h.sk[k] = 1; delete h.skills; }
  if (!h.spr) { h.spr = {}; for (const k of h.spells) h.spr[k] = 1; }
  if (h.faction === 'grave' && !h.sk.necromancy) h.sk.necromancy = 1;
  return h;
}
function heroTotal(h, key) { return (h[key] || 0) + artSum(h, key); }
function skRank(h, id) { return (h && h.sk && h.sk[id]) || 0; }
function skVal(h, id) { const r = skRank(h, id); return r ? SKILL_LINES[id].vals[r - 1] : 0; }
function heroHas(h, id) { return skRank(h, id) > 0; }
function spellRank(h, id) { return (h.spr && h.spr[id]) || (h.spells.includes(id) ? 1 : 0); }
function spellCost(h, id) {
  const sp = SPELLS[id]; let c = sp.mana - skVal(h, 'focus');
  if (sp.ritual && skRank(h, 'darkritual')) c -= skRank(h, 'darkritual') * 2;
  return Math.max(1, c);
}
function spellMult(h, id) { const sp = SPELLS[id]; return SPELL_RANK_MULT[Math.max(0, spellRank(h, id) - 1)] * (sp.ritual ? 1 + skVal(h, 'darkritual') : 1); }
function maxMana(h) { return Math.round(heroTotal(h, 'kn') * 10 * (1 + skVal(h, 'wisdom'))); }
function maxMp(h) { return Math.round((1500 + artSum(h, 'mp')) * (1 + skVal(h, 'logistics')) * (1 + skVal(h, 'raider'))); }
function heroVision(h) { return 5 + skVal(h, 'scouting') + ((MAP_TRAITS[h.faction] || {}).vision || 0); }
function heroSpellList(h) {
  const l = h.spells.slice();
  if (h.mercy >= 150) l.push('sp_benediction');
  if (h.wrath >= 150) l.push('sp_bloodfury');
  return l;
}
function armyFactionPenalty(army) {
  const fs = new Set(army.filter(Boolean).map(a => UNITS[a.u].f));
  return fs.size > 1 ? -(fs.size - 1) : 0;
}
function playerBuilding(owner, b) { return owner >= 0 && Object.values(G.objs).some(o => o.type === 'town' && o.owner === owner && o.built[b]); }
function playerSpecial(owner, faction) {
  if (owner < 0) return false;
  return Object.values(G.objs).some(o => o.type === 'town' && o.owner === owner && o.faction === faction && o.built.special);
}
function heroMorale(h) {
  return skVal(h, 'leadership') + (skRank(h, 'zeal') ? 1 : 0) + artSum(h, 'morale') + (playerSpecial(h.owner, 'dawn') ? 1 : 0) + (h.mercy >= 50 ? 1 : 0) + armyFactionPenalty(h.army) + (h.tempMorale || 0);
}
function heroLuck(h) { return skVal(h, 'luck') + artSum(h, 'luck'); }
function battleMods(h, owner, army) {
  const m = { atk: 0, def: 0, spd: 0, init: 0, morale: 0, luck: 0 };
  if (owner >= 0 && playerSpecial(owner, 'iron')) m.atk += 2;
  if (owner >= 0 && playerBuilding(owner, 'forge')) m.atk += 1;
  if (owner >= 0 && playerBuilding(owner, 'wonder')) m.spd += 1;
  if (!h && owner >= 0 && playerSpecial(owner, 'dawn')) m.morale += 1;
  if (owner >= 0 && playerSpecial(owner, 'sylvan')) m.luck += 1;
  if (owner >= 0 && playerSpecial(owner, 'dwarf')) m.def += 2;
  if (owner >= 0 && playerSpecial(owner, 'drake')) m.spd += 1;
  if (!h) { if (army) m.morale += armyFactionPenalty(army); return m; }
  m.atk += heroTotal(h, 'atk') + skVal(h, 'command') + skVal(h, 'bloodrage') * 2;
  m.def += heroTotal(h, 'def') + skVal(h, 'command') - skVal(h, 'bloodrage') + skVal(h, 'runecraft');
  m.spd += skVal(h, 'tactics') + artSum(h, 'spd');
  m.init += skVal(h, 'tactics') * 2;
  m.morale += heroMorale(h); m.luck += heroLuck(h);
  m.melee = (1 + skVal(h, 'offense')) * (h.wrath >= 50 ? 1.1 : 1);
  m.ranged = (1 + skVal(h, 'archery')) * (1 + skVal(h, 'wildhunt')) * (1 + skVal(h, 'dragonfire'));
  m.armor = (1 - skVal(h, 'armor')) * (1 - skVal(h, 'scales'));
  m.sorcery = 1 + skVal(h, 'sorcery');
  m.fury = 1 + skVal(h, 'fury');
  m.warcry = skVal(h, 'warcry');
  m.zeal = skVal(h, 'zeal');
  m.nature = skVal(h, 'nature'); m.mirage = skVal(h, 'mirage'); m.fire = skVal(h, 'dragonfire');
  return m;
}
function armyPower(army, h) {
  let p = 0; for (const a of army) if (a) p += a.n * UNITS[a.u].val;
  if (h) p *= 1 + 0.05 * (heroTotal(h, 'atk') + heroTotal(h, 'def')) + 0.03 * h.level + (h.spells.length ? 0.04 * heroTotal(h, 'sp') : 0);
  return p;
}
function armyCount(army) { return army.filter(Boolean).length; }
function addToArmy(army, u, n) {
  const ex = army.findIndex(a => a && a.u === u); if (ex >= 0) { army[ex].n += n; return true; }
  const e = army.findIndex(a => !a); if (e >= 0) { army[e] = { u, n }; return true; }
  return false;
}

// ---- skill picks: next rank of a line, or a spell (new or ranked up)
function lineAllowed(h, id) { const L = SKILL_LINES[id]; return !L.faction || L.faction === h.faction; }
function spellAllowed(h, id) { const sp = SPELLS[id]; return !sp.rep && (!sp.faction || sp.faction === h.faction); }
function nextLine(h, id) { const L = SKILL_LINES[id], r = skRank(h, id); if (r >= L.lv.length) return null; return { kind: 'line', id, rank: r + 1, lvl: L.lv[r], ok: h.level >= L.lv[r] }; }
function nextSpell(h, id) { const sp = SPELLS[id], r = spellRank(h, id); if (r >= 3) return null; const lvl = sp.lvl + SPELL_RANK_LV[r]; return { kind: 'spell', id, rank: r + 1, lvl, ok: h.level >= lvl }; }
function eligiblePicks(h, all) {
  const l = [];
  for (const k in SKILL_LINES) if (lineAllowed(h, k)) { const n = nextLine(h, k); if (n && (all || n.ok)) l.push(n); }
  for (const k in SPELLS) if (spellAllowed(h, k)) { const n = nextSpell(h, k); if (n && (all || n.ok)) l.push(n); }
  return l;
}
function learnPick(h, k) {
  if (h.points <= 0) return false;
  if (k.startsWith('sp_')) { const n = nextSpell(h, k); if (!n || !n.ok) return false; if (!h.spells.includes(k)) h.spells.push(k); h.spr[k] = n.rank; }
  else { const n = nextLine(h, k); if (!n || !n.ok) return false; const before = maxMp(h); h.sk[k] = n.rank; if (k === 'logistics') h.mp += maxMp(h) - before; }
  h.points--;
  if (k === 'wisdom') h.mana = Math.min(maxMana(h), h.mana + Math.round(heroTotal(h, 'kn') * 4));
  return true;
}
const AI_PICK_ORDER = {
  might: ['@faction', 'offense', 'armor', 'leadership', 'tactics', 'fury', 'command', '@faction2', 'archery', 'logistics', 'luck', 'estates', 'learning', 'sp_bless', 'sp_haste', 'sp_shield', 'scouting', 'wisdom'],
  magic: ['@faction', 'sp_firebolt', 'sp_lightning', 'sorcery', 'wisdom', 'focus', '@faction2', 'sp_frost', 'sp_meteor', 'sp_heal', 'sp_raise', 'sp_deathcoil', 'sp_smite', 'sp_battlecry', 'sp_haste', 'sp_slow', 'armor', 'leadership', 'offense', 'sp_bless', 'sp_shield', 'tactics', 'command', 'logistics'],
};
function aiSpendPoints(h) {
  const fl = FACTIONS[h.faction].lines || [];
  for (let guard = 0; h.points > 0 && guard < 30; guard++) {
    const el = eligiblePicks(h); if (!el.length) break;
    const order = AI_PICK_ORDER[h.cls].map(k => k === '@faction' ? fl[0] : k === '@faction2' ? fl[1] : k).filter(Boolean);
    const pick = order.map(k => el.find(e => e.id === k)).find(Boolean) || el[0];
    if (!learnPick(h, pick.id)) break;
  }
}
function gainXp(h, amt) {
  amt = Math.round(amt * (1 + skVal(h, 'learning')));
  h.xp += amt; const ups = [];
  while (h.level + 1 < XP_TABLE.length && h.xp >= XP_TABLE[h.level + 1]) {
    h.level++; h.points++;
    const w = h.cls === 'might' ? { atk: 40, def: 35, sp: 10, kn: 15 } : { atk: 10, def: 15, sp: 40, kn: 35 };
    let r = Math.random() * 100, stat = 'atk'; for (const k in w) { r -= w[k]; if (r < 0) { stat = k; break; } }
    h[stat]++; ups.push(stat);
  }
  return { amt, ups };
}
const STAT_NAME = { atk: 'Attack', def: 'Defense', sp: 'Spell Power', kn: 'Knowledge' };
const STAT_ICON = { atk: '⚔️', def: '🛡️', sp: '✨', kn: '📘' };

async function announceLevel(h, res) {
  if (!res.ups.length || !isHuman(h.owner)) { if (res.ups.length) aiSpendPoints(h); return; }
  const lines = res.ups.map(s => `+1 ${STAT_NAME[s]}`).join(', '); Sound.play('level');
  await UI.dialog({ title: `${h.name} reaches level ${h.level}!`, body: `<div class="lvl-up">${himg(h, 'big')}<p class="lead">${lines}.</p></div><p>You have ${h.points} skill point${h.points > 1 ? 's' : ''} to spend on new skills, higher ranks or spells.</p>`, buttons: [{ label: 'Open skills', value: 1, primary: true }] });
  await skillPicker(h);
}
function pickInfo(k) { return k.startsWith('sp_') ? SPELLS[k] : SKILL_LINES[k]; }
function skillPicker(h) { return openHeroPanel(h, 'skills'); }

// ---- text helpers
function rankText(id, r) { const L = SKILL_LINES[id]; return L.fmt(L.vals[r - 1], r); }
function spellText(h, id, r) {
  const sp = SPELLS[id]; const m = SPELL_RANK_MULT[r - 1] * (sp.ritual ? 1 + skVal(h, 'darkritual') : 1);
  const pw = sp.base !== undefined ? Math.round((sp.base + sp.per * heroTotal(h, 'sp')) * m) : 0;
  if (sp.t === 'buff' || sp.t === 'debuff') return `${sp.amt > 0 ? '+' : ''}${Math.round(sp.amt * (1 + 0.5 * (r - 1)))} ${({ atk: 'attack', def: 'defense', spd: 'speed' })[sp.fx]} for ${2 + r} rounds`;
  if (sp.t === 'massbuff') return sp.fx ? `+${Math.round(sp.amt * (1 + 0.5 * (r - 1)))} attack to all your stacks for ${1 + r} rounds` : `+30% damage for ${1 + r} rounds`;
  return `${sp.t === 'heal' ? 'Heals' : sp.t === 'drain' ? 'Drains' : 'Deals'} ${pw}${sp.t === 'area' ? ' to each enemy in a 3×3 area' : ''}`;
}
function pips(r, max) { let o = ''; for (let i = 1; i <= max; i++) o += `<i class="pip${i <= r ? ' on' : ''}"></i>`; return `<span class="pips">${o}</span>`; }

function unitInfoHtml(uid, count, extra = '') {
  const u = UNITS[uid];
  const fac = u.f === 'neutral' ? 'Wild creature' : FACTIONS[u.f].name;
  return `<div class="unit-info"><div class="ui-top">${pimg(uid, 'big')}<div><b>${u.name}</b>${count ? ` × ${U.fmt(count)}` : ''}<br><small class="muted">${fac} · Tier ${u.tier}</small></div></div>
  <div class="stat-grid">
    <span>⚔️ Attack</span><b>${u.atk}</b><span>🛡️ Defense</span><b>${u.def}</b>
    <span>💥 Damage</span><b>${u.dmg[0]}–${u.dmg[1]}</b><span>❤️ Health</span><b>${u.hp}</b>
    <span>👣 Speed</span><b>${u.spd}</b><span>⏱️ Initiative</span><b>${u.init}</b>
    ${u.shots ? `<span>🏹 Shots</span><b>${u.shots}</b>` : ''}${u.growth ? `<span>📈 Growth</span><b>${u.growth}/week</b>` : ''}
  </div>${u.ab.length ? `<ul class="abil">${u.ab.map(a => `<li>${ABILITY_TEXT[a]}</li>`).join('')}</ul>` : ''}${extra}</div>`;
}
async function showUnitInfo(uid, count) {
  await UI.dialog({ body: unitInfoHtml(uid, count), buttons: [{ label: 'Close', value: 1 }] });
}

function repBar(h) {
  const seg = (v, cls) => `<div class="rep-track ${cls}"><div class="rep-fill" style="width:${Math.min(100, v / 2)}%"></div><i style="left:25%"></i><i style="left:75%"></i></div>`;
  return `<div class="rep"><div class="rep-row"><span>🕊️ Mercy <b>${h.mercy}</b></span>${seg(h.mercy, 'mercy')}</div>
    <div class="rep-row"><span>🩸 Wrath <b>${h.wrath}</b></span>${seg(h.wrath, 'wrath')}</div>
    <small class="muted">At 50: Mercy grants +1 morale, Wrath grants +10% melee damage. At 150 each path unlocks a battle ability.</small></div>`;
}

function openHeroPanel(h, tab = 'hero') {
  const human = isHuman(h.owner); if (human) setTimeout(() => Tips.show('skills'), 500);
  const lineCard = id => {
    const L = SKILL_LINES[id], r = skRank(h, id), n = nextLine(h, id), max = L.lv.length;
    const can = human && h.points > 0 && n && n.ok;
    return `<div class="sk-card${r ? ' has' : ''}${L.faction ? ' fac' : ''}"><div class="sk-top"><span class="sk-ic">${Royal.ability(id)}</span><b>${L.name}${r ? ' ' + RANK_NAME[r] : ''}</b>${pips(r, max)}</div>
      <div class="sk-now">${r ? rankText(id, r) : '<span class="muted">Not learned</span>'}</div>
      ${n ? `<div class="sk-next"><span>${r ? 'Next' : 'Rank I'}: ${rankText(id, n.rank)}</span>${can ? `<button class="btn primary sm" data-learn="${id}">Learn ${RANK_NAME[n.rank]}</button>` : `<small class="muted">${n.ok ? (human ? 'No points' : '') : 'Level ' + n.lvl}</small>`}</div>` : '<div class="sk-next"><small class="muted">Mastered</small></div>'}</div>`;
  };
  const spellCard = id => {
    const sp = SPELLS[id], r = spellRank(h, id), n = nextSpell(h, id);
    const can = human && h.points > 0 && n && n.ok;
    return `<div class="sk-card spell${r ? ' has' : ''}${sp.faction ? ' fac' : ''}"><div class="sk-top"><span class="sk-ic">${Royal.ability(id)}</span><b>${sp.name}${r > 1 ? ' ' + RANK_NAME[r] : ''}</b>${pips(r, 3)}<span class="tag magic">${spellCost(h, id)} mana</span></div>
      <div class="sk-now">${sp.desc}${r ? ` <b>${spellText(h, id, r)}.</b>` : ''}</div>
      ${n ? `<div class="sk-next"><span>${r ? 'Rank ' + RANK_NAME[n.rank] + ': ' + spellText(h, id, n.rank) : 'Learn: ' + spellText(h, id, 1)}</span>${can ? `<button class="btn primary sm" data-learn="${id}">${r ? 'Improve' : 'Learn'}</button>` : `<small class="muted">${n.ok ? (human ? 'No points' : '') : 'Level ' + n.lvl}</small>`}</div>` : '<div class="sk-next"><small class="muted">Mastered</small></div>'}</div>`;
  };
  const tabs = { hero: 'Hero', skills: 'Skills', spells: 'Spells', gear: 'Army & gear' };
  const render = () => {
    const nxt = XP_TABLE[h.level + 1] || h.xp, cur = XP_TABLE[h.level] || 0;
    const pct2 = Math.min(100, (h.xp - cur) / Math.max(1, nxt - cur) * 100);
    let body = '';
    if (tab === 'hero') body = `<div class="stat-row">${['atk', 'def', 'sp', 'kn'].map(k => `<div class="stat"><span>${Royal.icon({atk:6,def:11,sp:5,kn:10}[k])}</span><b>${heroTotal(h, k)}</b><small>${STAT_NAME[k]}</small></div>`).join('')}</div>
      <div class="stat-row small">
        <div class="stat"><span>🔷</span><b>${h.mana}/${maxMana(h)}</b><small>Mana</small></div>
        <div class="stat"><span>🐎</span><b>${Math.round(h.mp / 100)}/${Math.round(maxMp(h) / 100)}</b><small>Moves</small></div>
        <div class="stat"><span>🚩</span><b>${fmtSigned(heroMorale(h))}</b><small>Morale</small></div>
        <div class="stat"><span>🍀</span><b>${fmtSigned(heroLuck(h))}</b><small>Luck</small></div></div>
      ${repBar(h)}
      <h3>Strengths</h3><div class="chips">${Object.keys(h.sk).filter(k => h.sk[k] && SKILL_LINES[k]).map(k => `<span class="chip${SKILL_LINES[k].faction ? ' art' : ''}">${Royal.ability(k)} ${SKILL_LINES[k].name} ${RANK_NAME[h.sk[k]]}</span>`).join('') || '<span class="muted">None yet</span>'}
        ${heroSpellList(h).map(k => `<span class="chip magic">${Royal.ability(k)} ${SPELLS[k].name}${spellRank(h, k) > 1 ? ' ' + RANK_NAME[spellRank(h, k)] : ''}</span>`).join('')}</div>`;
    const only = Settings.onlyUpgradable !== false;
    const toggle = `<label class="toggle sk-toggle"><input type="checkbox" id="sk-only" ${only ? 'checked' : ''}> Show only what I can learn or upgrade now</label>`;
    if (tab === 'skills') {
      const fac = FACTIONS[h.faction];
      const group = (title, ids) => ids.length ? `<h3>${title}</h3><div class="sk-grid">${ids.map(lineCard).join('')}</div>` : '';
      const ids = Object.keys(SKILL_LINES).filter(k => lineAllowed(h, k) && (!only || (nextLine(h, k) || {}).ok));
      body = toggle + (only && !ids.length ? '<p class="muted">Nothing can be learned or upgraded at this level. Turn the switch off to see every skill.</p>' : '') + group(`${fac.crest} ${fac.name} specialties`, ids.filter(k => SKILL_LINES[k].faction))
        + group('⚔️ Might', ids.filter(k => SKILL_LINES[k].school === 'might'))
        + group('🧭 Adventure', ids.filter(k => SKILL_LINES[k].school === 'adventure'))
        + group('🔮 Magic', ids.filter(k => SKILL_LINES[k].school === 'magic'));
    }
    if (tab === 'spells') {
      const ids = Object.keys(SPELLS).filter(k => spellAllowed(h, k));
      const known = ids.filter(k => spellRank(h, k) && (!only || (nextSpell(h, k) || {}).ok)), avail = ids.filter(k => !spellRank(h, k) && (!only || (nextSpell(h, k) || {}).ok));
      body = toggle + `<h3>${only ? 'Spells you can improve' : 'Known spells'}</h3><div class="sk-grid">${known.map(spellCard).join('') || '<p class="muted">No spells yet.</p>'}</div>
        ${heroSpellList(h).filter(k => SPELLS[k].rep).map(k => `<div class="chip magic">${Royal.ability(k)} ${SPELLS[k].name}: ${SPELLS[k].desc}</div>`).join('')}
        <h3>Spells to learn</h3><div class="sk-grid">${avail.sort((a2, b2) => (SPELLS[b2].faction ? 1 : 0) - (SPELLS[a2].faction ? 1 : 0) || SPELLS[a2].lvl - SPELLS[b2].lvl).map(spellCard).join('')}</div>`;
    }
    if (tab === 'gear') body = `<h3>Army</h3><div class="army-row" id="hp-army">${h.army.map((a, i) => slotHtml(a, i)).join('')}</div>
      <h3>Artifacts</h3><div class="chips">${h.arts.map(k => `<span class="chip art${ARTIFACTS[k].set ? ' setp' : ''}">${Royal.thumb('art_'+k)} ${ARTIFACTS[k].name} <small>${ARTIFACTS[k].desc}${ARTIFACTS[k].set ? ` · ${ART_SETS[ARTIFACTS[k].set].name}` : ''}</small></span>`).join('') || '<span class="muted">None</span>'}</div>
      ${heroSets(h).map(s => `<div class="setbox${s.on.length ? ' on' : ''}"><b>${s.S.name}</b> <span class="muted">${s.n}/3 worn</span><ul>${[['2 pieces', s.S.b2, s.n >= 2], ['3 pieces', s.S.b3, s.n >= 3]].map(([l, b, ok]) => `<li class="${ok ? 'ok' : ''}">${ok ? '✅' : '▫️'} ${l}: ${b.desc}</li>`).join('')}</ul><small class="muted">${s.S.items.map(k => `${Royal.thumb('art_'+k)} ${h.arts.includes(k) ? '<b>' + ARTIFACTS[k].name + '</b>' : ARTIFACTS[k].name}`).join(' · ')}</small></div>`).join('')}`;
    return `<div class="hero-head"><div class="portrait">${himg(h)}</div><div class="hh-text"><h2>${h.name}</h2>
      <div class="muted">Level ${h.level} ${CLASS_NAME[h.faction][h.cls]} · ${FACTIONS[h.faction].name}</div>
      <div class="xpbar"><div style="width:${pct2}%"></div><span>${U.fmt(h.xp)} / ${U.fmt(nxt)} XP</span></div></div>${h.points > 0 ? `<div class="pts-badge"><b>${h.points}</b><small>skill point${h.points > 1 ? 's' : ''}</small></div>` : ''}</div>
      <nav class="tabs hp-tabs">${Object.entries(tabs).map(([k, l]) => `<button class="tab${tab === k ? ' on' : ''}" data-tab="${k}">${l}${k === 'skills' && h.points ? ' •' : ''}</button>`).join('')}</nav>
      <div class="hp-body">${body}</div>
      <div class="modal-actions">${human && tradePartners(h).length ? `<button class="btn" data-act="trade">⇄ Trade with ${tradePartners(h)[0].name}</button>` : ''}<button class="btn primary" data-act="close">Close</button></div>`;
  };
  const pnl = UI.panel(render(), 'wide hero-panel');
  const redraw = () => { const sc = pnl.el.querySelector('.hp-body')?.scrollTop || 0; pnl.el.querySelector('.modal').innerHTML = render(); wire(); const b2 = pnl.el.querySelector('.hp-body'); if (b2) b2.scrollTop = sc; };
  const wire = () => {
    pnl.el.querySelector('[data-act=close]').onclick = () => { pnl.close(); Game.refreshHud(); };
    const tr = pnl.el.querySelector('[data-act=trade]'); if (tr) tr.onclick = async () => { await heroMeet(h, tradePartners(h)[0]); redraw(); };
    const tg = pnl.el.querySelector('#sk-only'); if (tg) tg.onchange = () => { Settings.set('onlyUpgradable', tg.checked); redraw(); };
    pnl.el.querySelectorAll('[data-tab]').forEach(b2 => b2.onclick = () => { tab = b2.dataset.tab; redraw(); pnl.el.querySelector('.hp-body').scrollTop = 0; });
    pnl.el.querySelectorAll('[data-learn]').forEach(b2 => b2.onclick = () => { const k = b2.dataset.learn; if (learnPick(h, k)) { const d = pickInfo(k); UI.toast(`${h.name} learns ${d.name} ${RANK_NAME[k.startsWith('sp_') ? spellRank(h, k) : skRank(h, k)]}.`); redraw(); } });
    pnl.el.querySelectorAll('#hp-army .slot').forEach(sl => sl.onclick = async () => {
      const a = h.army[+sl.dataset.i]; if (!a) return;
      const canDismiss = human && armyCount(h.army) > 1;
      const v = await UI.dialog({ body: unitInfoHtml(a.u, a.n), buttons: [...(canDismiss ? [{ label: 'Dismiss', value: 'dismiss', danger: true }] : []), { label: 'Close', value: 0, primary: true }] });
      if (v === 'dismiss') { h.army[+sl.dataset.i] = null; redraw(); Game.refreshHud(); }
    });
  };
  wire();
  return pnl.promise;
}
function fmtSigned(n) { return n > 0 ? '+' + n : String(n); }
function slotHtml(a, i, sel) {
  if (!a) return `<div class="slot empty${sel ? ' sel' : ''}" data-i="${i}"></div>`;
  return `<div class="slot${sel ? ' sel' : ''}" data-i="${i}">${pimg(a.u, 'sl-img')}<span class="sl-n">${U.fmt(a.n)}</span></div>`;
}

// Two-row army exchange widget. rows: [{label, army, keepOne}]
function armyExchange(container, rows, onChange) {
  let sel = null, split = false;
  const draw = () => {
    container.innerHTML = rows.map((r, ri) => `<div class="xrow"><div class="xlabel">${r.label}</div><div class="army-row">${r.army.map((a, i) => slotHtml(a, i, sel && sel.r === ri && sel.i === i).replace('class="slot', `data-r="${ri}" class="slot`)).join('')}</div></div>`).join('')
      + `<div class="xtools"><label class="toggle"><input type="checkbox" id="xsplit" ${split ? 'checked' : ''}> Split stacks in half</label><span class="muted">Tap a stack, then tap where it should go.</span></div>`;
    container.querySelector('#xsplit').onchange = e => { split = e.target.checked; };
    container.querySelectorAll('.slot').forEach(el => el.onclick = () => tap(+el.dataset.r, +el.dataset.i));
  };
  const tap = (r, i) => {
    const arr = rows[r].army;
    if (!sel) { if (arr[i]) { sel = { r, i }; draw(); } return; }
    if (sel.r === r && sel.i === i) { sel = null; draw(); return; }
    const src = rows[sel.r].army, a = src[sel.i], b = arr[i];
    const srcRow = rows[sel.r];
    const leavesEmpty = (row, arrX) => row.keepOne && armyCount(arrX) === 0;
    if (split && a.n > 1) {
      const half = Math.floor(a.n / 2);
      if (!b) { arr[i] = { u: a.u, n: half }; a.n -= half; }
      else if (b.u === a.u) { b.n += half; a.n -= half; }
    } else if (!b) { arr[i] = a; src[sel.i] = null; if (leavesEmpty(srcRow, src)) { src[sel.i] = a; arr[i] = null; UI.toast('A hero must keep at least one stack.'); } }
    else if (b.u === a.u && !(src === arr && sel.i === i)) { b.n += a.n; src[sel.i] = null; if (leavesEmpty(srcRow, src)) { b.n -= a.n; src[sel.i] = a; UI.toast('A hero must keep at least one stack.'); } }
    else { src[sel.i] = b; arr[i] = a; }
    sel = null; draw(); onChange && onChange();
  };
  draw();
  return { redraw: draw };
}

function tradePartners(h) { return Game.heroesOf(h.owner).filter(o => o !== h && U.cheb(o.x, o.y, h.x, h.y) <= 1); }
// Trade screen between two of your heroes: troops and artifacts. Each hero keeps at least one stack.
async function heroMeet(a, b) {
  const pnl = UI.panel(`<h2>${himg(a, 'inline')} ${a.name} ⇄ ${himg(b, 'inline')} ${b.name}</h2>
    <h3>Troops</h3><div id="meetx"></div>
    <h3>Artifacts <small class="muted">· tap one to hand it over</small></h3><div class="trade-arts" id="meeta"></div>
    <div class="modal-actions"><button class="btn primary" data-act="close">Done</button></div>`, 'wide');
  armyExchange(pnl.el.querySelector('#meetx'), [{ label: a.name, army: a.army, keepOne: true }, { label: b.name, army: b.army, keepOne: true }], () => Game.refreshHud());
  const drawArts = () => {
    const col = (h, other) => `<div class="ta-col"><div class="xlabel">${h.name}</div><div class="chips">${h.arts.map((k, i) => `<button class="chip art ta" data-h="${h.id}" data-i="${i}">${Royal.thumb('art_'+k)} ${ARTIFACTS[k].name} <small>${ARTIFACTS[k].desc} → ${other.name}</small></button>`).join('') || '<span class="muted">No artifacts</span>'}</div></div>`;
    const box = pnl.el.querySelector('#meeta'); box.innerHTML = col(a, b) + col(b, a);
    box.querySelectorAll('.ta').forEach(btn => btn.onclick = () => {
      const from = btn.dataset.h === a.id ? a : b, to = from === a ? b : a; const k = from.arts[+btn.dataset.i];
      const mpF = maxMp(from), mpT = maxMp(to);
      from.arts.splice(+btn.dataset.i, 1); to.arts.push(k);
      from.mp = Math.max(0, from.mp - (mpF - maxMp(from))); to.mp += Math.max(0, maxMp(to) - mpT); // boots move their movement bonus with them
      from.mana = Math.min(from.mana, maxMana(from));
      drawArts(); Game.refreshHud();
    });
  };
  drawArts();
  pnl.el.querySelector('[data-act=close]').onclick = () => pnl.close();
  await pnl.promise;
}
