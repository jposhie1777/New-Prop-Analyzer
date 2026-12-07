'use strict';
// ===== 2D renderer: draws the simulation's state. Swap this file for a 3D renderer later. =====
const R2 = {
  cv: null, ctx: null, img: {}, cam: { x: 0, y: 0 }, zoom: (() => { try { return +localStorage.getItem('aldenmere-zoom') || 0.68; } catch (e) { return 0.68; } })(), px: 46, chunks: new Map(), floats: [], fx: [], lunges: {},
  CH: 16, TEX: 40, // tiles per ground chunk; texture pixels per tile in the cache
  async init(cv) {
    this.cv = cv; this.ctx = cv.getContext('2d'); this.resize(); addEventListener('resize', () => this.resize());
    const files = new Set(['ground/grass.jpg', 'ground/dirt.jpg', 'ground/dead.jpg', 'ground/road.jpg', 'ground/water.jpg', 'decals/chest.webp', 'decals/rock1.webp', 'decals/rock2.webp', 'decals/rock3.webp',
      ...['grass1', 'grass2', 'grass3', 'grass4', 'dead1', 'dead2', 'dead3', 'dirt1', 'dirt2', 'dirt3', 'snow1', 'snow2', 'snow3', 'waste1', 'waste2', 'waste3'].map(k => `decals/tree_${k}.webp`), ...['grass1', 'grass2', 'grass3', 'snow1', 'snow2'].map(k => `decals/mtn_${k}.webp`),
      CLASSES.warrior.sprite, ...Object.values(MOBS).map(m => m.art), ...Object.values(NPCS).map(n => n.art), ...Object.values(ALLY_KIT).map(k => k.art), 'decals/mine_ore.webp', 'decals/shrine.webp', ...Sim.s.zone.props.map(p => p.k)]);
    await Promise.all([...files].map(f => new Promise(res => { const i = new Image(); i.onload = () => { this.img[f] = i; res(); }; i.onerror = res; i.src = ART + f; })));
  },
  async onZone() { this.chunks.clear(); const need = [...new Set(Sim.s.zone.props.map(p => p.k))].filter(f => f && !this.img[f]);
    await Promise.all(need.map(f => new Promise(res => { const i = new Image(); i.onload = () => { this.img[f] = i; res(); }; i.onerror = res; i.src = ART + f; }))); },
  resize() { const d = Math.min(2, devicePixelRatio || 1); this.dpr = d; const r = this.cv.getBoundingClientRect(); this.w = r.width; this.h = r.height; this.cv.width = r.width * d; this.cv.height = r.height * d; this.px = Math.max(38, Math.min(58, Math.min(r.width, r.height) / 9)) * this.zoom; },
  setZoom(z) { this.zoom = Math.max(0.42, Math.min(1.5, z)); try { localStorage.setItem('aldenmere-zoom', this.zoom.toFixed(2)); } catch (e) { /* storage blocked */ } const r = this.cv.getBoundingClientRect(); this.px = Math.max(38, Math.min(58, Math.min(r.width, r.height) / 9)) * this.zoom; },
  toScreen(x, y) { return [(x - this.cam.x) * this.px + this.w / 2, (y - this.cam.y) * this.px + this.h / 2]; },
  toWorld(sx, sy) { return [(sx - this.w / 2) / this.px + this.cam.x, (sy - this.h / 2) / this.px + this.cam.y]; },
  // ---------- ground, cached in chunks
  chunk(cx, cy) {
    const key = cx + ',' + cy; let c = this.chunks.get(key); if (c) return c;
    const z = Sim.s.zone, T = this.TEX, N = this.CH; c = document.createElement('canvas'); c.width = c.height = N * T; const x = c.getContext('2d');
    const pat = (k, s = 0.5) => { const p = x.createPattern(this.img['ground/' + k + '.jpg'], 'repeat'); p.setTransform(new DOMMatrix().translate(-cx * N * T, -cy * N * T).scale(s)); return p; };
    x.fillStyle = pat('grass'); x.fillRect(0, 0, N * T, N * T);
    const blobs = (test, fill, r) => { x.fillStyle = fill; x.beginPath(); for (let ty = -1; ty <= N; ty++) for (let tx = -1; tx <= N; tx++) { const gx = cx * N + tx, gy = cy * N + ty; if (gx < 0 || gy < 0 || gx >= z.W || gy >= z.H) continue; if (test(gy * z.W + gx)) { x.moveTo((tx + 0.5) * T + r * T, (ty + 0.5) * T); x.arc((tx + 0.5) * T, (ty + 0.5) * T, r * T, 0, 7); } } x.fill(); };
    blobs(i => z.terr[i] === 'dirt', pat('dirt'), 0.85); blobs(i => z.terr[i] === 'dead', pat('dead'), 0.85);
    blobs(i => z.terr[i] === 'ash', 'rgba(80,76,70,.55)', 0.85); blobs(i => z.terr[i] === 'rift', 'rgba(80,50,120,.55)', 0.85);
    const L2 = ZONES[Sim.s.zoneId].look || {}; if (L2.tint2d) { x.fillStyle = L2.tint2d; x.fillRect(0, 0, N * T, N * T); }
    blobs(i => z.road[i], pat('road', 0.32), 0.78);
    blobs(i => z.obs[i] === OB.WATER, 'rgba(20,40,60,0.5)', 0.95); blobs(i => z.obs[i] === OB.WATER, pat('water', 0.6), 0.8);
    this.chunks.set(key, c); if (this.chunks.size > 40) this.chunks.delete(this.chunks.keys().next().value); return c;
  },
  // ---------- one frame
  draw(now) {
    const s = Sim.s, p = s.player, x = this.ctx, d = this.dpr; if (!p) return;
    this.cam.x += (p.x - this.cam.x) * 0.18; this.cam.y += (p.y - 0.4 - this.cam.y) * 0.18;
    x.setTransform(d, 0, 0, d, 0, 0); x.imageSmoothingQuality = 'high';
    const z = s.zone, px = this.px, N = this.CH;
    const [wx0, wy0] = this.toWorld(0, 0), [wx1, wy1] = this.toWorld(this.w, this.h);
    x.fillStyle = '#3a4a2a'; x.fillRect(0, 0, this.w, this.h);
    for (let cy = Math.floor(wy0 / N); cy <= Math.floor(wy1 / N); cy++) for (let cx = Math.floor(wx0 / N); cx <= Math.floor(wx1 / N); cx++) {
      if (cx < 0 || cy < 0 || cx * N >= z.W || cy * N >= z.H) continue; const [sx, sy] = this.toScreen(cx * N, cy * N); x.drawImage(this.chunk(cx, cy), sx, sy, N * px + 0.5, N * px + 0.5);
    }
    // effects on the ground
    this.fx = this.fx.filter(f => now - f.t0 < f.dur);
    for (const T of Sim.s.teles || []) { const [sx, sy] = this.toScreen(T.x, T.y), k = 1 - T.t / T.dur; x.fillStyle = `rgba(255,40,20,${0.16 + 0.2 * k})`; x.strokeStyle = 'rgba(255,70,40,.95)'; x.lineWidth = 3; x.beginPath(); x.ellipse(sx, sy, T.r * px, T.r * px * 0.55, 0, 0, 7); x.fill(); x.stroke(); x.fillStyle = 'rgba(255,120,60,.35)'; x.beginPath(); x.ellipse(sx, sy, T.r * px * k, T.r * px * 0.55 * k, 0, 0, 7); x.fill(); }
    for (const f of this.fx) if (f.k === 'aoe') { const t = (now - f.t0) / f.dur; const [sx, sy] = this.toScreen(f.x, f.y); x.strokeStyle = `rgba(190,220,255,${1 - t})`; x.lineWidth = 4 * (1 - t) + 1; x.beginPath(); x.ellipse(sx, sy, f.r * px * (0.4 + t * 0.6), f.r * px * 0.55 * (0.4 + t * 0.6), 0, 0, 7); x.stroke(); }
    if (this.ring) { const [sx, sy] = this.toScreen(p.x, p.y); x.save(); x.setLineDash([8, 7]); x.lineWidth = 2.5;
      x.strokeStyle = 'rgba(255,215,106,0.85)'; x.beginPath(); x.ellipse(sx, sy, this.ring.max * px, this.ring.max * px * 0.62, 0, 0, 7); x.stroke();
      x.strokeStyle = 'rgba(255,120,100,0.6)'; x.beginPath(); x.ellipse(sx, sy, this.ring.min * px, this.ring.min * px * 0.62, 0, 0, 7); x.stroke(); x.restore(); }
    // everything that stands up, sorted by depth
    const list = [];
    const tx0 = Math.max(0, Math.floor(wx0) - 2), tx1 = Math.min(z.W - 1, Math.ceil(wx1) + 2), ty0 = Math.max(0, Math.floor(wy0) - 1), ty1 = Math.min(z.H - 1, Math.ceil(wy1) + 5);
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) { const o = z.obs[ty * z.W + tx]; if (o === OB.TREE || o === OB.ROCK || (o === OB.MOUNTAIN && (tx + ty) % 2 === 0)) list.push({ y: ty + 1, scen: o, tx, ty }); }
    for (const pr of z.props) if (pr.x > wx0 - 6 && pr.x < wx1 + 6 && pr.y > wy0 - 2 && pr.y < wy1 + 8) list.push({ y: pr.y, prop: pr });
    for (const e of s.ents) if (e.x > wx0 - 3 && e.x < wx1 + 3 && e.y > wy0 - 1 && e.y < wy1 + 5) list.push({ y: e.y, e });
    list.push({ y: p.y, e: p });
    list.sort((a, b) => a.y - b.y);
    const tgt = p.target ? Sim.ent(p.target) : null;
    for (const it of list) {
      if (it.scen) this.drawScenery(it); else if (it.prop) this.drawSprite(this.img[it.prop.k], it.prop.x, it.prop.y, it.prop.h, 1, null);
      else this.drawEnt(it.e, now, it.e === tgt);
    }
    // floating combat text
    this.floats = this.floats.filter(f => now - f.t0 < 1200);
    for (const f of this.floats) { const t = (now - f.t0) / 1200; const [sx, sy] = this.toScreen(f.x + f.dx, f.y); x.globalAlpha = 1 - t * t; x.font = `800 ${f.big ? 22 : 16}px Inter, system-ui, sans-serif`; x.textAlign = 'center'; x.lineWidth = 4; x.strokeStyle = 'rgba(15,10,5,.85)'; x.fillStyle = f.color; const yy = sy - 2.2 * px - t * px * 1.3; x.strokeText(f.text, sx, yy); x.fillText(f.text, sx, yy); x.globalAlpha = 1; }
    const v = x.createRadialGradient(this.w / 2, this.h / 2, Math.min(this.w, this.h) * 0.4, this.w / 2, this.h / 2, Math.hypot(this.w, this.h) * 0.6); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.38)'); x.fillStyle = v; x.fillRect(0, 0, this.w, this.h);
  },
  drawScenery(it) {
    const z = Sim.s.zone, t = z.terr[it.ty * z.W + it.tx], h = (it.tx * 7 + it.ty * 13) % 4;
    if (it.scen === OB.TREE) { const L2 = ZONES[Sim.s.zoneId].look || {}; const set = L2.trees2d && !(t === 'dead' && L2.trees2dDead === false) ? L2.trees2d : t === 'dead' ? ['dead1', 'dead2', 'dead3'] : t === 'dirt' ? ['dirt1', 'dirt2', 'dirt3', 'grass2'] : ['grass1', 'grass2', 'grass3', 'grass4'];
      const p = Sim.s.player, front = p && it.ty + 1 > p.y && it.ty + 1 - p.y < 3.2 && Math.abs(it.tx + 0.5 - p.x) < 1.6; // a tree standing in front of the hero fades
      if (front) this.ctx.globalAlpha = 0.38; this.drawSprite(this.img[`decals/tree_${set[h % set.length]}.webp`], it.tx + 0.5 + ((h - 1.5) * 0.08), it.ty + 1, 2.6 + h * 0.15, 1, true); this.ctx.globalAlpha = 1; }
    else if (it.scen === OB.ROCK) this.drawSprite(this.img[`decals/rock${1 + h % 3}.webp`], it.tx + 0.5, it.ty + 0.95, 0.9, 1, true);
    else this.drawSprite(this.img[`decals/mtn_${it.ty < 10 ? 'snow' + (1 + h % 2) : 'grass' + (1 + h % 3)}.webp`], it.tx + 1, it.ty + 1.6, 3.4, 1, false);
  },
  drawSprite(im, wx, wy, hTiles, flip, shadow) {
    if (!im) return; const [sx, sy] = this.toScreen(wx, wy), h = hTiles * this.px, w = im.width / im.height * h, x = this.ctx;
    if (shadow) { x.fillStyle = 'rgba(0,0,0,0.22)'; x.beginPath(); x.ellipse(sx + w * 0.04, sy - h * 0.02, w * 0.3, h * 0.06, 0, 0, 7); x.fill(); }
    x.save(); x.translate(sx, sy); if (flip < 0) x.scale(-1, 1); x.drawImage(im, -w / 2, -h, w, h); x.restore();
  },
  drawEnt(e, now, targeted) {
    const x = this.ctx, px = this.px, p = Sim.s.player;
    let art, h; if (e.kind === 'player') { art = CLASSES[e.cls].sprite; h = 2.3; } else if (e.kind === 'npc') { art = NPCS[e.key].art; h = 2.3; } else if (e.kind === 'node') { art = e.art; h = 0.9; } else if (e.kind === 'ally') { art = ALLY_KIT[e.kit].art; h = 2.2; } else if (e.kind === 'portal') { art = e.exit ? 'decals/shrine.webp' : 'decals/mine_ore.webp'; h = 2.8; } else if (e.kind === 'waystone') { art = 'decals/shrine.webp'; h = 2.4; } else { art = MOBS[e.type].art; h = MOBS[e.type].h * (e.wb ? 1.7 : e.boss ? 1.3 : e.champ || e.rare ? 1.12 : 1); }
    if (e.kind === 'node' && e.ready > Sim.s.t) return;
    if (e.kind === 'node' && e.gather && !e.art) { const [gx, gy] = this.toScreen(e.x, e.y); x.font = `${Math.round(px * 0.8)}px system-ui, sans-serif`; x.textAlign = 'center'; x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(gx, gy, px * 0.35, px * 0.12, 0, 0, 7); x.fill(); x.fillText(e.icon, gx, gy - px * 0.05); const t = now / 300; x.fillStyle = `rgba(255,236,150,${0.5 + 0.4 * Math.sin(t)})`; x.beginPath(); x.arc(gx, gy - px * 0.9, 3, 0, 7); x.fill(); return; }
    const im = this.img[art]; let [sx, sy] = this.toScreen(e.x, e.y);
    // ring under the target and the player
    if (targeted || e === p) { x.strokeStyle = e === p ? 'rgba(255,215,106,0.9)' : e.kind === 'mob' ? 'rgba(255,90,74,0.95)' : 'rgba(120,220,120,0.9)'; x.lineWidth = 2.5; x.beginPath(); x.ellipse(sx, sy, px * 0.55, px * 0.18, 0, 0, 7); x.stroke(); }
    x.fillStyle = 'rgba(0,0,0,0.3)'; x.beginPath(); x.ellipse(sx, sy, px * 0.42, px * 0.13, 0, 0, 7); x.fill();
    if (!im) return;
    const dead = (e.kind === 'mob' && e.state === 'dead') || (e.kind === 'ally' && e.dead);
    // attack lunge and walk bob
    const L = this.lunges[e.id]; let lean = 0; if (L) { const t = (now - L) / 300; if (t >= 1) delete this.lunges[e.id]; else { const k = Math.sin(t * Math.PI); sx += e.facing * px * 0.25 * k; lean = e.facing * 0.18 * k; } }
    const bob = e.moving ? Math.abs(Math.sin(now / 110)) * px * 0.06 : 0;
    const hh = h * px, w = im.width / im.height * hh;
    x.save(); x.translate(sx, sy - bob);
    if (dead) { x.globalAlpha = 0.75; x.rotate(e.facing * 1.35); x.translate(0, hh * 0.05); x.filter = 'grayscale(0.7) brightness(0.7)'; }
    else if (lean) x.rotate(lean);
    if (e.facing < 0) x.scale(-1, 1);
    x.drawImage(im, -w / 2, -hh, w, hh); x.restore(); x.filter = 'none'; x.globalAlpha = 1;
    if (dead) { if (e.loot) { const t = now / 300; x.fillStyle = `rgba(255,226,120,${0.6 + 0.4 * Math.sin(t)})`; for (let k = 0; k < 3; k++) { const a = t + k * 2.1; x.beginPath(); x.arc(sx + Math.cos(a) * px * 0.4, sy - px * 0.4 + Math.sin(a * 1.3) * px * 0.2, 2.5, 0, 7); x.fill(); } } return; }
    // name, level and health
    if (e.kind === 'mob' && (targeted || e.state === 'chase' || e.hp < e.hpMax)) {
      const bw = px * 1.1, by = sy - hh - 10; x.fillStyle = 'rgba(0,0,0,.65)'; x.fillRect(sx - bw / 2 - 1, by - 1, bw + 2, 7); x.fillStyle = e.elite ? '#ff9a3a' : '#e0453a'; x.fillRect(sx - bw / 2, by, bw * e.hp / e.hpMax, 5);
      if (targeted || e.elite) { x.font = '700 11px Inter, sans-serif'; x.textAlign = 'center'; x.fillStyle = this.conColor(e.level - p.level); x.strokeStyle = 'rgba(0,0,0,.7)'; x.lineWidth = 3; const n = `${e.champ ? 'Champion ' : e.rare ? '★ ' : ''}${Sim.mobName(e)}${e.wb ? ' (World Boss)' : e.boss ? ' (Boss)' : e.rare ? ' (Rare)' : e.elite && !e.champ ? ' (Elite)' : ''}`; if (e.champ) x.fillStyle = '#ffcf5a'; if (e.rare && !targeted) x.fillStyle = '#d58cff'; x.strokeText(n, sx, by - 4); x.fillText(n, sx, by - 4); }
    }
    if (e.kind === 'npc') {
      x.font = '700 11px Inter, sans-serif'; x.textAlign = 'center'; x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,.7)'; x.fillStyle = '#9cff9c'; x.strokeText(NPCS[e.key].name, sx, sy - hh - 4); x.fillText(NPCS[e.key].name, sx, sy - hh - 4);
      const mk = UI.npcMark(e.key); if (mk) { x.font = '900 28px Inter, sans-serif'; x.lineWidth = 4; x.strokeStyle = '#3a2a00'; x.fillStyle = mk === '?' ? '#ffd23a' : mk === '!' ? '#ffd23a' : '#bbb'; if (mk === '📖') x.font = '24px Inter, sans-serif'; const yy = sy - hh - 18 + Math.sin(now / 300) * 3; x.strokeText(mk === '…' ? '?' : mk, sx, yy); x.fillText(mk === '…' ? '?' : mk, sx, yy); }
    }
    if (e.kind === 'ally' || e.kind === 'portal') { x.font = '700 11px Inter, sans-serif'; x.textAlign = 'center'; x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,.7)'; x.fillStyle = e.kind === 'ally' ? '#9fd0ff' : '#e2ccff';
      const n = e.kind === 'ally' ? e.name : e.exit ? 'Exit' : `${ZONES[e.dest].name} (${ZONES[e.dest].levels})`; x.strokeText(n, sx, sy - hh - 4); x.fillText(n, sx, sy - hh - 4);
      if (e.kind === 'ally') { const bw = px * 0.9, by = sy - hh - 18; x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(sx - bw / 2, by, bw, 5); x.fillStyle = '#5fd35a'; x.fillRect(sx - bw / 2, by, bw * e.hp / e.hpMax, 5); } }
    if (e.kind === 'waystone') { const ok = (p.waystones || {})[e.key]; x.fillStyle = ok ? 'rgba(110,210,255,.9)' : 'rgba(170,180,190,.8)'; x.beginPath(); x.arc(sx, sy - hh - 4 + Math.sin(now / 400) * 3, 5, 0, 7); x.fill(); x.font = '700 11px Inter, sans-serif'; x.textAlign = 'center'; x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,.7)'; x.fillStyle = '#bfefff'; const n = ok ? `Waystone: ${WAYSTONES[e.key].name}` : 'Waystone'; x.strokeText(n, sx, sy - hh - 14); x.fillText(n, sx, sy - hh - 14); }
    if (e.kind === 'node') { const t = now / 300; x.fillStyle = `rgba(255,236,150,${0.5 + 0.4 * Math.sin(t)})`; x.beginPath(); x.arc(sx, sy - hh - 6, 3, 0, 7); x.fill(); }
  },
  conColor(diff) { return diff >= 5 ? '#ff3b3b' : diff >= 3 ? '#ff8c2a' : diff >= -2 ? '#ffe14a' : diff >= -5 ? '#42d442' : '#a0a0a0'; },
  // what is under a screen point (tap to target or talk)
  pick(sx, sy) {
    const s = Sim.s; let best = null, bd = 1e9;
    for (const e of s.ents) { if (e.kind === 'node' && e.ready > s.t) continue; const [ex, ey] = this.toScreen(e.x, e.y); const h = (e.kind === 'mob' ? MOBS[e.type].h : e.kind === 'node' ? 0.9 : e.kind === 'portal' ? 2.8 : e.kind === 'waystone' ? 2.4 : 2.3) * this.px;
      if (sx > ex - this.px * 0.7 && sx < ex + this.px * 0.7 && sy > ey - h && sy < ey + this.px * 0.3) { const dd = Math.hypot(sx - ex, sy - (ey - h / 2)); if (dd < bd) { bd = dd; best = e; } } }
    return best;
  },
  onEvent(ev, now) {
    if (ev.t === 'float') this.floats.push({ x: ev.x, y: ev.y, dx: (Math.random() - 0.5) * 0.6, text: ev.text, color: ev.color, big: ev.big, t0: now });
    if (ev.t === 'swing') this.lunges[ev.who] = now;
    if (ev.t === 'aoe') this.fx.push({ k: 'aoe', x: ev.x, y: ev.y, r: ev.r, t0: now, dur: 500 });
  },
};
