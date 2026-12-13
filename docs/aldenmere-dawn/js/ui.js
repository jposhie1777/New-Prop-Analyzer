'use strict';
// ===== Interface: HUD, panels and dialogs (HTML on top of the world, shared by any renderer) =====
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = s => document.querySelector(s);
// one short word under each action button, enough to tell skills apart at a glance
const SHORT = { strike: 'Heroic', shout: 'Battle', thunder: 'Thunder', intimidate: 'Intimidate', victory: 'Victory', shieldwall: 'Block', demoshout: 'Demoralize', recklessness: 'Reckless', sweeping: 'Sweeping', mortal: 'Mortal', bloodthirst: 'Thirst', deathwish: 'Death Wish', shieldslam: 'Slam', concussion: 'Concussion', laststand: 'Last Stand', wall: 'Wall', sunder: 'Sunder', shieldbash: 'Bash', chalshout: 'Challenge', smash: 'Colossus', leap: 'Leap', ragingblow: 'Raging', enragedregen: 'Regen',
  arcaneshot: 'Arcane', steadyshot: 'Steady', huntersmark: 'Mark', serpent: 'Serpent', concussive: 'Concuss', multishot: 'Multi', aspect: 'Hawk', feign: 'Feign', rapidfire: 'Rapid', killshot: 'Kill Shot', aimedshot: 'Aimed', wingclip: 'Wing Clip', explosive: 'Explosive', thorns: 'Thornlash', callwild: 'Call Wild', piercing: 'Piercing', snaptrap: 'Trap', flanking: 'Flank', survivor: 'Survival', natureswrath: 'Wrath', bramble: 'Bramble', mending: 'Mending',
  arcanemissiles: 'Missiles', frostnova: 'Nova', arcaneintellect: 'Intellect', flamestrike: 'Flame', conecold: 'Cone', iceblock: 'Ice Block', combustion: 'Combust', livingbomb: 'Bomb', icelance: 'Ice Lance', icybarrier: 'Barrier', arcanepower: 'Power', arcanebarrage: 'Barrage', dragonbreath: 'Dragon', frozenorb: 'Orb', deepfreeze: 'Freeze', presence: 'Presence',
  flashheal: 'Flash', shieldp: 'Shield', swpain: 'Pain', fortitude: 'Fortitude', greaterheal: 'Greater', prayer: 'Prayer', holynova: 'Nova', guardian: 'Guardian', divinehymn: 'Hymn', circle: 'Circle', holyword: 'Serenity', painsupp: 'Suppress', mindblast: 'Blast', shadowform: 'Shadow', lightwell: 'Lightwell', smitefury: 'Holy Fire', barrier: 'Barrier', vampiric: 'Vampiric', mindsear: 'Sear', voidform: 'Void',
  potion: 'Potion', bread: 'Bread', hearth: 'Hearth', mount: 'Mount' };
