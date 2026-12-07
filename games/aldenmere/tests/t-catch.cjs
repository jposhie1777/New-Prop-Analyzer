const { chromium } = require('playwright');
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  for (const url of ['http://localhost:8766/aldenmere/', 'http://localhost:8766/aldenmere3d/']) { const pg = await b.newPage({ viewport: { width: 390, height: 760 } }); pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
  await pg.goto(url); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.click('#t-new'); await pg.waitForTimeout(2500);
  const r = await pg.evaluate(() => { const p = Sim.player(); p.level = 14; p.prof = { mining: { rank: 0, skill: 12 } }; Sim.load(Sim.save()); const q = Sim.player();
    const a = Object.entries(q.prof).map(([k, v]) => `${k}:${v.rank}/${v.skill}`).join(' '); Sim.gainXp ? Sim.gainXp(q, XP_NEXT[14] + 1) : Sim.giveXp(q, XP_NEXT[14] + 1); return a + ' | after lvl ' + q.level + ': ' + q.prof.alchemy.skill + ' | log: ' + (Sim.s.log || []).slice(-3).map(l => l.t || l).join(' / '); });
  console.log(url, r); await pg.close(); }
  console.log('errors', errs); await b.close(); })();
