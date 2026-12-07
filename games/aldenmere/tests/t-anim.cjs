// hero idle and walk (Mixamo, retargeted): close-up screenshots and which clip plays
const { chromium } = require('playwright');
const cls = process.argv[2] || 'warrior', url = process.argv[3] || 'http://localhost:8766/aldenmere3d/';
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  const pg = await b.newPage({ viewport: { width: 390, height: 760 } }); pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); pg.on('dialog', d => d.accept());
  await pg.goto(url); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('aldenmere-zoom3d', '1.5'); }); await pg.reload(); await pg.click('#t-new'); await pg.waitForTimeout(2500);
  await pg.evaluate(c => { const pl = Sim.player(); if (pl.cls !== c) Sim.newPlayer(pl.name, c); for (const e of Sim.s.ents) if (e.kind === 'mob') e.x = -999; }, cls); await pg.waitForTimeout(4000); await pg.evaluate(() => R2.setHeroLook(true)); await pg.waitForTimeout(8000);
  const clip = () => pg.evaluate(() => { for (const [, v] of R2.views) if (v.e.kind === 'player') return v.u.cur && v.u.cur.getClip().name; });
  for (let i = 0; i < 3; i++) { await pg.screenshot({ path: `anim-${cls}-idle${i}.png` }); console.log('idle clip', await clip()); await pg.waitForTimeout(1300); }
  // each move in place, two moments apiece
  for (const [role, t] of [['run', 0.25], ['crun', 0.6], ['atk', 0.35], ['hit', 0.15], ['death', 1.8]]) {
    await pg.evaluate(r => { for (const [, v] of R2.views) if (v.e.kind === 'player') { v.u.lock = 999; R2.playAnim(v.u, r, { once: r !== 'walk' && r !== 'run', speed: 0.0001 }); if (v.u.cur) v.u.cur.time = 0; } }, role);
    for (const k of [0, 1]) { await pg.evaluate(([tt, k]) => { for (const [, v] of R2.views) if (v.e.kind === 'player' && v.u.cur) { v.u.cur.time = tt * (1 + k * 1.5) * v.u.cur.getClip().duration / (role => 1)(); } }, [t, k]); await pg.waitForTimeout(400); await pg.screenshot({ path: `anim-${cls}-${role}${k}.png`, clip: { x: 85, y: 220, width: 220, height: 300 } }); }
    console.log(role, await clip());
  }
  console.log('errors', errs.slice(0, 5)); await b.close(); })();
