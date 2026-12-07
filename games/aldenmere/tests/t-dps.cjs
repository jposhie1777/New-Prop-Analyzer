const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); p.on('dialog', d => d.accept());
  await p.goto('http://localhost:8766/aldenmere/'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.click('#t-new'); await p.waitForTimeout(2000);
  for (const [z, key, diff, lv] of [['sanctum', 0, 0, 20], ['stronghold', 0, 0, 16], ['crypt', 0, 0], ['obsidian', 0, 2], ['obsidian', 7, 2], ['obsidian', 15, 2], ['eclipse', 0, 0]]) console.log(await p.evaluate(([z, key, diff, lv]) => { const q = Sim.player(); q.level = lv || 50; Sim.recalc(q);
    // gear the hero like a fresh level 50 in rare gear
    for (const s of CLASS_SLOTS[q.cls]) q.gear[s] = Sim.makeItem(s, q.level + 2, 3, 'dps'); Sim.recalc(q); q.hp = q.hpMax;
    Sim.travel(z, { party: true, role: 'dps', diff, key }); const s = Sim.s; const boss = s.ents.filter(e => e.boss).pop(); for (const e of s.ents) if (e.kind === 'mob' && e !== boss) { e.hp = 0; e.state = 'dead'; e.respawn = 1e9; }
    boss.x = q.x + 3; boss.y = q.y; boss.home = { x: boss.x, y: boss.y }; boss.mech = ['slam']; const hp0 = boss.hp; q.target = boss.id; q.auto = true; Sim.aggro(boss, s.ents.find(e => e.role === 'tank') || q);
    let t = 0, dead = 0; for (; t < 90 && boss.hp > 0; t += 0.1) { Sim.update(0.1); q.hp = q.hpMax; for (const a of s.ents) if (a.kind === 'ally' && a.dead) dead++; }
    const dps = (hp0 - boss.hp) / t; return `${z} +${key} d${diff}: boss ${boss.type} hp ${hp0}; party dps ${Math.round(dps)} -> ${Math.round(hp0 / dps)}s to kill; ally deaths(ticks) ${dead}`; }, [z, key, diff, lv]));
  await b.close(); })();