const shortName = k => SHORT[k] || (typeof SHORT_EXTRA !== 'undefined' && SHORT_EXTRA[k]) || ((ABILITIES[k] && ABILITIES[k].name) || '').split(/[\s:]+/)[0];
const UI = {
  panelOpen: null,
  build() {
    $('#hud').innerHTML = `
      <div class="status-stack"><div class="uf me" id="meframe" role="button" aria-label="Open menu"><b class="dot" id="taldot" hidden></b><span class="mehint">☰</span><div class="pt" id="mepic"></div><div class="bars"><span class="nm" id="mename"></span><div class="bar hp"><i id="mehp"></i><span id="mehpt"></span></div><div class="bar rage"><i id="merage"></i></div><div class="buffs" id="mebuffs"></div></div></div>
      <div class="uf target" id="tgframe" hidden><div class="pt" id="tgpic"></div><div class="bars"><span class="nm" id="tgname"></span><div class="bar ehp"><i id="tghp"></i><span id="tghpt"></span></div><div class="buffs" id="tgbuffs"></div></div></div>
      <button class="evbar" id="evbar"></button><div class="partyf" id="partyf"></div></div>
      <div class="mini" id="minibtn"><canvas id="mini" width="200" height="200"></canvas></div><div class="zoom"><button id="zin" aria-label="Zoom in">＋</button><button id="zout" aria-label="Zoom out">－</button></div><button class="leavebtn" id="leavebtn" hidden>🚪 Leave</button>
      <div class="qtrack" id="qtrack"></div>

      <div class="abar" id="abar"></div><div class="ubar" id="ubar"></div><button class="setbtn" id="setbtn" aria-label="Switch action bar set"><b>⇄</b><small id="setname"></small></button><div class="combat-dock"><div class="log" id="log"></div><div class="castbar" id="castbar" hidden><i></i><span></span></div><div class="hint" id="hint" hidden></div><div class="elist" id="elist"></div></div>
      <div class="xp"><i id="xpbar"></i><span id="xptext"></span></div>
      <div class="banner" id="banner"></div>
      <div class="death" id="death" hidden><h2>You have died</h2><button class="btn primary" id="release">Release spirit</button></div>`;
    $('#minibtn').onclick = () => this.worldMap(); $('#zin').onclick = () => R2.setZoom(R2.zoom * 1.15); $('#zout').onclick = () => R2.setZoom(R2.zoom / 1.15); $('#meframe').onclick = () => this.playerMenu();
    $('#release').onclick = () => { Sim.release(); Main.save(); };
    $('#leavebtn').onclick = () => { const e = Sim.s.ents.find(e => e.kind === 'portal' && e.exit); if (e) this.portal(e); };
    const ab = $('#abar'); ab.innerHTML = [16, 17, 18, 19, 20, 21, 22, 23, 8, 9, 10, 11, 12, 13, 14, 15, 0, 1, 2, 3, 4, 5, 6, 7].map(i => `<button class="ab" data-slot="${i}"><span class="ic"></span><i class="cd"></i><small>${i < 10 ? i + 1 : ''}</small></button>`).join('');
    const ub = $('#ubar'); ub.innerHTML = [0, 1, 2, 3, 4].map(i => `<button class="ab" data-u="${i}"><span class="ic"></span><i class="cd"></i></button>`).join('');
    ub.querySelectorAll('.ab').forEach(b => b.addEventListener('pointerdown', ev => { ev.preventDefault(); const k = Sim.player().util[+b.dataset.u]; if (k) { Main.press(k); b.classList.add('press'); setTimeout(() => b.classList.remove('press'), 120); } else Main.arrange(); }));
    const target=$('#tgframe');
    target.onclick=()=>this.selectFoe(Sim.player().target);
    target.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();target.click();}};
    $('#evbar').onclick = () => { this.worldMap(); };
    $('#setbtn').onclick = () => { const p = Sim.player(), sp = p.specs[p.spec]; if (sp.sets.length > 1) Sim.nextBarSet(); else Main.arrange(); };
    ab.querySelectorAll('.ab').forEach(b => b.addEventListener('pointerdown', ev => { ev.preventDefault(); const k = Sim.player().bar[+b.dataset.slot]; if (k) { Main.press(k); b.classList.add('press'); setTimeout(() => b.classList.remove('press'), 120); } }));
    this.miniBase = this.renderMiniBase();
  },
  // a small painted overview of the zone for the minimap and world map
  renderMiniBase() {
    const z = Sim.s.zone, c = document.createElement('canvas'); c.width = z.W; c.height = z.H; const x = c.getContext('2d'); const img = x.createImageData(z.W, z.H);
    const col = ZONES[Sim.s.zoneId].look && ZONES[Sim.s.zoneId].look.mini ? { ...ZONES[Sim.s.zoneId].look.mini } : ZONES[Sim.s.zoneId].dungeon ? { grass: [86, 80, 70], dirt: [100, 88, 72], dead: [80, 74, 66] } : Sim.s.zoneId === 'emberreach' ? { grass: [132, 138, 70], dirt: [146, 112, 74], dead: [92, 86, 74], ash: [92, 88, 82], rift: [86, 58, 112] } : { grass: [86, 128, 58], dirt: [138, 118, 78], dead: [80, 78, 72] };
    for (let i = 0; i < z.W * z.H; i++) { let c3 = col[z.terr[i]] || col.grass; const o = z.obs[i];
      if (z.road[i]) c3 = [176, 150, 105]; if (o === OB.TREE) c3 = [44, 78, 36]; if (o === OB.MOUNTAIN) c3 = [110, 104, 98]; if (o === OB.WATER) c3 = [52, 104, 150]; if (o === OB.BUILDING) c3 = [220, 200, 160];
      img.data.set([...c3, 255], i * 4); }
    x.putImageData(img, 0, 0);
    const paper=document.createElement('canvas'),ctx=paper.getContext('2d');
    paper.width=c.width*5;paper.height=c.height*5;
    ctx.drawImage(c,0,0,paper.width,paper.height);
    let seed=139;const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    for(let i=0;i<z.obs.length;i++){
      const a=i%z.W*5,b=Math.floor(i/z.W)*5;
      ctx.fillStyle='rgba(255,218,123,'+random()*.15+')';
      ctx.fillRect(a,b,5,5);
      if(z.obs[i]===OB.TREE){
        ctx.fillStyle='#213e2d';ctx.beginPath();ctx.arc(a+3,b+3,3.4,0,7);ctx.fill();
        ctx.fillStyle=random()<.5?'#567633':'#739340';ctx.beginPath();ctx.arc(a+2,b+1,2.4,0,7);ctx.fill();
      }else if(z.obs[i]===OB.BUILDING){
        ctx.fillStyle='#995538';ctx.fillRect(a,b,5,5);
        ctx.fillStyle='#f5c27b';ctx.fillRect(a,b,5,1);
      }else if(z.road[i]){
        ctx.fillStyle='#edd395';ctx.beginPath();ctx.arc(a+2,b+2,3.6,0,7);ctx.fill();
      }
    }
    return paper;
  },
  npcMark(k) {
    const p = Sim.player(); if (!p) return null; let mark = null;
    for (const qk in QUESTS) { const q = QUESTS[qk], st = Sim.questState(p, qk);
      if (st === 'ready' && q.turnin === k) return '?';
      if (st === 'available' && q.giver === k) mark = '!';
      if (st === 'active' && q.turnin === k && !mark) mark = '…'; }
    if ((!mark || mark === '…') && NPCS[k].role === 'trainer' && this.newSkills(p).length) mark = '📖';
    return mark;
  },
  newSkills(p) { return Object.keys(ABILITIES).filter(a => ABILITIES[a].lvl <= p.level && ABILITIES[a].train !== undefined && !p.known.includes(a)); },
  // ---------- per-frame refresh (cheap DOM updates)
  update() {
    const p = Sim.player(); if (!p) return; this.renderCombatLists(p);
    $('#mepic').dataset.cls = p.cls;
    $('#mename').textContent = `${p.name} · Lv ${p.level}`;
    $('#mehp').style.width = (p.hp / p.hpMax * 100) + '%'; $('#mehpt').textContent = `${Math.round(p.hp)} / ${p.hpMax}`;
    $('#merage').style.width = p.res + '%'; $('#merage').parentElement.dataset.res = CLASSES[p.cls].resource;
    const bh = p.buffs.map(b => this.buffCell(b)).join(''); if (bh !== this._bh) { this._bh = bh; $('#mebuffs').innerHTML = bh; }

    const t = p.target ? Sim.ent(p.target) : null; const tf = $('#tgframe');
    if (t && (t.kind === 'ally' || (t.kind === 'player' && t !== p) || (t === p && p.target === p.id))) { tf.hidden = false; const isA = t.kind === 'ally';
      $('#tgpic').style.backgroundImage = `url(${ART}${isA ? ALLY_KIT[t.kit].portrait : CLASSES[p.cls].portrait})`; $('#tgname').innerHTML = `<b style="color:#9fd0ff">${esc(isA ? t.name : 'You')}</b>`;
      $('#tghp').parentElement.classList.remove('fr'); $('#tghp').style.width = (t.dead ? 0 : t.hp / t.hpMax * 100) + '%'; $('#tghpt').textContent = t.dead ? 'Dead' : `${Math.round(t.hp)} / ${t.hpMax}`;
      const tb = (t.buffs || []).map(b => this.buffCell(b)).join(''); if (tb !== this._tb) { this._tb = tb; $('#tgbuffs').innerHTML = tb; } }
    else if (t && (t.kind === 'mob' || t.kind === 'npc')) { tf.hidden = false;
      const isMob = t.kind === 'mob'; const name = isMob ? Sim.mobName(t) : NPCS[t.key].name;
      $('#tgpic').style.backgroundImage = `url(${ART}${isMob ? MOBS[t.type].art : NPCS[t.key].portrait})`;
      $('#tgname').innerHTML = isMob ? `<b style="color:${R2.conColor(t.level - p.level)}">${t.level}</b> ${esc(name)}${t.wb ? ' <em class="boss">World Boss</em>' : t.rare ? ' <em class="rare">★ Rare</em>' : t.boss ? ' <em class="boss">Boss</em>' : t.champ ? ' <em class="champ">Champion</em>' : t.elite ? ' <em>Elite</em>' : ''}${t.casting ? ' <em class="cast">Casting!</em>' : ''}` : esc(name);
      $('#tghp').parentElement.classList.toggle('fr', !isMob); $('#tghp').style.width = isMob ? (t.hp / t.hpMax * 100) + '%' : '100%'; $('#tghpt').textContent = isMob ? (t.state === 'dead' ? 'Dead' : `${Math.round(t.hp)} / ${t.hpMax}`) : NPCS[t.key].title;
      const tb = (t.buffs || []).map(b => this.buffCell(b)).join(''); if (tb !== this._tb) { this._tb = tb; $('#tgbuffs').innerHTML = tb; }
    } else tf.hidden = true;
    const hostile=t?.kind==='mob' && t.hp>0;
    if(tf.classList.contains('hostile')!==hostile){
      tf.classList.toggle('hostile',hostile);
      tf.tabIndex=hostile?0:-1;
      if(hostile)tf.setAttribute('role','button');else tf.removeAttribute('role');
    }
    const sp = p.specs[p.spec], sn = sp.sets.length > 1 ? `${sp.setIdx + 1}/${sp.sets.length}` : '+'; if ($('#setname').textContent !== sn) $('#setname').textContent = sn; $('#setbtn').title = sp.sets[sp.setIdx].name;
    document.querySelectorAll('#abar .ab, #ubar .ab').forEach(b => { const i = +b.dataset.slot, k = b.dataset.u !== undefined ? p.util[+b.dataset.u] : p.bar[i]; const ic = b.querySelector('.ic'), cd = b.querySelector('.cd');
      if (!k) { if (b.dataset.k) { ic.innerHTML = ''; b.dataset.k = ''; } b.classList.add('empty'); cd.style.background = 'none'; return; } b.classList.remove('empty');
      if (b.dataset.k !== k) { b.dataset.k = k; ic.innerHTML = (k === 'bread' || k === 'potion' ? this.ico(k, CONSUMABLES[k].icon) : TRAVEL_KEYS[k] ? this.ico(k, TRAVEL_KEYS[k].icon) : this.ico(k, ABILITIES[k].icon)) + '<b class="cnt"></b>' + (b.parentElement.id === 'abar' && k !== 'bread' && k !== 'potion' ? (n => `<em class="lbl" style="font-size:${n.length <= 6 ? 8.5 : n.length <= 8 ? 7.3 : 6.3}px">${esc(n)}</em>`)(shortName(k)) : ''); }
      if (TRAVEL_KEYS[k]) { const f = k === 'hearth' ? (p.cds.hearth || 0) / HEARTH_CD : 0; cd.style.background = f > 0 ? `conic-gradient(rgba(0,0,0,.65) 0 ${f * 100}%, transparent ${f * 100}%)` : 'none'; b.classList.toggle('off', !Sim.canUse(p, k)); b.classList.toggle('lit', k === 'mount' && !!Sim.buff(p, 'mounted')); return; }
      if (k === 'bread') { const n = p.bags.reduce((s, it) => s + (it && (it.cons === 'bread' || (it.cons && CONSUMABLES[it.cons].food)) ? it.n : 0), 0); ic.querySelector('.cnt').textContent = n; cd.style.background = p.eat > 0 ? `conic-gradient(rgba(0,0,0,.55) 0 ${(1 - p.eat / 12) * 100}%, transparent 0)` : 'none'; b.classList.toggle('off', !Sim.canUse(p, k) && p.eat <= 0); return; }
      if (k === 'potion') { const n = p.bags.reduce((s, it) => s + (it && it.cons && CONSUMABLES[it.cons].heal ? it.n : 0), 0); ic.querySelector('.cnt').textContent = n; const f = p.potionCd / CONSUMABLES.potion.cd; cd.style.background = f > 0 ? `conic-gradient(rgba(0,0,0,.65) 0 ${f * 100}%, transparent ${f * 100}%)` : 'none'; b.classList.toggle('off', !Sim.canUse(p, k)); return; }
      const A = ABILITIES[k]; const f = Math.max((p.cds[k] || 0) / (A.cd || 1), A.offGcd ? 0 : p.gcd / GCD); b.classList.toggle('armed', Main.armed === k); b.classList.toggle('lit2', (k === 'revenge' && !!Sim.buff(p, 'revengeok')) || (k === 'execute' && Sim.canUse(p, k)));
      cd.style.background = f > 0 ? `conic-gradient(rgba(0,0,0,.65) 0 ${f * 100}%, transparent ${f * 100}%)` : 'none';
      b.classList.toggle('off', !Sim.canUse(p, k) && f <= 0); b.classList.toggle('lit', k === 'victory' && p.victoryT > 0); });
    const need = XP_NEXT[p.level] || 1; $('#xpbar').style.width = (p.level >= MAX_LEVEL ? 100 : p.xp / need * 100) + '%'; $('#xptext').textContent = p.level >= MAX_LEVEL ? 'Max level' : `XP ${p.xp} / ${need}`;
    $('#death').hidden = !p.dead; $('#leavebtn').hidden = !ZONES[Sim.s.zoneId].dungeon;
    const cb = $('#castbar'); if (p.casting) { cb.hidden = false; cb.querySelector('i').style.width = ((1 - p.casting.left / p.casting.total) * 100) + '%'; cb.querySelector('span').textContent = p.casting.name; } else cb.hidden = true;
    $('#taldot').hidden = !(Sim.talentPoints(p) - Sim.spent(p) > 0);
    // empty slots are hidden but keep their place; rows above the highest used one fold away so the bar is only as tall as needed
    { const rows = p.bar.slice(16, 24).some(Boolean) ? 3 : p.bar.slice(8, 16).some(Boolean) ? 2 : 1;
      if (rows !== this._abRows) { this._abRows = rows; document.body.style.setProperty('--abrows', rows); document.querySelectorAll('#abar .ab').forEach(b => b.classList.toggle('gone', +b.dataset.slot >= rows * 8)); } }
    this.drawMini();
    { const v = Sim.s.ev, eb = $('#evbar'); if (v) { const E = ZONE_EVENTS[v.key], left = Math.max(0, Math.ceil(v.endT - Sim.s.t)), txt = `<b>${esc(E.name)}</b><span>${v.kills}/${v.n} · ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</span>`; if (eb._t !== txt) { eb._t = txt; eb.innerHTML = txt; } eb.style.display = 'flex'; } else if (eb.style.display !== 'none') eb.style.display = 'none'; }
    if (this._qtrackKey !== this.questKey(p)) { this._qtrackKey = this.questKey(p); this.renderTracker(p); }
  },
  questKey(p) { return JSON.stringify(p.quests); },
  renderTracker(p) {
    const act = Object.keys(p.quests).filter(k => p.quests[k].state !== 'done');
    let open = true; try { open = localStorage.getItem('aldenmere-dawn-qopen') !== '0'; } catch (e) { /* storage blocked */ }
    const head = act.length ? `<button class="qhead" id="qhead">📜 Quests (${act.length}) <span>${open ? '▾' : '▸'}</span></button>` : '';
    $('#qtrack').innerHTML = head + (open ? act.slice(0, 4).map((k, i) => { const q = QUESTS[k], st = p.quests[k]; return `<button class="qt${k === this.focus ? ' on' : ''}" data-q="${k}"><b><i class="qn">${i + 1}</i>${this.qTag(k, true)}${esc(q.name)}<em class="pin">📍</em></b><span>${st.state === 'ready' ? `✅ Return to ${esc(NPCS[q.turnin].name)}` : this.objText(q, st)}</span></button>`; }).join('') + (act.length ? '<button class="qt qlogb" id="qlogb">📜 Open quest log ›</button>' : '') : '');
    const lb = $('#qlogb'); if (lb) lb.onclick = () => this.questLog();
    const h = $('#qhead'); if (h) h.onclick = () => { if(this.inCombat) return this.questLog(); try { localStorage.setItem('aldenmere-dawn-qopen', open ? '0' : '1'); } catch (e) { /* storage blocked */ } this._qtrackKey = null; };
    $('#qtrack').querySelectorAll('[data-q]').forEach(b => b.onclick = () => { this.focus = b.dataset.q; this._qtrackKey = null; this.worldMap(b.dataset.q); });
  },
  // the place a quest points to: its hand-in villager when done, otherwise the area where its objective is
  questGoal(k) {
    const g = this.questGoalRaw(k); if (!g || !g.zone || g.zone === Sim.s.zoneId) return g;
    const cv = Object.keys(NPCS).find(n => zoneOf(NPCS[n]) === Sim.s.zoneId && NPCS[n].role === 'travel' && NPCS[n].dest === g.zone);
    return cv ? { x: NPCS[cv].x, y: NPCS[cv].y, r: 1.6, name: `Caravan to ${ZONES[g.zone].name} (${g.name})`, npc: true } : null;
  },
  questGoalRaw(k) {
    const p = Sim.player(), q = QUESTS[k], st = p.quests[k]; if (!st) return null;
    const npc = key => { const N = NPCS[key]; return { x: N.x, y: N.y, r: 1.6, name: N.name, npc: true, zone: zoneOf(N) }; };
    if (st.state === 'ready' || q.kind === 'talk') return npc(q.turnin);
    if (q.kind === 'explore' || q.kind === 'node') { const a = AREAS[q.area]; return { x: a.x, y: a.y, r: a.r, name: a.name, zone: zoneOf(a) }; }
    const mob = q.mob; for (const ak in AREAS) { const a = AREAS[ak];
      if (a.boss && a.boss[0] === mob) return { x: a.boss[2], y: a.boss[3], r: 3.5, name: `${MOBS[mob].name} (${a.name})`, zone: zoneOf(a) };
      if ((a.spawns || []).some(sp => sp[0] === mob)) return { x: a.x, y: a.y, r: a.r, name: a.name, zone: zoneOf(a) }; }
    return null;
  },
  // monster levels found in a region (including its named elite)
  areaLevels(a) { const ls = []; for (const sp of a.spawns || []) ls.push(sp[2], sp[3]); if (a.boss) ls.push(a.boss[1]); return ls.length ? [Math.min(...ls), Math.max(...ls)] : null; },
  activeQuests(p) { return Object.keys(p.quests).filter(k => p.quests[k].state !== 'done'); },
  objText(q, st) { return q.kind === 'kill' ? `${MOBS[q.mob].name} slain: ${st.count}/${q.n}` : q.kind === 'collect' || q.kind === 'node' ? `${q.item}: ${st.count}/${q.n}` : q.kind === 'explore' ? `Find ${AREAS[q.area].name}` : `Speak with ${NPCS[q.turnin].name}`; },
  drawMini() {
    const c = $('#mini'), x = c.getContext('2d'), p = Sim.player(), R = 22; // tiles shown from centre to edge
    x.clearRect(0, 0, 200, 200); x.save(); x.beginPath(); x.arc(100, 100, 100, 0, 7); x.clip();
    x.imageSmoothingEnabled = true; x.drawImage(this.miniBase, (p.x - R)*5, (p.y - R)*5, R * 10, R * 10, 0, 0, 200, 200);
    const k = 100 / R, k2 = () => k, dot = (e, col, r) => { const dx = (e.x - p.x) * k + 100, dy = (e.y - p.y) * k + 100; x.fillStyle = col; x.beginPath(); x.arc(dx, dy, r, 0, 7); x.fill(); };
    for (const e of Sim.s.ents) { if (Math.abs(e.x - p.x) > R || Math.abs(e.y - p.y) > R) continue;
      if (e.kind === 'mob' && e.state !== 'dead') dot(e, e.elite ? '#ff9a3a' : '#ff5a4a', 3.5);
      if (e.kind === 'portal') dot(e, '#b07cff', 6); if (e.kind === 'ally') dot(e, e.dead ? '#777' : '#6fb8ff', 4);
      if (e.kind === 'npc') { const mk = this.npcMark(e.key); dot(e, mk === '!' || mk === '?' ? '#ffd23a' : mk === '📖' ? '#7fd0ff' : '#9cff9c', mk ? 5 : 3.5); } }
    const act = this.activeQuests(p); const fk = act.includes(this.focus) ? this.focus : act[0];
    for (const k of act) { const g = this.questGoal(k); if (!g) continue; const gx = (g.x - p.x) * k2(), gy = (g.y - p.y) * k2();
      if (Math.abs(g.x - p.x) < R + g.r && Math.abs(g.y - p.y) < R + g.r) { x.fillStyle = k === fk ? 'rgba(255,210,60,0.28)' : 'rgba(255,210,60,0.14)'; x.strokeStyle = 'rgba(255,215,80,0.9)'; x.lineWidth = 2; x.beginPath(); x.arc(gx + 100, gy + 100, Math.max(5, g.r * k), 0, 7); x.fill(); x.stroke(); } }
    x.restore();
    if (fk) { const g = this.questGoal(fk); if (g) { const dx = g.x - p.x, dy = g.y - p.y, d = Math.hypot(dx, dy);
      if (d > R * 0.8) { const a = Math.atan2(dy, dx), rx = 100 + Math.cos(a) * 86, ry = 100 + Math.sin(a) * 86; x.save(); x.translate(rx, ry); x.rotate(a); x.fillStyle = '#ffd23a'; x.strokeStyle = '#3a2a00'; x.lineWidth = 2; x.beginPath(); x.moveTo(12, 0); x.lineTo(-7, -8); x.lineTo(-3, 0); x.lineTo(-7, 8); x.closePath(); x.fill(); x.stroke(); x.restore(); } } }
    x.fillStyle = '#ffe28a'; x.strokeStyle = '#2a1a00'; x.lineWidth = 2; x.beginPath(); x.moveTo(100, 92); x.lineTo(106, 106); x.lineTo(94, 106); x.closePath(); x.fill(); x.stroke();
  },
  // ---------- messages
  // Party frames and enemy targeting strip: who they attack, their health, your threat
  renderCombatLists(p) {
    const allies = Sim.s.ents.filter(e => e.kind === 'ally');
    const row = (e, nm, ic) => `<div class="pm c${e.dead ? ' dead' : e.hp < e.hpMax * 0.35 ? ' low' : ''}${p.target === e.id ? ' sel' : ''}" data-pt="${e.id}"><i class="ri">${ic}</i><span class="pn">${esc(nm)}</span><b class="pb"><i style="width:${e.dead ? 0 : Math.round(e.hp / e.hpMax * 25) * 4}%"></i></b></div>`;
    const ph = allies.length ? row(p, 'You', ROLE_ICON[p.partyRole] || '⚔️') + allies.map(a => row(a, a.name, ROLE_ICON[a.role])).join('') : '';
    const head = allies.length ? `<div class="ph">Party · you are ${ROLE_ICON[p.partyRole] || '⚔️'} ${ROLE_LABEL(p.partyRole).toLowerCase()}${p.partyRole === 'heal' ? ' · tap to target' : ''}</div>` : '';
    if (ph + head !== this._ph) { this._ph = ph + head; const pf = $('#partyf'); pf.innerHTML = head + ph; pf.querySelectorAll('[data-pt]').forEach(r => r.onclick = () => { p.target = +r.dataset.pt; p.auto = false; this._ph = null; }); }
    const party = Sim.partyAlive(), ids = new Set(party.map(e => e.id));
    const foes = Sim.s.ents.filter(m => m.kind === 'mob' && m.state === 'chase' && m.hp > 0 && ids.has(m.target) && Math.hypot(m.x - p.x, m.y - p.y) < 25).sort((a, b) => a.id - b.id); const more = Math.max(0, foes.length - 5); foes.length = Math.min(foes.length, 5);
    const fighting = foes.length > 0 || p.combatT > 0;
    if (this.inCombat !== fighting) {
      this.inCombat = fighting;
      $('#hud').classList.toggle('fighting',fighting);
    }
    // A solo target already has its own status frame. Keep party threat controls.
    if (!allies.length && foes.length===1 && foes[0].id===p.target) foes.length=0;
    const tank = p.partyRole === 'tank';
    const eh = foes.map(m => { const on = Sim.ent(m.target), th = m.threat || {}, top = Math.max(1, ...Object.values(th)), mine = Math.round((th[p.id] || 0) / top * 100);
      const who = on === p ? '<em class="you">YOU</em>' : on ? `${ROLE_ICON[on.role] || ''} ${esc(on.name)}` : '';
      const loose = tank && on && on !== p, warn = !tank && on !== p && mine >= 90 && allies.length;
      return `<button class="er${m.id === p.target ? ' on' : ''}${loose ? ' loose' : ''}" data-e="${m.id}"><span class="en"><b style="color:${R2.conColor(m.level - p.level)}">${m.level}</b> ${esc(Sim.mobName(m))}</span><b class="eb${m.elite ? ' el' : ''}"><i style="width:${m.hp / m.hpMax * 100}%"></i></b>${on === p ? '' : `<span class="et">${loose ? '⚠ loose · ' : ''}${who}${allies.length && on !== p ? ` · <span class="${warn ? 'hot' : ''}">your threat ${mine}%</span>` : ''}</span>`}</button>`; }).join('') + (more ? `<div class="emore">+${more} more</div>` : '');
    const sig = eh.replace(/width:[\d.]+%/g, w => 'width:' + Math.round(parseFloat(w.slice(6)) / 4) * 4 + '%');
    if (sig !== this._eh) { this._eh = sig; const el = $('#elist'); el.innerHTML = foes.length ? `<div class="eh">Enemies ${foes.length + more > 1 ? `(${foes.length + more})` : ''}${tank ? '<small>keep them on you</small>' : ''}</div>${eh}` : '';
      el.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>this.selectFoe(+b.dataset.e));
    }
  },
  selectFoe(id) {
    const m=Sim.ent(id);
    if(!m || m.kind!=='mob' || m.hp<=0)return;
    if(Main.armed){
      const k=Main.armed;
      Main.disarm();
      Sim.player().target=m.id;
      Sim.use(k);
    }else Sim.interact(m);
    this._eh=null;
  },
  onEvent(ev) {
    if (ev.t === 'portal') { const e = Sim.ent(ev.id); if (e) this.portal(e); }
    if (ev.t === 'waystone') this.waystones(ev.key);
    if (ev.t === 'cleared') setTimeout(() => this.cleared(ev), 2500);
    if (ev.t === 'msg') this.log(ev.text, ev.kind);
    if (ev.t === 'area') this.banner(ev.name, ev.first);
    if (ev.t === 'level') { this.banner(`Level ${ev.level}!`, true); Snd.play('level'); }
    if (ev.t === 'talk') this.talk(ev.npc);
    if (ev.t === 'sfx') Snd.play(ev.k);
    if (ev.t === 'loot' || ev.t === 'equip') { if (this.panelOpen === 'char') this.character(); }
  },
  log(text, kind) {
    const event=Sim.s.ev && ZONE_EVENTS[Sim.s.ev.key];
    if(event && text.includes('Event: '+event.name+'.')) return;
    const el = document.createElement('div'); el.className = 'ln ' + (kind || ''); el.textContent = text; const L = $('#log'); L.appendChild(el);
    while (L.children.length > 5) L.firstChild.remove(); setTimeout(() => el.classList.add('fade'), 5000); setTimeout(() => el.remove(), 6500);
  },
  hint(text) { const h = $('#hint'); if (!h) return; h.textContent = text; h.hidden = !text; },
  banner(text, big) { const b = $('#banner'); b.textContent = text; b.className = 'banner show' + (big ? ' big' : ''); clearTimeout(this._bt); this._bt = setTimeout(() => b.className = 'banner', 2600); },
  // ---------- panels
  popup(html) {
    document.querySelectorAll('.itempop-bg').forEach(e => e.remove()); const bg = document.createElement('div'); bg.className = 'itempop-bg';
    bg.innerHTML = `<div class="itempop"><button class="x" aria-label="Close">✕</button><div class="tip">${html}</div></div>`; document.body.appendChild(bg);
    bg.onclick = e => { if (e.target === bg || e.target.classList.contains('x')) bg.remove(); }; return bg.querySelector('.tip');
  },
  panel(html, cls = '') {
    this.close(); const w = document.createElement('div'); w.className = 'pwrap'; w.innerHTML = `<div class="panel ${cls}"><button class="x" aria-label="Close">✕</button>${html}</div>`;
    document.body.appendChild(w); w.querySelector('.x').onclick = () => this.close(); w.addEventListener('pointerdown', e => { if (e.target === w) this.close(); });
    this.cur = w; return w;
  },
  close() { if (this.cur) { this.cur.remove(); this.cur = null; } this.panelOpen = null; document.querySelectorAll('.itempop-bg').forEach(e => e.remove()); },
  talk(k) {
    const N = NPCS[k], p = Sim.player(); Snd.play('click'); if (!N) return;
    const qs = Object.keys(QUESTS).filter(qk => { const q = QUESTS[qk], st = Sim.questState(p, qk); return (q.giver === k && st === 'available') || (q.turnin === k && (st === 'ready' || st === 'active')); });
    const greet = { maren: 'The valley is troubled, traveller. We could use a strong arm.', caelan: 'The Dawn watches over Brightwater. How may I help?', hobb: 'Ach, another visitor. Mind the wolves.', tamsin: 'Keep your blade sharp. Thornvale is not safe.', gamlin: 'Welcome to the Sleeping Stag! A bed and a hot meal await.', odessa: 'Goods from three kingdoms, friend. Take a look.', bram: 'So you would learn the ways of the warrior?' }[k] || N.greet || 'Well met, traveller.';
    const w = this.panel(`<div class="npc-head"><div class="pt big" style="background-image:url(${ART}${N.portrait})"></div><div><h2>${esc(N.name)}</h2><small>${esc(N.title)}</small></div></div>
      <p class="say">“${esc(greet)}”</p>
      <div class="opts">${qs.map(qk => { const st = Sim.questState(p, qk); return `<button class="opt" data-q="${qk}"><span class="mk ${st}">${st === 'ready' ? '?' : st === 'available' ? '!' : '?'}</span>${esc(QUESTS[qk].name)}${this.qTag(qk)}</button>`; }).join('')}
      ${N.role === 'travel' ? (N.dests || [N.dest]).map(d => { const ml = ZONES[d].minLvl || N.minLvl || 0; return `<button class="opt" data-svc="travel" data-dest="${d}">🐎 Travel to ${ZONES[d].name} <small>levels ${ZONES[d].levels}${p.level < ml ? ` · recommended from level ${ml}` : ''}</small></button>`; }).join('') : ''}${N.role === 'vendor' ? '<button class="opt" data-svc="vendor">💰 Browse goods</button>' : ''}${N.role === 'trainer' ? '<button class="opt" data-svc="trainer">📖 Train skills</button><button class="opt" data-svc="prof">⚒️ Learn professions</button>' : ''}${N.role === 'inn' ? '<button class="opt" data-svc="inn">🛏️ Rest and save (free)</button><button class="opt" data-svc="food">🍞 Buy Honey Bread (10g)</button><button class="opt" data-svc="stash">🧰 Open your stash</button>' : ''}
      <button class="opt" data-bye>👋 Goodbye</button></div>`, 'talk');
    w.querySelectorAll('[data-q]').forEach(b => b.onclick = () => this.questDetail(b.dataset.q, k));
    w.querySelectorAll('[data-svc]').forEach(b => b.onclick = () => { const s = b.dataset.svc; if (s === 'stash') { this.stash(); return; } if (s === 'travel') { const d = b.dataset.dest || N.dest, ml = ZONES[d].minLvl || N.minLvl || 0; if (p.level < ml && !confirm(`${ZONES[d].name} is meant for level ${ml} and up. Travel anyway?`)) return; this.close(); Sim.travel(d); Main.save(); return; } if (s === 'prof') { this.profs(); return; } if (s === 'vendor') this.vendor(); if (s === 'trainer') this.trainer(); if (s === 'inn') { Sim.rest(); Main.save(); this.close(); } if (s === 'food') { if (Sim.buy('bread')) this.log('You buy some Honey Bread.', 'info'); } });
    w.querySelector('[data-bye]').onclick = () => this.close();
  },
  questDetail(qk, npc) {
    const q = QUESTS[qk], p = Sim.player(), st = Sim.questState(p, qk);
    const reward = `${q.xp} XP${q.gold ? ` · ${q.gold} gold` : ''}${q.reward ? ` · ${RARITY[q.rarity || 2].name.toLowerCase()} ${SLOT_NAME[q.reward].toLowerCase()} item` : ''}`;
    const qkd = this.questKind(qk);
    const w = this.panel(`<h2>${esc(q.name)} ${this.qTag(qk)}</h2>${qkd ? `<p class="qkind ${qkd.k}">${qkd.icon} <b>${qkd.label} quest.</b> ${esc(qkd.tip)}</p>` : ''}<p class="say">${esc(st === 'ready' ? q.done : q.text)}</p>
      ${st !== 'ready' ? `<h3>Objective</h3><p>${esc(this.objText(q, p.quests[qk] || { count: 0 }))}</p>` : ''}<h3>Rewards</h3><p>${reward}</p>
      <div class="acts">${st === 'available' ? '<button class="btn primary" data-a="accept">Accept</button>' : st === 'ready' && q.turnin === npc ? '<button class="btn primary" data-a="turnin">Complete quest</button>' : '<span class="muted">In progress</span>'}<button class="btn" data-a="back">Back</button></div>`, 'talk');
    w.querySelector('[data-a=back]').onclick = () => this.talk(npc);
    const a = w.querySelector('[data-a=accept]'); if (a) a.onclick = () => { Sim.accept(qk); Main.save(); this.talk(npc); };
    const t = w.querySelector('[data-a=turnin]'); if (t) {
      const offers = Sim.rewardChoices(qk); let pick = null;
      if (offers) { t.disabled = true; t.textContent = 'Choose a reward'; const box = document.createElement('div'); box.className = 'rewards';
        box.innerHTML = `<h3>Choose your reward</h3>${offers.map((it, i) => `<button class="rw" data-r="${i}">${Sim.isUpgrade(p, it) ? '<i class="up">▲</i>' : ''}<span class="tipin">${this.itemTip(it, p.gear[it.slot])}</span></button>`).join('')}`;
        w.querySelector('.acts').before(box);
        box.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { pick = +b.dataset.r; box.querySelectorAll('.rw').forEach(x => x.classList.toggle('on', x === b)); t.disabled = false; t.textContent = 'Complete quest'; }); }
      t.onclick = () => { Sim.turnIn(qk, pick || 0); Main.save(); this.talk(npc); }; }
  },
  // what kind of fight a quest asks for: a dungeon run or an elite out in the world
  questKind(qk) { const q = QUESTS[qk]; if (!q || q.kind !== 'kill' || !q.mob) return null; const dz = Object.keys(ZONES).find(z => ZONES[z].dungeon && (ZONES[z].bosses || []).includes(q.mob));
    if (dz) return { k: 'dun', icon: '🏰', label: 'Dungeon', where: ZONES[dz].name, tip: `Complete the dungeon ${ZONES[dz].name} (any difficulty). Bring a group from the Dungeon Finder or go solo if you're well geared.` };
    if (MOBS[q.mob] && MOBS[q.mob].elite) return { k: 'eli', icon: '💀', label: 'Elite', tip: `${MOBS[q.mob].name} is an elite: much tougher than normal enemies. Bring potions and food, or come back a level or two higher.` }; return null; },
  qTag(qk, short) { const t = this.questKind(qk); return t ? `<em class="qtag ${t.k}" title="${esc(t.tip)}">${t.icon}${short ? '' : ' ' + t.label}</em>` : ''; },
  ico(key, emoji, cls = '') { const k = ICON_ALIAS[key] || key; return ICON_ART.has(k) ? `<img class="aic ${cls}" src="../aldenmere3d/icons/${k}.webp" alt="" draggable="false">` : emoji; },
  talIco(t, cls = '') { return this.ico(t.ability || t.id, t.icon, cls); },
  buffIco(k) { return ICON_FOR_BUFF[k] ? this.ico(ICON_FOR_BUFF[k], BUFFS[k].icon) : BUFFS[k].icon; },
  setBadge(p, it) { const n = Sim.setsOf(p, it); if (!n.length || Object.values(p.gear).includes(it)) return ''; return `<i class="gtag" title="${esc(n.join(', '))}">${n.length > 1 ? '🔖' + n.length : esc(n[0].slice(0, 2))}</i>`; },
  // a buff or debuff icon: stacks in the top corner, time left underneath (red and blinking in its last 3 seconds)
  buffCell(b) { const B = BUFFS[b.k] || {}, L = b.left, t = L === undefined || L > 3600 ? '' : Math.ceil(L) > 60 ? Math.ceil(L / 60) + 'm' : Math.ceil(L) + '';
    return `<span class="bf${L !== undefined && L <= 3 ? ' ending' : ''}" title="${B.name || ''}">${this.buffIco(b.k)}${b.n > 1 ? `<b class="st">${b.n}</b>` : ''}<i>${t}</i></span>`; },
  // the three bags as tabs: Gear, Consumables, Junk (the cells keep their index in p.bags)
  bagTab: 0,
  bagTabs(p, attr) { const t = this.bagTab, n = b => p.bags.slice(b * BAG_N, (b + 1) * BAG_N).filter(Boolean).length;
    return `<div class="btabs">${BAG_KINDS.map((B, b) => `<button class="btab${b === t ? ' on' : ''}" data-bt="${b}">${B.icon} ${B.name} <small>${n(b)}/${BAG_N}</small></button>`).join('')}</div>
      <div class="bags">${p.bags.slice(t * BAG_N, (t + 1) * BAG_N).map((it, i) => this.cell(p, it, `${attr}="${t * BAG_N + i}"`)).join('')}</div>`; },
  wireBagTabs(w, redo) { w.querySelectorAll('[data-bt]').forEach(b => b.onclick = () => { this.bagTab = +b.dataset.bt; const pn = w.querySelector('.panel'), y = pn ? pn.scrollTop : 0; redo(); const nw = this.cur && this.cur.querySelector('.panel'); if (nw) nw.scrollTop = y; }); },
  cell(p, it, attr) { return `<button class="bag" ${attr} style="border-color:${it ? this.itemColor(it) : 'rgba(255,255,255,.1)'}">${it ? this.itemIcon(it) : ''}${it && it.role ? `<i class="rb">${ROLE[it.role].icon}</i>` : ''}${it && Sim.isUpgrade(p, it) ? '<i class="up">▲</i>' : ''}${it ? this.setBadge(p, it) : ''}${it && it.n > 1 ? `<b class="cnt">${it.n}</b>` : ''}</button>`; },
  itemName(it) { if (!it) return ''; if (it.cons) return CONSUMABLES[it.cons].name; return it.name; },
  itemColor(it) { return it && it.rarity !== undefined ? RARITY[it.rarity].color : it && it.junk ? '#9d9d9d' : '#fff'; },
  itemIcon(it) { return it.cons ? this.ico(it.cons, CONSUMABLES[it.cons].icon) : it.junk ? '🦴' : SLOT_ICON[it.slot]; },
  itemTip(it, cmp) {
    if (it.cons) return `<b>${CONSUMABLES[it.cons].name}</b><br><small>${CONSUMABLES[it.cons].desc}</small>`;
    const fromLine = it.from ? `<small class="from">🏰 Dungeon loot · ${esc(it.from)}</small>` : '';
    if (it.junk) return `<b style="color:#9d9d9d">${esc(it.name)}</b><br><small>Sells for ${it.value}g</small>`;
    const pc = k => PCT_STATS.includes(k) ? '%' : '';
    const keys = [...new Set([...Object.keys(it.stats), ...(cmp ? Object.keys(cmp.stats || {}) : [])])];
    const line = k => { const v = it.stats[k] || 0, d = cmp ? v - ((cmp.stats || {})[k] || 0) : 0; if (!v && !d) return ''; return `<span>${v ? `+${v}${pc(k)} ${STAT_NAME[k]}` : `<span class="muted">${STAT_NAME[k]}</span>`}${cmp && d ? ` <em class="${d > 0 ? 'up' : 'dn'}">(${d > 0 ? '+' : ''}${d}${pc(k)})</em>` : ''}</span>`; };
    const role = it.role ? `<span class="role" style="color:${ROLE[it.role].color}">${ROLE[it.role].icon} ${ROLE[it.role].name} gear</span>` : '';
    const p = Sim.player(), up = p && Sim.isUpgrade(p, it) && !Object.values(p.gear).includes(it) ? `<span class="upg">▲ Likely an upgrade for ${esc(Sim.specName(p, p.spec))}</span>` : '';
    const leg = it.leg ? `<span class="legfx">✦ ${esc(LEGENDARY[it.leg].desc)}</span>` : '';
    const sets = p ? Sim.setsOf(p, it) : [], setl = sets.length ? `<span class="setl">🔖 Gear set: ${sets.map(esc).join(', ')}</span>` : '';
    return `<b style="color:${RARITY[it.rarity].color}">${esc(it.name)}</b><br><small>${RARITY[it.rarity].name} · ${SLOT_NAME[it.slot]}${it.twoHand ? ' · Two-handed' : ''} · item level ${it.ilvl}</small>${role}${fromLine}${up}${leg}${setl}
      ${it.dmg ? `<span>${it.dmg[0]}–${it.dmg[1]} damage · speed ${it.speed.toFixed(1)}${cmp && cmp.dmg ? ` <em class="${(it.dmg[0] + it.dmg[1]) / it.speed > (cmp.dmg[0] + cmp.dmg[1]) / cmp.speed ? 'up' : 'dn'}">(${(((it.dmg[0] + it.dmg[1]) / 2 / it.speed) - ((cmp.dmg[0] + cmp.dmg[1]) / 2 / cmp.speed)).toFixed(1)} dps)</em>` : ''}</span>` : ''}
      ${keys.map(line).join('')}${this.socketLines ? this.socketLines(it) : ''}<small class="muted">Sells for ${it.value}g</small>`;
  },
  character() {
    const p = Sim.player(); this.panelOpen = 'char'; const st = p.stats;
    const w = this.panel(`<h2>${esc(p.name)} <small class="muted">Level ${p.level} ${CLASSES[p.cls].name}</small></h2>
      <div class="charwrap"><div class="doll">${SLOTS.map(s => { const it = p.gear[s]; return `<button class="slot" data-g="${s}" style="border-color:${it ? this.itemColor(it) : 'rgba(255,255,255,.12)'}"><span>${SLOT_ICON[s]}</span><small style="color:${it ? this.itemColor(it) : '#888'}">${it ? esc(it.name) : SLOT_NAME[s]}</small></button>`; }).join('')}</div>
      <div class="stats"><span class="sh">${esc(Sim.specName(p, p.spec))}</span><span>❤️ Health <b>${p.hpMax}</b></span>${p.cls === 'warrior' ? `<span>💪 Strength <b>${st.str}</b></span>` : ''}<span>🛡️ Stamina <b>${st.sta}</b></span>${p.cls !== 'mage' && p.cls !== 'cleric' ? `<span>🦊 Agility <b>${st.agi}</b></span>` : `<span>🧠 Intellect <b>${st.int}</b></span><span>💧 Spirit <b>${st.spirit || 0}</b></span>`}<span>⛓️ Armor <b>${st.armor}</b></span>
        <span class="sh">⚔️ Damage</span>${p.sp ? `<span>Spell power <b>${Math.round(p.sp)}</b></span>` : `<span>Attack power <b>${Math.round(p.ap)}</b></span>`}<span>Critical strike <b>${(p.crit * 100).toFixed(1)}%</b></span><span>Hit <b>${(p.hit * 100).toFixed(0)}%</b></span><span>Haste <b>${(p.haste * 100).toFixed(0)}%</b></span>
        <span class="sh">🛡️ Defense</span><span>Dodge <b>${(p.dodge * 100).toFixed(1)}%</b></span>${p.cls === 'warrior' ? `<span>Parry <b>${(p.parry * 100).toFixed(1)}%</b></span><span>Block <b>${p.block ? (p.block * 100).toFixed(1) + '%' : 'no shield'}</b></span>` : ''}${p.block ? `<span>Block value <b>${p.blockv}</b></span>` : ''}<span>🪙 Gold <b>${p.gold}</b></span></div></div>
      <h3 class="bagh">Bags <small class="muted">tap an item · 🛡️ tank · ⚔️ damage</small><button class="btn sm" data-sort>🧹 Sort</button></h3><div class="acts left"><button class="btn sm" data-armory>🗄️ Armory (${p.armory.length})</button><button class="btn sm" data-stash>🧰 Stash${Sim.inTown(p) ? '' : ' (in town)'}</button><button class="btn sm" data-forge>⚒️ Forge${Sim.inTown(p) ? '' : ' (in town)'}</button></div><div class="mats">${this.matsLine(p)}</div>${this.bagTabs(p, 'data-b')}
      `, 'wide');
    // tapping an item opens a small window over everything, with its actions right there
    const pop = html => { document.querySelectorAll('.itempop-bg').forEach(e => e.remove()); const bg = document.createElement('div'); bg.className = 'itempop-bg';
      bg.innerHTML = `<div class="itempop"><button class="x" aria-label="Close">✕</button><div class="tip">${html}</div></div>`; document.body.appendChild(bg);
      bg.onclick = e => { if (e.target === bg || e.target.classList.contains('x')) bg.remove(); }; return bg.querySelector('.tip'); };
    w.querySelectorAll('[data-b]').forEach(b => b.onclick = () => { const i = +b.dataset.b, it = p.bags[i]; if (!it) return; const cmp = it.slot ? p.gear[it.slot] : null;
      const tip = pop(`${this.itemTip(it, cmp)}${cmp ? `<div class="vs muted">Currently: <b style="color:${this.itemColor(cmp)}">${esc(cmp.name)}</b></div>` : ''}<div class="acts">${it.slot ? '<button class="btn primary" data-do="equip">Equip</button>' : it.cons ? '<button class="btn primary" data-do="use">Use</button>' : ''}${Sim.inTown(p) ? '<button class="btn" data-do="stash">🧰 Stash</button>' : ''}${it.slot ? '<button class="btn" data-do="salvage">⚒️ Salvage</button>' : ''}${it.slot || it.junk ? '<button class="btn" data-do="drop">Destroy</button>' : ''}</div>`);
      const close = () => document.querySelectorAll('.itempop-bg').forEach(e => e.remove());
      const y = w.querySelector('.panel').scrollTop;
      const redo = () => { close(); this.character(); const nw = this.cur && this.cur.querySelector('.panel'); if (nw) nw.scrollTop = y; };
      const eq = tip.querySelector('[data-do=equip]'); if (eq) eq.onclick = () => { Sim.equip(p, i); Snd.play('equip'); redo(); };
      const us = tip.querySelector('[data-do=use]'); if (us) us.onclick = () => { Sim.useItem(p, i); redo(); };
      const sv = tip.querySelector('[data-do=salvage]'); if (sv) sv.onclick = () => { const y = Sim.salvageYield(it), sets = Sim.setsOf(p, it); if (!confirm(`Salvage ${it.name} into ${this.costText(y)}?${sets.length ? ` It is part of your gear set ${sets.join(', ')}.` : ''}`)) return; Sim.salvage(p, i); Main.save(); redo(); };
      const sh = tip.querySelector('[data-do=stash]'); if (sh) sh.onclick = () => { Sim.toStash(p, i); Main.save(); redo(); };
      const dr = tip.querySelector('[data-do=drop]'); if (dr) dr.onclick = () => { const sets = Sim.setsOf(p, it); if (it.slot && !confirm(`Destroy ${it.name}?${sets.length ? ` It is part of your gear set ${sets.join(', ')}.` : ''}`)) return; p.bags[i] = null; redo(); }; });
    w.querySelector('[data-forge]').onclick = () => { if (!Sim.inTown(p)) { this.log('The forge is in town. Visit Brightwater or Fort Dawnwatch.', 'bad'); return; } this.forge(); };
    w.querySelector('[data-armory]').onclick = () => this.armory();
    w.querySelector('[data-stash]').onclick = () => { if (!Sim.inTown(p)) { this.log('Your stash is kept in town. Visit Brightwater or another town (or an innkeeper).', 'bad'); return; } this.stash(); };
    w.querySelector('[data-sort]').onclick = () => { Sim.sortBags(p); Snd.play('click'); Main.save(); const y = w.querySelector('.panel').scrollTop; this.character(); this.cur.querySelector('.panel').scrollTop = y; };
    this.wireBagTabs(w, () => this.character());
    w.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { const it = p.gear[b.dataset.g]; pop(it ? this.itemTip(it) + '<div class="vs muted">Equipped</div>' : '<span class="muted">Nothing equipped in this slot.</span>'); });
  },
  matsLine(p) { const m = p.mats || {}; return Object.entries(MATS).filter(([, M]) => !M.prof).map(([k, M]) => `<span title="${M.name}">${M.icon} <b>${m[k] || 0}</b></span>`).join(''); },
  costText(c, p) { const have = k => !p || (k === 'gold' ? p.gold >= c.gold : ((p.mats || {})[k] || 0) >= c[k]); return [...(c.gold ? [`<span class="${have('gold') ? '' : 'short'}">${c.gold} 🪙</span>`] : []), ...Object.keys(MATS).filter(k => c[k]).map(k => `<span class="${have(k) ? '' : 'short'}">${c[k]} ${MATS[k].icon}</span>`)].join(' ').replace(/<[^>]+>/g, p ? '$&' : ''); },
  forge(tab) {
    const p = Sim.player(); this.panelOpen = 'forge'; this.forgeTab = tab || this.forgeTab || 'up';
    const gear = [...SLOTS.map(s => p.gear[s]).filter(Boolean), ...p.bags.filter(it => it && it.slot && it.cls === p.cls)];
    const row = (it, right) => `<div class="frow"><span class="fic" style="border-color:${this.itemColor(it)}">${SLOT_ICON[it.slot]}</span><span class="fnm"><b style="color:${this.itemColor(it)}">${esc(it.name)}</b><small class="muted">${Object.values(p.gear).includes(it) ? 'equipped · ' : ''}item level ${it.ilvl}</small></span>${right}</div>`;
    let body = '';
    if (this.forgeTab === 'up') body = `<p class="muted">Each upgrade raises an item's stats by about 8% and its item level by 2, up to +${UPGRADE_MAX}. Better items need rarer materials.</p>` + (gear.length ? gear.map((it, i) => { const max = (it.up || 0) >= UPGRADE_MAX, c = Sim.upgradeCost(it);
      return row(it, max ? '<small class="muted">Max</small>' : `<span class="fcost">${this.costText(c, p)}</span><button class="btn sm primary" data-upg="${i}" ${Sim.afford(p, c) ? '' : 'disabled'}>+${(it.up || 0) + 1}</button>`); }).join('') : '<p class="muted">No gear to upgrade.</p>');
    if (this.forgeTab === 'ref') { const to = Sim.reforgeStats(p); body = `<p class="muted">Move one secondary stat (crit, hit, haste…) into another of your choice. Costs ${this.costText({ dust: 2 })} plus gold.</p>` + gear.map((it, i) => { const from = Object.keys(it.stats).filter(k => it.stats[k] > 0 && (PCT_STATS.includes(k) || k === 'spirit')); if (!from.length) return '';
      return row(it, '') + `<div class="frf"><select data-rf="${i}">${from.map(k => `<option value="${k}">${STAT_NAME[k]} ${it.stats[k]}</option>`).join('')}</select>→<select data-rt="${i}">${to.map(k => `<option value="${k}">${STAT_NAME[k]}</option>`).join('')}</select><button class="btn sm primary" data-ref="${i}" ${Sim.afford(p, Sim.reforgeCost(it)) ? '' : 'disabled'}>${this.costText(Sim.reforgeCost(it))}</button></div>`; }).join(''); }
    if (this.forgeTab === 'craft') { const SL = CLASS_SLOTS[p.cls], RL = CLASSES[p.cls].roles; this.craftSlot = SL.includes(this.craftSlot) ? this.craftSlot : SL[0]; this.craftRole = RL.includes(this.craftRole) ? this.craftRole : (RL.includes(Sim.specRole(p)) ? Sim.specRole(p) : RL[0]);
      body = `<p class="muted">Forge a piece for the slot and role you choose.</p><div class="setrow">${SL.map(s => `<button class="st${s === this.craftSlot ? ' on' : ''}" data-cs="${s}">${SLOT_ICON[s]} ${SLOT_NAME[s]}</button>`).join('')}</div>
        ${RL.length > 1 ? `<div class="setrow">${RL.map(r => `<button class="st${r === this.craftRole ? ' on' : ''}" data-cr="${r}">${ROLE[r].icon} ${ROLE[r].name}</button>`).join('')}</div>` : ''}
        ${[['rare', 'Rare', 1, '#3d8bff'], ['epic', 'Epic', 3, '#b24dff']].map(([k, n, il, col]) => `<div class="frow"><span class="fnm"><b style="color:${col}">${n} ${SLOT_NAME[this.craftSlot].toLowerCase()}</b><small class="muted">item level ${p.level + il} · ${ROLE[this.craftRole].name}</small></span><span class="fcost">${this.costText(Sim.craftCost(k, p), p)}</span><button class="btn sm primary" data-craft="${k}" ${Sim.afford(p, Sim.craftCost(k, p)) ? '' : 'disabled'}>Forge</button></div>`).join('')}
        <h3>Alchemy</h3><div class="frow"><span class="fnm"><b>2 Healing Draughts</b></span><span class="fcost">${this.costText(Sim.craftCost('potion', p), p)}</span><button class="btn sm primary" data-craft="potion" ${Sim.afford(p, Sim.craftCost('potion', p)) ? '' : 'disabled'}>Brew</button></div>`; }
    if (this.forgeTab === 'salv') { const list = p.bags.map((it, i) => [it, i]).filter(([it]) => it && it.slot); body = `<p class="muted">Break gear down into materials: ${SALVAGE.slice(1, 5).map((y, r) => `<span style="color:${RARITY[r + 1].color}">${RARITY[r + 1].name}</span> → ${this.costText(y)}`).join(' · ')}. Gear-set items are skipped by "Salvage all".</p>
      <div class="acts left"><button class="btn" data-salall="1">Salvage all white & green</button><button class="btn" data-salall="3">…and blue</button></div>` + (list.length ? list.map(([it, i]) => row(it, `<span class="fcost">${this.costText(Sim.salvageYield(it))}</span><button class="btn sm" data-sal="${i}">⚒️</button>`)).join('') : '<p class="muted">No gear in your bags.</p>'); }
    const w = this.panel(`<h2>⚒️ The Forge <small class="muted">🪙 ${p.gold}</small></h2><div class="mats">${this.matsLine(p)}</div>
      <div class="setrow">${[['up', '⬆️ Upgrade'], ['ref', '🔁 Reforge'], ['craft', '🔨 Craft'], ['salv', '♻️ Salvage']].map(([k, n]) => `<button class="st${k === this.forgeTab ? ' on' : ''}" data-ft="${k}">${n}</button>`).join('')}</div>${body}
      <p class="muted small">Materials come from salvaging, rare monsters (★), world bosses, zone events and dungeon bosses (more on higher difficulties).</p>`, 'wide');
    const redo = () => { const y = w.querySelector('.panel').scrollTop; Main.save(); this.forge(); this.cur.querySelector('.panel').scrollTop = y; };
    w.querySelectorAll('[data-ft]').forEach(b => b.onclick = () => { this.forgeTab = b.dataset.ft; this.forge(); });
    w.querySelectorAll('[data-upg]').forEach(b => b.onclick = () => { if (Sim.upgradeItem(p, gear[+b.dataset.upg])) redo(); });
    w.querySelectorAll('[data-ref]').forEach(b => b.onclick = () => { const i = +b.dataset.ref; if (Sim.reforge(p, gear[i], w.querySelector(`[data-rf="${i}"]`).value, w.querySelector(`[data-rt="${i}"]`).value)) redo(); });
    w.querySelectorAll('[data-cs]').forEach(b => b.onclick = () => { this.craftSlot = b.dataset.cs; this.forge(); });
    w.querySelectorAll('[data-cr]').forEach(b => b.onclick = () => { this.craftRole = b.dataset.cr; this.forge(); });
    w.querySelectorAll('[data-craft]').forEach(b => b.onclick = () => { if (Sim.craft(p, b.dataset.craft, this.craftSlot, this.craftRole)) redo(); });
    w.querySelectorAll('[data-sal]').forEach(b => b.onclick = () => { const it = p.bags[+b.dataset.sal], sets = Sim.setsOf(p, it); if ((it.rarity >= 3 || sets.length) && !confirm(`Salvage ${it.name}?${sets.length ? ` It is part of your gear set ${sets.join(', ')}.` : ''}`)) return; Sim.salvage(p, +b.dataset.sal); redo(); });
    w.querySelectorAll('[data-salall]').forEach(b => b.onclick = () => { const top = +b.dataset.salall, idx = p.bags.map((it, i) => it && it.slot && it.rarity <= top && !it.leg && !Sim.setsOf(p, it).length && !Sim.isUpgrade(p, it) ? i : -1).filter(i => i >= 0);
      if (!idx.length) { this.log('Nothing to salvage (upgrades and gear-set items are kept).', 'info'); return; } if (!confirm(`Salvage ${idx.length} item${idx.length > 1 ? 's' : ''}? Upgrades (▲) and gear-set items are kept.`)) return; idx.forEach(i => Sim.salvage(p, i)); redo(); });
  },
  stash() {
    const p = Sim.player(); this.panelOpen = 'stash';
    const w = this.panel(`<h2>🧰 Stash <small class="muted">${p.stash.filter(Boolean).length}/${p.stash.length} · shared by every town</small></h2>
      <p class="muted">Tap an item to move it. Items in a saved gear set are tagged with the set's name.</p>
      <h3 class="bagh">Stash <small></small><button class="btn sm" data-ss>🧹 Sort</button></h3><div class="bags">${p.stash.map((it, i) => this.cell(p, it, `data-st="${i}"`)).join('')}</div>
      <h3 class="bagh">Bags <small></small><button class="btn sm" data-sb>🧹 Sort</button><button class="btn sm" data-dump>Store all gear</button></h3>${this.bagTabs(p, 'data-bg')}
      <div class="acts"><button class="btn" data-armory>🗄️ Armory</button></div>`, 'wide');
    const redo = () => { const y = w.querySelector('.panel').scrollTop; Main.save(); this.stash(); this.cur.querySelector('.panel').scrollTop = y; };
    this.wireBagTabs(w, () => this.stash());
    const pick = (it, cmp, label, fn) => { const tip = this.popup(''); tip.innerHTML = `${this.itemTip(it, cmp)}<div class="acts"><button class="btn primary" data-mv>${label}</button></div>`; tip.querySelector('[data-mv]').onclick = () => { document.querySelectorAll('.itempop-bg').forEach(e => e.remove()); fn(); redo(); }; };
    w.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { const i = +b.dataset.st, it = p.stash[i]; if (it) pick(it, it.slot ? p.gear[it.slot] : null, '🎒 Take to bags', () => Sim.fromStash(p, i)); });
    w.querySelectorAll('[data-bg]').forEach(b => b.onclick = () => { const i = +b.dataset.bg, it = p.bags[i]; if (it) pick(it, it.slot ? p.gear[it.slot] : null, '🧰 Put in stash', () => Sim.toStash(p, i)); });
    w.querySelector('[data-ss]').onclick = () => { Sim.sortStash(p); redo(); };
    w.querySelector('[data-sb]').onclick = () => { Sim.sortBags(p); redo(); };
    w.querySelector('[data-dump]').onclick = () => { p.bags.forEach((it, i) => { if (it && it.slot) Sim.toStash(p, i); }); redo(); };
    w.querySelector('[data-armory]').onclick = () => this.armory();
  },
  armory() {
    const p = Sim.player(); this.panelOpen = 'armory'; const town = Sim.inTown(p);
    const find = id => Object.values(p.gear).find(b => b && b.id === id) || p.bags.find(b => b && b.id === id) || p.stash.find(b => b && b.id === id);
    const links = a => p.specs.flatMap((sp, si) => [...(sp.gearSet === a.id ? [Sim.specName(p, si)] : []), ...sp.sets.filter(st => st.gearSet === a.id).map(st => `${Sim.specName(p, si)}: ${st.name}`)]);
    const W = { on: ['✅', 'equipped'], bag: ['🎒', 'in bags'], stash: ['🧰', 'in stash'], missing: ['❌', 'missing (sold or destroyed)'] };
    const w = this.panel(`<h2>🗄️ Armory <small class="muted">${p.armory.length}/10 gear sets</small></h2>
      <p class="muted">Save what you're wearing as a named set (for example Tank and Solo), then equip the whole set in one tap, or link it to a talent setup or action bar set (Menu → Arrange action bar) so it goes on automatically. Items from a set that sit in your bags show a tag with the set's name. ${town ? 'You are in town, so items in your stash can be equipped too.' : 'Items in your stash can only be equipped in town.'}</p>
      <div class="acts left"><button class="btn primary" data-new>💾 Save current gear as a new set</button></div>
      ${p.armory.length ? p.armory.map((a, i) => { const st = Sim.gearSetStatus(p, a), all = Object.values(st), worn = all.length && all.every(v => v === 'on');
        return `<div class="gset${worn ? ' worn' : ''}"><div class="gsh"><b>${esc(a.name)}</b>${worn ? '<small class="up">wearing</small>' : ''}${links(a).length ? `<small class="glink">🔗 ${links(a).map(esc).join(' · ')}</small>` : ''}<small class="muted">${all.filter(v => v === 'bag').length ? `🎒 ${all.filter(v => v === 'bag').length}` : ''} ${all.filter(v => v === 'stash').length ? `🧰 ${all.filter(v => v === 'stash').length}` : ''} ${all.filter(v => v === 'missing').length ? `❌ ${all.filter(v => v === 'missing').length}` : ''}</small></div>
          <div class="gslots">${SLOTS.map(s => { const id = a.gear[s], it = id && find(id); return `<span class="gs" title="${SLOT_NAME[s]}${it ? ': ' + esc(it.name) + ' · ' + W[st[s]][1] : id ? ': ' + W.missing[1] : ': empty'}" style="border-color:${it ? this.itemColor(it) : 'rgba(255,255,255,.1)'}">${it ? SLOT_ICON[s] : id ? '❌' : `<small class="muted">${SLOT_ICON[s]}</small>`}${it && st[s] !== 'on' ? `<i>${W[st[s]][0]}</i>` : ''}</span>`; }).join('')}</div>
          <div class="acts left"><button class="btn sm primary" data-eq="${i}" ${worn ? 'disabled' : ''}>Equip</button><button class="btn sm" data-up="${i}">Save current gear</button><button class="btn sm" data-rn="${i}">✏️</button><button class="btn sm" data-rm="${i}">🗑️</button></div></div>`; }).join('') : '<p class="muted">No gear sets yet.</p>'}`, 'wide');
    const redo = () => { const y = w.querySelector('.panel').scrollTop; Main.save(); this.armory(); this.cur.querySelector('.panel').scrollTop = y; };
    w.querySelector('[data-new]').onclick = () => { const n = prompt('Name this gear set:', p.armory.length ? `Set ${p.armory.length + 1}` : (Sim.specRole(p) === 'tank' ? 'Tank' : 'Solo')); if (n === null) return; if (Sim.saveGearSet(p, n.trim().slice(0, 20) || undefined)) redo(); };
    w.querySelectorAll('[data-eq]').forEach(b => b.onclick = () => { Sim.equipGearSet(p, +b.dataset.eq); redo(); });
    w.querySelectorAll('[data-up]').forEach(b => b.onclick = () => { const a = p.armory[+b.dataset.up]; if (!confirm(`Replace ${a.name} with what you're wearing now?`)) return; Sim.saveGearSet(p, null, +b.dataset.up); redo(); });
    w.querySelectorAll('[data-rn]').forEach(b => b.onclick = () => { const a = p.armory[+b.dataset.rn], n = prompt('Rename this gear set:', a.name); if (!n || !n.trim()) return; a.name = n.trim().slice(0, 20); redo(); });
    w.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { const i = +b.dataset.rm; if (!confirm(`Delete the gear set ${p.armory[i].name}? The items stay where they are.`)) return; p.armory.splice(i, 1); redo(); });
  },
  vendor() {
    const p = Sim.player();
    const vk = Object.keys(NPCS).find(k => NPCS[k].role === 'vendor' && zoneOf(NPCS[k]) === Sim.s.zoneId), bag = Sim.nextBag(p);
    const w = this.panel(`<h2>💰 ${esc(vk ? NPCS[vk].name.split(' ').pop() : 'Merchant')}'s Wares <small class="muted">🪙 ${p.gold}</small></h2>
      <div class="opts">${Object.entries(CONSUMABLES).map(([k, C]) => `<button class="opt vbuy" data-buy="${k}"><span class="vic">${this.ico(k, C.icon)}</span><span>${C.name} <small>${C.desc}</small></span><b class="price">${C.price}g</b></button>`).join('')}
      ${bag ? `<button class="opt vbuy" data-bag><span class="vic">${this.ico('bag', '🎒')}</span><span>${esc(bag.name)} <small>Bigger bags: ${p.bags.length} → ${bag.slots} slots</small></span><b class="price">${bag.price}g</b></button>` : `<div class="opt vbuy"><span class="vic">${this.ico('bag', '🎒')}</span><span>Three bags: Gear, Consumables and Junk <small>${BAG_N} slots each · junk sorts itself into the Junk bag</small></span></div>`}</div>
      <h3>Sell <small class="muted">tap an item to sell it · ▲ upgrade</small></h3>${this.bagTabs(p, 'data-s')}
      <div class="acts"><button class="btn" data-junk>Sell all junk</button></div>`, 'wide');
    w.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => { if (Sim.buy(b.dataset.buy)) { Snd.play('coin'); this.vendor(); } });
    const bb = w.querySelector('[data-bag]'); if (bb) bb.onclick = () => { if (Sim.buyBag()) { Snd.play('coin'); Main.save(); this.vendor(); } };
    w.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { const i = +b.dataset.s, it = p.bags[i]; if (!it) return; const tip = this.popup('');
      tip.innerHTML = `${this.itemTip(it, it.slot ? p.gear[it.slot] : null)}<div class="acts"><button class="btn primary" data-sell>Sell</button></div>`; tip.querySelector('[data-sell]').onclick = () => { const sets = Sim.setsOf(p, it); if (sets.length && !confirm(`${it.name} is part of your gear set ${sets.join(', ')}. Sell it anyway?`)) return; const v = Sim.sell(i); this.log(`Sold for ${v} gold.`, 'info'); this.vendor(); }; });
    w.querySelector('[data-junk]').onclick = () => { const v = Sim.sellJunk(); this.log(v ? `Sold junk for ${v} gold.` : 'No junk to sell.', 'info'); this.vendor(); };
    this.wireBagTabs(w, () => this.vendor());
  },
  trainer() {
    const p = Sim.player();
    // skills you already know stay hidden unless asked for, so only what you can still buy shows
    const all = Object.entries(ABILITIES).filter(([k, A]) => !A.talent && A.cls === p.cls), nKnown = all.filter(([k]) => p.known.includes(k)).length, list = all.filter(([k]) => this._showKnown || !p.known.includes(k));
    const w = this.panel(`<h2>📖 ${CLASSES[p.cls].name} Training <small class="muted">🪙 ${p.gold}</small></h2><div class="opts">${list.length ? '' : '<p class="muted">You know every skill this trainer teaches. Check back as new ones unlock.</p>'}${list.map(([k, A]) => { const known = p.known.includes(k);
      return `<div class="opt train ${known ? 'known' : ''}"><span class="ic">${this.ico(k, A.icon)}</span><span><b>${A.name}</b> <small class="muted">level ${A.lvl}${A.cost ? ` · ${A.cost} rage` : ''}${A.cd ? ` · ${A.cd}s cooldown` : ''}</small><br><small>${A.desc}</small></span>${known ? '<span class="muted">Known</span>' : `<button class="btn primary" data-l="${k}" ${p.level >= A.lvl && p.gold >= A.train ? '' : 'disabled'}>${A.train}g</button>`}</div>`; }).join('')}</div>
      ${nKnown ? `<button class="btn sm" data-sk>${this._showKnown ? 'Hide' : 'Show'} ${nKnown} learned skill${nKnown > 1 ? 's' : ''}</button>` : ''}
      <p class="muted">New skills go on your action bar automatically. Rearrange them from the menu.</p>
      <div class="acts"><button class="btn" data-reset>Reset talents of ${esc(Sim.specName(p, p.spec))} (free)</button></div>`, 'wide');
    w.querySelector('[data-reset]').onclick = () => { Sim.resetTalents(); Main.save(); this.trainer(); };
    const sk = w.querySelector('[data-sk]'); if (sk) sk.onclick = () => { this._showKnown = !this._showKnown; this.trainer(); };
    w.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { if (Sim.learn(b.dataset.l)) { Snd.play('level'); Main.save(); this.trainer(); } });
  },
  // how a dungeon's level range compares to you
  dungeonFit(D, lvl) { const [lo, hi] = D.lv; return lvl < lo - 2 ? { t: 'Too dangerous', c: '#ff3b3b' } : lvl < lo ? { t: 'Hard for you', c: '#ff8c2a' } : lvl <= hi ? { t: 'Right for your level', c: '#ffe14a' } : lvl <= hi + 3 ? { t: 'Easy', c: '#42d442' } : { t: 'Trivial', c: '#a0a0a0' }; },
  diffOk(p, k, d) { return true; }, // every difficulty can be picked; clears are tracked as trophies
  diffCleared(p, k, d) { return d === 0 || ((p.clears || {})[k] || 0) >= d; },
  diffPicker(p, k) { const cur = this.diffSel || 0;
    return `<div class="diffs">${DIFF.map((D, d) => { const ok = k ? this.diffOk(p, k, d) : true; return `<button class="dff${d === cur ? ' on' : ''}${ok ? '' : ' locked'}" data-df="${d}" style="--dc:${D.color}">${ok ? '' : '🔒 '}${D.name}</button>`; }).join('')}</div>`; },
  diffNote(d) { const D = DIFF[d]; return `<small class="dnote" style="color:${D.color}">${D.name}: monsters ${D.hp > 1 ? `×${D.hp} health, ×${D.dmg} damage, +${D.lv} level${D.lv > 1 ? 's' : ''}` : 'normal strength'} · loot +${D.ilvl} item levels · epic ${Math.round(D.epic[0] * 100)}% per boss, ${Math.round(D.epic[1] * 100)}% final${D.leg[1] ? ` · <b style="color:#ff8000">legendary ${D.leg[0] * 100}% / ${D.leg[1] * 100}% final</b>` : ''}</small>`; },
  dungeonGuide() {
    const p = Sim.player(), inside = ZONES[Sim.s.zoneId].dungeon, d = this.diffSel || 0;
    const w = this.panel(`<h2>🏰 Dungeons <small class="muted">you are level ${p.level}</small></h2>
      <p class="muted">Each dungeon is a long crawl: rooms of monster packs (gold-named <b style="color:#ffcf5a">champions</b> hit harder) and four bosses with special attacks. Step out of red circles! Pick a difficulty, then queue from anywhere for a group of five or enter alone. Harder difficulties mean tougher monsters and better loot; legendaries drop only on Mythic.</p>
      <h3>Difficulty</h3>${this.diffPicker(p, null)}${this.diffNote(d)}
      <div class="acts"><button class="btn primary" data-end>💀 Mythic+ dungeons and the raid (level 50)</button></div>
      <div class="dlist">${DUNGEONS.filter(k => !ZONES[k].mythicDg && !ZONES[k].raid).map(k => { const D = ZONES[k], f = this.dungeonFit({ lv: [D.lv[0] + DIFF[d].lv * 2, D.lv[1] + DIFF[d].lv * 2] }, p.level), ok = this.diffOk(p, k, d), cl = (p.clears || {})[k] || 0;
        return `<div class="dg" style="border-color:${f.c}"><div class="dgh"><b>${esc(D.name)}</b><span class="dlv" style="color:${f.c}">Lv ${D.levels}</span></div><small class="fit" style="color:${f.c}">● ${f.t}${d ? ` on ${DIFF[d].name}` : ''}</small>
          <p>${esc(D.blurb)}</p><small class="muted">📍 ${esc(D.where)}<br>👑 Bosses: ${D.bosses.map(b => esc(MOBS[b].name)).join(', ')}<br>🏆 Cleared: ${cl ? DIFF.slice(0, cl).map(x => `<b style="color:${x.color}">${x.name}</b>`).join(', ') : 'not yet'}</small>
          ${!this.diffCleared(p, k, d) ? `<small class="warnd">⚠️ You haven't cleared ${DIFF[d - 1].name} yet. ${DIFF[d].name} will be tough.</small>` : ''}<div class="acts">${inside ? '' : `<button class="btn" data-solo="${k}">🗡️ Enter alone</button>`}${inside ? '' : `${CLASSES[p.cls].roles.includes('tank') ? `<button class="btn primary" data-q="${k}" data-r="tank">🛡️ Queue as tank</button>` : ''}${CLASSES[p.cls].roles.includes('heal') ? `<button class="btn primary" data-q="${k}" data-r="heal">✚ Queue as healer</button>` : ''}<button class="btn primary" data-q="${k}" data-r="dps">⚔️ Queue as damage</button>`}${D.parent === Sim.s.zoneId && !inside ? `<button class="btn" data-show="${k}">🗺️ Show entrance</button>` : ''}</div></div>`; }).join('')}</div>
      ${inside ? '<div class="acts"><button class="btn" data-leave>🚪 Leave this dungeon</button></div>' : ''}`, 'wide');
    w.querySelectorAll('[data-df]').forEach(b => b.onclick = () => { this.diffSel = +b.dataset.df; const y = w.querySelector('.panel').scrollTop; this.dungeonGuide(); this.cur.querySelector('.panel').scrollTop = y; });
    w.querySelectorAll('[data-q]').forEach(b => b.onclick = () => this.queue(b.dataset.q, b.dataset.r, d));
    w.querySelector('[data-end]').onclick = () => this.endgame();
    w.querySelectorAll('[data-solo]').forEach(b => b.onclick = () => { const D = ZONES[b.dataset.solo]; if (p.dead) return; if (!confirm(`Enter ${D.name} (${DIFF[d].name}) alone? It is built for a group of five.`)) return; this.close(); Sim.travel(b.dataset.solo, { diff: d }); Main.save(); });
    w.querySelectorAll('[data-show]').forEach(b => b.onclick = () => { this.mapFocusPortal = b.dataset.show; this.worldMap(); });
    const lv = w.querySelector('[data-leave]'); if (lv) lv.onclick = () => { this.close(); Sim.leaveDungeon(); Main.save(); };
  },
  queue(k, role, diff = 0, key) {
    const p = Sim.player(), D = ZONES[k], DN = key !== undefined ? { name: `Mythic +${key}`, color: '#ff8000' } : DIFF[diff]; if (p.dead) return;
    if (p.level < D.lv[0] - 2 && !confirm(`${D.name} is for levels ${D.levels}. You are level ${p.level}. Queue anyway?`)) return;
    const w = this.panel(`<h2>🔎 Looking for group</h2><p>${esc(D.name)} <b style="color:${DN.color}">${DN.name}</b> · ${ROLE_ICON[role]} ${ROLE_LABEL(role)}</p><div class="lbar q"><i></i></div><p class="muted">${D.raid ? 'Gathering a raid of ten: two tanks, three healers and damage dealers…' : 'Finding a tank, a healer and damage dealers…'}</p>`, 'talk');
    setTimeout(() => { if (!this.cur || this.cur !== w) return;
      const party = Sim.makeParty(role, !!D.raid); this._pendingParty = party;
      const w2 = this.panel(`<h2>✅ Group found!</h2><p><b>${esc(D.name)}</b> <b style="color:${DN.color}">${DN.name}</b> <span class="muted">levels ${D.levels}</span></p>
        <div class="grp"><div class="pm you"><i class="ri">${ROLE_ICON[role]}</i><span class="pn">You<small>${ROLE_LABEL(role)}</small></span></div>${party.map(m => `<div class="pm"><i class="ri">${ROLE_ICON[ALLY_KIT[m.kit].role]}</i><span class="pn">${esc(m.name)}<small>${ALLY_KIT[m.kit].title}</small></span></div>`).join('')}</div>
        <p class="muted">${role === 'tank' ? 'You are the tank: pull one pack at a time, use Taunt, and keep enemies off your healer. Stun bosses when they cast a heal.' : 'Let your tank engage first, and watch your threat in the enemy list.'} Red circles on the ground explode: step out!</p>
        <div class="acts"><button class="btn primary" data-go>Enter dungeon</button><button class="btn" data-no>Leave queue</button></div>`, 'talk');
      w2.querySelector('[data-go]').onclick = () => { this.close(); Sim.travel(k, { party: true, role, members: party, diff, key }); Main.save(); };
      w2.querySelector('[data-no]').onclick = () => this.close(); }, 2200);
  },
  portal(e) {
    const p = Sim.player();
    if (e.exit) { const w = this.panel(`<h2>🚪 Leave ${esc(ZONES[Sim.s.zoneId].name)}?</h2><p class="muted">${p.returnTo ? 'You will return to where you were.' : 'You will step out of the cave.'}${p.party ? ' Your group will disband.' : ''} Monsters you killed stay dead only for this visit.</p><div class="acts"><button class="btn primary" data-go>Leave now</button><button class="btn" data-no>Stay</button></div>`, 'talk');
      w.querySelector('[data-go]').onclick = () => { this.close(); Sim.leaveDungeon(); Main.save(); }; w.querySelector('[data-no]').onclick = () => this.close(); return; }
    if (ZONES[e.dest].mythicDg || ZONES[e.dest].raid) { this.endgame(e.dest); return; }
    const D = ZONES[e.dest], f = this.dungeonFit(D, p.level), d = this.diffOk(p, e.dest, this.diffSel || 0) ? this.diffSel || 0 : 0;
    const w = this.panel(`<h2>🏰 ${esc(D.name)}</h2><p><b style="color:${f.c}">Levels ${D.levels} · ${f.t}</b></p><p>${esc(D.blurb)}</p><small class="muted">👑 Bosses: ${D.bosses.map(b => esc(MOBS[b].name)).join(', ')}</small>
      <h3>Difficulty</h3>${this.diffPicker(p, e.dest)}${this.diffNote(d)}
      <p class="muted">Alone it is very hard: these halls are built for a group of five.</p>
      <div class="acts"><button class="btn primary" data-grp>Queue for a group</button><button class="btn" data-solo>Enter alone</button></div>`, 'talk');
    w.querySelectorAll('[data-df]').forEach(b => b.onclick = () => { if (b.classList.contains('locked')) { this.log(`Clear ${D.name} on ${DIFF[+b.dataset.df - 1].name} first.`, 'bad'); return; } this.diffSel = +b.dataset.df; this.portal(e); });
    w.querySelector('[data-solo]').onclick = () => { this.close(); Sim.travel(e.dest, { diff: d }); Main.save(); };
    w.querySelector('[data-grp]').onclick = () => { this.diffSel = d; this.dungeonGuide(); };
  },
  cleared(ev) {
    if (Sim.s.zoneId !== ev.zone) return; if (ev.key !== undefined || ZONES[ev.zone].raid) return this.endCleared(ev); const p = Sim.player(), D = ZONES[ev.zone], next = ev.diff < 2 ? DIFF[ev.diff + 1] : null;
    const w = this.panel(`<h2>🏆 ${esc(D.name)} cleared!</h2><p><b style="color:${DIFF[ev.diff].color}">${DIFF[ev.diff].name}</b> difficulty complete.${next ? ` <b style="color:${next.color}">${next.name}</b> is now open, with tougher monsters and better loot.` : ' You have conquered its hardest form.'}</p>
      <p class="muted">Loot the final boss, then head out.</p><div class="acts"><button class="btn primary" data-go>🚪 Leave dungeon</button><button class="btn" data-no>Stay a while</button></div>`, 'talk');
    w.querySelector('[data-go]').onclick = () => { this.close(); Sim.lootNearby(p, 6); Sim.leaveDungeon(); Main.save(); }; w.querySelector('[data-no]').onclick = () => this.close();
  },
  // waystones: discovered stones you can travel between, from any stone or from the world map
  waystones(here) {
    const p = Sim.player(), known = Object.keys(WAYSTONES).filter(k => (p.waystones || {})[k]), inD = ZONES[Sim.s.zoneId].dungeon;
    const w = this.panel(`<h2>${this.ico('waystone', '🗿')} Waystones</h2><p class="muted">Travel to any waystone you have found (3 second channel, out of combat). Find more by walking up to them; they glow blue on the map.${inD ? ' Using one here takes you out of the dungeon.' : ''}</p>
      <div class="opts">${Object.keys(WAYSTONES).map(k => { const W = WAYSTONES[k], ok = known.includes(k); return `<button class="opt way${k === here ? ' here' : ''}" data-way="${k}" ${ok && k !== here ? '' : 'disabled'}><span class="vic">${ok ? '🗿' : '❔'}</span><span>${ok ? esc(W.name) : 'Undiscovered'} <small>${ZONES[W.zone].name}${k === here ? ' · you are here' : ''}</small></span></button>`; }).join('')}</div>
      <p class="muted">Also: your 🏠 Hearthstone returns you to the inn where you last rested${p.level >= MOUNT_LEVEL ? ', and 🐎 Summon Horse makes you ride 70% faster' : `; at level ${MOUNT_LEVEL} you get a horse`}.</p>`, 'wide');
    w.querySelectorAll('[data-way]').forEach(b => b.onclick = () => { if (Sim.waystoneTravel(b.dataset.way)) this.close(); });
  },
  playerMenu() {
    const p = Sim.player(), pts = Sim.talentPoints(p) - Sim.spent(p), act = this.activeQuests(p).length;
    const w = this.panel(`<div class="npc-head"><div class="pt big" style="background-image:url(${ART}${CLASSES[p.cls].portrait})"></div><div><h2>${esc(p.name)}</h2><small>Level ${p.level} ${CLASSES[p.cls].name} · ${esc(Sim.specName(p, p.spec))} · 🪙 ${p.gold}</small></div></div>
      <div class="pmenu">
        <button data-pm="tal"><span>🌟</span><b>Talents</b><small>${pts > 0 ? `<em class="new">${pts} point${pts > 1 ? 's' : ''} to spend</em>` : 'Trees and setups'}</small></button>
        <button data-pm="char"><span>🎒</span><b>Character & Bags</b><small>Gear and stats</small></button>
        <button data-pm="quests"><span>📜</span><b>Quest Log</b><small>${act} active</small></button>
        <button data-pm="map"><span>🗺️</span><b>Zone Map</b><small>Regions and quest areas</small></button>
        <button data-pm="dng"><span>🏰</span><b>Dungeons</b><small>${ZONES[Sim.s.zoneId].dungeon ? 'Leave · guide' : 'Guide · queue for a group'}</small></button>
        <button data-pm="realm"><span>🌍</span><b>World Map</b><small>Fast travel between lands</small></button>
        <button data-pm="prof"><span>⚒️</span><b>Professions</b><small>Gather, craft, enchant, brew</small></button>
        <button data-pm="menu"><span>⚙️</span><b>Settings</b><small>Sound, saving, help</small></button>
      </div>`, 'pm');
    const go = { prof: () => this.profs(), dng: () => this.dungeonGuide(), tal: () => this.talents(), char: () => this.character(), quests: () => this.questLog(), map: () => this.worldMap(), realm: () => this.realm(), menu: () => Main.menu() };
    w.querySelectorAll('[data-pm]').forEach(b => b.onclick = () => go[b.dataset.pm]());
  },
  talents(tab) {
    const p = Sim.player(), TR = treesOf(p), TS = treeSkillsOf(p); this.talTab = tab || (TR[this.talTab] ? this.talTab : null) || Sim.mainTree(p) || Object.keys(TR)[0];
    const left = Sim.talentPoints(p) - Sim.spent(p);
    const T = TR[this.talTab], inTree = Sim.spentIn(p, this.talTab);
    const w = this.panel(`<h2>🌟 Talents</h2>
      <div class="specs">${p.specs.map((sp, i) => `<button class="spec${i === p.spec ? ' on' : ''}" data-sp="${i}"><b>${i === p.spec ? '● ' : ''}${esc(Sim.specName(p, i))}</b><small>${Sim.spent(p, i)} points spent${i === p.spec ? ' · active' : ' · tap to switch'}</small></button>`).join('')}</div>
      <p class="muted small">Each setup keeps its own talents, action bar and equipped gear. Switching takes a moment and only works out of combat.</p>
      <div class="ttabs">${Object.entries(TR).map(([k, t]) => `<button class="ttab${k === this.talTab ? ' on' : ''}" data-tt="${k}">${t.icon} ${t.name} <small>${Sim.spentIn(p, k)}</small></button>`).join('')}</div>
      <p class="tdesc">${esc(T.desc)}</p>
      <p class="pts">${p.level < TALENT_START ? `Talents unlock at level ${TALENT_START}.` : `<b>${left}</b> point${left === 1 ? '' : 's'} to spend · you earn one per level`}</p>
      <div class="tskills"><b>Signature skills</b>${(TS[this.talTab] || []).map(([a, n]) => { const has = inTree >= n; return `<button class="tsk${has ? ' has' : ''}" data-ts="${a}"><span class="ti">${this.ico(a, ABILITIES[a].icon)}</span><b>${esc(ABILITIES[a].name)}</b><small>${has ? '✓ unlocked' : `🔒 ${n} pts`}</small></button>`; }).join('')}</div>
      <div class="tree">${Array.from({ length: TALENT_TIERS }, (_, i) => i + 1).filter(n => T.talents.some(t => t.tier === n)).map(tier => { const need = (tier - 1) * 2, open = inTree >= need;
        return `<div class="tier${open ? '' : ' locked'}"><span class="tl">${open ? `Tier ${tier}` : `🔒 ${need} pts`}</span>${T.talents.filter(t => t.tier === tier).map(t => { const r = Sim.tal(p, t.id), can = Sim.canLearnTalent(p, this.talTab, t);
          return `<button class="tal${r ? ' has' : ''}${can ? ' can' : ''}${r === t.max ? ' max' : ''}" data-t="${t.id}"><span class="ti">${this.talIco(t)}</span><b>${esc(t.name)}</b><small>${r}/${t.max}</small></button>`; }).join('')}</div>`; }).join('')}</div>
      `, 'wide');
    w.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => { const i = +b.dataset.sp; if (i !== p.spec) { Sim.startSwitch(i); this.close(); } });
    w.querySelectorAll('[data-tt]').forEach(b => b.onclick = () => this.talents(b.dataset.tt));
    w.querySelectorAll('[data-ts]').forEach(b => b.onclick = () => { const a = b.dataset.ts, A = ABILITIES[a], n = TS[this.talTab].find(x => x[0] === a)[1];
      this.popup(`<div class="tiphead">${this.ico(a, A.icon, 'big')}<div><b>${esc(A.name)}</b><br><small class="muted">${T.name} signature skill · ${A.cost ? A.cost + ' rage' : 'no rage'}${A.cd ? ' · ' + A.cd + 's cooldown' : ''}</small></div></div><span>${esc(A.desc)}</span><small class="muted">${inTree >= n ? 'Unlocked: it is on your action bar (rearrange from the menu).' : `Unlocks when you have ${n} point${n > 1 ? 's' : ''} in ${T.name} (you have ${inTree}).`}</small>`); });
    w.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { const t = T.talents.find(x => x.id === b.dataset.t), r = Sim.tal(p, t.id), can = Sim.canLearnTalent(p, this.talTab, t);
      const tip = this.popup(`<div class="tiphead">${this.talIco(t, 'big')}<div><b>${esc(t.name)}</b><br><small class="muted">${T.name} · tier ${t.tier}</small></div></div>`);
      tip.innerHTML += `<b class="hide">${esc(t.name)}</b> <small class="muted">rank ${r}/${t.max}</small><span>${esc(t.desc(Math.max(1, r)))}</span>${r && r < t.max ? `<small class="muted">Next rank: ${esc(t.desc(r + 1))}</small>` : ''}
        <div class="acts">${can ? `<button class="btn primary" data-learn>${r ? 'Add a point' : 'Learn'}</button>` : `<span class="muted">${r === t.max ? 'Fully learned' : left <= 0 ? 'No points left' : `Spend ${(t.tier - 1) * 2} points in ${T.name} first`}</span>`}</div>`;
      const l = tip.querySelector('[data-learn]'); if (l) l.onclick = () => { if (Sim.learnTalent(this.talTab, t.id)) { Snd.play('click'); Main.save(); const y = this.cur.querySelector('.panel').scrollTop; this.talents(); this.cur.querySelector('.panel').scrollTop = y; } }; });
  },
  questLog() {
    const p = Sim.player(); const act = Object.keys(p.quests).filter(k => p.quests[k].state !== 'done'), done = Object.keys(p.quests).filter(k => p.quests[k].state === 'done').length;
    const w = this.panel(`<h2>📜 Quest Log <small class="muted">${done} completed</small></h2>${act.length ? act.map(k => { const q = QUESTS[k], st = p.quests[k];
      return `<div class="qlog"><b>${esc(q.name)}</b> ${this.qTag(k)} <small class="muted">level ${q.lvl}</small><p>${esc(q.text)}</p><p class="obj">${st.state === 'ready' ? `✅ Return to ${esc(NPCS[q.turnin].name)}` : esc(this.objText(q, st))}</p><button class="btn sm qab" data-ab="${k}">🗑️ Abandon</button></div>`; }).join('') : '<p class="muted">No active quests. Look for villagers with a yellow ! above their heads.</p>'}`, 'wide');
    // abandoning takes a second tap, so a stray tap never drops a quest; it can be picked up again from the same villager
    w.querySelectorAll('[data-ab]').forEach(b => b.onclick = () => { const k = b.dataset.ab;
      if (!b.classList.contains('sure')) { w.querySelectorAll('.qab.sure').forEach(x => { x.classList.remove('sure'); x.textContent = '🗑️ Abandon'; }); b.classList.add('sure'); b.textContent = 'Tap again to abandon'; return; }
      delete p.quests[k]; if (this.focus === k) this.focus = null; this._qtrackKey = null; Sim.msg(`Quest abandoned: ${QUESTS[k].name}. You can take it again from ${NPCS[QUESTS[k].giver] ? NPCS[QUESTS[k].giver].name : 'the quest giver'}.`, 'quest'); Main.save(); this.questLog(); });
  },
  worldMap(focus) {
    const p = Sim.player(), z = Sim.s.zone, S = 4, act = this.activeQuests(p); if (focus) this.focus = focus;
    const fk = act.includes(this.focus) ? this.focus : null;
    const zAreas = Object.entries(AREAS).filter(([k, a]) => zoneOf(a) === Sim.s.zoneId);
    const w = this.panel(`<h2>🗺️ ${ZONES[Sim.s.zoneId].name} <small class="muted">levels ${ZONES[Sim.s.zoneId].levels}</small><button class="btn sm" data-ways>🗿 Waystones</button><button class="btn sm" data-realm>🌍 World</button></h2><canvas id="wmap" width="${z.W * S}" height="${z.H * S}"></canvas>
      <div class="mq">${act.length ? act.map((k, i) => { const g = this.questGoal(k), st = p.quests[k]; return `<button class="mqb${k === fk ? ' on' : ''}" data-f="${k}"><i class="qn">${i + 1}</i><span><b>${esc(QUESTS[k].name)} ${this.qTag(k)}</b><small>${st.state === 'ready' ? `✅ Hand in to ${esc(NPCS[QUESTS[k].turnin].name)}` : esc(this.objText(QUESTS[k], st))}${g ? ` · 📍 ${esc(g.name)}` : ''}</small></span></button>`; }).join('') : '<p class="muted">No active quests. Villagers marked <b style="color:#ffd23a">!</b> have work for you.</p>'}</div>
      <h3>Key</h3><div class="key">
        <span><i class="sw you"></i>You</span><span><i class="sym">!</i>Quest available</span><span><i class="sym">?</i>Quest ready to hand in</span><span><i class="sw qa"></i>Quest area (numbered)</span>
        <span><i class="sw npc"></i>Villager</span><span><i class="sw town"></i>Buildings</span><span><i class="sw road"></i>Road</span><span><i class="sw forest"></i>Forest</span>
        <span><i class="sw water"></i>Water</span><span><i class="sw mtn"></i>Mountains</span><span><i class="sw dirt"></i>Bare ground</span><span><i class="sw mob"></i>Monster nearby</span><span><i class="sw dng"></i>Dungeon entrance</span><span><i class="sw way"></i>Waystone</span></div>
      <h3>Regions</h3><div class="regions">${zAreas.map(([k, a]) => { const lv = this.areaLevels(a); return `<span><b>${esc(a.name)}</b><em style="color:${a.safe ? '#9cff9c' : lv ? R2.conColor(lv[1] - p.level) : '#bbb'}">${a.safe ? 'Safe' : lv ? `Lv ${lv[0] === lv[1] ? lv[0] : lv[0] + '–' + lv[1]}${a.boss ? ' + elite' : ''}` : 'No monsters'}</em></span>`; }).join('')}</div>
      <p class="muted lvkey">Level colours compare to your level ${p.level}: <b style="color:#a0a0a0">trivial</b> · <b style="color:#42d442">easy</b> · <b style="color:#ffe14a">even</b> · <b style="color:#ff8c2a">hard</b> · <b style="color:#ff3b3b">deadly</b></p>`, 'wide map');
    w.querySelector('[data-ways]').onclick = () => this.waystones(); w.querySelector('[data-realm]').onclick = () => this.realm();
    const c = w.querySelector('#wmap'), x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(this.miniBase, 0, 0, c.width, c.height);
    const label = (t, px, py, size = 22, col = '#fff3d0') => { x.font = `800 ${size}px Inter, sans-serif`; x.textAlign = 'center'; x.lineWidth = 5; x.strokeStyle = 'rgba(0,0,0,.75)'; x.fillStyle = col; x.strokeText(t, px, py); x.fillText(t, px, py); };
    // quest areas: a gold circle and a number, brightest for the one you picked
    act.forEach((k, i) => { const g = this.questGoal(k); if (!g) return; const on = k === fk || !fk;
      x.fillStyle = `rgba(255,205,60,${on ? 0.28 : 0.1})`; x.strokeStyle = `rgba(255,215,80,${on ? 1 : 0.45})`; x.lineWidth = on ? 4 : 2; x.setLineDash(k === fk ? [] : [10, 8]);
      x.beginPath(); x.arc(g.x * S, g.y * S, Math.max(14, g.r * S), 0, 7); x.fill(); x.stroke(); x.setLineDash([]);
      const bx = g.x * S + Math.max(14, g.r * S) * 0.72, by = g.y * S - Math.max(14, g.r * S) * 0.72; x.fillStyle = '#ffd23a'; x.strokeStyle = '#3a2a00'; x.lineWidth = 3; x.beginPath(); x.arc(bx, by, 15, 0, 7); x.fill(); x.stroke();
      x.fillStyle = '#2a1a00'; x.font = '900 19px Inter'; x.textAlign = 'center'; x.fillText(String(i + 1), bx, by + 7); });
    for (const [k, a] of zAreas) { const lv = this.areaLevels(a);
      x.strokeStyle = a.safe ? 'rgba(160,255,160,.55)' : lv ? R2.conColor(lv[1] - p.level) + '88' : 'rgba(255,243,208,.35)'; x.lineWidth = 2; x.setLineDash([4, 6]); x.beginPath(); x.arc(a.x * S, a.y * S, a.r * S, 0, 7); x.stroke(); x.setLineDash([]);
      const ly = a.y * S + (a.safe ? -30 : 4); label(a.name, a.x * S, ly, a.safe ? 24 : 19, '#fff3d0');
      if (a.safe) label('Safe village', a.x * S, ly + 22, 15, '#9cff9c'); else if (lv) label(`Lv ${lv[0] === lv[1] ? lv[0] : lv[0] + '–' + lv[1]}${a.boss ? ' · elite' : ''}`, a.x * S, ly + 22, 16, R2.conColor(lv[1] - p.level)); }
    for (const e of Sim.s.ents) if (e.kind === 'portal') { const D = ZONES[e.exit ? Sim.s.zoneId : e.dest], f = this.dungeonFit(D, p.level), on = this.mapFocusPortal === e.dest;
      x.fillStyle = '#b07cff'; x.strokeStyle = on ? '#ffd23a' : '#1a0d2a'; x.lineWidth = on ? 5 : 3; x.beginPath(); x.arc(e.x * S, e.y * S, on ? 13 : 10, 0, 7); x.fill(); x.stroke();
      label(e.exit ? '🚪 Exit' : `🏰 ${D.name}`, e.x * S, e.y * S - 16, 18, '#e2ccff'); if (!e.exit) label(`Lv ${D.levels}`, e.x * S, e.y * S + 30, 15, f.c); }
    this.mapFocusPortal = null;
    for (const e of Sim.s.ents) if (e.kind === 'waystone') { const ok = (p.waystones || {})[e.key]; x.fillStyle = ok ? '#6fd8ff' : '#6a7a88'; x.strokeStyle = '#06202c'; x.lineWidth = 3; x.beginPath(); x.moveTo(e.x * S, e.y * S - 12); x.lineTo(e.x * S + 9, e.y * S); x.lineTo(e.x * S, e.y * S + 12); x.lineTo(e.x * S - 9, e.y * S); x.closePath(); x.fill(); x.stroke(); label(ok ? WAYSTONES[e.key].name : 'Waystone?', e.x * S, e.y * S - 18, 15, ok ? '#bfefff' : '#aab'); }
    for (const e of Sim.s.ents) if (e.kind === 'mob' && e.boss) { const dead = e.state === 'dead'; label(dead ? '✔' : '💀', e.x * S, e.y * S + 9, 26, dead ? '#7f7' : '#fff'); label(Sim.mobName(e).split(' ')[0], e.x * S, e.y * S + 30, 14, dead ? '#9c9' : '#ffb0a0'); }
    for (const e of Sim.s.ents) if (e.kind === 'mob' && e.rare && e.state !== 'dead') { label('★', e.x * S, e.y * S + 9, 26, '#d58cff'); label(e.name, e.x * S, e.y * S + 30, 14, '#e2b8ff'); }
    if (Sim.s.ev) { const A = AREAS[ZONE_EVENTS[Sim.s.ev.key].area]; label('⚔️', A.x * S, A.y * S - 10, 34, '#fff'); label(ZONE_EVENTS[Sim.s.ev.key].name, A.x * S, A.y * S + 18, 16, '#ffd23a'); }
    for (const e of Sim.s.ents) { if (e.kind === 'npc') { const mk = this.npcMark(e.key); x.fillStyle = '#9cff9c'; x.beginPath(); x.arc(e.x * S, e.y * S, 5, 0, 7); x.fill(); if (mk === '!' || mk === '?') label(mk, e.x * S, e.y * S - 8, 30, '#ffd23a'); }
      if (e.kind === 'mob' && e.state !== 'dead' && Math.hypot(e.x - p.x, e.y - p.y) < 22) { x.fillStyle = e.elite ? '#ff9a3a' : '#ff5a4a'; x.beginPath(); x.arc(e.x * S, e.y * S, 4, 0, 7); x.fill(); } }
    x.fillStyle = '#ffe28a'; x.strokeStyle = '#000'; x.lineWidth = 3; x.beginPath(); x.moveTo(p.x * S, p.y * S - 14); x.lineTo(p.x * S + 11, p.y * S + 9); x.lineTo(p.x * S - 11, p.y * S + 9); x.closePath(); x.fill(); x.stroke();
    // a dotted line from you to the chosen quest
    if (fk) { const g = this.questGoal(fk); if (g) { x.strokeStyle = 'rgba(255,226,120,.9)'; x.lineWidth = 3; x.setLineDash([6, 8]); x.beginPath(); x.moveTo(p.x * S, p.y * S); x.lineTo(g.x * S, g.y * S); x.stroke(); x.setLineDash([]); } }
    w.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { this.focus = this.focus === b.dataset.f ? null : b.dataset.f; this._qtrackKey = null; this.worldMap(); });
  },
};
