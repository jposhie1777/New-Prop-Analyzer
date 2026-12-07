const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); p.on('dialog', d => d.accept());
  await p.goto(process.argv[2] || 'http://localhost:8766/aldenmere/'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.click('#t-new'); await p.waitForTimeout(2000);
  const cases = JSON.parse(process.argv[3] || '[["silkweb",0,10],["sanctum",0,20],["rime",0,29],["rime",2,29],["vault",2,39],["crypt",2,47],["obsidian",0,50]]');
  for (const [z, diff, lv] of cases) for (const role of ['tank', 'dps']) console.log(await p.evaluate(([z, diff, lv, role]) => { const q = Sim.player(); q.level = lv; Sim.recalc(q);
    for (const s of CLASS_SLOTS[q.cls]) q.gear[s] = Sim.makeItem(s, q.level + 1, 3, role); Sim.recalc(q); q.hp = q.hpMax;
    Sim.travel(z, { party: true, role, diff }); const s = Sim.s; const boss = s.ents.filter(e => e.boss).pop(); for (const e of s.ents) if (e.kind === 'mob' && e !== boss) { e.hp = 0; e.state = 'dead'; e.respawn = 1e9; }
    boss.x = q.x + 3; boss.y = q.y; boss.home = { x: boss.x, y: boss.y }; boss.mech = []; const hp0 = boss.hp; q.target = boss.id; q.auto = true; Sim.aggro(boss, role === 'tank' ? q : s.ents.find(e => e.role === 'tank'));
    // count who does the damage
    const by = { player: 0, ally: 0 }, hurt = Sim.hurt; Sim.hurt = function (src, dst, dmg, o) { const h0 = dst.hp, r = hurt.call(this, src, dst, dmg, o); if (dst === boss && src) by[src.kind === 'player' ? 'player' : 'ally'] += Math.max(0, h0 - dst.hp); return r; };
    let t = 0; for (; t < 240 && boss.hp > 0; t += 0.1) { Sim.update(0.1); q.hp = q.hpMax; for (const a of s.ents) if (a.kind === 'ally') a.hp = a.hpMax; }
    Sim.hurt = hurt; const al = s.ents.filter(e => e.kind === 'ally' && e.role === 'dps');
    return `${z} d${diff} lv${lv} as ${role}: boss lv${boss.level} hp ${hp0} -> ${t >= 240 ? 'NOT DEAD ' + Math.round(boss.hp) : Math.round(t) + 's'}; player ${Math.round(by.player / t)} dps, allies ${Math.round(by.ally / t)} dps (each dps ally ~${al.map(a => Math.round(a.dmg / a.swing)).join('/')})`; }, [z, diff, lv, role]));
  await b.close(); })();
