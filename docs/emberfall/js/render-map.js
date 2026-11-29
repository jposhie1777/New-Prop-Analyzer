'use strict';
// ===== Adventure map renderer: painted terrain, sprites, fog, camera, touch input =====
const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Twemoji Mozilla",sans-serif';
const TS = 48;

const _emojiCache = new Map();
function emojiSprite(e, px) {
  const key = e + '|' + px; let c = _emojiCache.get(key); if (c) return c;
  c = document.createElement('canvas'); const s = Math.ceil(px * 1.35); c.width = c.height = s;
  const x = c.getContext('2d'); x.font = `${px}px ${EMOJI_FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(e, s / 2, s / 2 + px * 0.06); _emojiCache.set(key, c); return c;
}
function drawEmoji(ctx, e, cx, cy, size) { const sp = emojiSprite(e, 64); const s = size * 1.35; ctx.drawImage(sp, cx - s / 2, cy - s / 2, s, s); }
function shade(rgb, f) { return `rgb(${U.clamp(rgb[0] * f, 0, 255) | 0},${U.clamp(rgb[1] * f, 0, 255) | 0},${U.clamp(rgb[2] * f, 0, 255) | 0})`; }

function drawFlag(ctx, x, y, color, s) {
  ctx.strokeStyle = '#3b2d1f'; ctx.lineWidth = s * 0.05; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - s * 0.55); ctx.stroke();
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x, y - s * 0.55); ctx.lineTo(x + s * 0.32, y - s * 0.47); ctx.lineTo(x, y - s * 0.37); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = s * 0.02; ctx.stroke();
}
function drawShadow(ctx, cx, cy, rx, ry) { ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); }

function drawTower(ctx, x, by, w, h, stone, roof) {
  const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0); g.addColorStop(0, stone); g.addColorStop(1, 'rgba(60,50,40,1)');
  ctx.fillStyle = g; ctx.fillRect(x - w / 2, by - h, w, h);
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x - w / 2, by - h, w * 0.3, h);
  ctx.fillStyle = roof; ctx.beginPath(); ctx.moveTo(x - w * 0.65, by - h); ctx.lineTo(x, by - h - w * 1.2); ctx.lineTo(x + w * 0.65, by - h); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.moveTo(x, by - h - w * 1.2); ctx.lineTo(x + w * 0.65, by - h); ctx.lineTo(x, by - h); ctx.fill();
  ctx.fillStyle = '#2b2118'; ctx.fillRect(x - w * 0.12, by - h * 0.7, w * 0.24, h * 0.18);
}
// size = overall width
function drawCastle(ctx, cx, by, size, flag, faction, lvl = 1) {
  const F = FACTIONS[faction] || FACTIONS.dawn; const s = size;
  drawShadow(ctx, cx, by - s * 0.02, s * 0.55, s * 0.14);
  const wallH = s * 0.32, wallW = s * 0.9;
  const g = ctx.createLinearGradient(0, by - wallH, 0, by); g.addColorStop(0, F.stone); g.addColorStop(1, shade([120, 105, 90], 0.8));
  ctx.fillStyle = g; ctx.fillRect(cx - wallW / 2, by - wallH, wallW, wallH);
  ctx.fillStyle = F.stone; for (let k = 0; k < 7; k++) ctx.fillRect(cx - wallW / 2 + k * wallW / 6.5, by - wallH - s * 0.05, wallW / 13, s * 0.05);
  drawTower(ctx, cx - wallW / 2, by, s * 0.17, s * 0.48, F.stone, F.roof);
  drawTower(ctx, cx + wallW / 2, by, s * 0.17, s * 0.48, F.stone, F.roof);
  drawTower(ctx, cx, by - wallH * 0.4, s * 0.26, s * (0.5 + lvl * 0.08), F.stone, F.roof);
  if (lvl >= 2) { drawTower(ctx, cx - s * 0.24, by - wallH * 0.3, s * 0.13, s * 0.42, F.stone, F.roof); drawTower(ctx, cx + s * 0.24, by - wallH * 0.3, s * 0.13, s * 0.42, F.stone, F.roof); }
  ctx.fillStyle = '#2a1d12'; ctx.beginPath(); ctx.moveTo(cx - s * 0.08, by); ctx.lineTo(cx - s * 0.08, by - s * 0.12); ctx.arc(cx, by - s * 0.12, s * 0.08, Math.PI, 0); ctx.lineTo(cx + s * 0.08, by); ctx.fill();
  drawFlag(ctx, cx, by - wallH * 0.4 - s * (0.5 + lvl * 0.08) - s * 0.3, flag, s * 0.55);
}
function drawFortSprite(ctx, cx, by, s, flag) {
  drawShadow(ctx, cx, by, s * 0.45, s * 0.12);
  ctx.fillStyle = '#7a5a36'; for (let k = -4; k <= 4; k++) { ctx.fillRect(cx + k * s * 0.09 - s * 0.035, by - s * 0.3, s * 0.07, s * 0.3); ctx.beginPath(); ctx.moveTo(cx + k * s * 0.09 - s * 0.035, by - s * 0.3); ctx.lineTo(cx + k * s * 0.09, by - s * 0.38); ctx.lineTo(cx + k * s * 0.09 + s * 0.035, by - s * 0.3); ctx.fill(); }
  drawTower(ctx, cx, by - s * 0.05, s * 0.24, s * 0.55, '#a59a88', '#5b4a3a');
  drawFlag(ctx, cx, by - s * 0.05 - s * 0.55 - s * 0.25, flag, s * 0.5);
}
function drawMine(ctx, cx, cy, s, res, flag) {
  const col = { gold: [150, 120, 70], wood: [110, 80, 50], ore: [110, 105, 100], crystal: [90, 85, 120] }[res];
  drawShadow(ctx, cx, cy + s * 0.3, s * 0.45, s * 0.12);
  ctx.fillStyle = shade(col, 1); ctx.beginPath(); ctx.moveTo(cx - s * 0.48, cy + s * 0.32); ctx.quadraticCurveTo(cx - s * 0.1, cy - s * 0.55, cx + s * 0.48, cy + s * 0.32); ctx.fill();
  ctx.fillStyle = shade(col, 0.7); ctx.beginPath(); ctx.moveTo(cx, cy - s * 0.1); ctx.quadraticCurveTo(cx + s * 0.3, cy - s * 0.05, cx + s * 0.48, cy + s * 0.32); ctx.lineTo(cx, cy + s * 0.32); ctx.fill();
  if (res === 'wood') { ctx.fillStyle = '#c9a36a'; ctx.fillRect(cx - s * 0.3, cy + s * 0.05, s * 0.6, s * 0.25); ctx.fillStyle = '#7b542c'; ctx.beginPath(); ctx.moveTo(cx - s * 0.36, cy + s * 0.07); ctx.lineTo(cx, cy - s * 0.2); ctx.lineTo(cx + s * 0.36, cy + s * 0.07); ctx.fill(); }
  else { ctx.fillStyle = '#1d140c'; ctx.beginPath(); ctx.moveTo(cx - s * 0.14, cy + s * 0.32); ctx.lineTo(cx - s * 0.14, cy + s * 0.1); ctx.arc(cx, cy + s * 0.1, s * 0.14, Math.PI, 0); ctx.lineTo(cx + s * 0.14, cy + s * 0.32); ctx.fill(); ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = s * 0.04; ctx.stroke(); }
  drawEmoji(ctx, RES_ICON[res], cx - s * 0.26, cy - s * 0.12, s * 0.32);
  if (flag) drawFlag(ctx, cx + s * 0.3, cy - s * 0.05, flag, s * 0.6);
}
function drawToken(ctx, cx, cy, s, emoji, ring) {
  drawShadow(ctx, cx, cy + s * 0.32, s * 0.36, s * 0.1);
  const g = ctx.createRadialGradient(cx - s * 0.1, cy - s * 0.1, s * 0.05, cx, cy, s * 0.42);
  g.addColorStop(0, 'rgba(255,240,210,0.95)'); g.addColorStop(1, 'rgba(120,95,60,0.95)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, s * 0.38, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = s * 0.06; ctx.strokeStyle = ring; ctx.stroke();
  drawEmoji(ctx, emoji, cx, cy, s * 0.5);
}
const KEY_COLOR = { gold: '#f0c24a', azure: '#4ab0f0' };
function drawPortal(ctx, cx, cy, s, pair) {
  const t = performance.now() / 900, col = pair === 2 ? [120, 230, 160] : [170, 120, 255];
  ctx.save(); ctx.translate(cx, cy + s * 0.05); ctx.scale(1.3, 1.3);
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, s * 0.45); g.addColorStop(0, `rgba(${col},0.95)`); g.addColorStop(0.6, `rgba(${col},0.35)`); g.addColorStop(1, `rgba(${col},0)`);
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.45, s * 0.34, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = `rgba(255,255,255,0.75)`; ctx.lineWidth = 1.6;
  for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.ellipse(0, 0, s * (0.12 + k * 0.1), s * (0.09 + k * 0.075), 0, t + k * 2, t + k * 2 + 3.6); ctx.stroke(); }
  ctx.strokeStyle = '#5d4a33'; ctx.lineWidth = s * 0.07; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.42, s * 0.31, 0, 0, 7); ctx.stroke();
  ctx.restore(); MapView.anim = 1;
}
function drawKey(ctx, x, y, s, color) {
  ctx.fillStyle = 'rgba(25,18,10,0.85)'; ctx.beginPath(); ctx.arc(x, y, s * 0.17, 0, 7); ctx.fill();
  ctx.strokeStyle = KEY_COLOR[color] || '#fc0'; ctx.lineWidth = 2; ctx.stroke(); drawEmoji(ctx, '🗝️', x, y, s * 0.2);
}
function drawVault(ctx, cx, cy, s, color, opened) {
  const by = cy + s * 0.35; drawShadow(ctx, cx, by, s * 0.42, s * 0.1);
  ctx.fillStyle = '#6b6258'; ctx.strokeStyle = '#2c241c'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx - s * 0.38, by); ctx.lineTo(cx - s * 0.38, by - s * 0.5); ctx.quadraticCurveTo(cx, by - s * 0.85, cx + s * 0.38, by - s * 0.5); ctx.lineTo(cx + s * 0.38, by); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = opened ? '#1a120a' : (KEY_COLOR[color] || '#c90'); ctx.beginPath(); ctx.moveTo(cx - s * 0.17, by); ctx.lineTo(cx - s * 0.17, by - s * 0.38); ctx.quadraticCurveTo(cx, by - s * 0.55, cx + s * 0.17, by - s * 0.38); ctx.lineTo(cx + s * 0.17, by); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (!opened) drawEmoji(ctx, '🔒', cx, by - s * 0.2, s * 0.22);
}
function drawPlinth(ctx, cx, cy, s, emoji, glow) {
  drawShadow(ctx, cx, cy + s * 0.3, s * 0.4, s * 0.11);
  ctx.fillStyle = '#8f8574'; ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.22, s * 0.36, s * 0.13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b9ae99'; ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.18, s * 0.32, s * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  if (glow) { const g = ctx.createRadialGradient(cx, cy - s * 0.05, 0, cx, cy - s * 0.05, s * 0.45); g.addColorStop(0, glow); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy - s * 0.05, s * 0.45, 0, Math.PI * 2); ctx.fill(); }
  drawEmoji(ctx, emoji, cx, cy - s * 0.04, s * 0.5);
}
function drawChest(ctx, cx, cy, s) {
  drawShadow(ctx, cx, cy + s * 0.22, s * 0.3, s * 0.08);
  ctx.fillStyle = '#7a4a22'; ctx.fillRect(cx - s * 0.26, cy - s * 0.02, s * 0.52, s * 0.24);
  ctx.fillStyle = '#93602e'; ctx.beginPath(); ctx.moveTo(cx - s * 0.26, cy - s * 0.02); ctx.quadraticCurveTo(cx, cy - s * 0.26, cx + s * 0.26, cy - s * 0.02); ctx.fill();
  ctx.fillStyle = '#e0b84d'; ctx.fillRect(cx - s * 0.26, cy, s * 0.52, s * 0.04); ctx.fillRect(cx - s * 0.04, cy - s * 0.04, s * 0.08, s * 0.12);
}

const MapView = {
  cv: null, ctx: null, terr: null, fog: null, cam: { x: 0, y: 0, z: 1 }, dirty: true, path: null, floats: [], anim: 0, dpr: 1,
  init(cv) {
    this.cv = cv; this.ctx = cv.getContext('2d');
    window.addEventListener('resize', () => this.resize());
    this.resize(); this.bindInput();
    const loop = () => { try { this.frame(); } catch (e) { this.dirty = true; Diag.report('map', e); } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  },
  resize() {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    const r = this.cv.getBoundingClientRect(); this.vw = r.width; this.vh = r.height;
    this.cv.width = Math.round(r.width * this.dpr); this.cv.height = Math.round(r.height * this.dpr);
    if (!this.cam.zSet) { this.cam.z = U.clamp(Math.min(r.width, r.height) / (TS * 9), 0.7, 1.4); this.cam.zSet = true; }
    this.clampCam(); this.dirty = true;
  },
  clampCam() {
    if (!G || !G.W) return; const z = this.cam.z;
    const ww = G.W * TS, wh = G.H * TS, hw = this.vw / 2 / z, hh = this.vh / 2 / z;
    this.cam.x = ww < hw * 2 ? ww / 2 : U.clamp(this.cam.x, hw - TS, ww - hw + TS);
    this.cam.y = wh < hh * 2 ? wh / 2 : U.clamp(this.cam.y, hh - TS * 2, wh - hh + TS * 2);
  },
  centerOn(tx, ty, smooth) {
    const x = (tx + 0.5) * TS, y = (ty + 0.5) * TS;
    if (!smooth) { this.cam.x = x; this.cam.y = y; this.clampCam(); this.dirty = true; return; }
    this.camTarget = { x, y };
  },
  // ---- terrain painting (once per map)
  buildTerrain() {
    // release the previous map's canvases straight away (iOS caps total canvas memory)
    for (const c of [this.terr, this.fog]) if (c) { c.width = 0; c.height = 0; }
    this.terr = null; this.fog = null; this.dirty = true;
    if (Art.ok) { try { return this.buildTerrainArt(); } catch (e) { Diag.report('terrain', e); this.terr = null; } }
    try { return this.buildTerrainLegacy(); } catch (e) { Diag.report('terrain (simple)', e); }
  },
  buildTerrainLegacy() {
    const W = G.W, H = G.H; const c = document.createElement('canvas'); c.width = W * TS; c.height = H * TS;
    const x = c.getContext('2d'); const rng = U.seeded(G.seed || 7);
    const nz = U.noise(rng, W * 2, H * 2, 3);
    for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
      const b = TERRAIN[G.terr[ty * W + tx]].base; x.fillStyle = shade(b, 0.88 + nz(tx * 2, ty * 2) * 0.22); x.fillRect(tx * TS, ty * TS, TS, TS);
    }
    // blend borders with soft splats
    const order = []; for (let i = 0; i < W * H; i++) order.push(i); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    x.globalAlpha = 0.4;
    for (const i of order) { const tx = i % W, ty = (i / W) | 0; const b = TERRAIN[G.terr[i]].base; x.fillStyle = shade(b, 0.9 + rng() * 0.2); x.beginPath(); x.arc((tx + 0.5) * TS + (rng() - 0.5) * 10, (ty + 0.5) * TS + (rng() - 0.5) * 10, TS * 0.8, 0, Math.PI * 2); x.fill(); }
    x.globalAlpha = 1;
    // texture details
    for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
      const t = G.terr[ty * W + tx], b = TERRAIN[t].base, ox = tx * TS, oy = ty * TS;
      for (let k = 0; k < 9; k++) {
        const px = ox + rng() * TS, py = oy + rng() * TS;
        if (t === 'grass' || t === 'dirt') {
          x.strokeStyle = shade(b, rng() < 0.5 ? 0.7 : 1.25); x.lineWidth = 1.3; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (rng() - 0.5) * 3, py - 3 - rng() * 4); x.stroke();
          if (t === 'grass' && rng() < 0.05) { x.fillStyle = U.pick(['#f3e27a', '#f5f5f5', '#e98bb0']); x.beginPath(); x.arc(px, py, 1.6, 0, 7); x.fill(); }
        } else if (t === 'snow') { x.fillStyle = rng() < 0.5 ? 'rgba(150,170,200,0.35)' : 'rgba(255,255,255,0.8)'; x.beginPath(); x.arc(px, py, 1 + rng() * 2, 0, 7); x.fill(); }
        else if (t === 'waste') { if (k < 2) { x.strokeStyle = shade(b, 0.7); x.lineWidth = 1; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (rng() - 0.5) * 14, py + (rng() - 0.5) * 8); x.stroke(); } else { x.fillStyle = shade(b, rng() < 0.5 ? 0.8 : 1.15); x.fillRect(px, py, 2, 2); } }
        else if (t === 'dead') { x.fillStyle = rng() < 0.6 ? 'rgba(40,34,48,0.35)' : 'rgba(150,140,160,0.35)'; x.beginPath(); x.arc(px, py, 1 + rng() * 2.5, 0, 7); x.fill(); }
      }
    }
    // roads
    const roadAt = (tx, ty) => tx >= 0 && ty >= 0 && tx < W && ty < H && G.road[ty * W + tx];
    const roadPass = (col, wdt) => {
      x.strokeStyle = col; x.fillStyle = col; x.lineWidth = wdt; x.lineCap = 'round';
      for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
        if (!roadAt(tx, ty)) continue; const cx = (tx + 0.5) * TS, cy = (ty + 0.5) * TS;
        x.beginPath(); x.arc(cx, cy, wdt / 2, 0, 7); x.fill();
        for (const [dx, dy] of [[1, 0], [0, 1]]) if (roadAt(tx + dx, ty + dy)) { x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + dx * TS, cy + dy * TS); x.stroke(); }
      }
    };
    roadPass('rgba(70,52,34,0.75)', TS * 0.5); roadPass('#b69868', TS * 0.38);
    for (let i = 0; i < W * H; i++) if (G.road[i]) for (let k = 0; k < 5; k++) { x.fillStyle = rng() < 0.5 ? '#9c7f55' : '#cdb58a'; x.beginPath(); x.ellipse((i % W + 0.3 + rng() * 0.4) * TS, (((i / W) | 0) + 0.3 + rng() * 0.4) * TS, 3, 2, rng() * 3, 0, 7); x.fill(); }
    // water
    const water = []; for (let i = 0; i < W * H; i++) if (G.obs[i] === OBS.WATER) water.push(i);
    const wpass = (col, r) => { x.fillStyle = col; for (const i of water) { x.beginPath(); x.arc((i % W + 0.5) * TS, (((i / W) | 0) + 0.5) * TS, TS * r, 0, 7); x.fill(); } };
    wpass('#cdbb8a', 0.74); wpass('#2a5f8e', 0.64); wpass('#3a7fb6', 0.5);
    x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 1.5;
    for (const i of water) for (let k = 0; k < 2; k++) { const px = (i % W + 0.25 + rng() * 0.5) * TS, py = (((i / W) | 0) + 0.25 + rng() * 0.5) * TS; x.beginPath(); x.arc(px, py, 5, Math.PI * 1.1, Math.PI * 1.9); x.stroke(); }
    // obstacles in row order for overlap
    for (let ty = 0; ty < H; ty++) {
      const items = [];
      for (let tx = 0; tx < W; tx++) {
        const o = G.obs[ty * W + tx]; if (!o || o === OBS.WATER) continue;
        const t = G.terr[ty * W + tx];
        if (o === OBS.FOREST) { for (let k = 0; k < 3; k++) items.push({ y: ty * TS + TS * (0.35 + k * 0.25) + rng() * 6, f: () => 0, kind: 'tree', tx, k, t, px: tx * TS + TS * (0.2 + ((k * 0.37 + rng() * 0.3) % 0.6)) + 6 }); }
        else if (o === OBS.MOUNTAIN) items.push({ y: ty * TS + TS * 0.9, kind: 'mtn', tx, t, px: tx * TS + TS / 2 });
        else if (o === OBS.ROCK) items.push({ y: ty * TS + TS * 0.7, kind: 'rock', tx, t, px: tx * TS + TS / 2 });
      }
      items.sort((a, b) => a.y - b.y);
      for (const it of items) {
        if (it.kind === 'tree') drawTree(x, it.px, it.y, TS * (0.42 + rng() * 0.12), it.t, rng);
        else if (it.kind === 'mtn') drawMountain(x, it.px, it.y, TS, it.t, rng);
        else drawRock(x, it.px, it.y, TS * 0.5, it.t, rng);
      }
    }
    this.drawBridges(x);
    this.terr = c;
    this.makeFog();
    this.updateFog();
  },
  // Painted terrain from texture art: soft-blended ground, textured roads, water, forests and mountains
  buildTerrainArt() {
    const W = G.W, H = G.H; const c = document.createElement('canvas'); c.width = W * TS; c.height = H * TS;
    const x = c.getContext('2d'); const rng = U.seeded(G.seed || 7);
    const counts = {}; for (const t of G.terr) counts[t] = (counts[t] || 0) + 1;
    const order = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
    x.fillStyle = Art.pattern(x, order[0]) || '#476'; x.fillRect(0, 0, c.width, c.height);
    // soft masks at 4 px per tile, blurred and noise-warped, then upscaled
    const R = 4, mw = W * R, mh = H * R; const nz = U.noise(rng, mw, mh, 6);
    const mc = document.createElement('canvas'); mc.width = mw; mc.height = mh; const mx = mc.getContext('2d');
    const layer = document.createElement('canvas'); layer.width = c.width; layer.height = c.height; const lx = layer.getContext('2d');
    const blur = (a) => { const b = new Float32Array(a.length); for (let pass = 0; pass < 3; pass++) {
      for (let yy = 0; yy < mh; yy++) for (let xx = 0; xx < mw; xx++) { let s2 = 0, n = 0; for (let k = -2; k <= 2; k++) { const q = xx + k; if (q >= 0 && q < mw) { s2 += a[yy * mw + q]; n++; } } b[yy * mw + xx] = s2 / n; }
      for (let yy = 0; yy < mh; yy++) for (let xx = 0; xx < mw; xx++) { let s2 = 0, n = 0; for (let k = -2; k <= 2; k++) { const q = yy + k; if (q >= 0 && q < mh) { s2 += b[q * mw + xx]; n++; } } a[yy * mw + xx] = s2 / n; } } return a; };
    for (const t of order.slice(1)) {
      const a = new Float32Array(mw * mh);
      for (let yy = 0; yy < mh; yy++) for (let xx = 0; xx < mw; xx++) a[yy * mw + xx] = G.terr[((yy / R) | 0) * W + ((xx / R) | 0)] === t ? 1 : 0;
      blur(a);
      const img = mx.createImageData(mw, mh);
      for (let i = 0; i < a.length; i++) { const v = U.clamp((a[i] - 0.5) * 2.2 + 0.5 + (nz(i % mw, (i / mw) | 0) - 0.5) * 0.7, 0, 1); img.data[i * 4 + 3] = v * 255; }
      mx.putImageData(img, 0, 0);
      lx.globalCompositeOperation = 'copy'; lx.imageSmoothingEnabled = true; lx.drawImage(mc, 0, 0, layer.width, layer.height);
      lx.globalCompositeOperation = 'source-in'; lx.fillStyle = Art.pattern(lx, t); lx.fillRect(0, 0, layer.width, layer.height);
      lx.globalCompositeOperation = 'source-over';
      x.drawImage(layer, 0, 0);
    }
    // gentle light variation (large-scale shading)
    const sh = U.noise(rng, W, H, 5);
    for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) { const v = sh(tx, ty) - 0.5; x.fillStyle = v > 0 ? `rgba(255,240,200,${v * 0.12})` : `rgba(10,20,10,${-v * 0.22})`; x.fillRect(tx * TS, ty * TS, TS, TS); }
    // roads
    const roadAt = (tx, ty) => tx >= 0 && ty >= 0 && tx < W && ty < H && G.road[ty * W + tx];
    const strokeRoads = (ctx, wdt) => { ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = wdt; ctx.beginPath();
      for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) { if (!roadAt(tx, ty)) continue; const cx = (tx + 0.5) * TS, cy = (ty + 0.5) * TS; ctx.moveTo(cx, cy); ctx.lineTo(cx + 0.01, cy);
        for (const [dx, dy] of [[1, 0], [0, 1]]) if (roadAt(tx + dx, ty + dy)) { ctx.moveTo(cx, cy); ctx.lineTo(cx + dx * TS, cy + dy * TS); } }
      ctx.stroke(); };
    x.strokeStyle = 'rgba(45,32,18,0.35)'; strokeRoads(x, TS * 0.62);
    lx.clearRect(0, 0, layer.width, layer.height); lx.strokeStyle = '#000'; strokeRoads(lx, TS * 0.5);
    lx.globalCompositeOperation = 'source-in'; lx.fillStyle = Art.pattern(lx, 'road', 0.6); lx.fillRect(0, 0, layer.width, layer.height); lx.globalCompositeOperation = 'source-over';
    x.drawImage(layer, 0, 0);
    // water
    const water = []; for (let i = 0; i < W * H; i++) if (G.obs[i] === OBS.WATER) water.push(i);
    if (water.length) {
      const a = new Float32Array(mw * mh);
      for (let yy = 0; yy < mh; yy++) for (let xx = 0; xx < mw; xx++) a[yy * mw + xx] = (G.obs[((yy / R) | 0) * W + ((xx / R) | 0)] === OBS.WATER || (G.bridge && G.bridge[((yy / R) | 0) * W + ((xx / R) | 0)])) ? 1 : 0;
      blur(a);
      const ss = (e0, e1, v) => { const t = U.clamp((v - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
      const paint = (lo, hi, fill, jitter) => {
        const img = mx.createImageData(mw, mh);
        for (let i = 0; i < a.length; i++) img.data[i * 4 + 3] = ss(lo, hi, a[i] + (nz(i % mw, (i / mw) | 0) - 0.5) * jitter) * 255;
        mx.putImageData(img, 0, 0);
        lx.globalCompositeOperation = 'copy'; lx.drawImage(mc, 0, 0, layer.width, layer.height);
        lx.globalCompositeOperation = 'source-in'; lx.fillStyle = fill; lx.fillRect(0, 0, layer.width, layer.height);
        lx.globalCompositeOperation = 'source-over'; x.drawImage(layer, 0, 0);
      };
      paint(0.12, 0.28, 'rgba(70,55,35,0.45)', 0.12);
      paint(0.2, 0.34, Art.pattern(lx, 'waste', 0.6) || '#b9a273', 0.12);
      paint(0.34, 0.44, Art.pattern(lx, 'water', 0.8) || '#2a5f8e', 0.08);
      paint(0.55, 0.95, 'rgba(8,30,60,0.35)', 0.05);
    }
    // ground details
    const embs = { grass: ['emb_grass1', 'emb_grass2', 'emb_grass3'], dirt: ['emb_dirt1', 'emb_dirt2'], snow: ['emb_snow1', 'emb_snow2'], dead: ['emb_dead1', 'emb_dead2'], waste: ['emb_waste1', 'emb_waste2'], sand: ['emb_waste1', 'emb_waste2'] };
    for (let i = 0; i < W * H; i++) {
      if (G.obs[i] || G.road[i] || rng() > 0.07) continue; const t = G.terr[i];
      const im = Art.get('d:' + U.pick.call(null, embs[t])); if (!im) continue;
      x.globalAlpha = 0.7; drawImg(x, im, (i % W + 0.2 + rng() * 0.6) * TS, (((i / W) | 0) + 0.45 + rng() * 0.5) * TS, TS * 0.6, TS * 0.48); x.globalAlpha = 1;
    }
    this.bakeShade(x, rng);
    // obstacles, row by row so they overlap naturally
    const kind = t => TER_DECAL[t] || 'grass';
    for (let ty = 0; ty < H; ty++) {
      const items = [];
      for (let tx = 0; tx < W; tx++) {
        const o = G.obs[ty * W + tx]; if (!o || o === OBS.WATER) continue;
        const t = G.terr[ty * W + tx];
        if (o === OBS.FOREST) items.push({ k: `d:tree_${kind(t)}${1 + Math.floor(rng() * 3)}`, cx: (tx + 0.5 + (rng() - 0.5) * 0.15) * TS, by: (ty + 1.05) * TS, w: TS * 1.5, h: TS * 1.55 });
        else if (o === OBS.MOUNTAIN) items.push({ k: `d:mtn_${t === 'dirt' ? 'grass' : TER_DECAL[t] || 'grass'}${1 + Math.floor(rng() * 3)}`, cx: (tx + 0.5) * TS, by: (ty + 1.1) * TS, w: TS * 1.6, h: TS * 1.6 });
        else if (o === OBS.ROCK) items.push({ k: `d:rock${1 + Math.floor(rng() * 3)}`, cx: (tx + 0.5) * TS, by: (ty + 0.95) * TS, w: TS * 0.95, h: TS * 0.95 });
      }
      for (const it of items) drawImg(x, Art.get(it.k) || Art.get('d:tree_grass1'), it.cx, it.by, it.w, it.h);
    }
    this.drawBridges(x);
    this.bakeSun(x);
    mc.width = mc.height = 0; layer.width = layer.height = 0;
    this.terr = c;
    this.makeFog();
    this.updateFog();
  },
  // ---- lighting baked into the terrain picture
  bakeShade(x, rng) {
    const W = G.W, H = G.H, R = 3, mw = W * R, mh = H * R;
    const c = document.createElement('canvas'); c.width = mw; c.height = mh; const cx = c.getContext('2d');
    const img = cx.createImageData(mw, mh), nz = U.noise(rng, mw, mh, 10);
    // soft shade gathers at the foot of mountains and forests (ambient occlusion), plus drifting cloud shadows
    const occ = new Float32Array(W * H);
    for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
      let a = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const nx = tx + dx, ny = ty + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const o = G.obs[ny * W + nx]; if (o === OBS.MOUNTAIN) a += 1.2 / (1 + Math.abs(dx) + Math.abs(dy)); else if (o === OBS.FOREST) a += 0.7 / (1 + Math.abs(dx) + Math.abs(dy)); }
      occ[ty * W + tx] = Math.min(1, a / 4);
    }
    for (let yy = 0; yy < mh; yy++) for (let xx = 0; xx < mw; xx++) {
      const o = occ[((yy / R) | 0) * W + ((xx / R) | 0)], cloud = Math.max(0, nz(xx, yy) - 0.55) * 1.6;
      const i = (yy * mw + xx) * 4; img.data[i] = 10; img.data[i + 1] = 8; img.data[i + 2] = 20; img.data[i + 3] = Math.round(255 * Math.min(0.5, o * 0.32 + cloud * 0.28));
    }
    cx.putImageData(img, 0, 0); x.imageSmoothingEnabled = true; x.drawImage(c, 0, 0, W * TS, H * TS); c.width = c.height = 0;
  },
  bakeSun(x) {
    const w = G.W * TS, h = G.H * TS;
    const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, 'rgba(255,226,160,0.10)'); g.addColorStop(0.5, 'rgba(255,226,160,0)'); g.addColorStop(1, 'rgba(40,50,110,0.12)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  },
  // ---- fog of war: soft, cloudy edges at 4 pixels per tile
  makeFog() { const R = this.FR = 4; this.fog = document.createElement('canvas'); this.fog.width = G.W * R; this.fog.height = G.H * R; this.fogNoise = null; },
  updateFog() {
    if (!this.fog) return; const W = G.W, H = G.H, R = this.FR || 1;
    if (R === 1) return this.updateFogFlat();
    const mw = W * R, mh = H * R, seen = G.seen[Game.viewer()], fx = this.fog.getContext('2d');
    if (!this.fogNoise) { const nz = U.noise(U.seeded((G.seed || 7) + 11), mw, mh, 6); this.fogNoise = new Float32Array(mw * mh); for (let i = 0; i < mw * mh; i++) this.fogNoise[i] = nz(i % mw, (i / mw) | 0); }
    let a = new Float32Array(mw * mh), b = new Float32Array(mw * mh);
    for (let yy = 0; yy < mh; yy++) for (let xx = 0; xx < mw; xx++) a[yy * mw + xx] = seen[((yy / R) | 0) * W + ((xx / R) | 0)] ? 1 : 0;
    for (let pass = 0; pass < 2; pass++) {
      for (let yy = 0; yy < mh; yy++) { let acc = 0; const row = yy * mw; for (let xx = -3; xx < mw; xx++) { if (xx + 3 < mw) acc += a[row + xx + 3]; if (xx - 4 >= 0) acc -= a[row + xx - 4]; if (xx >= 0) b[row + xx] = acc / 7; } }
      for (let xx = 0; xx < mw; xx++) { let acc = 0; for (let yy = -3; yy < mh; yy++) { if (yy + 3 < mh) acc += b[(yy + 3) * mw + xx]; if (yy - 4 >= 0) acc -= b[(yy - 4) * mw + xx]; if (yy >= 0) a[yy * mw + xx] = acc / 7; } }
    }
    const img = fx.createImageData(mw, mh), d = img.data, fn = this.fogNoise;
    for (let i = 0; i < mw * mh; i++) {
      const v = a[i], n = fn[i]; const f = U.clamp((0.62 - v + (n - 0.5) * 0.25) / 0.55, 0, 1);
      d[i * 4] = 14 + n * 22; d[i * 4 + 1] = 12 + n * 18; d[i * 4 + 2] = 16 + n * 24; d[i * 4 + 3] = Math.round(255 * Math.min(1, f * 1.08));
    }
    fx.putImageData(img, 0, 0); this.dirty = true;
  },
  updateFogFlat() {
    if (!this.fog) return; const W = G.W, H = G.H; const fx = this.fog.getContext('2d');
    const img = fx.createImageData(W, H); const seen = G.seen[Game.viewer()];
    for (let i = 0; i < W * H; i++) { img.data[i * 4 + 3] = seen[i] ? 0 : 255; img.data[i * 4] = 8; img.data[i * 4 + 1] = 6; img.data[i * 4 + 2] = 4; }
    fx.putImageData(img, 0, 0); this.dirty = true;
  },
  drawBridges(x) {
    if (!G.bridge) return; const W = G.W;
    const rd = (tx, ty) => tx >= 0 && ty >= 0 && tx < W && ty < G.H && G.road[ty * W + tx];
    for (let i = 0; i < W * G.H; i++) {
      if (!G.bridge[i]) continue; const tx = i % W, ty = (i / W) | 0;
      const horiz = rd(tx - 1, ty) || rd(tx + 1, ty) || !(rd(tx, ty - 1) || rd(tx, ty + 1));
      x.save(); x.translate((tx + 0.5) * TS, (ty + 0.5) * TS); if (!horiz) x.rotate(Math.PI / 2);
      x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(-TS * 0.56, -TS * 0.26, TS * 1.12, TS * 0.6);
      x.fillStyle = '#8a6239'; x.fillRect(-TS * 0.56, -TS * 0.3, TS * 1.12, TS * 0.6);
      x.strokeStyle = '#5a3d22'; x.lineWidth = 1.4; for (let k = -5; k <= 5; k++) { x.beginPath(); x.moveTo(k * TS * 0.1, -TS * 0.3); x.lineTo(k * TS * 0.1, TS * 0.3); x.stroke(); }
      x.fillStyle = '#4a321c'; x.fillRect(-TS * 0.56, -TS * 0.34, TS * 1.12, TS * 0.07); x.fillRect(-TS * 0.56, TS * 0.27, TS * 1.12, TS * 0.07);
      x.restore();
    }
  },
  // ---- per-frame
  frame() {
    const now = performance.now();
    if (this.camTarget) {
      this.cam.x = U.lerp(this.cam.x, this.camTarget.x, 0.18); this.cam.y = U.lerp(this.cam.y, this.camTarget.y, 0.18);
      if (Math.abs(this.cam.x - this.camTarget.x) < 1 && Math.abs(this.cam.y - this.camTarget.y) < 1) this.camTarget = null;
      this.clampCam(); this.dirty = true;
    }
    this.anim = G && G.heroes && Object.values(G.heroes).some(h => h.anim) ? 1 : 0;
    // portals shimmer: redraw a few times a second while any exist
    if (!this.dirty && !this.anim && !this.floats.length) { if (!(G && G.hasPortals && now - (this._pt || 0) > 90)) return; }
    this._pt = now;
    this.dirty = false;
    const ctx = this.ctx, z = this.cam.z, d = this.dpr; ctx.imageSmoothingQuality = 'high';
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#0d0a07'; ctx.fillRect(0, 0, this.cv.width, this.cv.height);
    if (!this.terr || !this.fog) {
      // the map picture is missing (a failed build): try again every couple of seconds
      if (G && G.W && now - (this._rebuildAt || 0) > 2000) { this._rebuildAt = now; this.buildTerrain(); this.dirty = true; }
      return;
    }
    const ox = this.vw / 2 - this.cam.x * z, oy = this.vh / 2 - this.cam.y * z;
    ctx.setTransform(d * z, 0, 0, d * z, d * ox, d * oy);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.terr, 0, 0);
    // visible tile range
    const x0 = Math.max(0, Math.floor(-ox / z / TS) - 1), y0 = Math.max(0, Math.floor(-oy / z / TS) - 1);
    const x1 = Math.min(G.W - 1, Math.ceil((this.vw - ox) / z / TS) + 1), y1 = Math.min(G.H - 1, Math.ceil((this.vh - oy) / z / TS) + 2);
    // territory tint for owned regions (subtle border dots)
    // objects + heroes sorted by y
    const list = [];
    for (const o of Object.values(G.objs)) if (o.x >= x0 && o.x <= x1 && o.y >= y0 && o.y <= y1) list.push({ y: o.y, o });
    for (const h of Object.values(G.heroes)) if (h.alive) list.push({ y: h.anim ? Math.max(h.anim.fy, h.anim.ty) : h.y, h });
    list.sort((a, b) => a.y - b.y || (a.h ? 1 : -1));
    for (const it of list) it.o ? this.drawObj(ctx, it.o) : this.drawHero(ctx, it.h, now);
    // path
    if (this.path) this.drawPath(ctx);
    // fog
    ctx.imageSmoothingEnabled = true;
    if (this.FR > 1) ctx.drawImage(this.fog, 0, 0, G.W * TS, G.H * TS); else ctx.drawImage(this.fog, -0.5 * TS, -0.5 * TS, G.W * TS + TS, G.H * TS + TS);
    // floats
    this.floats = this.floats.filter(f => now - f.t0 < 1400);
    for (const f of this.floats) { const t = (now - f.t0) / 1400; ctx.globalAlpha = 1 - t; ctx.font = `bold ${TS * 0.32}px "Alegreya Sans",sans-serif`; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#1a120a'; ctx.fillStyle = f.color || '#ffe9a8'; const yy = (f.y + 0.2) * TS - t * TS * 0.8; ctx.strokeText(f.text, (f.x + 0.5) * TS, yy); ctx.fillText(f.text, (f.x + 0.5) * TS, yy); ctx.globalAlpha = 1; }
    // a soft vignette frames the view
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(this.vignette(), 0, 0);
  },
  vignette() {
    const w = this.cv.width, h = this.cv.height;
    if (this._vig && this._vig.width === w && this._vig.height === h) return this._vig;
    const c = this._vig || document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    const g = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.55); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(8,4,2,0.42)');
    x.fillStyle = g; x.fillRect(0, 0, w, h); this._vig = c; return c;
  },
  ownerColor(o) { return o >= 0 ? PLAYER_COLORS[o] : null; },
  drawObj(ctx, o) {
    if (!Art.ok) return this.drawObjLegacy(ctx, o);
    const cx = (o.x + 0.5) * TS, cy = (o.y + 0.5) * TS, s = TS, by = cy + s * 0.42;
    // things you can pick up or visit get a light outline and a glow so they read against detailed ground
    const pick = o.type === 'res' || o.type === 'chest' || o.type === 'artifact';
    const visit = ['mine', 'shrine', 'well', 'stable', 'tower', 'tree', 'refugees', 'rep', 'keytent', 'vault', 'caravan'].includes(o.type);
    const D = k => (pick || visit) ? Art.outlined('d:' + k) || Art.get('d:' + k) : Art.get('d:' + k);
    if (pick || visit) {
      const g = ctx.createRadialGradient(cx, by - s * 0.15, 1, cx, by - s * 0.15, s * (pick ? 0.62 : 0.8));
      g.addColorStop(0, pick ? 'rgba(255,226,140,0.62)' : 'rgba(255,240,205,0.32)'); g.addColorStop(1, 'rgba(255,226,140,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, by - s * 0.15, s * (pick ? 0.62 : 0.8), s * (pick ? 0.45 : 0.5), 0, 0, 7); ctx.fill();
    }
    const flag = this.ownerColor(o.owner) || NEUTRAL_COLOR;
    switch (o.type) {
      case 'town': {
        const f = o.faction, lvl = o.built.fort3 ? 3 : o.built.fort2 ? 2 : 1;
        drawShadow(ctx, cx, by - s * 0.05, s * 1.25, s * 0.38);
        if (lvl >= 2) drawImg(ctx, D('fort'), cx + s * 0.85, by - s * 0.35, s * 0.8, s * 1.45);
        drawImg(ctx, D('fort'), cx - s * 0.2, by - s * 0.55, s * 0.75, s * 1.35);
        drawImg(ctx, D(`town_${f}2`), cx - s * 0.7, by - s * 0.25, s * 1.35, s * 1.25);
        drawImg(ctx, D(`town_${f}`), cx + s * 0.25, by - s * 0.05, s * 1.7, s * 1.55);
        drawImg(ctx, D(`bld_${f}1`), cx - s * 0.85, by + s * 0.2, s * 1.0, s * 0.95);
        if (lvl >= 3) drawImg(ctx, D(`bld_${f}2`), cx + s * 0.95, by + s * 0.22, s * 1.0, s * 0.95);
        drawFlag(ctx, cx - s * 0.18, by - s * 1.85, flag, s * 0.9);
        break;
      }
      case 'fort': drawShadow(ctx, cx, by, s * 0.45, s * 0.12); drawImg(ctx, D('fort'), cx, by, s * 1.0, s * 1.55); drawFlag(ctx, cx + s * 0.02, by - s * 1.45, flag, s * 0.7); break;
      case 'mine': {
        if (o.owner >= 0) { // ownership ring on the ground
          ctx.strokeStyle = flag; ctx.lineWidth = s * 0.07; ctx.globalAlpha = 0.85;
          ctx.beginPath(); ctx.ellipse(cx, by - s * 0.04, s * 0.56, s * 0.2, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
        }
        drawImg(ctx, D('mine_' + o.res), cx, by, s * 1.25, s * 1.1);
        this.badge(ctx, cx - s * 0.36, cy - s * 0.32, RES_ICON[o.res], s);
        if (o.owner >= 0) drawBanner(ctx, cx + s * 0.42, by - s * 0.02, flag, s);
        break;
      }
      case 'res':
        if (o.res === 'gold') drawImg(ctx, D('gold'), cx, by - s * 0.02, s * 0.98, s * 0.72);
        else if (o.res === 'ore') { drawImg(ctx, D('ore'), cx - s * 0.14, by - s * 0.03, s * 0.66, s * 0.58); drawImg(ctx, D('ore'), cx + s * 0.18, by - s * 0.1, s * 0.52, s * 0.46); }
        else if (o.res === 'wood') { ctx.save(); ctx.shadowColor = 'rgba(255,244,214,0.95)'; ctx.shadowBlur = s * 0.12; drawLogs(ctx, cx, by - s * 0.06, s * 1.35); ctx.restore(); }
        else { ctx.save(); ctx.shadowColor = 'rgba(200,235,255,0.95)'; ctx.shadowBlur = s * 0.14; drawCrystals(ctx, cx, by - s * 0.06, s * 1.3); ctx.restore(); }
        this.badge(ctx, cx + s * 0.36, cy - s * 0.34, RES_ICON[o.res], s);
        break;
      case 'chest': drawImg(ctx, D('chest'), cx, by - s * 0.03, s * 0.92, s * 0.78); break;
      case 'monster': {
        const u = UNITS[o.unit]; const hgt = s * (0.8 + u.tier * 0.12);
        drawShadow(ctx, cx, by - s * 0.05, s * 0.36, s * 0.1);
        if (o.guard) { ctx.strokeStyle = 'rgba(200,50,40,0.75)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(cx, by - s * 0.05, s * 0.42, s * 0.14, 0, 0, 7); ctx.stroke(); }
        drawUnit(ctx, o.unit, NEUTRAL_TC, 0, cx, by, s * 1.4, hgt, true);
        break;
      }
      case 'artifact': {
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, s * 0.5); g.addColorStop(0, 'rgba(255,225,130,0.7)'); g.addColorStop(1, 'rgba(255,225,130,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, s * 0.5, 0, 7); ctx.fill();
        drawImg(ctx, D('art_' + o.art), cx, by - s * 0.1, s * 0.6, s * 0.6); break;
      }
      case 'shrine': drawImg(ctx, D('shrine'), cx, by, s * 0.8, s * 1.15); this.badge(ctx, cx + s * 0.3, cy - s * 0.3, STAT_ICON[o.stat], s); break;
      case 'well': drawImg(ctx, D('well'), cx, by, s * 1.0, s * 1.0); break;
      case 'stable': drawImg(ctx, D('stable'), cx, by, s * 1.1, s * 1.0); this.badge(ctx, cx + s * 0.3, cy - s * 0.3, '🐴', s); break;
      case 'tower': drawImg(ctx, D('tower'), cx, by, s * 0.9, s * 1.3); break;
      case 'tree': drawImg(ctx, D('oak'), cx, by + s * 0.05, s * 1.2, s * 1.5); break;
      case 'refugees': drawImg(ctx, D('refugees'), cx, by, s * 1.2, s * 0.95); break;
      case 'rep': drawImg(ctx, D(o.kind), cx, by, s * 1.05, s * 1.05); break;
      case 'caravan': drawImg(ctx, D('refugees'), cx, by, s * 1.15, s * 0.95); this.badge(ctx, cx + s * 0.3, cy - s * 0.32, '🐫', s); break;
      case 'portal': drawPortal(ctx, cx, cy, s, o.pair); break;
      case 'keytent': drawImg(ctx, D('refugees'), cx, by, s * 1.05, s * 0.9); drawFlag(ctx, cx - s * 0.32, by - s * 0.1, KEY_COLOR[o.color], s * 1.2); drawKey(ctx, cx + s * 0.3, cy - s * 0.32, s * 1.25, o.color); break;
      case 'vault': drawVault(ctx, cx, cy, s, o.color, o.opened); break;
    }
  },
  badge(ctx, x, y, e, s) {
    ctx.fillStyle = 'rgba(25,18,10,0.85)'; ctx.beginPath(); ctx.arc(x, y, s * 0.16, 0, 7); ctx.fill();
    ctx.strokeStyle = '#d6b265'; ctx.lineWidth = 1.2; ctx.stroke(); drawEmoji(ctx, e, x, y, s * 0.2);
  },
  drawObjLegacy(ctx, o) {
    const cx = (o.x + 0.5) * TS, cy = (o.y + 0.5) * TS, s = TS;
    switch (o.type) {
      case 'town': drawCastle(ctx, cx, cy + s * 0.42, s * 1.6, this.ownerColor(o.owner) || NEUTRAL_COLOR, o.faction, o.built.fort3 ? 3 : o.built.fort2 ? 2 : 1); break;
      case 'fort': drawFortSprite(ctx, cx, cy + s * 0.42, s * 1.15, this.ownerColor(o.owner) || NEUTRAL_COLOR); break;
      case 'mine': drawMine(ctx, cx, cy, s, o.res, this.ownerColor(o.owner)); break;
      case 'res': drawShadow(ctx, cx, cy + s * 0.22, s * 0.28, s * 0.08); drawEmoji(ctx, RES_ICON[o.res], cx, cy, s * 0.5); break;
      case 'chest': drawChest(ctx, cx, cy, s); break;
      case 'monster': drawToken(ctx, cx, cy, s, UNITS[o.unit].icon, o.guard ? '#c0392b' : '#7d5a3a'); break;
      case 'artifact': drawPlinth(ctx, cx, cy, s, ARTIFACTS[o.art].icon, 'rgba(255,220,120,0.65)'); break;
      case 'shrine': drawPlinth(ctx, cx, cy, s, STAT_ICON[o.stat], 'rgba(150,200,255,0.5)'); break;
      case 'well': drawPlinth(ctx, cx, cy, s, '⛲'); break;
      case 'stable': drawPlinth(ctx, cx, cy, s, '🐴'); break;
      case 'tower': drawPlinth(ctx, cx, cy, s, '🗼'); break;
      case 'tree': drawPlinth(ctx, cx, cy, s, '🌳', 'rgba(255,240,140,0.55)'); break;
      case 'refugees': drawPlinth(ctx, cx, cy, s, '⛺'); break;
      case 'caravan': drawPlinth(ctx, cx, cy, s, '🐫'); break;
      case 'portal': drawPortal(ctx, cx, cy, s, o.pair); break;
      case 'keytent': drawPlinth(ctx, cx, cy, s, '⛺'); drawKey(ctx, cx + s * 0.3, cy - s * 0.32, s, o.color); break;
      case 'vault': drawVault(ctx, cx, cy, s, o.color, o.opened); break;
      case 'rep': drawPlinth(ctx, cx, cy, s, o.kind === 'mercy' ? '🕊️' : '🩸', o.kind === 'mercy' ? 'rgba(220,240,255,0.6)' : 'rgba(200,40,40,0.5)'); break;
    }
  },
  heroPos(h, now) {
    if (!h.anim) return [h.x, h.y];
    const t = U.clamp((now - h.anim.t0) / h.anim.dur, 0, 1);
    if (t >= 1) return [h.anim.tx, h.anim.ty];
    return [U.lerp(h.anim.fx, h.anim.tx, t), U.lerp(h.anim.fy, h.anim.ty, t)];
  },
  drawHero(ctx, h, now) {
    const [x, y] = this.heroPos(h, now); const cx = (x + 0.5) * TS, cy = (y + 0.5) * TS, s = TS;
    const col = PLAYER_COLORS[h.owner];
    const sel = Game.sel === h;
    if (sel) { const g = ctx.createRadialGradient(cx, cy + s * 0.3, 2, cx, cy + s * 0.3, s * 0.7); g.addColorStop(0, 'rgba(255,225,140,0.45)'); g.addColorStop(1, 'rgba(255,225,140,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.3, s * 0.7, s * 0.32, 0, 0, 7); ctx.fill(); }
    drawShadow(ctx, cx, cy + s * 0.3, s * 0.34, s * 0.1);
    ctx.strokeStyle = col; ctx.lineWidth = sel ? 4 : 2.5; ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.3, s * 0.36, s * 0.13, 0, 0, Math.PI * 2); ctx.stroke();
    if (sel) { ctx.strokeStyle = 'rgba(255,230,150,0.9)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.3, s * 0.44, s * 0.17, 0, 0, Math.PI * 2); ctx.stroke(); }
    const spr = Art.ok && h.key ? Art.tinted('h:' + h.key, col) : null;
    if (spr) { drawImg(ctx, spr, cx, cy + s * 0.36, s * 1.35, s * 1.2); drawFlag(ctx, cx + s * 0.34, cy + s * 0.2, col, s * 0.8); }
    else { drawEmoji(ctx, '🏇', cx, cy - s * 0.02, s * 0.66); drawFlag(ctx, cx + s * 0.22, cy + s * 0.1, col, s * 0.8); }
  },
  drawPath(ctx) {
    const p = this.path;
    for (let k = 1; k < p.steps.length; k++) {
      const [x, y, ok] = p.steps[k]; const cx = (x + 0.5) * TS, cy = (y + 0.5) * TS;
      const last = k === p.steps.length - 1;
      ctx.fillStyle = ok ? '#7fe07a' : '#e8665a'; ctx.strokeStyle = '#1b130b'; ctx.lineWidth = 1.5;
      if (last) { ctx.beginPath(); ctx.arc(cx, cy, TS * 0.16, 0, 7); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx - 5, cy - 5); ctx.lineTo(cx + 5, cy + 5); ctx.moveTo(cx + 5, cy - 5); ctx.lineTo(cx - 5, cy + 5); ctx.stroke(); }
      else { ctx.beginPath(); ctx.arc(cx, cy, TS * 0.08, 0, 7); ctx.fill(); ctx.stroke(); }
    }
  },
  addFloat(x, y, text, color) { this.floats.push({ x, y, text, color, t0: performance.now() }); },
  // ---- input
  screenToTile(sx, sy) { const z = this.cam.z; const wx = (sx - this.vw / 2) / z + this.cam.x, wy = (sy - this.vh / 2) / z + this.cam.y; return [Math.floor(wx / TS), Math.floor(wy / TS)]; },
  bindInput() {
    const cv = this.cv; const pts = new Map(); let pan = null, pinch = null, moved = false;
    cv.addEventListener('pointerdown', e => {
      cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) { pan = { x: e.clientX, y: e.clientY, cx: this.cam.x, cy: this.cam.y }; moved = false; }
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: this.cam.z }; moved = true; }
    });
    cv.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2 && pinch) { const [a, b] = [...pts.values()]; this.cam.z = U.clamp(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, 0.45, 2.2); this.clampCam(); this.dirty = true; return; }
      if (pan && pts.size === 1) {
        const dx = e.clientX - pan.x, dy = e.clientY - pan.y;
        if (Math.abs(dx) + Math.abs(dy) > 9) moved = true;
        if (moved) { this.camTarget = null; this.cam.x = pan.cx - dx / this.cam.z; this.cam.y = pan.cy - dy / this.cam.z; this.clampCam(); this.dirty = true; }
      }
    });
    const up = e => {
      if (!pts.has(e.pointerId)) return; pts.delete(e.pointerId);
      if (pts.size === 0) {
        if (!moved && pan) { const r = cv.getBoundingClientRect(); const [tx, ty] = this.screenToTile(e.clientX - r.left, e.clientY - r.top); if (tx >= 0 && ty >= 0 && tx < G.W && ty < G.H) Game.onTileTap(tx, ty); }
        pan = null; pinch = null;
      } else if (pts.size === 1) { const [a] = [...pts.values()]; pan = { x: a.x, y: a.y, cx: this.cam.x, cy: this.cam.y }; pinch = null; }
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); this.cam.z = U.clamp(this.cam.z * (e.deltaY < 0 ? 1.12 : 0.89), 0.45, 2.2); this.clampCam(); this.dirty = true; }, { passive: false });
  },
};

function drawTree(x, px, by, s, t, rng) {
  x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.ellipse(px, by, s * 0.35, s * 0.12, 0, 0, 7); x.fill();
  if (t === 'dead') {
    x.strokeStyle = '#3a3030'; x.lineWidth = s * 0.09; x.lineCap = 'round';
    x.beginPath(); x.moveTo(px, by); x.lineTo(px, by - s * 0.9); x.moveTo(px, by - s * 0.5); x.lineTo(px - s * 0.3, by - s * 0.8); x.moveTo(px, by - s * 0.65); x.lineTo(px + s * 0.28, by - s * 0.95); x.stroke();
    x.fillStyle = 'rgba(70,90,60,0.6)'; x.beginPath(); x.arc(px - s * 0.1, by - s * 0.85, s * 0.18, 0, 7); x.fill(); return;
  }
  if (t === 'waste') {
    x.fillStyle = '#5b6b2e'; x.beginPath(); x.arc(px, by - s * 0.2, s * 0.28, 0, 7); x.fill();
    x.fillStyle = '#7a8a3c'; x.beginPath(); x.arc(px - s * 0.08, by - s * 0.27, s * 0.16, 0, 7); x.fill(); return;
  }
  const pine = t === 'snow' || (t === 'dirt' && rng() < 0.7) || rng() < 0.3;
  x.fillStyle = '#5a3d22'; x.fillRect(px - s * 0.05, by - s * 0.3, s * 0.1, s * 0.3);
  if (pine) {
    const cols = t === 'snow' ? ['#2f5a4a', '#3c6d5a'] : ['#2c5a2a', '#3d7334'];
    for (let k = 0; k < 3; k++) { const yy = by - s * 0.25 - k * s * 0.25, w = s * (0.42 - k * 0.1); x.fillStyle = cols[k % 2]; x.beginPath(); x.moveTo(px - w, yy); x.lineTo(px, yy - s * 0.42); x.lineTo(px + w, yy); x.fill(); }
    if (t === 'snow') { x.fillStyle = 'rgba(255,255,255,0.85)'; x.beginPath(); x.moveTo(px - s * 0.12, by - s * 0.88); x.lineTo(px, by - s * 1.08); x.lineTo(px + s * 0.12, by - s * 0.88); x.fill(); }
  } else {
    x.fillStyle = '#2f6a2a'; x.beginPath(); x.arc(px, by - s * 0.55, s * 0.36, 0, 7); x.fill();
    x.fillStyle = '#438a35'; x.beginPath(); x.arc(px - s * 0.1, by - s * 0.65, s * 0.22, 0, 7); x.fill();
    x.fillStyle = 'rgba(255,255,200,0.15)'; x.beginPath(); x.arc(px - s * 0.14, by - s * 0.72, s * 0.1, 0, 7); x.fill();
  }
}
function drawMountain(x, px, by, s, t, rng) {
  const base = t === 'waste' ? [150, 90, 60] : t === 'dead' ? [95, 88, 100] : t === 'snow' ? [150, 160, 175] : [130, 120, 105];
  const peaks = rng() < 0.5 ? [[0, 1.15, 1.25]] : [[-0.22, 0.95, 0.8], [0.2, 1.1, 0.9]];
  x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.ellipse(px, by - s * 0.05, s * 0.62, s * 0.16, 0, 0, 7); x.fill();
  for (const [ox, hgt, wd] of peaks) {
    const cx = px + ox * s, top = by - s * hgt, w = s * 0.55 * wd;
    x.fillStyle = shade(base, 1.1); x.beginPath(); x.moveTo(cx - w, by); x.lineTo(cx, top); x.lineTo(cx, by); x.fill();
    x.fillStyle = shade(base, 0.72); x.beginPath(); x.moveTo(cx, top); x.lineTo(cx + w, by); x.lineTo(cx, by); x.fill();
    if (t !== 'waste') { x.fillStyle = '#f2f4f7'; x.beginPath(); x.moveTo(cx - w * 0.3, top + s * hgt * 0.3); x.lineTo(cx, top); x.lineTo(cx + w * 0.3, top + s * hgt * 0.3); x.lineTo(cx + w * 0.1, top + s * hgt * 0.24); x.lineTo(cx - w * 0.05, top + s * hgt * 0.33); x.fill(); }
  }
}
function drawRock(x, px, by, s, t, rng) {
  const base = t === 'waste' ? [140, 95, 70] : [125, 120, 115];
  x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.ellipse(px, by, s * 0.6, s * 0.18, 0, 0, 7); x.fill();
  x.fillStyle = shade(base, 0.85); x.beginPath(); x.ellipse(px, by - s * 0.25, s * 0.5, s * 0.35, 0, 0, 7); x.fill();
  x.fillStyle = shade(base, 1.15); x.beginPath(); x.ellipse(px - s * 0.12, by - s * 0.35, s * 0.25, s * 0.17, -0.3, 0, 7); x.fill();
}

function drawLogs(ctx, cx, by, s) {
  drawShadow(ctx, cx, by, s * 0.32, s * 0.08);
  const logs = [[-0.14, 0], [0.14, 0], [0, -0.13]];
  for (const [ox, oy] of logs) {
    const x = cx + ox * s, y = by - s * 0.08 + oy * s;
    const g = ctx.createLinearGradient(0, y - s * 0.06, 0, y + s * 0.06); g.addColorStop(0, '#8a5a2e'); g.addColorStop(1, '#4e3018');
    ctx.fillStyle = g; ctx.fillRect(x - s * 0.2, y - s * 0.06, s * 0.3, s * 0.12);
    ctx.fillStyle = '#d8b07a'; ctx.beginPath(); ctx.ellipse(x + s * 0.1, y, s * 0.035, s * 0.06, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#9b6e3c'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.ellipse(x + s * 0.1, y, s * 0.018, s * 0.03, 0, 0, 7); ctx.stroke();
  }
}
function drawCrystals(ctx, cx, by, s) {
  drawShadow(ctx, cx, by, s * 0.28, s * 0.08);
  const sh = [[-0.12, 0.28, -0.25], [0.02, 0.4, 0.05], [0.14, 0.25, 0.3]];
  for (const [ox, hh, rot] of sh) {
    ctx.save(); ctx.translate(cx + ox * s, by); ctx.rotate(rot);
    const g = ctx.createLinearGradient(-s * 0.06, 0, s * 0.06, 0); g.addColorStop(0, '#bfe9ff'); g.addColorStop(0.5, '#4aa3e8'); g.addColorStop(1, '#1d4f9a');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-s * 0.06, 0); ctx.lineTo(-s * 0.05, -hh * s * 0.75); ctx.lineTo(0, -hh * s); ctx.lineTo(s * 0.05, -hh * s * 0.75); ctx.lineTo(s * 0.06, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 0.8; ctx.stroke(); ctx.restore();
  }
}

// Large owner banner: tall pole with a swallow-tailed flag
function drawBanner(ctx, x, by, color, s) {
  const top = by - s * 1.05, fw = s * 0.5, fh = s * 0.34;
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x, by, s * 0.08, s * 0.03, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#2b1f14'; ctx.lineWidth = s * 0.06; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, by); ctx.lineTo(x, top); ctx.stroke();
  ctx.fillStyle = '#e2c26a'; ctx.beginPath(); ctx.arc(x, top - s * 0.02, s * 0.045, 0, 7); ctx.fill();
  const g = ctx.createLinearGradient(x, top, x + fw, top + fh); g.addColorStop(0, color); g.addColorStop(1, shade(hexRgb(color), 0.7));
  ctx.fillStyle = g; ctx.beginPath();
  ctx.moveTo(x, top + s * 0.02); ctx.quadraticCurveTo(x + fw * 0.5, top - s * 0.03, x + fw, top + s * 0.04);
  ctx.lineTo(x + fw * 0.72, top + fh * 0.55); ctx.lineTo(x + fw, top + fh + s * 0.02);
  ctx.quadraticCurveTo(x + fw * 0.5, top + fh - s * 0.02, x, top + fh); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(20,12,6,0.85)'; ctx.lineWidth = Math.max(1, s * 0.025); ctx.lineCap = 'butt'; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = Math.max(1, s * 0.02); ctx.beginPath(); ctx.moveTo(x + s * 0.03, top + s * 0.06); ctx.lineTo(x + fw * 0.6, top + s * 0.05); ctx.stroke();
}
