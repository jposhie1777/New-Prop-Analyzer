'use strict';
// ===== Art loader: sprites, portraits, terrain decals and ground textures =====
// Original sprite, item and terrain art: Battle for Wesnoth artists (wesnoth.org), GPL v2 or later.
const NEUTRAL_TC = '#8f6a3c';
const Art = {
  imgs: {}, meta: null, ok: false, cache: new Map(), patterns: new Map(),
  async load(onProgress) {
    try { const r = await fetch('art/meta.json', { cache: 'no-cache' }); this.meta = await r.json(); } catch (e) { return false; }
    const list = [];
    const ext = this.meta.hd ? 'webp' : 'png'; // sharp neural-upscaled art when available
    for (const k in this.meta.units) list.push(['u:' + k, `art/units/${k}.${ext}`]);
    for (const k in this.meta.heroes) list.push(['h:' + k, `art/heroes/${k.replace(':', '_')}.${ext}`]);
    for (const k in this.meta.decals) list.push(['d:' + k, `art/decals/${k}.${ext}`]);
    for (const t of ['grass', 'dirt', 'waste', 'snow', 'dead', 'road', 'water', 'sand']) list.push(['g:' + t, `art/ground/${t}.jpg`]);
    try { await Royal.load(this,onProgress); } catch (error) { console.warn('Loading individual textures', error); }
    let done = 0; const hd = this.meta.hd || 1;
    await Promise.all(list.filter(([k])=>!this.imgs[k]).map(([k, src]) => new Promise(res => {
      const im = new Image(); let fallback = false;
      im.onload = () => {
        // an original small image standing in for a sharp one is scaled up to the size the game expects
        this.imgs[k] = fallback && hd > 1 ? this.enlarge(im, hd) : im; done++; onProgress && onProgress(done / list.length); res();
      };
      im.onerror = () => { if (!fallback && src.endsWith('.webp') && !src.includes('/portraits/')) { fallback = true; im.src = src.replace(/\.webp$/, '.png'); return; } done++; res(); };
      im.src = src;
    })));
    this.ok = Object.keys(this.imgs).length > list.length * 0.8;
    return this.ok;
  },
  get(k) { return this.imgs[k] || null; },
  outlined(k) {
    const key = 'ol|' + k; if (this.cache.has(key)) return this.cache.get(key);
    const im = this.imgs[k]; if (!im) return null;
    const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, p = Math.round(Math.max(w, h) * 0.035) + 2;
    const c = document.createElement('canvas'); c.width = w + p * 2; c.height = h + p * 2; const x = c.getContext('2d');
    const ring = (r, col) => { const t = document.createElement('canvas'); t.width = c.width; t.height = c.height; const tx = t.getContext('2d');
      for (let a = 0; a < 16; a++) tx.drawImage(im, p + Math.cos(a / 16 * Math.PI * 2) * r, p + Math.sin(a / 16 * Math.PI * 2) * r);
      tx.globalCompositeOperation = 'source-in'; tx.fillStyle = col; tx.fillRect(0, 0, t.width, t.height); x.drawImage(t, 0, 0); t.width = t.height = 0; };
    ring(p, 'rgba(8,19,30,0.72)'); ring(p * 0.48, 'rgba(255,212,122,0.9)');
    x.drawImage(im, p, p); this.cache.set(key, c); return c;
  },
  enlarge(im, k) { const c = document.createElement('canvas'); c.width = im.naturalWidth * k; c.height = im.naturalHeight * k; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); return c; },
  // Recolour the magenta "team colour" areas of a sprite
  tinted(k, color) {
    const key = k + '|' + color; if (this.cache.has(key)) return this.cache.get(key);
    const im = this.imgs[k]; if (!im) return null;
    const c = document.createElement('canvas'); c.width = im.naturalWidth || im.width; c.height = im.naturalHeight || im.height;
    const x = c.getContext('2d'); x.drawImage(im, 0, 0);
    try {
      const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
      const n = parseInt(color.slice(1), 16), tr = n >> 16 & 255, tg = n >> 8 & 255, tb = n & 255;
      for (let i = 0; i < p.length; i += 4) {
        const r = p[i], g = p[i + 1], b = p[i + 2];
        if (!p[i + 3] || !(r > g + 40 && b > g + 20 && r >= b * 0.75)) continue;
        const lum = Math.min(1.25, (r + b) / 2 / 200), w = Math.max(0, (g - 70) / 185);
        p[i] = Math.min(255, tr * lum * (1 - w) + 255 * w); p[i + 1] = Math.min(255, tg * lum * (1 - w) + 255 * w); p[i + 2] = Math.min(255, tb * lum * (1 - w) + 255 * w);
      }
      x.putImageData(d, 0, 0);
    } catch (e) { /* tainted canvas: keep original */ }
    this.cache.set(key, c); return c;
  },
  pattern(ctx, t, scale = 0.7) {
    const im = this.imgs['g:' + t]; if (!im) return null;
    const p = ctx.createPattern(im, 'repeat');
    // larger texture images keep a similar on-screen detail size, with a slightly longer repeat
    const k = scale * (im.width > 500 ? 432 / im.width * 1.35 : 1);
    if (p && p.setTransform && typeof DOMMatrix !== 'undefined') p.setTransform(new DOMMatrix().scale(k));
    return p;
  },
  portraitSrc(uid) { return `art/portraits/${uid}.webp`; },
  heroSrc(h) { return h && h.key ? `art/portraits/hero_${h.key.replace(':', '_')}.webp` : ''; },
};
// Bottom-anchored image draw: fits inside (maxW, maxH), keeping aspect
function drawImg(ctx, img, cx, by, maxW, maxH, flip) {
  if (!img) return 0;
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const s = Math.min(maxW / iw, maxH / ih); const w = iw * s, h = ih * s;
  if (flip) { ctx.save(); ctx.translate(cx, 0); ctx.scale(-1, 1); ctx.drawImage(img, -w / 2, by - h, w, h); ctx.restore(); }
  else ctx.drawImage(img, cx - w / 2, by - h, w, h);
  return h;
}
// DOM helpers (fall back to emoji when art is unavailable)
function pimg(uid, cls = '') {
  if (!Art.ok) return `<span class="emo ${cls}">${UNITS[uid].icon}</span>`;
  return Royal.portrait(uid,UNITS[uid].name,cls) || `<img class="pimg ${cls}" src="${Art.portraitSrc(uid)}" alt="${U.esc(UNITS[uid].name)}" draggable="false">`;
}
function himg(h, cls = '') {
  if (!Art.ok || !h.key) return `<span class="emo ${cls}">${h.pic}</span>`;
  return Royal.portrait("hero_"+h.key.replace(":","_"),h.name,cls) || `<img class="pimg ${cls}" src="${Art.heroSrc(h)}" alt="${U.esc(h.name)}" draggable="false">`;
}
function heroKeyImg(key, cls = '') {
  const [f, i] = key.split(':'); return himg({ key, pic: HEROES[f][+i].pic, name: HEROES[f][+i].name }, cls);
}
// ---- animated unit sheets (frame 0 = standing; meta lists melee/ranged/defend/die frames)
function unitMeta(uid) { const m = Art.meta && Art.meta.units && Art.meta.units[uid]; return m && m.fw ? m : null; }
function unitFrames(uid, kind) { const m = unitMeta(uid); return m && m[kind] ? m[kind] : []; }
Art.silhouette = function (uid, color) {
  const key = 'sil|' + uid + '|' + color; if (this.cache.has(key)) return this.cache.get(key);
  const src = this.tinted('u:' + uid, color); if (!src) return null;
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const x = c.getContext('2d');
  x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  this.cache.set(key, c); return c;
};
// Draws one frame so the standing pose's feet sit at (cx, by) and its body fits maxW x maxH
function drawUnit(ctx, uid, color, frame, cx, by, maxW, maxH, flip, rot, sheetOverride) {
  const sheet = sheetOverride || Art.tinted('u:' + uid, color); if (!sheet) return 0;
  const m = unitMeta(uid);
  if (!m) { // a single painted image: poses come from rotation and squash set by the caller
    const iw = sheet.naturalWidth || sheet.width, ih = sheet.naturalHeight || sheet.height; const s = Math.min(maxW / iw, maxH / ih); const w = iw * s, h = ih * s;
    ctx.save(); ctx.translate(cx, by); if (rot) ctx.rotate(rot); if (flip) ctx.scale(-1, 1); ctx.drawImage(sheet, -w / 2, -h, w, h); ctx.restore(); return h;
  }
  const bb = m.bb, bw = bb[2] - bb[0], bh = bb[3] - bb[1];
  const s = Math.min(maxW / bw, maxH / bh); const f = U.clamp(frame | 0, 0, m.n - 1);
  ctx.save(); ctx.translate(cx, by); if (rot) ctx.rotate(rot); if (flip) ctx.scale(-1, 1);
  ctx.drawImage(sheet, f * m.fw, 0, m.fw, m.fh, -((bb[0] + bb[2]) / 2) * s, -bb[3] * s, m.fw * s, m.fh * s);
  ctx.restore(); return bh * s;
}
