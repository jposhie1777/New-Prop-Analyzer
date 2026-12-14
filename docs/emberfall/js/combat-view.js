'use strict';
// ===== Battle screen: rendering, animation, touch controls =====
const SIDE_COLORS = c => c;

const BattleView = {
  el: null, cv: null, ctx: null, b: null, auto: false, fast: false, pending: null, preview: null, fxs: [], running: false,
  async run(b, opts = {}) {
    Sound.music('battle'); Tips.show('battle');
    this.b = b; this.siege = !!opts.siege; this.amb = null; this.auto = false; this.fast = false; this.pending = null; this.preview = null; this.fxs = [];
    this.colors = b.sides.map(s => s.owner >= 0 ? PLAYER_COLORS[s.owner] : '#8a6d4a');
    this.title = opts.title || 'Battle';
    this.el = document.getElementById('battle'); this.el.hidden = false;
    this.el.innerHTML = `<div class="b-top"><div class="b-hero" id="bh0"></div><div class="b-mid"><b id="btitle"></b><small id="bround"></small><span class="b-vs">vs</span></div><div class="b-hero right" id="bh1"></div></div>
      <div class="b-field"><canvas id="bcv"></canvas></div>
      <div class="b-info" id="binfo">&nbsp;</div>
      <div class="b-queue" id="bqueue" aria-label="Turn order"></div>
      <div class="b-actions">
        <button class="btn" data-b="hero">${Royal.icon(10)} Hero</button><button class="btn" data-b="wait">${Royal.icon(7)} Wait</button><button class="btn" data-b="defend">${Royal.icon(11)} Defend</button>
        <button class="btn" data-b="auto">${Royal.icon(14)} Auto</button><button class="btn danger" data-b="retreat">${Royal.icon(15)} Flee</button></div>`;
    this.cv = this.el.querySelector('#bcv'); this.ctx = this.cv.getContext('2d');
    this.el.querySelector('#btitle').textContent = this.title;
    for (const st of b.stacks) { st.vx = st.x; st.vy = st.y; st.shown = st.count; st.dying = 0; }
    this.layout(); this._onResize = () => this.layout(); window.addEventListener('resize', this._onResize);
    if (window.ResizeObserver) { this._ro = new ResizeObserver(() => this.layout()); this._ro.observe(this.el.querySelector('.b-field')); }
    this.el.querySelectorAll('[data-b]').forEach(btn => btn.onclick = () => this.button(btn.dataset.b));
    this.cv.addEventListener('pointerup', this._tap = e => { const r = this.cv.getBoundingClientRect(); this.tap(e.clientX - r.left, e.clientY - r.top); });
    this.running = true; const loop = () => { if (!this.running) return; try { this.draw(); } catch (e) { Diag.report('battle', e); } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
    this.updateHud();
    const res = await runBattle(b, this);
    await U.sleep(this.fast ? 200 : 600);
    this.running = false; window.removeEventListener('resize', this._onResize); if (this._ro) { this._ro.disconnect(); this._ro = null; }
    this.el.hidden = true; this.el.innerHTML = '';
    return res;
  },
  layout() {
    const wrap = this.el.querySelector('.b-field'); const r = wrap.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1); this.dpr = dpr;
    this.portrait = false; // always horizontal: your army on the left, the enemy on the right
    if (r.width < 2 || r.height < 2) return;
    const dc = this.portrait ? BROWS : BCOLS, dr = this.portrait ? BCOLS : BROWS;
    // columns fill the width; rows may grow taller (up to 1.8x) to use the screen on tall phones
    this.cw = Math.floor(Math.min(r.width / (dc + 0.8), r.height / dr * 1.4));
    this.ch = Math.floor(Math.min(r.height / (dr + 1.5), this.cw * 1.8)); // headroom above the top row for tall figures
    this.cell = Math.round(Math.min(this.cw * 1.3, this.ch));
    this.gw = this.cw * dc; this.gh = this.ch * dr;
    this.cv.style.width = r.width + 'px'; this.cv.style.height = r.height + 'px';
    this.cv.width = r.width * dpr; this.cv.height = r.height * dpr; this.w = r.width; this.h = r.height;
    this.ox = (r.width - this.gw) / 2; this.oy = Math.max(0, (r.height - this.gh) * 0.85);
    this.bg = this.paintBg();
  },
  toScreen(x, y) {
    const dx = this.portrait ? y : x, dy = this.portrait ? BCOLS - 1 - x : y;
    return [this.ox + (dx + 0.5) * this.cw, this.oy + (dy + 0.5) * this.ch];
  },
  toCell(px, py) {
    const dx = Math.floor((px - this.ox) / this.cw), dy = Math.floor((py - this.oy) / this.ch);
    const x = this.portrait ? BCOLS - 1 - dy : dx, y = this.portrait ? dx : dy;
    if (x < 0 || y < 0 || x >= BCOLS || y >= BROWS) return null; return [x, y];
  },
  paintBg() {
    const c = document.createElement('canvas'); c.width = this.w * this.dpr; c.height = this.h * this.dpr;
    const x = c.getContext('2d'); x.scale(this.dpr, this.dpr);
    const base = TERRAIN[this.b.terrain].base; const rng = U.seeded(42);
    x.fillStyle = shade(base, 0.55); x.fillRect(0, 0, this.w, this.h);
    const pat = Art.ok ? Art.pattern(x, this.b.terrain, Math.max(0.5, this.cell / 90)) : null;
    if (pat) {
      x.fillStyle = pat; x.fillRect(0, 0, this.w, this.h);
      x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(0, 0, this.w, this.h);
      x.fillStyle = pat; x.fillRect(this.ox - 6, this.oy - 6, this.gw + 12, this.gh + 12);
      const embs = { grass: ['emb_grass1', 'emb_grass2', 'emb_grass3'], dirt: ['emb_dirt1', 'emb_dirt2'], snow: ['emb_snow1', 'emb_snow2'], dead: ['emb_dead1', 'emb_dead2'], waste: ['emb_waste1', 'emb_waste2'], sand: ['emb_waste1', 'emb_waste2'] }[this.b.terrain] || ['emb_grass1'];
      for (let k = 0; k < 26; k++) drawImg(x, Art.get('d:' + embs[k % embs.length]), this.ox + rng() * this.gw, this.oy + rng() * this.gh, this.cell * 0.9, this.cell * 0.7);
    } else {
      x.fillStyle = shade(base, 0.95); x.fillRect(this.ox - 6, this.oy - 6, this.gw + 12, this.gh + 12);
      for (let k = 0; k < 900; k++) { x.fillStyle = shade(base, 0.75 + rng() * 0.5); const px = this.ox + rng() * this.gw, py = this.oy + rng() * this.gh; x.fillRect(px, py, 2 + rng() * 3, 2 + rng() * 3); }
      for (let k = 0; k < 120; k++) { x.strokeStyle = shade(base, rng() < 0.5 ? 0.7 : 1.3); x.lineWidth = 1.4; const px = this.ox + rng() * this.gw, py = this.oy + rng() * this.gh; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (rng() - 0.5) * 4, py - 4 - rng() * 5); x.stroke(); }
    }
    this.paintHorizon(x, rng);
    // ground falls into shade towards the edges of the field
    { const g = x.createRadialGradient(this.ox + this.gw / 2, this.oy + this.gh * 0.45, this.gh * 0.2, this.ox + this.gw / 2, this.oy + this.gh * 0.45, Math.max(this.gw, this.gh) * 0.75);
      g.addColorStop(0, 'rgba(255,240,200,0.10)'); g.addColorStop(1, 'rgba(0,0,0,0.28)'); x.fillStyle = g; x.fillRect(this.ox - 8, this.oy - 8, this.gw + 16, this.gh + 16); }
    // patches of sun and shade across the ground
    { const R = 6, mw = Math.ceil(this.w / R), mh = Math.ceil(this.h / R), nz = U.noise(rng, mw, mh, 9), nz2 = U.noise(rng, mw, mh, 4);
      const pc = document.createElement('canvas'); pc.width = mw; pc.height = mh; const px = pc.getContext('2d'); const img = px.createImageData(mw, mh);
      for (let yy = 0; yy < mh; yy++) for (let xx = 0; xx < mw; xx++) { const v = nz(xx, yy) * 0.75 + nz2(xx, yy) * 0.25, i = (yy * mw + xx) * 4;
        if (v > 0.5) { img.data[i] = 255; img.data[i + 1] = 236; img.data[i + 2] = 180; img.data[i + 3] = Math.min(255, (v - 0.5) * 150); } else { img.data[i] = 10; img.data[i + 1] = 12; img.data[i + 2] = 20; img.data[i + 3] = Math.min(255, (0.5 - v) * 210); } }
      px.putImageData(img, 0, 0); x.imageSmoothingEnabled = true; x.drawImage(pc, 0, 0, this.w, this.h); pc.width = pc.height = 0; }
    // only the faintest checkerboard keeps the cells readable
    for (let gy = 0; gy < BROWS; gy++) for (let gx = 0; gx < BCOLS; gx++) if ((gx + gy) % 2) { x.fillStyle = 'rgba(0,0,0,0.04)'; x.fillRect(this.ox + gx * this.cw, this.oy + gy * this.ch, this.cw, this.ch); }
    for (const [col, off] of []) {
      x.strokeStyle = col; x.lineWidth = 1;
      for (let gx = 0; gx <= BCOLS; gx++) { x.beginPath(); x.moveTo(this.ox + gx * this.cw + off, this.oy); x.lineTo(this.ox + gx * this.cw + off, this.oy + this.gh); x.stroke(); }
      for (let gy = 0; gy <= BROWS; gy++) { x.beginPath(); x.moveTo(this.ox, this.oy + gy * this.ch + off); x.lineTo(this.ox + this.gw, this.oy + gy * this.ch + off); x.stroke(); }
    }
    // scenery framing the field (outside the grid)
    if (Art.ok) {
      const td = TER_DECAL[this.b.terrain] || 'grass';
      const deco = k => Art.get('d:' + k);
      const place = (px, py, big) => { const r2 = rng(); const im = r2 < 0.55 ? deco(`tree_${td}${1 + Math.floor(rng() * 3)}`) : r2 < 0.8 ? deco(`rock${1 + Math.floor(rng() * 3)}`) : deco(`mtn_${td === 'dirt' ? 'grass' : td}${1 + Math.floor(rng() * 3)}`); drawImg(x, im, px, py, this.cw * (big ? 1.8 : 1.3), this.ch * (big ? 1.8 : 1.3)); };
      if (this.oy > this.ch * 0.4) for (let k = 0; k < BCOLS + 2; k++) place(this.ox + (k - 0.5 + rng() * 0.6) * this.cw, this.oy - this.ch * 0.05, rng() < 0.4);
      const below = this.h - (this.oy + this.gh); if (below > this.ch * 0.4) for (let k = 0; k < BCOLS + 2; k++) place(this.ox + (k - 0.5 + rng() * 0.6) * this.cw, this.oy + this.gh + Math.min(below, this.ch * 1.1), rng() < 0.4);
      if (this.siege) { // castle wall and towers behind the defenders
        const wx = this.ox + this.gw + this.cw * 0.05, ww = Math.max(10, this.w - wx);
        if (ww > 6) { const g = x.createLinearGradient(wx, 0, wx + ww, 0); g.addColorStop(0, '#8f877a'); g.addColorStop(1, '#5d564c'); x.fillStyle = g; x.fillRect(wx, this.oy - this.ch * 0.5, ww, this.gh + this.ch); x.fillStyle = 'rgba(0,0,0,0.25)'; for (let yy = this.oy - this.ch * 0.5; yy < this.oy + this.gh + this.ch * 0.5; yy += 12) x.fillRect(wx, yy, ww, 1.5); }
        drawImg(x, deco('fort'), this.ox + this.gw - this.cw * 0.1, this.oy + this.ch * 0.9, this.cw * 1.6, this.ch * 2.4);
        drawImg(x, deco('fort'), this.ox + this.gw - this.cw * 0.1, this.oy + this.gh + this.ch * 0.3, this.cw * 1.6, this.ch * 2.4);
      }
    }
    // colour grading per terrain
    x.fillStyle = { snow: 'rgba(150,180,235,0.12)', dead: 'rgba(95,70,130,0.16)', waste: 'rgba(235,140,60,0.10)', sand: 'rgba(255,200,120,0.09)', grass: 'rgba(255,230,150,0.06)', dirt: 'rgba(210,170,110,0.07)' }[this.b.terrain] || 'rgba(0,0,0,0)';
    x.fillRect(0, 0, this.w, this.h);
    // directional light from the upper left
    const lg = x.createLinearGradient(0, 0, this.w, this.h); lg.addColorStop(0, 'rgba(255,236,190,0.13)'); lg.addColorStop(0.55, 'rgba(255,236,190,0)'); lg.addColorStop(1, 'rgba(20,10,30,0.2)');
    x.fillStyle = lg; x.fillRect(0, 0, this.w, this.h);
    const vg = x.createRadialGradient(this.w / 2, this.h / 2, Math.min(this.w, this.h) * 0.3, this.w / 2, this.h / 2, Math.max(this.w, this.h) * 0.7);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.45)'); x.fillStyle = vg; x.fillRect(0, 0, this.w, this.h);
    for (const i of this.b.obstacles) {
      const [px, py] = this.toScreen(i % BCOLS, (i / BCOLS) | 0);
      const t = this.b.terrain;
      if (Art.ok) { const k = rng() < 0.5 ? `d:rock${1 + Math.floor(rng() * 3)}` : `d:tree_${TER_DECAL[t] || 'grass'}${1 + Math.floor(rng() * 3)}`; drawImg(x, Art.get(k), px, py + this.cell * 0.45, this.cell * 1.15, this.cell * 1.2); }
      else if (rng() < 0.5) drawRock(x, px, py + this.cell * 0.3, this.cell * 0.7, t, rng);
      else drawTree(x, px, py + this.cell * 0.35, this.cell * 0.55, t, rng);
    }
    return c;
  },
  // sky, distant ridges and haze behind the field, in the terrain's mood
  paintHorizon(x, rng) {
    const hz = this.oy - this.ch * 0.15; if (hz < 14) return;
    const P = { grass: ['#7fa7d0', '#d9e4d6', '#5d7a6a', '#46604f'], dirt: ['#8aa4c4', '#e2d6bc', '#6e6a5a', '#56523f'], snow: ['#9fb8d8', '#eef3f8', '#8a9cb4', '#6d7f99'],
      dead: ['#3e3550', '#8b7f93', '#3b3444', '#2b2533'], waste: ['#c98a54', '#f0c48a', '#8a5236', '#6b3d27'], sand: ['#d9a86a', '#f6dca8', '#b0844e', '#8c6538'] }[this.b.terrain] || ['#7fa7d0', '#d9e4d6', '#5d7a6a', '#46604f'];
    const sky = x.createLinearGradient(0, 0, 0, hz); sky.addColorStop(0, P[0]); sky.addColorStop(1, P[1]);
    x.fillStyle = sky; x.fillRect(0, 0, this.w, hz + 2);
    // a soft sun glow and a few clouds
    const sg = x.createRadialGradient(this.w * 0.18, hz * 0.35, 2, this.w * 0.18, hz * 0.35, hz * 1.4); sg.addColorStop(0, 'rgba(255,245,215,0.55)'); sg.addColorStop(1, 'rgba(255,245,215,0)');
    x.fillStyle = sg; x.fillRect(0, 0, this.w, hz);
    x.fillStyle = 'rgba(255,255,255,0.22)';
    for (let k = 0; k < 5; k++) { const cx = rng() * this.w, cy = hz * (0.15 + rng() * 0.4), r = hz * (0.25 + rng() * 0.3); for (let q = 0; q < 4; q++) { x.beginPath(); x.ellipse(cx + (q - 1.5) * r * 0.6, cy + (q % 2) * r * 0.1, r * 0.7, r * 0.28, 0, 0, 7); x.fill(); } }
    // two layers of ridges: far and hazy, then nearer and darker
    const ridge = (base, amp, col, seed) => {
      x.fillStyle = col; x.beginPath(); x.moveTo(0, hz + 2);
      for (let px = 0; px <= this.w + 8; px += 8) { const t = px / this.w; const y = base - amp * (0.55 + 0.45 * Math.sin(t * 7.3 + seed) * Math.sin(t * 3.1 + seed * 2) + 0.2 * Math.sin(t * 23 + seed * 5)); x.lineTo(px, y); }
      x.lineTo(this.w, hz + 2); x.closePath(); x.fill();
    };
    ridge(hz * 0.92, hz * 0.55, P[2] + 'b0', 1.3); ridge(hz * 1.0, hz * 0.35, P[3], 4.1);
    // haze where land meets sky
    const hg = x.createLinearGradient(0, hz * 0.6, 0, hz + 4); hg.addColorStop(0, 'rgba(255,255,255,0)'); hg.addColorStop(1, 'rgba(235,230,215,0.35)'); x.fillStyle = hg; x.fillRect(0, hz * 0.6, this.w, hz * 0.4 + 4);
  },
  // the movement area as one soft region with a clean outline around its edge
  drawReach(ctx, reach, pulse) {
    const set = new Set(reach instanceof Map ? reach.keys() : [...reach].map(r => Array.isArray(r) ? r[0] : r)); const cw = this.cw, ch = this.ch;
    ctx.fillStyle = `rgba(255,236,170,${0.17 * pulse})`;
    for (const i of set) { const [sx, sy] = this.toScreen(i % BCOLS, (i / BCOLS) | 0); ctx.fillRect(sx - cw / 2 + 1, sy - ch / 2 + 1, cw - 2, ch - 2); }
    ctx.strokeStyle = `rgba(255,242,200,${0.75 * pulse})`; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath();
    for (const i of set) {
      const gx = i % BCOLS, gy = (i / BCOLS) | 0; const [sx, sy] = this.toScreen(gx, gy); const l = sx - cw / 2 + 1, r = sx + cw / 2 - 1, t = sy - ch / 2 + 1, b = sy + ch / 2 - 1;
      const has = (x2, y2) => x2 >= 0 && y2 >= 0 && x2 < BCOLS && y2 < BROWS && set.has(y2 * BCOLS + x2);
      if (!has(gx, gy - 1)) { ctx.moveTo(l, t); ctx.lineTo(r, t); }
      if (!has(gx, gy + 1)) { ctx.moveTo(l, b); ctx.lineTo(r, b); }
      if (!has(gx - 1, gy)) { ctx.moveTo(l, t); ctx.lineTo(l, b); }
      if (!has(gx + 1, gy)) { ctx.moveTo(r, t); ctx.lineTo(r, b); }
    }
    ctx.stroke();
    // small corner marks inside the region keep cells readable without a heavy grid
    ctx.fillStyle = `rgba(255,245,210,${0.35 * pulse})`;
    for (const i of set) { const [sx, sy] = this.toScreen(i % BCOLS, (i / BCOLS) | 0); ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3); }
  },
  // ---------- drawing
  draw() {
    if (!this.bg) return;
    const ctx = this.ctx, d = this.dpr, now = performance.now(); ctx.imageSmoothingQuality = 'high';
    let shx = 0, shy = 0;
    if (this.shake) { const t = (now - this.shake.t0) / 350; if (t >= 1) this.shake = null; else { const m = this.shake.mag * (1 - t); shx = (Math.random() - 0.5) * m; shy = (Math.random() - 0.5) * m; } }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(this.bg, shx * d, shy * d); ctx.setTransform(d, 0, 0, d, shx * d, shy * d);
    const c = this.cell, p = this.pending;
    // highlights
    if (p && p.mode === 'unit' && p.reach) {
      const pulse = 0.85 + 0.15 * Math.sin(performance.now() / 400);
      this.drawReach(ctx, p.reach, pulse);
    }
    if (this.preview) {
      const pv = this.preview;
      if (pv.cell) { const [sx, sy] = this.toScreen(pv.cell[0], pv.cell[1]); ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2.5; ctx.strokeRect(sx - this.cw / 2 + 3, sy - this.ch / 2 + 3, this.cw - 6, this.ch - 6); }
      if (pv.area) { const [sx, sy] = this.toScreen(pv.area[0], pv.area[1]); ctx.fillStyle = 'rgba(120,190,255,0.22)'; ctx.fillRect(sx - this.cw * 1.5, sy - this.ch * 1.5, this.cw * 3, this.ch * 3); }
    }
    // stacks
    for (const st of this.b.stacks) if (!st.alive && st.dying) this.drawStack(ctx, st, now);
    // a stack killed by the rules stays on screen until its death animation plays
    const list = this.b.stacks.filter(s => s.alive || !s.dying);
    const tgt = this.preview && this.preview.target;
    const pri = s2 => (s2 === this.cur ? 2 : 0) + (s2.id === tgt ? 1 : 0) + (s2.lunge ? 3 : 0);
    list.sort((a, b2) => a.vy - b2.vy);
    for (const st of list) this.drawGround(ctx, st, now);   // shadows, rings, target markers
    this.drawAttackCells(ctx);
    // figures back to front; the acting unit, the target and anyone mid-attack come last
    const order = list.slice().sort((a, b2) => (pri(a) > 0) - (pri(b2) > 0) || pri(a) - pri(b2) || a.vy - b2.vy);
    for (const st of order) this.drawStack(ctx, st, now);
    // x-ray: a figure mostly hidden behind ones drawn after it is redrawn faintly on top
    if (Art.ok) order.forEach((st, i) => {
      const r = st._rect; if (!r) return; let cover = 0;
      for (let j = i + 1; j < order.length; j++) { const q = order[j]._rect; if (!q) continue;
        const ix = Math.max(0, Math.min(r[0] + r[2], q[0] + q[2]) - Math.max(r[0], q[0])), iy = Math.max(0, Math.min(r[1] + r[3], q[1] + q[3]) - Math.max(r[1], q[1])); cover = Math.max(cover, ix * iy / (r[2] * r[3])); }
      if (cover > 0.2) { ctx.globalAlpha = 0.6; this.drawStack(ctx, st, now, true); ctx.globalAlpha = 1; }
    });
    for (const st of list) this.drawOverlay(ctx, st, now);  // counts and status always on top
    this.drawAmbient(ctx, now);
    // fx
    this.fxs = this.fxs.filter(f => now - f.t0 < f.dur);
    for (const f of this.fxs) {
      if (now < f.t0) continue;
      const t = (now - f.t0) / f.dur;
      if (f.kind === 'float') {
        ctx.globalAlpha = 1 - t * t; ctx.font = `800 ${Math.max(15, c * (f.big ? 0.46 : 0.34))}px "Alegreya Sans",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 3.5; ctx.strokeStyle = '#140d07'; ctx.fillStyle = f.color; const yy = Math.max(16, f.y - t * c * 0.7);
        const hw = ctx.measureText(f.text).width / 2 + 4; const fx = U.clamp(f.x, hw, this.w - hw);
        ctx.strokeText(f.text, fx, yy); ctx.fillText(f.text, fx, yy); ctx.globalAlpha = 1;
      } else if (f.kind === 'proj') {
        const pos = tt => [U.lerp(f.x0, f.x1, tt), U.lerp(f.y0, f.y1, tt) - Math.sin(tt * Math.PI) * c * (f.arc || 0.5)];
        const [x, y] = pos(t), [px, py] = pos(Math.max(0, t - 0.06));
        if (f.arrow) {
          const ang = Math.atan2(y - py, x - px), L = c * 0.55;
          ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
          ctx.strokeStyle = '#5a3d1e'; ctx.lineWidth = Math.max(1.5, c * 0.04); ctx.beginPath(); ctx.moveTo(-L, 0); ctx.lineTo(0, 0); ctx.stroke();
          ctx.fillStyle = '#d9d9d9'; ctx.beginPath(); ctx.moveTo(c * 0.1, 0); ctx.lineTo(-c * 0.03, -c * 0.05); ctx.lineTo(-c * 0.03, c * 0.05); ctx.fill();
          ctx.strokeStyle = '#e8e2d0'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-L, 0); ctx.lineTo(-L - c * 0.08, -c * 0.06); ctx.moveTo(-L, 0); ctx.lineTo(-L - c * 0.08, c * 0.06); ctx.stroke();
          ctx.restore();
        } else {
          for (let k = 5; k >= 0; k--) { const [tx2, ty2] = pos(Math.max(0, t - k * 0.035)); ctx.globalAlpha = (1 - k / 6) * 0.7; ctx.fillStyle = f.color; ctx.beginPath(); ctx.arc(tx2, ty2, c * (0.05 + (6 - k) * 0.012), 0, 7); ctx.fill(); }
          ctx.globalAlpha = 1; const g = ctx.createRadialGradient(x, y, 0, x, y, c * 0.22); g.addColorStop(0, '#fff'); g.addColorStop(0.35, f.color); g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, c * 0.22, 0, 7); ctx.fill();
        }
      } else if (f.kind === 'spark') {
        ctx.globalAlpha = 1 - t; ctx.strokeStyle = f.color; ctx.lineWidth = Math.max(1.5, c * 0.04) * (1 - t * 0.5);
        for (let k = 0; k < f.n; k++) { const a = f.a0 + k * Math.PI * 2 / f.n; const r1 = c * (0.08 + t * 0.35), r2 = r1 + c * 0.16 * (1 - t); ctx.beginPath(); ctx.moveTo(f.x + Math.cos(a) * r1, f.y + Math.sin(a) * r1); ctx.lineTo(f.x + Math.cos(a) * r2, f.y + Math.sin(a) * r2); ctx.stroke(); }
        ctx.globalAlpha = 1;
      } else if (f.kind === 'drop') {
        const el = (now - f.t0) / 1000; const x = f.x + f.vx * el, y = f.y + f.vy * el + 900 * el * el;
        ctx.globalAlpha = 1 - t; ctx.fillStyle = f.color; ctx.beginPath(); ctx.arc(x, y, f.r, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      } else if (f.kind === 'puff') {
        ctx.globalAlpha = (1 - t) * 0.55; ctx.fillStyle = f.color; ctx.beginPath(); ctx.arc(f.x + f.vx * t, f.y + f.vy * t, c * (0.08 + t * 0.3), 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      } else if (f.kind === 'flash') {
        ctx.globalAlpha = (1 - t) * 0.22; ctx.fillStyle = f.color; ctx.fillRect(0, 0, this.w, this.h); ctx.globalAlpha = 1;
      } else if (f.kind === 'bolt') {
        ctx.globalAlpha = 1 - t; ctx.strokeStyle = '#eaf6ff'; ctx.lineWidth = 3; ctx.shadowColor = '#7fc4ff'; ctx.shadowBlur = 14;
        ctx.beginPath(); ctx.moveTo(f.pts[0][0], f.pts[0][1]); for (const q of f.pts) ctx.lineTo(q[0], q[1]); ctx.stroke(); ctx.shadowBlur = 0; ctx.globalAlpha = 1;
      } else if (f.kind === 'mote') {
        const y = f.y - t * c * f.rise; ctx.globalAlpha = Math.sin(t * Math.PI) * 0.9; const g = ctx.createRadialGradient(f.x, y, 0, f.x, y, c * 0.09);
        g.addColorStop(0, '#fff'); g.addColorStop(0.4, f.color); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x + Math.sin(t * 5 + f.ph) * c * 0.06, y, c * 0.09, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      } else if (f.kind === 'soul') {
        const x = f.x + Math.sin(t * 6 + f.ph) * c * 0.08, y = f.y - t * c * 1.3;
        ctx.globalAlpha = (1 - t) * 0.85; const g = ctx.createRadialGradient(x, y, 0, x, y, c * 0.12); g.addColorStop(0, '#ffffff'); g.addColorStop(1, 'rgba(200,220,255,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, c * 0.12, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      } else if (f.kind === 'ring') {
        ctx.globalAlpha = 1 - t; ctx.strokeStyle = f.color; ctx.lineWidth = c * 0.12 * (1 - t) + 1; ctx.beginPath(); ctx.arc(f.x, f.y, c * (0.2 + t * (f.r || 0.8)), 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
      } else if (f.kind === 'glyph') {
        ctx.globalAlpha = 1 - t; drawEmoji(ctx, f.e, f.x, f.y - t * c * 0.4, c * (0.5 + t * 0.3)); ctx.globalAlpha = 1;
      }
    }
  },
  drawStack(ctx, st, now, ghost) {
    const c = this.cell; let [sx, sy] = this.toScreen(st.vx, st.vy);
    const [bx0, by0] = [sx, sy];
    if (st.lunge) {
      const t = (now - st.lunge.t0) / st.lunge.dur;
      if (t >= 1) st.lunge = null;
      else { // wind-up, strike, hold, recover
        const k = t < 0.2 ? -0.1 * (t / 0.2) : t < 0.45 ? -0.1 + 0.42 * U.ease((t - 0.2) / 0.25) : t < 0.65 ? 0.32 : 0.32 * (1 - U.ease((t - 0.65) / 0.35));
        sx += (st.lunge.tx - bx0) * k; sy += (st.lunge.ty - by0) * k;
      }
    }
    if (st.kb) {
      const t = (now - st.kb.t0) / 320;
      if (t >= 1) st.kb = null; else { const k = Math.sin(Math.min(1, t * 1.6) * Math.PI) * (1 - t) * this.cw * 0.18; sx += st.kb.dx * k + Math.sin(t * 40) * this.cw * 0.03 * (1 - t); sy += st.kb.dy * k; }
    }
    let alpha = 1;
    const col = this.colors[st.side]; const r = c * 0.42;
    const active = this.cur === st && st.alive;
    const tc = st.side === 1 && this.b.sides[1].owner < 0 ? NEUTRAL_TC : col;
    const spr = Art.ok ? Art.tinted('u:' + st.u, tc) : null;
    if (spr) {
      const fy = sy + Math.min(this.ch * 0.4, c * 0.45);
      const tier = UNITS[st.u].tier; const hh = c * (1.5 + tier * 0.16);
      const mw = Math.min(this.cw * 1.75, Math.max(this.cw * 1.45, c * (1.3 + tier * 0.12)));
      const flip = st.side === 1;
      let frame = 0, rot = 0, sink = 0;
      if (st.act) {
        const t = (now - st.act.t0) / st.act.dur; const fr = unitFrames(st.u, st.act.kind);
        if (t >= 1) st.act = null;
        else if (fr.length) frame = fr[Math.min(fr.length - 1, Math.floor(U.clamp(t, 0, 0.999) * fr.length))];
      }
      if (!st.alive && st.dying) {
        const t = U.clamp((now - st.dying) / 750, 0, 1); const fr = unitFrames(st.u, 'die');
        if (fr.length) frame = fr[Math.min(fr.length - 1, Math.floor(t * fr.length))];
        else { frame = 0; rot = (flip ? 1 : -1) * Math.PI / 2 * U.ease(t); sink = t * c * 0.12; }
        const f2 = U.clamp((now - st.dying - 750) / 900, 0, 1); alpha = 1 - f2 * 0.45;
        ctx.globalAlpha = alpha; if (f2 > 0) ctx.filter = `grayscale(${(f2 * 0.8).toFixed(2)}) brightness(${(1 - f2 * 0.35).toFixed(2)})`;
        drawUnit(ctx, st.u, tc, frame, sx, fy + sink, mw, hh, flip, rot);
        ctx.filter = 'none'; ctx.globalAlpha = 1; return;
      }
      { const m = unitMeta(st.u); let w = mw, h = hh; if (m) { const bw = m.bb[2] - m.bb[0], bh = m.bb[3] - m.bb[1], k = Math.min(mw / bw, hh / bh); w = bw * k; h = bh * k; }
        st._rect = [sx - w * 0.42, fy - h, w * 0.84, h]; st._head = fy - h; }
      const breathe = st.act ? 0 : Math.sin(now / 420 + st.id * 1.7) * c * 0.012;
      // painted stills have no animation frames: lean into a strike, rock back when shooting
      let pose = 0;
      if (st.act && !unitMeta(st.u)) {
        const t = U.clamp((now - st.act.t0) / st.act.dur, 0, 1), dir = flip ? -1 : 1, k = Math.sin(Math.PI * t);
        pose = st.act.kind === 'melee' ? dir * 0.2 * k : st.act.kind === 'ranged' ? -dir * 0.09 * k : dir * -0.06 * k;
      } else if (!unitMeta(st.u)) pose = Math.sin(now / 900 + st.id) * 0.012;
      if (!ghost) {
        const gy = fy + c * 0.04, rw = mw * 0.34, rh = c * 0.1;
        const sh = ctx.createRadialGradient(sx + c * 0.06, gy, 1, sx + c * 0.06, gy, rw * 1.25); sh.addColorStop(0, 'rgba(0,0,0,0.45)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.save(); ctx.translate(0, gy); ctx.scale(1, rh / rw); ctx.translate(0, -gy); ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(sx + c * 0.06, gy, rw * 1.25, 0, 7); ctx.fill(); ctx.restore();
        const pulse = active ? 0.65 + 0.35 * Math.sin(now / 260) : 0.45;
        ctx.globalAlpha = pulse; ctx.strokeStyle = col; ctx.lineWidth = active ? 2.5 : 1.6; ctx.beginPath(); ctx.ellipse(sx, gy, rw, rh, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
      }
      drawUnit(ctx, st.u, tc, frame, sx, fy + c * 0.04 + breathe, mw, hh, flip, pose);
      if (ghost) return;
      if (st.flash) {
        const t = (now - st.flash) / 260;
        if (t >= 1) st.flash = 0; else { ctx.globalAlpha = 0.75 * (1 - t); drawUnit(ctx, st.u, tc, frame, sx, fy + c * 0.04, mw, hh, flip, pose, Art.silhouette(st.u, tc)); ctx.globalAlpha = 1; }
      }
      sx = bx0; sy = by0;
    } else {
    if (!st.alive) { if (now - st.dying > 500) return; ctx.globalAlpha = Math.max(0, 1 - (now - st.dying) / 500); }
    drawShadow(ctx, sx, sy + r * 0.85, r * 0.85, r * 0.25);
    const g = ctx.createRadialGradient(sx - r * 0.3, sy - r * 0.35, r * 0.1, sx, sy, r);
    g.addColorStop(0, 'rgba(255,248,228,1)'); g.addColorStop(1, shade(hexRgb(col), 0.55));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, r, 0, 7); ctx.fill();
    ctx.lineWidth = active ? c * 0.09 : c * 0.055; ctx.strokeStyle = active ? '#ffd76a' : col; ctx.stroke();
    if (active) { ctx.strokeStyle = `rgba(255,215,106,${0.35 + 0.3 * Math.sin(now / 180)})`; ctx.lineWidth = c * 0.04; ctx.beginPath(); ctx.arc(sx, sy, r + c * 0.07, 0, 7); ctx.stroke(); }
    if (st.flash && now - st.flash < 250) { ctx.fillStyle = 'rgba(255,60,40,0.35)'; ctx.beginPath(); ctx.arc(sx, sy, r, 0, 7); ctx.fill(); }
    ctx.save(); ctx.translate(sx, sy - r * 0.05); if (st.side === 0 && !this.portrait) ctx.scale(-1, 1);
    drawEmoji(ctx, UNITS[st.u].icon, 0, 0, r * 1.1); ctx.restore();
    }
    ctx.globalAlpha = 1;
  },
  groundY(st) { const [, sy] = this.toScreen(st.vx, st.vy); return sy + Math.min(this.ch * 0.4, this.cell * 0.45); },
  drawGround(ctx, st, now) {
    if (!Art.ok) return;
    const c = this.cell; const [sx] = this.toScreen(st.vx, st.vy); const gy = this.groundY(st);
    const col = this.colors[st.side]; const active = this.cur === st;
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(sx, gy, this.cw * 0.42, c * 0.13, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = active ? '#ffd76a' : col; ctx.lineWidth = active ? 3 : 2; ctx.beginPath(); ctx.ellipse(sx, gy, this.cw * 0.44, c * 0.14, 0, 0, 7); ctx.stroke();
    if (active) { ctx.strokeStyle = `rgba(255,215,106,${0.35 + 0.3 * Math.sin(now / 180)})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(sx, gy, this.cw * 0.5, c * 0.18, 0, 0, 7); ctx.stroke(); }
    const p = this.pending;
    if (p && p.targets && p.targets.has(st.id)) {
      const sel = this.preview && this.preview.target === st.id;
      ctx.strokeStyle = sel ? '#ff5a4a' : 'rgba(255,90,74,0.75)'; ctx.lineWidth = sel ? 3.5 : 2; ctx.setLineDash(sel ? [] : [5, 4]);
      ctx.beginPath(); ctx.ellipse(sx, gy, this.cw * 0.5, c * 0.19, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    }
  },
  drawAttackCells(ctx) {
    const pv = this.preview; if (!pv || !pv.cands) return;
    for (const cd of pv.cands) {
      const [sx, sy] = this.toScreen(cd.fx, cd.fy); const chosen = cd.fx === pv.cell[0] && cd.fy === pv.cell[1];
      ctx.fillStyle = chosen ? 'rgba(255,215,106,0.28)' : 'rgba(255,90,74,0.12)'; ctx.fillRect(sx - this.cw / 2 + 2, sy - this.ch / 2 + 2, this.cw - 4, this.ch - 4);
      ctx.strokeStyle = chosen ? '#ffd76a' : 'rgba(255,120,100,0.8)'; ctx.lineWidth = chosen ? 2.5 : 1.5; ctx.strokeRect(sx - this.cw / 2 + 2, sy - this.ch / 2 + 2, this.cw - 4, this.ch - 4);
    }
  },
  drawOverlay(ctx, st, now) {
    const c = this.cell; const [sx, sy] = this.toScreen(st.vx, st.vy); const col = this.colors[st.side];
    const gy = Art.ok ? this.groundY(st) : sy + c * 0.3;
    // count badge sits on the unit's own ground ring, never covered by neighbours
    const txt = U.fmt(st.shown ?? st.count); ctx.font = `800 ${Math.max(11, c * 0.24)}px "Alegreya Sans",sans-serif`;
    const tw = ctx.measureText(txt).width + c * 0.16, th = Math.max(15, c * 0.28);
    const bx = U.clamp(sx + this.cw * 0.12, 2, this.w - tw - 2), by = gy - th * 0.35;
    ctx.fillStyle = 'rgba(20,14,8,0.92)'; roundRect(ctx, bx, by, tw, th, th * 0.35); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = '#fff3d6'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, bx + tw / 2, by + th / 2 + 1);
    const icons = []; if (st.defending) icons.push('🛡️'); for (const f of st.fx) icons.push({ atk: f.amt > 0 ? '💪' : '🥀', def: '🪨', spd: f.amt > 0 ? '💨' : '🐌', poison: '🧪', dmgMul: '🩸' }[f.stat] || '');
    [...new Set(icons.filter(Boolean))].slice(0, 3).forEach((e, k) => drawEmoji(ctx, e, sx - this.cw * 0.32 + k * c * 0.24, gy - c * 0.02, c * 0.22));
    if (this.cur === st && st._head !== undefined) { // bobbing marker above the active unit
      const y = Math.max(8, st._head - c * 0.12 + Math.sin(now / 200) * 3);
      ctx.fillStyle = '#ffd76a'; ctx.strokeStyle = '#2a1d0e'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(sx - c * 0.12, y - c * 0.12); ctx.lineTo(sx + c * 0.12, y - c * 0.12); ctx.lineTo(sx, y); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  },
  float(st, text, color, big) { const [x, y] = this.toScreen(st.vx, st.vy); this.fxs.push({ kind: 'float', x, y: y - this.cell * (big ? 0.9 : 0.5), text, color, big, t0: performance.now(), dur: big ? 1400 : 1100 }); },
  spellFx(sp, e, tx, ty) {
    const now = performance.now(), c = this.cell;
    const kind = sp.fire ? 'fire' : sp.id === 'sp_lightning' ? 'bolt' : sp.id === 'sp_frost' ? 'frost' : sp.t === 'heal' || sp.t === 'mass' ? (sp.undeadOnly ? 'dark' : 'heal') : sp.t === 'drain' || sp.t === 'debuff' ? 'dark' : sp.t === 'buff' || sp.t === 'massbuff' ? 'buff' : sp.holy ? 'holy' : 'arcane';
    const col = { fire: '#ff8a2a', bolt: '#9fd3ff', frost: '#bfe8ff', heal: '#8cff9a', dark: '#b07cff', buff: '#ffd76a', holy: '#fff3b0', arcane: '#9fd3ff' }[kind];
    this.fxs.push({ kind: 'flash', color: col, t0: now, dur: 320 });
    const targets = (sp.t === 'mass' || sp.t === 'massbuff') ? this.b.alive(e.side).map(s2 => this.toScreen(s2.vx, s2.vy)) : [[tx, ty]];
    for (const [x0, y0] of targets) {
      this.fxs.push({ kind: 'ring', x: x0, y: y0 - c * 0.2, color: col, r: e.cell ? 1.6 : 0.8, t0: now, dur: 600 });
      if (kind === 'fire' || kind === 'frost' || kind === 'holy' || kind === 'arcane') { this.fxs.push({ kind: 'spark', x: x0, y: y0 - c * 0.2, n: 14, a0: Math.random(), color: col, t0: now, dur: 420 }); for (let k = 0; k < 12; k++) this.fxs.push({ kind: 'drop', x: x0, y: y0 - c * 0.2, vx: (Math.random() - 0.5) * 380, vy: -150 - Math.random() * 260, r: c * 0.04, color: col, t0: now, dur: 650 }); }
      if (kind === 'heal' || kind === 'buff' || kind === 'dark') for (let k = 0; k < 9; k++) this.fxs.push({ kind: 'mote', x: x0 + (Math.random() - 0.5) * this.cw * 0.8, y: y0 + c * 0.2, rise: 0.8 + Math.random() * 0.8, ph: Math.random() * 6, color: col, t0: now + k * 40, dur: 900 });
    }
    if (kind === 'bolt') { const pts = []; let px = tx + (Math.random() - 0.5) * 40, py = 0; while (py < ty - 10) { pts.push([px, py]); py += 18 + Math.random() * 14; px += (Math.random() - 0.5) * 26; } pts.push([tx, ty - c * 0.2]); this.fxs.push({ kind: 'bolt', pts, t0: now, dur: 380 }); this.shake = { t0: now, mag: 6 }; }
    if (kind === 'fire' && e.cell) this.shake = { t0: now, mag: 8 };
    this.fxs.push({ kind: 'glyph', e: sp.icon, x: tx, y: ty - c * 0.5, t0: now, dur: 700 });
  },
  // gentle weather drifting across the field, chosen by terrain
  drawAmbient(ctx, now) {
    if (!this.amb) { this.amb = []; for (let k = 0; k < 26; k++) this.amb.push({ x: Math.random(), y: Math.random(), s: 0.5 + Math.random(), ph: Math.random() * 6 }); }
    const t = this.b.terrain, dt = now / 1000;
    const kind = { snow: 'snow', grass: 'pollen', dead: 'mist', waste: 'ember', dirt: 'ember', sand: 'dust' }[t] || 'pollen';
    for (const p of this.amb) {
      let x, y, r, col, a;
      if (kind === 'snow') { y = (p.y + dt * 0.05 * p.s) % 1; x = (p.x + Math.sin(dt * 0.6 + p.ph) * 0.02) % 1; r = 1.2 + p.s * 1.5; col = '255,255,255'; a = 0.75; }
      else if (kind === 'ember') { y = 1 - ((p.y + dt * 0.04 * p.s) % 1); x = (p.x + Math.sin(dt + p.ph) * 0.015) % 1; r = 1 + p.s; col = '255,150,60'; a = 0.6 * (0.5 + 0.5 * Math.sin(dt * 3 + p.ph)); }
      else if (kind === 'dust') { x = (p.x + dt * 0.03 * p.s) % 1; y = (p.y + Math.sin(dt * 0.5 + p.ph) * 0.02) % 1; r = 1 + p.s * 1.2; col = '235,205,150'; a = 0.45; }
      else if (kind === 'mist') { x = (p.x + dt * 0.006 * p.s) % 1; y = p.y; r = 30 + p.s * 30; col = '190,185,210'; a = 0.05; }
      else { x = (p.x + dt * 0.012 * p.s) % 1; y = (p.y + Math.sin(dt * 0.7 + p.ph) * 0.03 + 1) % 1; r = 1 + p.s; col = '240,235,150'; a = 0.5 * (0.5 + 0.5 * Math.sin(dt * 2 + p.ph)); }
      ctx.fillStyle = `rgba(${col},${a})`; ctx.beginPath(); ctx.arc(x * this.w, y * this.h, r, 0, 7); ctx.fill();
    }
  },
  burst(st, kind, n) {
    const [x, y0] = this.toScreen(st.vx, st.vy); const c = this.cell, now = performance.now(); const y = y0 - c * 0.15;
    const undead = has(st, 'undead') || st.u === 'treant';
    if (kind === 'hit') {
      this.fxs.push({ kind: 'spark', x, y, n: 9, a0: Math.random(), color: '#fff2b0', t0: now, dur: 260 });
      for (let k = 0; k < 7; k++) this.fxs.push({ kind: 'drop', x, y, vx: (Math.random() - 0.5) * 260, vy: -120 - Math.random() * 220, r: Math.max(1.5, c * (0.025 + Math.random() * 0.03)), color: undead ? (st.u === 'treant' ? '#7a5a2e' : '#d9d4c4') : '#a3161a', t0: now, dur: 600 });
    }
    if (kind === 'soul') for (let k = 0; k < n; k++) this.fxs.push({ kind: 'soul', x: x + (Math.random() - 0.5) * this.cw * 0.7, y: y - Math.random() * c * 0.2, ph: Math.random() * 6, t0: now + k * 70, dur: 1100 });
    if (kind === 'dust') for (let k = 0; k < 8; k++) this.fxs.push({ kind: 'puff', x, y: y0 + c * 0.3, vx: (Math.random() - 0.5) * c * 1.2, vy: -Math.random() * c * 0.4, color: '#b8a888', t0: now, dur: 700 });
  },
  wait(ms) { return U.sleep(this.fast ? ms * 0.35 : ms); },
  async play(events) {
    for (const e of events) {
      const st = e.id ? this.b.byId(e.id) : null;
      switch (e.t) {
        case 'move': {
          const per = this.fast ? 50 : (e.fly ? 300 : 130);
          for (let k = 1; k < e.path.length; k++) {
            const [fx, fy] = e.path[k - 1], [tx, ty] = e.path[k]; const t0 = performance.now(); const dur = e.fly ? per * 1.2 : per;
            await new Promise(res => { const step = () => { const t = Math.min(1, (performance.now() - t0) / dur); st.vx = U.lerp(fx, tx, U.ease(t)); st.vy = U.lerp(fy, ty, U.ease(t)); if (t < 1) requestAnimationFrame(step); else res(); }; step(); });
          }
          st.vx = st.x; st.vy = st.y; break;
        }
        case 'lunge': {
          const t = this.b.byId(e.target); const [tx, ty] = this.toScreen(t.vx, t.vy); const dur = this.fast ? 260 : 620; const now = performance.now();
          st.lunge = { tx, ty, t0: now, dur }; st.act = { kind: 'melee', t0: now, dur: dur * 0.8 }; this.lastAttacker = st;
          await U.sleep(dur * 0.42); break;
        }
        case 'shot': {
          const t = this.b.byId(e.target); const now = performance.now(); const wind = this.fast ? 140 : 380;
          const hasR = unitFrames(st.u, 'ranged').length || !unitMeta(st.u); st.act = { kind: hasR ? 'ranged' : 'melee', t0: now, dur: wind * 1.5 }; this.lastAttacker = st;
          await U.sleep(wind * 0.7); Sound.play('shoot');
          const [x0, y0] = this.toScreen(st.vx, st.vy), [x1, y1] = this.toScreen(t.vx, t.vy); const dur = this.fast ? 150 : 360;
          const magic = has(st, 'undead') || st.u === 'shaman' || st.u === 'spider';
          this.fxs.push({ kind: 'proj', x0: x0 + (st.side ? -1 : 1) * this.cw * 0.3, y0: y0 - this.cell * 0.35, x1, y1: y1 - this.cell * 0.25, t0: performance.now(), dur, arrow: !magic, color: st.u === 'lich' ? '#9dff7a' : st.u === 'shaman' ? '#ff9a3c' : st.u === 'spider' ? '#e8e8e8' : '#f2e2b0', arc: magic ? 0.15 : 0.55 });
          await U.sleep(dur); break;
        }
        case 'herostrike': { const t = this.b.byId(e.target); const [x1, y1] = this.toScreen(t.vx, t.vy); const x0 = e.side === 0 ? 0 : this.w, y0 = 0; const dur = this.fast ? 150 : 380; this.lastAttacker = null; this.fxs.push({ kind: 'proj', x0, y0, x1, y1: y1 - this.cell * 0.25, t0: performance.now(), dur, color: '#ffd76a', arc: 0.2 }); await U.sleep(dur); break; }
        case 'spell': {
          const sp = SPELLS[e.spell]; let tx, ty;
          if (e.cell) [tx, ty] = this.toScreen(e.cell[0], e.cell[1]); else if (e.target) { const t = this.b.byId(e.target); [tx, ty] = this.toScreen(t.vx, t.vy); } else { tx = this.w / 2; ty = this.h / 2; }
          this.log(`${this.b.heroOf(e.side).name} casts ${sp.name}.`);
          this.spellFx(sp, e, tx, ty); Sound.play('spell');
          await this.wait(450); this.updateHud(); break;
        }
        case 'hit': {
          const now = performance.now(); st.shown = e.count; st.flash = now; if (!e.poison) Sound.play(e.kills >= 3 || !st.alive ? 'bighit' : 'hit');
          const src = e.by ? this.b.byId(e.by) : this.lastAttacker;
          let dx = st.side === 0 ? -1 : 1, dy = 0;
          if (src && src !== st) { const [ax, ay] = this.toScreen(src.vx, src.vy), [tx, ty] = this.toScreen(st.vx, st.vy); const L = Math.hypot(tx - ax, ty - ay) || 1; dx = (tx - ax) / L; dy = (ty - ay) / L; }
          if (!e.poison) { st.kb = { dx, dy, t0: now }; if (st.alive) st.act = { kind: 'defend', t0: now, dur: 320 }; this.burst(st, 'hit'); }
          if (e.kills) { this.burst(st, 'soul', Math.min(6, e.kills)); if (e.kills >= 3 || !st.alive) this.shake = { t0: now, mag: Math.min(10, 3 + e.kills) }; }
          this.float(st, `-${U.fmt(e.dmg)}`, e.poison ? '#9be37a' : '#ff8a70');
          if (e.kills) this.float(st, `☠ ${e.kills} slain`, '#ffffff', true);
          if (e.lucky) this.float(st, 'Lucky strike!', '#ffe27a');
          this.log(`${plural(st.u)} take ${U.fmt(e.dmg)} damage${e.kills ? `, ${e.kills} perish` : ''}${e.poison ? ' from poison' : ''}.`);
          await this.wait(160); break;
        }
        case 'miss': Sound.play('miss'); this.float(st, 'Dodged!', '#cfe3ff'); this.log(`${plural(st.u)} evade the blow.`); await this.wait(160); break;
        case 'heal': Sound.play('heal'); st.shown = e.count; this.float(st, e.label || `+${U.fmt(e.amt)}${e.revived > 0 ? ` (+${e.revived})` : ''}`, '#8af59a'); await this.wait(120); break;
        case 'die': Sound.play('die'); st.dying = performance.now(); st.act = null; st.lunge = null; this.burst(st, 'dust'); this.log(`${plural(st.u)} are destroyed!`); await this.wait(650); break;
        case 'msg': if (st) this.float(st, e.text.split('!')[0] + (e.text.includes('!') ? '!' : ''), e.kind === 'bad' ? '#ff9b8a' : '#ffe9a8'); this.log(e.text); await this.wait(e.kind ? 450 : 60); break;
      }
    }
    this.updateHud();
  },
  log(t) { const i = this.el && this.el.querySelector('#binfo'); if (i && !this.pending) i.textContent = t; },
  updateHud() {
    if (!this.el || this.el.hidden) return;
    const b = this.b;
    b.sides.forEach((s, i) => {
      const el = this.el.querySelector('#bh' + i); if (!el) return;
      const h = s.hero;
      el.innerHTML = h ? `<span class="bh-pic" style="border-color:${this.colors[i]}">${himg(h)}</span><span class="bh-tx"><b>${h.name}</b><small>Lv ${h.level} · 🔷 ${h.mana}</small></span>`
        : `<span class="bh-pic" style="border-color:${this.colors[i]}">${s.iconUnit ? pimg(s.iconUnit) : (s.icon || '⚔️')}</span><span class="bh-tx"><b>${s.label}</b><small>${b.alive(i).length} stacks</small></span>`;
    });
    this.el.querySelector('#bround').textContent = `Round ${Math.max(1, b.round)}`;
    const q = this.el.querySelector('#bqueue');
    q.innerHTML = b.upcoming(12).map(s => s ? `<span class="q-tok${s === this.cur ? ' cur' : ''}" style="border-color:${this.colors[s.side]}">${pimg(s.u)}<i>${U.fmt(s.count)}</i></span>` : '<span class="q-sep">|</span>').join('');
    const human = this.pending && !this.auto;
    const s = this.pending ? b.sides[this.pending.st.side] : null;
    this.el.querySelectorAll('[data-b]').forEach(btn => {
      const k = btn.dataset.b;
      if (k === 'auto') { btn.disabled = false; btn.classList.toggle('on', this.auto); btn.innerHTML = this.auto ? Royal.icon(13)+' Fast' : Royal.icon(14)+' Auto'; return; }
      if (k === 'hero') { btn.disabled = !human || !b.canHeroAct(this.pending.st.side); return; }
      if (k === 'wait') { btn.disabled = !human || this.pending.st.waited; return; }
      if (k === 'retreat') { btn.disabled = !human || !s.canFlee; return; }
      btn.disabled = !human;
    });
  },
  askAction(st) {
    this.cur = st;
    return new Promise(resolve => {
      this.pending = { st, resolve, mode: 'unit', reach: this.b.reach(st) };
      this.pending.targets = this.targetsFor(st, this.pending.reach);
      this.preview = null;
      const u = UNITS[st.u];
      this.setInfo(`${u.icon} <b>${u.name}</b> × ${U.fmt(st.count)} — ${this.b.canShoot(st) ? `tap an enemy to shoot (${st.shots} shots left)` : 'tap a tile to move, or an enemy to attack'}.`);
      this.updateHud();
    });
  },
  targetsFor(st, reach) {
    const b = this.b, ids = new Set();
    for (const e of b.alive(1 - st.side)) {
      if (b.canShoot(st)) { ids.add(e.id); continue; }
      if (this.attackCells(st, e, reach).length) ids.add(e.id);
    }
    return ids;
  },
  attackCells(st, e, reach) {
    const out = [];
    for (const [dx, dy] of DIRS8) {
      const fx = e.x + dx, fy = e.y + dy; if (fx < 0 || fy < 0 || fx >= BCOLS || fy >= BROWS) continue;
      const here = fx === st.x && fy === st.y; if (!here && !reach.has(fx + fy * BCOLS)) continue;
      out.push({ fx, fy, here, d: here ? 0 : reach.get(fx + fy * BCOLS).d });
    }
    return out;
  },
  // the figure under a point: tall sprites reach into the tile above their own
  pickSprite(px, py) {
    let best = null;
    for (const s2 of this.b.alive()) {
      const r = s2._rect; if (!r || px < r[0] || px > r[0] + r[2] || py < r[1] || py > r[1] + r[3] + this.ch * 0.1) continue;
      if (!best || s2.vy > best.vy) best = s2;
    }
    return best;
  },
  meleePreview(st, occ, fx, fy, cands) {
    const p = this.pending, b = this.b;
    const here = fx === st.x && fy === st.y; const moved = here ? 0 : p.reach.get(fx + fy * BCOLS).d;
    const ox = st.x, oy = st.y; st.x = fx; st.y = fy; const rg = b.dmgRange(st, occ, { moved }); st.x = ox; st.y = oy;
    this.preview = { key: `melee${occ.id}:${fx},${fy}`, cell: [fx, fy], target: occ.id, cands };
    const retal = !has(st, 'noRetal') && occ.retal < (has(occ, 'doubleRetal') ? 2 : 1);
    this.setInfo(`⚔️ Attack ${UNITS[occ.u].name}: ${rg[0]}–${rg[1]} damage, kills ${this.kills(occ, rg)}${retal ? '; they strike back' : ''}. Tap again to attack${cands.length > 1 ? ', or tap an outlined tile to attack from there' : ''}.`);
  },
  setInfo(html) { const i = this.el.querySelector('#binfo'); if (i) i.innerHTML = html; },
  resolve(a) { const p = this.pending; this.pending = null; this.preview = null; this.setInfo('&nbsp;'); this.updateHud(); p.resolve(a); },
  async button(k) {
    if (k === 'auto') { if (this.auto) { this.fast = !this.fast; this.updateHud(); return; } this.auto = true; if (this.pending) this.resolve({ type: 'auto' }); this.updateHud(); return; }
    const p = this.pending; if (!p) return;
    if (k === 'wait') return this.resolve({ type: 'wait' });
    if (k === 'defend') return this.resolve({ type: 'defend' });
    if (k === 'retreat') {
      const ok = await UI.dialog({ title: 'Flee the battle?', body: '<p>Your hero escapes, but the whole army is lost. The hero can be hired again at a Tavern.</p>', buttons: [{ label: 'Keep fighting', value: false, primary: true }, { label: 'Flee', value: true, danger: true }] });
      if (ok && this.pending) this.resolve({ type: 'retreat' }); return;
    }
    if (k === 'hero') return this.heroMenu();
  },
  async heroMenu() {
    const p = this.pending; const side = p.st.side; const h = this.b.heroOf(side);
    const spells = this.b.heroSpells(side);
    const sd = this.b.strikeDamage(side);
    const pnl = UI.panel(`<h2>${himg(h, 'inline')} ${h.name} <span class="muted">🔷 ${h.mana} mana</span></h2><div class="pick-grid">
      <button class="pick" data-s="strike"><span class="pick-ic">${Royal.icon(6)}</span><span class="pick-tx"><b>Hero Strike</b><br><small>Deal ${sd} damage to one enemy stack.</small></span></button>
      ${spells.map(id => { const sp = SPELLS[id]; const pw = sp.base !== undefined ? this.b.spellPower(side, sp) : 0; const cost = spellCost(h, id); const ok = h.mana >= cost; const rk = spellRank(h, id);
        return `<button class="pick" data-s="${id}" ${ok ? '' : 'disabled'}><span class="pick-ic">${Royal.ability(id)}</span><span class="pick-tx"><b>${sp.name}${rk > 1 ? ' ' + RANK_NAME[rk] : ''}</b> <span class="tag magic">${cost} mana</span><br><small>${sp.desc} ${spellText(h, id, Math.max(1, rk))}.</small></span></button>`; }).join('')}
      </div><div class="modal-actions"><button class="btn" data-s="">Cancel</button></div>`, 'wide');
    pnl.el.querySelectorAll('[data-s]').forEach(b => b.onclick = () => pnl.close(b.dataset.s));
    const pick = await pnl.promise; if (!pick || this.pending !== p) return;
    if (pick === 'strike') { p.mode = 'strike'; this.setInfo('🗡️ Tap an enemy stack for the hero to strike. Tap empty ground to cancel.'); return; }
    const sp = SPELLS[pick];
    if (sp.t === 'mass' || sp.t === 'massbuff') return this.resolve({ hero: true, side, type: 'cast', spell: pick });
    p.mode = 'spell'; p.spell = pick;
    this.setInfo(`${sp.icon} ${sp.name}: tap ${sp.t === 'area' ? 'the centre of the area' : sp.t === 'heal' || sp.t === 'buff' ? 'one of your stacks' : 'an enemy stack'}. Tap empty ground to cancel.`);
  },
  async tap(px, py) {
    const p = this.pending; const cell = this.toCell(px, py);
    if (!cell) return;
    let [x, y] = cell; const b = this.b; let occ = b.at(x, y);
    if (!occ) {
      // tapping one of the outlined attack tiles switches the side you attack from
      const pv = this.preview;
      if (p && p.mode === 'unit' && pv && pv.cands) {
        const cd = pv.cands.find(c2 => c2.fx === x && c2.fy === y);
        if (cd) { if (pv.cell[0] === x && pv.cell[1] === y) return this.resolve({ type: 'melee', target: pv.target, fx: x, fy: y }); return this.meleePreview(p.st, b.byId(pv.target), x, y, pv.cands); }
      }
      const freeMove = p && p.mode === 'unit' && p.reach.has(x + y * BCOLS);
      if (!freeMove) { const hit = this.pickSprite(px, py); if (hit) { occ = hit; x = hit.x; y = hit.y; } }
    }
    if (!p) { if (occ) showUnitInfo(occ.u, occ.count); return; }
    const st = p.st; const side = st.side;
    if (p.mode === 'strike') {
      if (occ && occ.side !== side) return this.resolve({ hero: true, side, type: 'strike', target: occ.id });
      p.mode = 'unit'; this.setInfo('Hero action cancelled.'); return;
    }
    if (p.mode === 'spell') {
      const sp = SPELLS[p.spell];
      if (sp.t === 'area') {
        if (this.preview && this.preview.area && this.preview.area[0] === x && this.preview.area[1] === y) return this.resolve({ hero: true, side, type: 'cast', spell: p.spell, cell: [x, y] });
        this.preview = { area: [x, y] }; this.setInfo(`${sp.icon} Tap the same tile again to cast ${sp.name} (${b.spellPower(side, sp)} damage to each enemy).`); return;
      }
      if (occ && b.validSpellTarget(side, p.spell, occ)) return this.resolve({ hero: true, side, type: 'cast', spell: p.spell, target: occ.id });
      p.mode = 'unit'; this.preview = null; this.setInfo('Spell cancelled.'); return;
    }
    // unit mode
    if (occ && occ.side !== side) {
      if (b.canShoot(st)) {
        const key = 'shoot' + occ.id;
        if (this.preview && this.preview.key === key) return this.resolve({ type: 'shoot', target: occ.id });
        const rg = b.dmgRange(st, occ, { ranged: true });
        this.preview = { key, cell: [x, y], target: occ.id }; this.setInfo(`🏹 Shoot ${UNITS[occ.u].name}: ${rg[0]}–${rg[1]} damage, kills ${this.kills(occ, rg)}. Tap again to confirm.`); return;
      }
      // melee: tapping the same target again confirms
      if (this.preview && this.preview.target === occ.id && this.preview.cands) {
        const [fx, fy] = this.preview.cell; return this.resolve({ type: 'melee', target: occ.id, fx, fy });
      }
      const cands = this.attackCells(st, occ, p.reach);
      if (!cands.length) { this.preview = null; this.setInfo(`Can't reach ${UNITS[occ.u].name} this turn.`); return; }
      // default: the tile needing the least walking, nearest to where you tapped
      const [tx, ty] = [px, py];
      cands.sort((a2, b2) => a2.d - b2.d || Math.hypot(...this.toScreen(a2.fx, a2.fy).map((v, i) => v - [tx, ty][i])) - Math.hypot(...this.toScreen(b2.fx, b2.fy).map((v, i) => v - [tx, ty][i])));
      return this.meleePreview(st, occ, cands[0].fx, cands[0].fy, cands);
    }
    if (!occ && p.reach.has(x + y * BCOLS) && !(x === st.x && y === st.y)) {
      if (this.preview && this.preview.key === 'move' + x + ',' + y) return this.resolve({ type: 'move', x, y });
      this.preview = { key: 'move' + x + ',' + y, cell: [x, y] }; this.setInfo('Tap again to move here.'); return;
    }
    if (occ) { showUnitInfo(occ.u, occ.count); return; }
  },
  kills(t, rg) {
    const hp = UNITS[t.u].hp, tot = this.b.totalHp(t);
    const k = d => Math.min(t.count, t.count - Math.ceil(Math.max(0, tot - d) / hp));
    const a = k(rg[0]), z = k(rg[1]); return a === z ? `${a}` : `${a}–${z}`;
  },
};
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
