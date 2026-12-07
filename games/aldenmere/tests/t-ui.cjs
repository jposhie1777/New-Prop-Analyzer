const { chromium } = require('playwright');
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  const pg = await b.newPage({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 2 }); pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
  await pg.goto(process.argv[2] || 'http://localhost:8766/aldenmere/'); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.click('#t-new'); await pg.waitForTimeout(2500);
  await pg.evaluate(() => { const p = Sim.player(); p.level = 22; Sim.recalc(p); Sim.travel('frostspire'); for (const k of ['fed4', 'stone3', 'el_might3', 'el_defense3', 'flask_titan']) if (BUFFS[k]) Sim.addBuff(p, k); else console.log('nobuff', k);
    const m = Sim.s.ents.filter(e => e.kind === 'mob').sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; p.target = m.id; Sim.startEvent && 0; });
  await pg.waitForTimeout(4000); await pg.screenshot({ path: 'ui-top.png', clip: { x: 0, y: 0, width: 390, height: 260 } });
  console.log(await pg.evaluate(() => { const r = id => document.getElementById(id).getBoundingClientRect(); const a = r('meframe'), t = r('tgframe'); return `me bottom ${a.bottom.toFixed(0)} target top ${t.top.toFixed(0)} buffs ${Sim.player().buffs.map(b => b.k)}`; }));
  console.log('errors', errs); await b.close(); })();
