'use strict';
// ===== Main loop, controls, sound and saving =====
const SAVE_KEY = 'aldenmere-dawn-save-v1';
const Snd = {
  ctx: null, on: true,
  unlock() { if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (A) try { this.ctx = new A(); } catch (e) { /* no audio */ } },
  tone(f, t, d, type = 'sine', v = 0.12, slide = 1) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide !== 1) o.frequency.exponentialRampToValueAtTime(f * slide, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + d + 0.05); },
  play(k) { if (!this.ctx || !this.on) return; const t = this.ctx.currentTime + 0.01; try {
    ({ hit: () => this.tone(140, t, 0.12, 'triangle', 0.2, 0.5), swing: () => this.tone(520, t, 0.07, 'sawtooth', 0.04, 0.4), level: () => [523, 659, 784, 1046].forEach((f, i) => this.tone(f, t + i * 0.09, 0.4, 'triangle', 0.12)),
      quest: () => [659, 880].forEach((f, i) => this.tone(f, t + i * 0.1, 0.3, 'sine', 0.1)), complete: () => [523, 659, 784].forEach((f, i) => this.tone(f, t + i * 0.12, 0.5, 'triangle', 0.12)),
      coin: () => { this.tone(1318, t, 0.08, 'square', 0.04); this.tone(1760, t + 0.07, 0.15, 'square', 0.04); }, loot: () => this.tone(880, t, 0.12, 'sine', 0.08, 1.5), heal: () => [523, 784].forEach((f, i) => this.tone(f, t + i * 0.08, 0.35, 'sine', 0.1)),
      charge: () => this.tone(180, t, 0.3, 'sawtooth', 0.08, 2.5), buff: () => this.tone(440, t, 0.4, 'triangle', 0.1, 1.5), equip: () => this.tone(300, t, 0.1, 'square', 0.05), click: () => this.tone(900, t, 0.04, 'triangle', 0.05) }[k] || (() => {}))();
  } catch (e) { /* audio hiccup */ } },
};
['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, () => Snd.unlock(), { capture: true }));

const Main = {
  last: 0, acc: 0, joy: { x: 0, y: 0, id: null }, keys: {},
  async start(json) {
    if (json) Sim.load(json); else { Sim.newWorld(); }
    if (!json) Sim.newPlayer(this.newName || 'Aldren', this.newClass || 'warrior');
    $('#title').hidden = true; $('#game').hidden = false;
    await R2.init($('#world')); const p = Sim.player(); R2.cam.x = p.x; R2.cam.y = p.y;
    UI.build(); this.bindInput(); this.save();
    if (!json) setTimeout(() => UI.log('Welcome to Brightwater. Speak with Elder Maren (yellow !) to begin.', 'quest'), 600);
    requestAnimationFrame(t => this.loop(t)); setInterval(() => this.save(), 20000);
  },
  loop(now) {
    const dt = Math.min(0.1, (now - (this.last || now)) / 1000); this.last = now;
    const p = Sim.player(); const kx = (this.keys.d || this.keys.arrowright ? 1 : 0) - (this.keys.a || this.keys.arrowleft ? 1 : 0), ky = (this.keys.s || this.keys.arrowdown ? 1 : 0) - (this.keys.w || this.keys.arrowup ? 1 : 0);
    const jx = this.joy.x || kx, jy = this.joy.y || ky; p.input = R2.inputXform ? R2.inputXform(jx, jy) : { x: jx, y: jy };
    this.acc += dt; while (this.acc >= 1 / 30) { Sim.update(1 / 30); this.acc -= 1 / 30; }
    for (const ev of Sim.s.events) { if (ev.t === 'zone') { UI.miniBase = UI.renderMiniBase(); UI._qtrackKey = null; if (R2.onZone) R2.onZone(); this.save(); } R2.onEvent(ev, now); UI.onEvent(ev); if (ev.t === 'swing') Snd.play('swing'); }
    Sim.s.events.length = 0;
    R2.draw(now); UI.update();
    requestAnimationFrame(t => this.loop(t));
  },
  bindInput() {
    const cv = $('#world'), joy = $('#joy'), knob = joy.querySelector('i');
    // left side of the screen: a floating joystick; a short tap anywhere targets or talks
    const pts = new Map(); let pinch = null;
    const pinchDist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    cv.addEventListener('wheel', e => { e.preventDefault(); R2.setZoom(R2.zoom * (e.deltaY > 0 ? 0.9 : 1.11)); }, { passive: false });
    cv.addEventListener('pointerdown', e => {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) { pinch = { d: pinchDist(), z: R2.zoom }; this.touch = null; joy.hidden = true; knob.style.transform = ''; this.joy.x = this.joy.y = 0; return; }
      if (pinch) return;
      e.preventDefault(); const st = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, moved: false };
      this.touch = st; cv.setPointerCapture(e.pointerId);
      if (e.clientX < innerWidth * 0.55) { joy.style.left = (e.clientX - 50) + 'px'; joy.style.top = (e.clientY - 50) + 'px'; joy.hidden = false; }
    });
    cv.addEventListener('pointermove', e => { if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && pts.size === 2) { R2.setZoom(pinch.z * pinchDist() / Math.max(10, pinch.d)); return; }
      const st = this.touch; if (!st || st.id !== e.pointerId) return; const dx = e.clientX - st.x, dy = e.clientY - st.y, L = Math.hypot(dx, dy);
      if (joy.hidden && R2.rotate && (L > 10 || st.moved)) { st.moved = true; R2.rotate(e.clientX - (st.lx ?? st.x), e.clientY - (st.ly ?? st.y)); st.lx = e.clientX; st.ly = e.clientY; return; }
      if (L > 12 && !joy.hidden) { st.moved = true; const k = Math.min(1, L / 50); this.joy.x = dx / L * k; this.joy.y = dy / L * k; knob.style.transform = `translate(${dx / L * Math.min(L, 40)}px, ${dy / L * Math.min(L, 40)}px)`; } });
    const end = e => { pts.delete(e.pointerId); if (pinch) { if (!pts.size) pinch = null; return; }
      const st = this.touch; if (!st || st.id !== e.pointerId) return; this.touch = null; joy.hidden = true; knob.style.transform = ''; this.joy.x = this.joy.y = 0;
      if (!st.moved && performance.now() - st.t < 400) this.tap(e.clientX, e.clientY); };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    addEventListener('keydown', e => { const k = e.key.toLowerCase(); this.keys[k] = true; const p = Sim.player();
      if (/^[0-9]$/.test(k)) { const i = k === '0' ? 9 : +k - 1; if (p.bar[i]) this.press(p.bar[i]); }
      if (k === 'tab') { e.preventDefault(); const t = Sim.nearestEnemy(p, 15); if (t) { p.target = t.id; } }
      if (k === 'escape') { UI.close(); this.disarm(); } if (k === 'c' || k === 'b') UI.character(); if (k === 'l') UI.questLog(); if (k === 'n' || k === 't') UI.talents(); if (k === 'm') UI.worldMap(); });
    addEventListener('keyup', e => { this.keys[e.key.toLowerCase()] = false; });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); });
  },
  // abilities that need a target: use them at once on a good target, otherwise arm them and wait for a tap on an enemy
  armed: null,
  needsTarget(k) { const A = ABILITIES[k]; if (A && (A.kind === 'shot' || A.kind === 'spell')) return !A.aoeSelf; return A && ['melee', 'dot', 'charge', 'victory', 'execute', 'revenge', 'shieldslam', 'hamstring', 'cleave', 'bloodthirst', 'concussion', 'taunt', 'sunder', 'shieldbash', 'overpower', 'smash', 'leap', 'ragingblow', 'onslaught'].includes(A.kind); },
  press(k) {
    const p = Sim.player(); if (!p || p.dead) return;
    if (this.armed === k) { this.disarm(); return; }
    if (!this.needsTarget(k)) { this.disarm(); Sim.use(k); return; }
    const A = ABILITIES[k], t = p.target && Sim.ent(p.target), ok = t && t.kind === 'mob' && t.hp > 0 && t.state !== 'dead';
    const inRange = ok && (A.kind === 'charge' || A.kind === 'leap' ? (() => { const d = Math.hypot(t.x - p.x, t.y - p.y); return d >= A.minRange && d <= A.range; })() : true);
    if (ok && inRange) { this.disarm(); Sim.use(k); return; }
    if ((p.cds[k] || 0) > 0) { UI.log(`${A.name} is not ready yet.`, 'bad'); return; }
    this.armed = k; R2.ring = A.kind === 'charge' || A.kind === 'leap' ? { min: A.minRange, max: A.range } : null; UI.hint(`Tap an enemy to use ${A.name}`);
  },
  disarm() { this.armed = null; R2.ring = null; UI.hint(''); },
  tap(sx, sy) {
    const r = $('#world').getBoundingClientRect(), e = R2.pick(sx - r.left, sy - r.top), p = Sim.player(); if (!p || p.dead) return;
    if (this.armed) { const k = this.armed; this.disarm(); if (e && e.kind === 'mob' && e.state !== 'dead') { p.target = e.id; Sim.use(k); return; } if (!e) return; }
    if (!e) { p.target = null; return; }
    if (e.kind === 'mob' && e.state !== 'dead') { Sim.interact(e); return; } // one tap targets and attacks
    if (e.kind === 'ally') { p.target = e.id; p.auto = false; return; }
    p.target = e.kind === 'npc' ? e.id : p.target; Sim.interact(e);
  },
  save() { try { if (Sim.s && Sim.player()) localStorage.setItem(SAVE_KEY, Sim.save()); } catch (e) { /* storage full or blocked */ } },
  menu() {
    const w = UI.panel(`<h2>☰ Menu</h2><div class="opts"><button class="opt" data-m="save">💾 Save now</button><button class="opt" data-m="snd">🔊 Sound: ${Snd.on ? 'On' : 'Off'}</button><button class="opt" data-m="ret">⚔️ Fight back automatically: ${Sim.player().autoRetaliate ? 'On' : 'Off'}</button><button class="opt" data-m="loot">💰 Auto-loot: ${Sim.player().autoLoot !== false ? 'On' : 'Off'}</button>
      ${R2.setQuality ? `<button class="opt" data-m="gfx">🖥️ Graphics: ${R2.hq ? 'High' : 'Battery saver'}</button>` : ''}${R2.setTownLook ? `<button class="opt" data-m="town">🏘️ Valley look: ${R2.townHD ? 'Detailed (new)' : 'Classic (lighter)'}</button>` : ''}${R2.setHeroLook ? `<button class="opt" data-m="hero">🧝 Hero look: ${R2.heroHD ? 'Detailed (new)' : 'Classic'}</button>` : ''}${R2.setDayNight ? `<button class="opt" data-m="dn">🌗 Day, night and weather: ${R2.dayNight ? 'On' : 'Off (always day)'}</button>` : ''}<button class="opt" data-m="bar">⌨️ Arrange action bar</button><button class="opt" data-m="backup">📦 Back up or restore your save</button><button class="opt" data-m="help">❔ How to play</button><button class="opt" data-m="home">🏠 Back to the game list</button></div>`);
    w.querySelector('[data-m=save]').onclick = () => { this.save(); UI.log('Game saved.', 'good'); UI.close(); };
    w.querySelector('[data-m=snd]').onclick = () => { Snd.on = !Snd.on; this.menu(); };
    w.querySelector('[data-m=loot]').onclick = () => { const p = Sim.player(); p.autoLoot = p.autoLoot === false; this.save(); this.menu(); };
    w.querySelector('[data-m=ret]').onclick = () => { const p = Sim.player(); p.autoRetaliate = !p.autoRetaliate; this.save(); this.menu(); };
    w.querySelector('[data-m=help]').onclick = () => this.help();
    w.querySelector('[data-m=backup]').onclick = () => { this.save(); this.backup(); };
    const dn = w.querySelector('[data-m=dn]'); if (dn) dn.onclick = () => { R2.setDayNight(!R2.dayNight); this.menu(); };
    const tl = w.querySelector('[data-m=town]'); if (tl) tl.onclick = () => { R2.setTownLook(!R2.townHD); this.menu(); };
    const hl = w.querySelector('[data-m=hero]'); if (hl) hl.onclick = () => { R2.setHeroLook(!R2.heroHD); this.menu(); };
    const gfx = w.querySelector('[data-m=gfx]'); if (gfx) gfx.onclick = () => { R2.setQuality(!R2.hq); this.menu(); };
    w.querySelector('[data-m=bar]').onclick = () => this.arrange();
    w.querySelector('[data-m=home]').onclick = () => { this.save(); location.href = '../'; };
  },
  help() {
    UI.panel(`<h2>❔ How to play</h2><ul class="help"><li><b>Move:</b> drag anywhere on the left side of the screen (or WASD).</li><li><b>Zoom:</b> pinch with two fingers, or use ＋ and － under the minimap.</li>${R2.rotate ? '<li><b>Camera:</b> drag on the right side of the screen to turn and tilt the view.</li>' : ''}<li><b>Attack:</b> tap a creature to target and attack it; you swing automatically when close. If something attacks you, you fight back on your own (switch this off in the menu).</li>
      <li><b>Abilities:</b> the bar at the bottom. Heroic Strike spends rage; you build rage by hitting and being hit. Charge rushes a distant enemy.</li><li><b>Talk and loot:</b> tap villagers (a yellow ! means a quest) and sparkling corpses.</li>
      <li><b>Recover:</b> eat Honey Bread out of combat, or rest at the inn. If you die, you return to Brightwater.</li><li><b>Grow:</b> earn XP from quests and kills, then learn new skills from Weaponmaster Bram.</li>
      <li><b>Talents (🌟):</b> from level 3 you earn a talent point each level. Weapons makes you a damage dealer, Bulwark a tank.</li>
      <li><b>Getting around:</b> 🏠 Hearthstone takes you back to the inn where you last rested. From level ${MOUNT_LEVEL}, 🐎 Summon Horse lets you ride 70% faster. Walk up to 🗿 waystones to discover them, then travel between them from the world map. In a dungeon, 🚪 Leave (under the minimap) takes you straight out.</li>
      <li><b>Dungeons:</b> long crawls of monster packs, gold champions and four bosses. Step out of red circles before they explode, and stun bosses that try to heal. Clear Normal to unlock Heroic, then Mythic, where legendary items can drop. A green ▲ on an item means it is likely better than what you wear.</li>
      <li><b>Two setups:</b> keep a damage setup and a tank setup, each with its own talents, action bar sets and gear. Use the ⚒️ Forge on your character sheet in town to salvage gear into materials, upgrade items (+1 to +5), reforge stats and craft gear of your choice.</li><li><b>Living world:</b> ★ rare monsters appear now and then, each zone has a world boss that returns every 30 minutes, and timed zone events pop up: watch the banner at the top. Back up your save from the menu (📦) so you never lose your hero.</li><li>Swap bar sets with ⇄ left of the bar (each setup and bar set can be linked to a saved gear set, which goes on automatically); food, Hearthstone and horse live on the small utility bar on the right. Switch between them from the talent screen when out of combat.</li><li><b>Gear sets and stash:</b> open your character sheet. The 🗄️ Armory saves what you're wearing as a named set and equips it in one tap; bag items that belong to a set get a gold tag. The 🧰 Stash holds 48 extra items and opens in any town or from an innkeeper.</li>
      <li><b>Dungeons (🏰 in your portrait menu):</b> walk into a cave entrance to go alone, or queue from anywhere for a group of five (tank, healer, three damage). The guide shows which dungeons suit your level. Bosses drop two rare items and can drop epics. In a group, the enemy list on the right shows who each enemy is attacking and your threat; as the tank, Taunt anything marked ⚠ loose.</li><li><b>Gear roles:</b> items are marked 🛡️ tank (Stamina, Dodge, Parry, Block) or ⚔️ damage (Strength, Crit, Hit, Haste). Quest rewards let you choose.</li></ul>`, 'wide');
  },
  arrange() {
    const p = Sim.player(), sp = p.specs[p.spec]; const opts = [...new Set([...p.known, ...Object.values(treesOf(p)).flatMap(t => t.talents.filter(x => x.ability && Sim.tal(p, x.id)).map(x => x.ability)), ...Object.keys(treesOf(p)).flatMap(t => Sim.treeSkillsUnlocked(p, t)), ...Object.keys(ABILITIES).filter(k => Sim.knows(p, k)), 'bread', 'potion', 'hearth', ...(p.level >= MOUNT_LEVEL ? ['mount'] : [])])];
    const label = o => o === 'potion' ? '🧪 Healing Draught' : o === 'bread' ? '🍞 Honey Bread' : TRAVEL_KEYS[o] ? TRAVEL_KEYS[o].icon + ' ' + TRAVEL_KEYS[o].name : ABILITIES[o].icon + ' ' + ABILITIES[o].name;
    // skills already on this bar (or on the utility bar) carry a ✓ and the slot they sit in
    const placed = (o, util) => { const arr = util ? p.util : p.bar, i = arr.indexOf(o); return i < 0 ? '' : ` ✓ ${util ? 'U' : ''}${i + 1}`; };
    const sel = (k, attr, util) => `<select ${attr}><option value="">(empty)</option>${[...new Set([...opts, ...(k ? [k] : [])])].map(o => `<option value="${o}" ${o === k ? 'selected' : ''}>${o === k ? '' : placed(o, util) ? '✓ ' : ''}${label(o)}${o === k ? '' : placed(o, util) ? ` (slot${placed(o, util).slice(2)})` : ''}</option>`).join('')}</select>`;
    const gopt = (id, none = 'Nothing linked') => `<option value="">${none}</option>${p.armory.map(a => `<option value="${a.id}" ${a.id === id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}`;
    const w = UI.panel(`<h2>⌨️ Action bars <small class="muted">${esc(Sim.specName(p, p.spec))}</small></h2>
      <p class="muted">Each talent setup has its own battle bar sets (for example one for tanking dungeons and one for solo play). Swap sets any time with the ⇄ button above the left end of your bar.</p>
      <h3>Battle bar sets</h3><div class="setrow">${sp.sets.map((st, i) => `<button class="st${i === sp.setIdx ? ' on' : ''}" data-set="${i}">${esc(st.name)}</button>`).join('')}${sp.sets.length < 4 ? '<button class="st" data-add>＋ New set (copy)</button><button class="st" data-add-empty>＋ New empty set</button>' : ''}</div>
      <div class="acts"><button class="btn sm" data-ren>✏️ Rename</button><button class="btn sm" data-clr>🧹 Clear this set</button>${sp.sets.length > 1 ? '<button class="btn sm" data-del>🗑️ Delete set</button>' : ''}</div>
      <h3>🗄️ Linked gear</h3><div class="arrgrid links"><label>This setup wears<select data-lk="spec">${gopt(sp.gearSet)}</select></label><label>Bar set “${esc(sp.sets[sp.setIdx].name)}” wears<select data-lk="set">${gopt(sp.sets[sp.setIdx].gearSet, 'Same as the setup')}</select></label></div>
      <p class="muted small">Switching setup or bar set puts on the linked gear set from your bags (and from your stash in town). A bar set's own link wins over the setup's. ${p.armory.length ? '' : 'Save gear sets in the 🗄️ Armory on your character sheet first.'}</p>
      <h3>${esc(sp.sets[sp.setIdx].name)} <small class="muted">1–8 bottom row · 9–16 middle · 17–24 top · keys 1–9 and 0 fire slots 1–10 · ✓ = already on the bar</small></h3><div class="arrgrid">${p.bar.map((k, i) => `<div class="arr"><b>${i + 1}</b>${sel(k, `data-i="${i}"`)}</div>`).join('')}</div>
      <h3>Utility bar <small class="muted">small row above your bar on the right · shared by every setup</small></h3><div class="arrgrid">${p.util.map((k, i) => `<div class="arr"><b>U${i + 1}</b>${sel(k, `data-u="${i}"`, true)}</div>`).join('')}</div>`, 'wide');
    const redo = () => { const y = w.querySelector('.panel').scrollTop; this.arrange(); const n = UI.cur && UI.cur.querySelector('.panel'); if (n) n.scrollTop = y; };
    w.querySelectorAll('select[data-i]').forEach(s => s.onchange = () => { p.bar[+s.dataset.i] = s.value || null; this.save(); redo(); });
    w.querySelectorAll('select[data-u]').forEach(s => s.onchange = () => { p.util[+s.dataset.u] = s.value || null; this.save(); redo(); });
    w.querySelectorAll('[data-lk]').forEach(s => s.onchange = () => { const v = s.value ? +s.value : null; if (s.dataset.lk === 'spec') sp.gearSet = v; else sp.sets[sp.setIdx].gearSet = v; Sim.wearLinked(p); this.save(); redo(); });
    w.querySelectorAll('[data-set]').forEach(b => b.onclick = () => { Sim.barSet(+b.dataset.set); this.save(); redo(); });
    const mk = empty => () => { const n = prompt(empty ? 'Name for the new set (it starts empty):' : 'Name for the new set (it starts as a copy of the current one):', sp.sets.length === 1 ? 'Solo' : `Set ${sp.sets.length + 1}`); if (n === null) return; Sim.addBarSet(n.trim().slice(0, 20) || undefined, empty); this.save(); redo(); };
    const add = w.querySelector('[data-add]'); if (add) add.onclick = mk(false); const adde = w.querySelector('[data-add-empty]'); if (adde) adde.onclick = mk(true);
    w.querySelector('[data-clr]').onclick = () => { if (!confirm(`Remove every skill from "${sp.sets[sp.setIdx].name}"? The utility bar stays as it is.`)) return; p.bar.fill(null); this.save(); redo(); };
    w.querySelector('[data-ren]').onclick = () => { const n = prompt('Rename this set:', sp.sets[sp.setIdx].name); if (!n || !n.trim()) return; sp.sets[sp.setIdx].name = n.trim().slice(0, 20); this.save(); redo(); };
    const del = w.querySelector('[data-del]'); if (del) del.onclick = () => { if (!confirm(`Delete the set "${sp.sets[sp.setIdx].name}"?`)) return; Sim.removeBarSet(sp.setIdx); this.save(); redo(); };
  },
  // ---------- save backups: a code or file you keep somewhere safe (browser storage can be wiped)
  async packSave(json) { const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }, raw = new TextEncoder().encode(json);
    if (window.CompressionStream) { try { const z = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()); return 'ALD2.' + b64(z); } catch (e) { /* fall back */ } } return 'ALD1.' + b64(raw); },
  async unpackSave(code) { code = (code || '').trim().replace(/\s+/g, ''); if (code.startsWith('{')) return code; const m = /^ALD([12])\.(.+)$/.exec(code); if (!m) throw new Error('That is not an Aldenmere backup code.');
    const bin = atob(m[2]), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    if (m[1] === '1') return new TextDecoder().decode(u8); if (!window.DecompressionStream) throw new Error('This browser cannot read compressed backups.'); return new TextDecoder().decode(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); },
  async restore(code) { try { const json = await this.unpackSave(code), d = JSON.parse(json); if (!d || !d.p || !CLASSES[d.p.cls]) throw new Error('The backup looks damaged.');
      if (!confirm(`Restore ${d.p.name}, level ${d.p.level} ${CLASSES[d.p.cls].name.toLowerCase()}${d.savedAt ? ` (saved ${new Date(d.savedAt).toLocaleString()})` : ''}? This replaces the hero saved in this browser.`)) return;
      localStorage.setItem(SAVE_KEY, json); location.reload(); } catch (e) { alert('Could not restore: ' + e.message); } },
  async backup(fromTitle) {
    let json = null; try { json = localStorage.getItem(SAVE_KEY); } catch (e) { /* blocked */ }
    const code = json ? await this.packSave(json) : '', d = json ? JSON.parse(json).p : null, fname = d ? `aldenmere-${d.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-lv${d.level}-${new Date().toISOString().slice(0, 10)}.txt` : '';
    const w = UI.panel(`<h2>📦 Save backup</h2>
      <p class="muted">Your hero is saved in this browser only. Phones can clear browser storage, so keep a backup: save the file (to Files, Drive or email it to yourself), or copy the code into a note. You can also use it to move your hero to another device.</p>
      ${d ? `<h3>Back up ${esc(d.name)} <small class="muted">level ${d.level} ${CLASSES[d.cls].name.toLowerCase()}</small></h3>
      <div class="acts left">${navigator.canShare && navigator.canShare({ files: [new File([''], 'a.txt', { type: 'text/plain' })] }) ? '<button class="btn primary" data-share>📤 Share / save file</button>' : ''}<button class="btn ${navigator.canShare ? '' : 'primary'}" data-dl>💾 Download file</button><button class="btn" data-copy>📋 Copy code</button></div>
      <textarea class="code" readonly rows="3">${code}</textarea>` : '<p class="muted">No saved hero in this browser yet.</p>'}
      <h3>Restore</h3><p class="muted">Pick a backup file, or paste a code. This replaces the hero saved in this browser.</p>
      <div class="acts left"><label class="btn">📂 Choose file<input type="file" accept=".txt,.json,text/plain,application/json" data-file hidden></label></div>
      <textarea class="code" data-paste rows="3" placeholder="Paste a backup code here"></textarea><div class="acts left"><button class="btn primary" data-restore>Restore from code</button></div>`, 'wide');
    const file = () => new File([code], fname, { type: 'text/plain' });
    const sh = w.querySelector('[data-share]'); if (sh) sh.onclick = async () => { try { await navigator.share({ files: [file()], title: 'Aldenmere save' }); } catch (e) { /* cancelled */ } };
    const dl = w.querySelector('[data-dl]'); if (dl) dl.onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(file()); a.download = fname; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); };
    const cp = w.querySelector('[data-copy]'); if (cp) cp.onclick = async () => { try { await navigator.clipboard.writeText(code); cp.textContent = '✅ Copied'; } catch (e) { const t = w.querySelector('textarea.code'); t.select(); document.execCommand('copy'); cp.textContent = '✅ Copied'; } };
    w.querySelector('[data-file]').onchange = async ev => { const f = ev.target.files[0]; if (f) this.restore(await f.text()); };
    w.querySelector('[data-restore]').onclick = () => this.restore(w.querySelector('[data-paste]').value);
    if (fromTitle) w.classList.add('over-title');
  },
  title() {
    let has = null; try { has = localStorage.getItem(SAVE_KEY); } catch (e) { /* storage blocked */ }
    let info = ''; if (has) { try { const d = JSON.parse(has).p; info = `${esc(d.name)} · level ${d.level} ${(CLASSES[d.cls] || CLASSES.warrior).name.toLowerCase()}`; } catch (e) { has = null; } }
    $('#title').innerHTML = `<div class="t-in"><span class="t-sm">Shards of</span><h1>Aldenmere</h1><p class="t-sub">◆ &nbsp; D A W N &nbsp; ◆</p>
      ${has ? `<button class="btn primary big" id="t-cont">Continue <small>${info}</small></button>` : ''}
      <div class="newchar"><h3>${has ? 'Or start a new hero' : 'Create your hero'}</h3><div class="cls">${[['warrior', '⚔️', 'A tough fighter who thrives in melee and builds rage in battle. Tank or damage.'], ['ranger', '🏹', CLASSES.ranger.blurb + ' Damage.'], ['mage', '🔥', CLASSES.mage.blurb + ' Damage.'], ['cleric', '✨', CLASSES.cleric.blurb + ' Healer or damage.']].map(([k, ic, d]) => `<button class="clsb${(this.newClass || 'warrior') === k ? ' on' : ''}" data-cls="${k}"><span>${ic}</span><b>${CLASSES[k].name}</b><small>${d}</small></button>`).join('')}</div>
      <input id="t-name" maxlength="16" placeholder="Name your hero" value="Aldren"><button class="btn ${has ? '' : 'primary'} big" id="t-new">Begin your journey</button></div>
      <button class="t-back linkbtn" id="t-restore">📦 Back up or restore a save</button><a class="t-back" href="../">← All games</a></div>`;
    if (!has) {
      try {
        const original = localStorage.getItem('aldenmere-save-v1');
        const hero = original && JSON.parse(original).p;
        if (hero && CLASSES[hero.cls]) {
          const copy = document.createElement('button');
          copy.className = 'btn big';
          copy.textContent = 'Copy ' + hero.name + ' · Lv ' + hero.level + ' into Dawn';
          copy.onclick = () => {
            if (localStorage.getItem(SAVE_KEY)) return location.reload();
            try { localStorage.setItem(SAVE_KEY, original); }
            catch { alert('Storage full. Free space before copying.'); return; }
            this.start(original);
          };
          $('.newchar').before(copy);
        }
      } catch { /* Original is optional. */ }
    }
    const c = $('#t-cont'); if (c) c.onclick = () => this.start(has);
    $('#t-restore').onclick = () => this.backup(true);
    document.querySelectorAll('[data-cls]').forEach(b => b.onclick = () => { this.newClass = b.dataset.cls; document.querySelectorAll('[data-cls]').forEach(x => x.classList.toggle('on', x === b)); });
    $('#t-new').onclick = () => { if (has && !confirm('Start a new hero? Your current hero will be replaced.')) return; this.newName = ($('#t-name').value || 'Aldren').trim().slice(0, 16); this.start(null); };
  },
};
Main.title();
