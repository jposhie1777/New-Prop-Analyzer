const { chromium } = require('playwright');
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  const pg = await b.newPage({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 2 }); pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
  await pg.goto(process.argv[2]); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.click('#t-new'); await pg.waitForTimeout(2500);
  await pg.evaluate(() => { const p = Sim.player(); p.level = 30; Sim.recalc(p); Sim.addBuff(p, 'flask_titan'); const m = Sim.s.ents.filter(e => e.kind === 'mob').sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; m.boss = true; p.target = m.id;
    const s = Sim.addBuff(m, 'sunder'); s.n = 4; Sim.addBuff(m, 'smash'); const ks = Object.keys(BUFFS).filter(k => BUFFS[k].dmg); if (ks[0]) Sim.addBuff(m, ks[0]); const d = Sim.addBuff(m, 'bashed'); d.left = 2.5; });
  await pg.waitForTimeout(1500); await pg.screenshot({ path: 'deb.png', clip: { x: 0, y: 0, width: 390, height: 230 } });
  console.log('errors', errs); await b.close(); })();
