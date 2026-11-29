'use strict';
// ===== Sound: effects and gentle music, all synthesised with Web Audio (no audio files) =====
const Sound = {
  ctx: null, master: null, sfx: null, mus: null, noiseBuf: null, mood: null, timer: null, bar: 0,
  // browsers only allow audio after the player touches the page
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try {
      const c = this.ctx = new AC();
      this.master = c.createGain(); this.master.gain.value = 0.9; this.master.connect(c.destination);
      this.sfx = c.createGain(); this.sfx.gain.value = Settings.sound ? 0.55 : 0; this.sfx.connect(this.master);
      this.mus = c.createGain(); this.mus.gain.value = Settings.music ? 0.16 : 0; this.mus.connect(this.master);
      const n = c.sampleRate; this.noiseBuf = c.createBuffer(1, n, n); const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      if (this.mood) this.music(this.mood, true);
    } catch (e) { this.ctx = null; }
  },
  setSound(on) { Settings.set('sound', on); if (this.sfx) this.sfx.gain.value = on ? 0.55 : 0; },
  setMusic(on) { Settings.set('music', on); if (this.mus) this.mus.gain.setTargetAtTime(on ? 0.16 : 0, this.ctx.currentTime, 0.3); if (on && this.mood) this.music(this.mood, true); },
  // ---- building blocks
  tone(freq, t, dur, { type = 'sine', vol = 0.3, attack = 0.005, slide = 0, out = this.sfx, filter = 0 } = {}) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o; if (filter) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filter; o.connect(f); node = f; }
    node.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
  },
  noise(t, dur, { vol = 0.3, freq = 1200, q = 0.8, type = 'bandpass', sweep = 0, out = this.sfx } = {}) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q; if (sweep) f.frequency.exponentialRampToValueAtTime(freq * sweep, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  },
  // ---- effects
  play(name) {
    if (!this.ctx || !Settings.sound) return;
    try {
      const t = this.ctx.currentTime + 0.01;
      switch (name) {
        case 'click': this.tone(880, t, 0.05, { type: 'triangle', vol: 0.08 }); break;
        case 'hit': this.noise(t, 0.14, { vol: 0.5, freq: 900, q: 0.7 }); this.tone(110, t, 0.16, { type: 'triangle', vol: 0.4, slide: 0.5 }); break;
        case 'bighit': this.noise(t, 0.25, { vol: 0.6, freq: 500, q: 0.6 }); this.tone(70, t, 0.3, { type: 'sine', vol: 0.6, slide: 0.45 }); break;
        case 'shoot': this.noise(t, 0.22, { vol: 0.28, freq: 2500, q: 2, sweep: 0.3 }); break;
        case 'miss': this.noise(t, 0.18, { vol: 0.18, freq: 3000, q: 3, sweep: 0.5 }); break;
        case 'die': this.tone(220, t, 0.5, { type: 'sawtooth', vol: 0.12, slide: 0.35, filter: 900 }); this.noise(t, 0.35, { vol: 0.25, freq: 300 }); break;
        case 'spell': for (let k = 0; k < 5; k++) this.tone(660 * Math.pow(1.26, k), t + k * 0.05, 0.4, { type: 'sine', vol: 0.12 }); this.noise(t, 0.5, { vol: 0.08, freq: 6000, q: 1, sweep: 0.4 }); break;
        case 'heal': [523, 659, 784].forEach((f, k) => this.tone(f, t + k * 0.07, 0.45, { vol: 0.12 })); break;
        case 'win': [392, 523, 659, 784, 1046].forEach((f, k) => this.tone(f, t + k * 0.11, 0.7, { type: 'triangle', vol: 0.18 })); break;
        case 'lose': [392, 349, 311, 262].forEach((f, k) => this.tone(f, t + k * 0.22, 0.8, { type: 'triangle', vol: 0.16, filter: 1500 })); break;
        case 'level': [523, 659, 784, 1046, 1318].forEach((f, k) => this.tone(f, t + k * 0.08, 0.5, { type: 'square', vol: 0.06, filter: 3000 })); break;
        case 'coin': this.tone(1318, t, 0.08, { type: 'square', vol: 0.05 }); this.tone(1760, t + 0.07, 0.18, { type: 'square', vol: 0.05 }); break;
        case 'treasure': for (let k = 0; k < 7; k++) this.tone(1046 * Math.pow(1.12, k), t + k * 0.06, 0.35, { vol: 0.09 }); break;
        case 'build': this.noise(t, 0.08, { vol: 0.4, freq: 400 }); this.noise(t + 0.18, 0.08, { vol: 0.4, freq: 450 }); this.tone(196, t + 0.36, 0.5, { type: 'triangle', vol: 0.15 }); break;
        case 'step': this.noise(t, 0.05, { vol: 0.07, freq: 700, q: 1 }); break;
        case 'event': [294, 440, 587].forEach((f, k) => this.tone(f, t + k * 0.14, 0.9, { type: 'triangle', vol: 0.14, filter: 2000 })); break;
        case 'week': [262, 330, 392, 523].forEach((f, k) => this.tone(f, t + k * 0.16, 1.0, { type: 'triangle', vol: 0.14, filter: 2400 })); break;
      }
    } catch (e) { /* audio hiccup */ }
  },
  // ---- music: slow generated chord pads with a sparse melody; battle mood is darker and pulses
  MOODS: {
    map:    { bar: 4.2, chords: [[50, 57, 62, 65], [46, 53, 58, 62], [41, 48, 53, 57], [48, 55, 60, 64]], scale: [62, 64, 65, 67, 69, 72, 74], drum: false, wave: 'sine' },
    battle: { bar: 2.6, chords: [[45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 59], [40, 47, 52, 56]], scale: [57, 59, 60, 62, 64, 65, 69], drum: true, wave: 'triangle' },
    town:   { bar: 4.8, chords: [[48, 55, 60, 64], [45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 59]], scale: [60, 62, 64, 67, 69, 72], drum: false, wave: 'sine' },
  },
  music(mood, force) {
    if (this.mood === mood && !force && this.timer) return; this.mood = mood;
    clearInterval(this.timer); this.timer = null;
    if (!this.ctx || !Settings.music || !mood) return;
    const M = this.MOODS[mood]; this.bar = 0;
    const midi = n => 440 * Math.pow(2, (n - 69) / 12);
    const playBar = () => {
      if (document.hidden || !Settings.music) return;
      try {
        const t = this.ctx.currentTime + 0.05, ch = M.chords[this.bar++ % M.chords.length];
        ch.forEach((n, k) => this.tone(midi(n), t, M.bar * 1.15, { type: M.wave, vol: k ? 0.09 : 0.14, attack: M.bar * 0.3, out: this.mus, filter: 1400 }));
        const notes = M.drum ? 4 : 2;
        for (let k = 0; k < notes; k++) if (Math.random() < 0.6) this.tone(midi(U.pick(M.scale) + 12), t + (k + Math.random() * 0.3) * M.bar / notes, 0.9, { type: 'triangle', vol: 0.07, out: this.mus, filter: 2600 });
        if (M.drum) for (let k = 0; k < 4; k++) { this.tone(60, t + k * M.bar / 4, 0.25, { vol: k % 2 ? 0.12 : 0.22, slide: 0.5, out: this.mus }); }
      } catch (e) { /* audio hiccup */ }
    };
    playBar(); this.timer = setInterval(playBar, M.bar * 1000);
  },
};
['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, () => Sound.unlock(), { capture: true }));
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.btn, .tab, .tile, .pick, .mis, .camp-tile, .fac, .slot, .hbtn')) Sound.play('click'); }, true);
