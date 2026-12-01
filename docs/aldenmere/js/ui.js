'use strict';
// ===== Interface: HUD, panels and dialogs (HTML on top of the world, shared by any renderer) =====
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = s => document.querySelector(s);
const UI = {
  panelOpen: null,
  build() {
    $('#hud').innerHTML = `
      <div class="uf me"><div class="pt" id="mepic"></div><div class="bars"><span class="nm" id="mename"></span><div class="bar hp"><i id="mehp"></i><span id="mehpt"></span></div><div class="bar rage"><i id="merage"></i></div><div class="buffs" id="mebuffs"></div></div></div>
      <div class="uf tg" id="tgframe" hidden><div class="pt" id="tgpic"></div><div class="bars"><span class="nm" id="tgname"></span><div class="bar ehp"><i id="tghp"></i><span id="tghpt"></span></div><div class="buffs" id="tgbuffs"></div></div></div>
      <div class="mini" id="minibtn"><canvas id="mini" width="200" height="200"></canvas></div>
      <div class="qtrack" id="qtrack"></div>
      <div class="sidebtns"><button class="sb" id="b-char" aria-label="Character and bags">🎒</button><button class="sb" id="b-quests" aria-label="Quest log">📜</button><button class="sb" id="b-menu" aria-label="Menu">☰</button></div>
      <div class="abar" id="abar"></div>
      <div class="xp"><i id="xpbar"></i><span id="xptext"></span></div>
      <div class="log" id="log"></div><div class="banner" id="banner"></div>
      <div class="death" id="death" hidden><h2>You have died</h2><button class="btn primary" id="release">Release spirit</button></div>`;
    $('#minibtn').onclick = () => this.worldMap(); $('#b-char').onclick = () => this.character(); $('#b-quests').onclick = () => this.questLog(); $('#b-menu').onclick = () => Main.menu();
    $('#release').onclick = () => { Sim.release(); Main.save(); };
    const ab = $('#abar'); ab.innerHTML = [0, 1, 2, 3, 4, 5].map(i => `<button class="ab" data-slot="${i}"><span class="ic"></span><i class="cd"></i><small>${i + 1}</small></button>`).join('');
    ab.querySelectorAll('.ab').forEach(b => b.addEventListener('pointerdown', ev => { ev.preventDefault(); const k = Sim.player().bar[+b.dataset.slot]; if (k) { Sim.use(k); b.classList.add('press'); setTimeout(() => b.classList.remove('press'), 120); } }));
    this.miniBase = this.renderMiniBase();
  },
  // a small painted overview of the zone for the minimap and world map
  renderMiniBase() {
    const z = Sim.s.zone, c = document.createElement('canvas'); c.width = z.W; c.height = z.H; const x = c.getContext('2d'); const img = x.createImageData(z.W, z.H);
    const col = { grass: [86, 128, 58], dirt: [138, 118, 78], dead: [80, 78, 72] };
    for (let i = 0; i < z.W * z.H; i++) { let c3 = col[z.terr[i]] || col.grass; const o = z.obs[i];
      if (z.road[i]) c3 = [176, 150, 105]; if (o === OB.TREE) c3 = [44, 78, 36]; if (o === OB.MOUNTAIN) c3 = [110, 104, 98]; if (o === OB.WATER) c3 = [52, 104, 150]; if (o === OB.BUILDING) c3 = [220, 200, 160];
      img.data.set([...c3, 255], i * 4); }
    x.putImageData(img, 0, 0); return c;
  },
  npcMark(k) {
    const p = Sim.player(); if (!p) return null; let mark = null;
    for (const qk in QUESTS) { const q = QUESTS[qk], st = Sim.questState(p, qk);
      if (st === 'ready' && q.turnin === k) return '?';
      if (st === 'available' && q.giver === k) mark = '!';
      if (st === 'active' && q.turnin === k && !mark) mark = '…'; }
    return mark;
  },
  // ---------- per-frame refresh (cheap DOM updates)
  update() {
    const p = Sim.player(); if (!p) return;
    $('#mepic').style.backgroundImage = `url(${ART}${CLASSES[p.cls].portrait})`;
    $('#mename').textContent = `${p.name} · Lv ${p.level}`;
    $('#mehp').style.width = (p.hp / p.hpMax * 100) + '%'; $('#mehpt').textContent = `${Math.round(p.hp)} / ${p.hpMax}`;
    $('#merage').style.width = p.res + '%';
    $('#mebuffs').innerHTML = p.buffs.map(b => `<span class="bf" title="${BUFFS[b.k].name}">${BUFFS[b.k].icon}<i>${Math.ceil(b.left) > 60 ? Math.ceil(b.left / 60) + 'm' : Math.ceil(b.left)}</i></span>`).join('');
    const t = p.target ? Sim.ent(p.target) : null; const tf = $('#tgframe');
    if (t && (t.kind === 'mob' || t.kind === 'npc')) { tf.hidden = false;
      const isMob = t.kind === 'mob'; const name = isMob ? MOBS[t.type].name : NPCS[t.key].name;
      $('#tgpic').style.backgroundImage = `url(${ART}${isMob ? MOBS[t.type].art : NPCS[t.key].portrait})`;
      $('#tgname').innerHTML = isMob ? `<b style="color:${R2.conColor(t.level - p.level)}">${t.level}</b> ${esc(name)}${t.elite ? ' <em>Elite</em>' : ''}` : esc(name);
      $('#tghp').parentElement.classList.toggle('fr', !isMob); $('#tghp').style.width = isMob ? (t.hp / t.hpMax * 100) + '%' : '100%'; $('#tghpt').textContent = isMob ? (t.state === 'dead' ? 'Dead' : `${Math.round(t.hp)} / ${t.hpMax}`) : NPCS[t.key].title;
      $('#tgbuffs').innerHTML = (t.buffs || []).map(b => `<span class="bf">${BUFFS[b.k].icon}</span>`).join('');
    } else tf.hidden = true;
    document.querySelectorAll('#abar .ab').forEach((b, i) => { const k = p.bar[i]; const ic = b.querySelector('.ic'), cd = b.querySelector('.cd');
      if (!k) { ic.textContent = ''; b.classList.add('empty'); cd.style.background = 'none'; return; } b.classList.remove('empty');
      if (k === 'potion') { const n = p.bags.reduce((s, it) => s + (it && it.cons === 'potion' ? it.n : 0), 0); ic.innerHTML = `🧪<b class="cnt">${n}</b>`; const f = p.potionCd / CONSUMABLES.potion.cd; cd.style.background = f > 0 ? `conic-gradient(rgba(0,0,0,.65) 0 ${f * 100}%, transparent ${f * 100}%)` : 'none'; b.classList.toggle('off', !Sim.canUse(p, k)); return; }
      const A = ABILITIES[k]; ic.textContent = A.icon; const f = Math.max((p.cds[k] || 0) / (A.cd || 1), A.offGcd ? 0 : p.gcd / GCD);
      cd.style.background = f > 0 ? `conic-gradient(rgba(0,0,0,.65) 0 ${f * 100}%, transparent ${f * 100}%)` : 'none';
      b.classList.toggle('off', !Sim.canUse(p, k) && f <= 0); b.classList.toggle('lit', k === 'victory' && p.victoryT > 0); });
    const need = XP_NEXT[p.level] || 1; $('#xpbar').style.width = (p.level >= MAX_LEVEL ? 100 : p.xp / need * 100) + '%'; $('#xptext').textContent = p.level >= MAX_LEVEL ? 'Max level for Thornvale' : `XP ${p.xp} / ${need}`;
    $('#death').hidden = !p.dead;
    this.drawMini();
    if (this._qtrackKey !== this.questKey(p)) { this._qtrackKey = this.questKey(p); this.renderTracker(p); }
  },
  questKey(p) { return JSON.stringify(p.quests); },
  renderTracker(p) {
    const act = Object.keys(p.quests).filter(k => p.quests[k].state !== 'done');
    $('#qtrack').innerHTML = act.slice(0, 4).map(k => { const q = QUESTS[k], st = p.quests[k]; return `<div class="qt"><b>${esc(q.name)}</b><span>${st.state === 'ready' ? `✅ Return to ${esc(NPCS[q.turnin].name)}` : this.objText(q, st)}</span></div>`; }).join('');
  },
  objText(q, st) { return q.kind === 'kill' ? `${MOBS[q.mob].name} slain: ${st.count}/${q.n}` : q.kind === 'collect' || q.kind === 'node' ? `${q.item}: ${st.count}/${q.n}` : q.kind === 'explore' ? `Find ${AREAS[q.area].name}` : `Speak with ${NPCS[q.turnin].name}`; },
  drawMini() {
    const c = $('#mini'), x = c.getContext('2d'), p = Sim.player(), R = 22; // tiles shown from centre to edge
    x.clearRect(0, 0, 200, 200); x.save(); x.beginPath(); x.arc(100, 100, 100, 0, 7); x.clip();
    x.imageSmoothingEnabled = false; x.drawImage(this.miniBase, p.x - R, p.y - R, R * 2, R * 2, 0, 0, 200, 200);
    const k = 100 / R, dot = (e, col, r) => { const dx = (e.x - p.x) * k + 100, dy = (e.y - p.y) * k + 100; x.fillStyle = col; x.beginPath(); x.arc(dx, dy, r, 0, 7); x.fill(); };
    for (const e of Sim.s.ents) { if (Math.abs(e.x - p.x) > R || Math.abs(e.y - p.y) > R) continue;
      if (e.kind === 'mob' && e.state !== 'dead') dot(e, e.elite ? '#ff9a3a' : '#ff5a4a', 3.5);
      if (e.kind === 'npc') { const mk = this.npcMark(e.key); dot(e, mk === '!' || mk === '?' ? '#ffd23a' : '#9cff9c', mk ? 5 : 3.5); } }
    x.restore(); x.fillStyle = '#ffe28a'; x.strokeStyle = '#2a1a00'; x.lineWidth = 2; x.beginPath(); x.moveTo(100, 92); x.lineTo(106, 106); x.lineTo(94, 106); x.closePath(); x.fill(); x.stroke();
  },
  // ---------- messages
  onEvent(ev) {
    if (ev.t === 'msg') this.log(ev.text, ev.kind);
    if (ev.t === 'area') this.banner(ev.name, ev.first);
    if (ev.t === 'level') { this.banner(`Level ${ev.level}!`, true); Snd.play('level'); }
    if (ev.t === 'talk') this.talk(ev.npc);
    if (ev.t === 'sfx') Snd.play(ev.k);
    if (ev.t === 'loot' || ev.t === 'equip') { if (this.panelOpen === 'char') this.character(); }
  },
  log(text, kind) {
    const el = document.createElement('div'); el.className = 'ln ' + (kind || ''); el.textContent = text; const L = $('#log'); L.appendChild(el);
    while (L.children.length > 5) L.firstChild.remove(); setTimeout(() => el.classList.add('fade'), 5000); setTimeout(() => el.remove(), 6500);
  },
  banner(text, big) { const b = $('#banner'); b.textContent = text; b.className = 'banner show' + (big ? ' big' : ''); clearTimeout(this._bt); this._bt = setTimeout(() => b.className = 'banner', 2600); },
  // ---------- panels
  panel(html, cls = '') {
    this.close(); const w = document.createElement('div'); w.className = 'pwrap'; w.innerHTML = `<div class="panel ${cls}"><button class="x" aria-label="Close">✕</button>${html}</div>`;
    document.body.appendChild(w); w.querySelector('.x').onclick = () => this.close(); w.addEventListener('pointerdown', e => { if (e.target === w) this.close(); });
    this.cur = w; return w;
  },
  close() { if (this.cur) { this.cur.remove(); this.cur = null; } this.panelOpen = null; },
  talk(k) {
    const N = NPCS[k], p = Sim.player(); Snd.play('click');
    const qs = Object.keys(QUESTS).filter(qk => { const q = QUESTS[qk], st = Sim.questState(p, qk); return (q.giver === k && st === 'available') || (q.turnin === k && (st === 'ready' || st === 'active')); });
    const greet = { maren: 'The valley is troubled, traveller. We could use a strong arm.', caelan: 'The Dawn watches over Brightwater. How may I help?', hobb: 'Ach, another visitor. Mind the wolves.', tamsin: 'Keep your blade sharp. Thornvale is not safe.', gamlin: 'Welcome to the Sleeping Stag! A bed and a hot meal await.', odessa: 'Goods from three kingdoms, friend. Take a look.', bram: 'So you would learn the ways of the warrior?' }[k];
    const w = this.panel(`<div class="npc-head"><div class="pt big" style="background-image:url(${ART}${N.portrait})"></div><div><h2>${esc(N.name)}</h2><small>${esc(N.title)}</small></div></div>
      <p class="say">“${esc(greet)}”</p>
      <div class="opts">${qs.map(qk => { const st = Sim.questState(p, qk); return `<button class="opt" data-q="${qk}"><span class="mk ${st}">${st === 'ready' ? '?' : st === 'available' ? '!' : '?'}</span>${esc(QUESTS[qk].name)}</button>`; }).join('')}
      ${N.role === 'vendor' ? '<button class="opt" data-svc="vendor">💰 Browse goods</button>' : ''}${N.role === 'trainer' ? '<button class="opt" data-svc="trainer">📖 Train skills</button>' : ''}${N.role === 'inn' ? '<button class="opt" data-svc="inn">🛏️ Rest and save (free)</button><button class="opt" data-svc="food">🍞 Buy Honey Bread (10g)</button>' : ''}
      <button class="opt" data-bye>👋 Goodbye</button></div>`, 'talk');
    w.querySelectorAll('[data-q]').forEach(b => b.onclick = () => this.questDetail(b.dataset.q, k));
    w.querySelectorAll('[data-svc]').forEach(b => b.onclick = () => { const s = b.dataset.svc; if (s === 'vendor') this.vendor(); if (s === 'trainer') this.trainer(); if (s === 'inn') { Sim.rest(); Main.save(); this.close(); } if (s === 'food') { if (Sim.buy('bread')) this.log('You buy some Honey Bread.', 'info'); } });
    w.querySelector('[data-bye]').onclick = () => this.close();
  },
  questDetail(qk, npc) {
    const q = QUESTS[qk], p = Sim.player(), st = Sim.questState(p, qk);
    const reward = `${q.xp} XP${q.gold ? ` · ${q.gold} gold` : ''}${q.reward ? ` · ${RARITY[q.rarity || 2].name.toLowerCase()} ${SLOT_NAME[q.reward].toLowerCase()} item` : ''}`;
    const w = this.panel(`<h2>${esc(q.name)}</h2><p class="say">${esc(st === 'ready' ? q.done : q.text)}</p>
      ${st !== 'ready' ? `<h3>Objective</h3><p>${esc(this.objText(q, p.quests[qk] || { count: 0 }))}</p>` : ''}<h3>Rewards</h3><p>${reward}</p>
      <div class="acts">${st === 'available' ? '<button class="btn primary" data-a="accept">Accept</button>' : st === 'ready' && q.turnin === npc ? '<button class="btn primary" data-a="turnin">Complete quest</button>' : '<span class="muted">In progress</span>'}<button class="btn" data-a="back">Back</button></div>`, 'talk');
    w.querySelector('[data-a=back]').onclick = () => this.talk(npc);
    const a = w.querySelector('[data-a=accept]'); if (a) a.onclick = () => { Sim.accept(qk); Main.save(); this.talk(npc); };
    const t = w.querySelector('[data-a=turnin]'); if (t) t.onclick = () => { Sim.turnIn(qk); Main.save(); this.talk(npc); };
  },
  itemName(it) { if (!it) return ''; if (it.cons) return CONSUMABLES[it.cons].name; return it.name; },
  itemColor(it) { return it && it.rarity !== undefined ? RARITY[it.rarity].color : it && it.junk ? '#9d9d9d' : '#fff'; },
  itemIcon(it) { return it.cons ? CONSUMABLES[it.cons].icon : it.junk ? '🦴' : SLOT_ICON[it.slot]; },
  itemTip(it, cmp) {
    if (it.cons) return `<b>${CONSUMABLES[it.cons].name}</b><br><small>${CONSUMABLES[it.cons].desc}</small>`;
    if (it.junk) return `<b style="color:#9d9d9d">${esc(it.name)}</b><br><small>Sells for ${it.value}g</small>`;
    const line = (k, v) => { const d = cmp ? v - ((cmp.stats || {})[k] || 0) : 0; return `<span>+${v} ${{ str: 'Strength', sta: 'Stamina', agi: 'Agility', armor: 'Armor' }[k]}${cmp && d ? ` <em class="${d > 0 ? 'up' : 'dn'}">(${d > 0 ? '+' : ''}${d})</em>` : ''}</span>`; };
    return `<b style="color:${RARITY[it.rarity].color}">${esc(it.name)}</b><br><small>${SLOT_NAME[it.slot]} · item level ${it.ilvl}</small>
      ${it.dmg ? `<span>${it.dmg[0]}–${it.dmg[1]} damage · speed ${it.speed.toFixed(1)}${cmp && cmp.dmg ? ` <em class="${(it.dmg[0] + it.dmg[1]) / it.speed > (cmp.dmg[0] + cmp.dmg[1]) / cmp.speed ? 'up' : 'dn'}">(${(((it.dmg[0] + it.dmg[1]) / 2 / it.speed) - ((cmp.dmg[0] + cmp.dmg[1]) / 2 / cmp.speed)).toFixed(1)} dps)</em>` : ''}</span>` : ''}
      ${Object.entries(it.stats).map(([k, v]) => line(k, v)).join('')}<small class="muted">Sells for ${it.value}g</small>`;
  },
  character() {
    const p = Sim.player(); this.panelOpen = 'char'; const st = p.stats;
    const w = this.panel(`<h2>${esc(p.name)} <small class="muted">Level ${p.level} ${CLASSES[p.cls].name}</small></h2>
      <div class="charwrap"><div class="doll">${SLOTS.map(s => { const it = p.gear[s]; return `<button class="slot" data-g="${s}" style="border-color:${it ? this.itemColor(it) : 'rgba(255,255,255,.12)'}"><span>${SLOT_ICON[s]}</span><small style="color:${it ? this.itemColor(it) : '#888'}">${it ? esc(it.name) : SLOT_NAME[s]}</small></button>`; }).join('')}</div>
      <div class="stats"><span>❤️ Health <b>${p.hpMax}</b></span><span>💪 Strength <b>${st.str}</b></span><span>🛡️ Stamina <b>${st.sta}</b></span><span>🦊 Agility <b>${st.agi}</b></span><span>⛓️ Armor <b>${st.armor}</b></span><span>⚔️ Attack power <b>${Math.round(p.ap)}</b></span><span>🎯 Crit <b>${(p.crit * 100).toFixed(1)}%</b></span><span>🪙 Gold <b>${p.gold}</b></span></div></div>
      <h3>Bags <small class="muted">tap an item</small></h3><div class="bags">${p.bags.map((it, i) => `<button class="bag" data-b="${i}" style="border-color:${it ? this.itemColor(it) : 'rgba(255,255,255,.1)'}">${it ? this.itemIcon(it) : ''}${it && it.n > 1 ? `<b class="cnt">${it.n}</b>` : ''}</button>`).join('')}</div>
      <div class="tip" id="tip"></div>`, 'wide');
    const tip = w.querySelector('#tip');
    w.querySelectorAll('[data-b]').forEach(b => b.onclick = () => { const i = +b.dataset.b, it = p.bags[i]; if (!it) return; const cmp = it.slot ? p.gear[it.slot] : null;
      tip.innerHTML = `${this.itemTip(it, cmp)}<div class="acts">${it.slot ? '<button class="btn primary" data-do="equip">Equip</button>' : it.cons ? '<button class="btn primary" data-do="use">Use</button>' : ''}${it.slot || it.junk ? '<button class="btn" data-do="drop">Destroy</button>' : ''}</div>`;
      const eq = tip.querySelector('[data-do=equip]'); if (eq) eq.onclick = () => { Sim.equip(p, i); Snd.play('equip'); this.character(); };
      const us = tip.querySelector('[data-do=use]'); if (us) us.onclick = () => { Sim.useItem(p, i); this.character(); };
      const dr = tip.querySelector('[data-do=drop]'); if (dr) dr.onclick = () => { p.bags[i] = null; this.character(); }; });
    w.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { const it = p.gear[b.dataset.g]; tip.innerHTML = it ? this.itemTip(it) : '<span class="muted">Nothing equipped.</span>'; });
  },
  vendor() {
    const p = Sim.player();
    const w = this.panel(`<h2>💰 Odessa's Wares <small class="muted">🪙 ${p.gold}</small></h2>
      <div class="opts">${Object.entries(CONSUMABLES).map(([k, C]) => `<button class="opt" data-buy="${k}">${C.icon} ${C.name} <small>${C.desc}</small><b class="price">${C.price}g</b></button>`).join('')}</div>
      <h3>Sell <small class="muted">tap an item to sell it</small></h3><div class="bags">${p.bags.map((it, i) => `<button class="bag" data-s="${i}" style="border-color:${it ? this.itemColor(it) : 'rgba(255,255,255,.1)'}">${it ? this.itemIcon(it) : ''}${it && it.n > 1 ? `<b class="cnt">${it.n}</b>` : ''}</button>`).join('')}</div>
      <div class="acts"><button class="btn" data-junk>Sell all junk</button></div><div class="tip" id="tip"></div>`, 'wide');
    w.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => { if (Sim.buy(b.dataset.buy)) { Snd.play('coin'); this.vendor(); } });
    w.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { const i = +b.dataset.s, it = p.bags[i]; if (!it) return; const tip = w.querySelector('#tip');
      tip.innerHTML = `${this.itemTip(it, it.slot ? p.gear[it.slot] : null)}<div class="acts"><button class="btn primary" data-sell>Sell</button></div>`; tip.querySelector('[data-sell]').onclick = () => { const v = Sim.sell(i); this.log(`Sold for ${v} gold.`, 'info'); this.vendor(); }; });
    w.querySelector('[data-junk]').onclick = () => { const v = Sim.sellJunk(); this.log(v ? `Sold junk for ${v} gold.` : 'No junk to sell.', 'info'); this.vendor(); };
  },
  trainer() {
    const p = Sim.player();
    const w = this.panel(`<h2>📖 Warrior Training <small class="muted">🪙 ${p.gold}</small></h2><div class="opts">${Object.entries(ABILITIES).map(([k, A]) => { const known = p.known.includes(k);
      return `<div class="opt train ${known ? 'known' : ''}"><span class="ic">${A.icon}</span><span><b>${A.name}</b> <small class="muted">level ${A.lvl}${A.cost ? ` · ${A.cost} rage` : ''}${A.cd ? ` · ${A.cd}s cooldown` : ''}</small><br><small>${A.desc}</small></span>${known ? '<span class="muted">Known</span>' : `<button class="btn primary" data-l="${k}" ${p.level >= A.lvl && p.gold >= A.train ? '' : 'disabled'}>${A.train}g</button>`}</div>`; }).join('')}</div>
      <p class="muted">New skills go on your action bar automatically. Rearrange them from the menu.</p>`, 'wide');
    w.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { if (Sim.learn(b.dataset.l)) { Snd.play('level'); Main.save(); this.trainer(); } });
  },
  questLog() {
    const p = Sim.player(); const act = Object.keys(p.quests).filter(k => p.quests[k].state !== 'done'), done = Object.keys(p.quests).filter(k => p.quests[k].state === 'done').length;
    const w = this.panel(`<h2>📜 Quest Log <small class="muted">${done} completed</small></h2>${act.length ? act.map(k => { const q = QUESTS[k], st = p.quests[k];
      return `<div class="qlog"><b>${esc(q.name)}</b> <small class="muted">level ${q.lvl}</small><p>${esc(q.text)}</p><p class="obj">${st.state === 'ready' ? `✅ Return to ${esc(NPCS[q.turnin].name)}` : esc(this.objText(q, st))}</p><button class="btn sm" data-ab="${k}">Abandon</button></div>`; }).join('') : '<p class="muted">No active quests. Look for villagers with a yellow ! above their heads.</p>'}`, 'wide');
    w.querySelectorAll('[data-ab]').forEach(b => b.onclick = () => { delete p.quests[b.dataset.ab]; Main.save(); this.questLog(); });
  },
  worldMap() {
    const p = Sim.player(), z = Sim.s.zone; const w = this.panel(`<h2>🗺️ Thornvale</h2><canvas id="wmap" width="${z.W * 4}" height="${z.H * 4}"></canvas>`, 'wide map');
    const c = w.querySelector('#wmap'), x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(this.miniBase, 0, 0, c.width, c.height);
    x.font = '700 22px Inter, sans-serif'; x.textAlign = 'center';
    for (const k in AREAS) { const a = AREAS[k]; if (!p.explored[k] && !a.safe) continue; x.lineWidth = 5; x.strokeStyle = 'rgba(0,0,0,.7)'; x.fillStyle = '#fff3d0'; x.strokeText(a.name, a.x * 4, a.y * 4); x.fillText(a.name, a.x * 4, a.y * 4); }
    for (const e of Sim.s.ents) if (e.kind === 'npc') { const mk = this.npcMark(e.key); if (mk === '!' || mk === '?') { x.fillStyle = '#ffd23a'; x.font = '900 30px Inter'; x.strokeText(mk, e.x * 4, e.y * 4 - 8); x.fillText(mk, e.x * 4, e.y * 4 - 8); } }
    x.fillStyle = '#ffe28a'; x.strokeStyle = '#000'; x.lineWidth = 3; x.beginPath(); x.arc(p.x * 4, p.y * 4, 9, 0, 7); x.fill(); x.stroke();
  },
};
