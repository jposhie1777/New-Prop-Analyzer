'use strict';
// ===== Shared helpers =====
const U = {
  rand(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); },
  pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; },
  chance(p) { return Math.random() < p; },
  shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; },
  clamp(v, a, b) { return v < a ? a : v > b ? b : v; },
  cheb(ax, ay, bx, by) { return Math.max(Math.abs(ax - bx), Math.abs(ay - by)); },
  fmt(n) { return Math.round(n).toLocaleString('en-US'); },
  esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); },
  sleep(ms) { return new Promise(r => setTimeout(r, ms)); },
  lerp(a, b, t) { return a + (b - a) * t; },
  ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; },
  seeded(seed) {
    let a = seed >>> 0;
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  },
  // Smooth value noise in [0,1]
  noise(rng, W, H, cell) {
    const gw = Math.ceil(W / cell) + 2, gh = Math.ceil(H / cell) + 2;
    const g = []; for (let i = 0; i < gw * gh; i++) g.push(rng());
    return (x, y) => {
      const fx = x / cell, fy = y / cell, ix = Math.floor(fx), iy = Math.floor(fy);
      const tx = fx - ix, ty = fy - iy, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const a = g[iy * gw + ix], b = g[iy * gw + ix + 1], c = g[(iy + 1) * gw + ix], d = g[(iy + 1) * gw + ix + 1];
      return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
    };
  },
  costStr(cost, have) {
    const parts = [];
    for (const r of RES) if (cost[r]) {
      const short = have && (have[r] || 0) < cost[r];
      parts.push(`<span class="cost${short ? ' short' : ''}">${Royal.icon(r)} ${U.fmt(cost[r])}</span>`);
    }
    return parts.join(' ') || '<span class="cost">Free</span>';
  },
  canAfford(res, cost, mult = 1) { for (const r of RES) if ((cost[r] || 0) * mult > (res[r] || 0)) return false; return true; },
  pay(res, cost, mult = 1) { for (const r of RES) res[r] = (res[r] || 0) - (cost[r] || 0) * mult; },
  maxAfford(res, cost) { let m = Infinity; for (const r of RES) if (cost[r]) m = Math.min(m, Math.floor((res[r] || 0) / cost[r])); return m === Infinity ? 0 : m; },
  // "Few", "Pack" style counts like the genre convention
  countWord(n) {
    if (n < 5) return 'A few'; if (n < 10) return 'Several'; if (n < 20) return 'A pack of';
    if (n < 50) return 'Lots of'; if (n < 100) return 'A horde of'; if (n < 250) return 'A throng of'; return 'A legion of';
  },
};

class Heap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(item, pri) {
    const a = this.a; a.push([pri, item]); let i = a.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; }
  }
  pop() {
    const a = this.a; const top = a[0]; const last = a.pop();
    if (a.length) {
      a[0] = last; let i = 0;
      for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; }
    }
    return top[1];
  }
}

// ===== Generic modal dialog (Promise based) =====
const UI = {
  dialog({ title, body = '', buttons = [{ label: 'OK', value: true }], cls = '' }) {
    return new Promise(resolve => {
      const wrap = document.createElement('div');
      wrap.className = 'modal-wrap';
      wrap.innerHTML = `<div class="modal ${cls}" role="dialog" aria-modal="true">
        ${title ? `<h2>${title}</h2>` : ''}<div class="modal-body">${body}</div>
        <div class="modal-actions"></div></div>`;
      const act = wrap.querySelector('.modal-actions');
      buttons.forEach(b => {
        const el = document.createElement('button');
        el.className = 'btn' + (b.primary ? ' primary' : '') + (b.danger ? ' danger' : '');
        el.innerHTML = b.label; el.disabled = !!b.disabled;
        el.onclick = () => { wrap.remove(); resolve(b.value); };
        act.appendChild(el);
      });
      document.getElementById('modals').appendChild(wrap);
      const first = act.querySelector('.btn.primary') || act.querySelector('.btn');
      if (first) setTimeout(() => first.focus({ preventScroll: true }), 30);
      if (wrap.onmount) wrap.onmount(wrap);
      UI._last = wrap;
    });
  },
  // Dialog that lets caller wire up interactive body; returns {el, close(v), promise}
  panel(html, cls = '') {
    const wrap = document.createElement('div');
    wrap.className = 'modal-wrap';
    wrap.innerHTML = `<div class="modal ${cls}" role="dialog" aria-modal="true">${html}</div>`;
    document.getElementById('modals').appendChild(wrap);
    let resolve; const promise = new Promise(r => resolve = r);
    return { el: wrap, promise, close(v) { wrap.remove(); resolve(v); } };
  },
  toast(msg, ms = 2200) {
    const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = msg;
    document.getElementById('toasts').appendChild(t);
    setTimeout(() => t.classList.add('out'), ms); setTimeout(() => t.remove(), ms + 400);
  },
};

// ===== Diagnostics: keep the game running after an unexpected error and show what it was =====
const Diag = {
  seen: new Set(), log: [],
  msg(e) { const m = e && (e.message || (typeof e === 'string' ? e : '')); return String(m || '').replace(/\s+/g, ' ').slice(0, 140); },
  report(where, e, quiet) {
    const m = this.msg(e) || (e && e.name) || 'unknown error';
    const line = where + ': ' + m; this.log.push({ t: Date.now(), line, stack: e && e.stack ? String(e.stack).slice(0, 600) : '' });
    if (this.log.length > 30) this.log.shift();
    try { console.error('[Emberfall]', line, e); } catch (x) { /* no console */ }
    if (quiet || this.seen.has(line) || this.seen.size >= 4) return; this.seen.add(line);
    try { UI.toast('⚠️ Problem (' + line + '). The game kept going; a screenshot of this helps fix it.', 7000); } catch (x) { /* UI not ready */ }
  },
};
window.addEventListener('error', ev => Diag.report('script', ev.error || ev.message));
window.addEventListener('unhandledrejection', ev => Diag.report('task', ev.reason));

// Ask every 2D canvas for the browser's best image smoothing (Safari defaults to a blocky low quality)
(function () {
  const orig = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, opts) { const c = orig.call(this, type, opts); if (c && type === '2d' && 'imageSmoothingQuality' in c) c.imageSmoothingQuality = 'high'; return c; };
})();
