const { chromium } = require('playwright');
const zone = process.argv[2] || 'emberreach', spots = JSON.parse(process.argv[3] || '[]');
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  const pg = await b.newPage({ viewport: { width: 390, height: 760 } }); pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); pg.on('dialog', d => d.accept());
  await pg.goto('http://localhost:8766/aldenmere3d/'); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.click('#t-new'); await pg.waitForTimeout(3000);
  await pg.evaluate(z => { const p = Sim.player(); p.level = 50; Sim.recalc(p); Sim.travel(z); }, zone); await pg.waitForTimeout(12000);
  for (let i = 0; i < spots.length; i++) { const sp = spots[i]; await pg.evaluate((sp) => { const [x, y] = typeof sp === "string" ? [AREAS[sp].x + AREAS[sp].r * 0.7, AREAS[sp].y] : sp; const p = Sim.player(); p.x = x; p.y = y; for (const e of Sim.s.ents) if (e.kind === 'mob') e.x = -999; }, sp); await pg.waitForTimeout(6000); await pg.screenshot({ path: `hd-${zone}-${i}.png` }); }
  console.log('hd group', await pg.evaluate(() => { let n = 0; R3 = window.R3 || null; return document.querySelectorAll('canvas').length; }), 'errors', errs.slice(0, 5)); await b.close(); })();
