const { chromium } = require('playwright');
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  const pg = await b.newPage({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 2 }); pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
  await pg.goto(process.argv[2]); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.click('#t-new'); await pg.waitForTimeout(2500);
  console.log(await pg.evaluate(() => { const p = Sim.player(); p.level = 29; Sim.recalc(p); for (const k of Object.keys(ABILITIES).filter(k => ABILITIES[k].cls === 'warrior' && ABILITIES[k].lvl <= 29)) if (!p.known.includes(k)) p.known.push(k);
    // an old 18-slot bar: three rows of six, labelled by position
    const sk = p.known.filter(k => ABILITIES[k]).slice(0, 18); const sp = p.specs[p.spec]; sp.sets[0].bar = sk.slice(0, 18); while (sp.sets[0].bar.length < 18) sp.sets[0].bar.push(null); sp.bar = sp.sets[0].bar;
    const before = [0, 6, 12].map(r => sk[r]); Sim.load(Sim.save()); const q = Sim.player(); const bar = q.specs[q.spec].bar;
    return `migrated len ${bar.length}; row starts ${before} -> ${[0, 8, 16].map(i => bar[i])}; 6th ${[5, 13, 21].map(i => bar[i])}`; }));
  await pg.evaluate(() => { const p = Sim.player(); const sk = p.known.filter(k => ABILITIES[k]); for (let i = 0; i < 24; i++) if (!p.bar[i]) p.bar[i] = sk[i % sk.length]; Sim.travel('frostspire'); });
  await pg.waitForTimeout(5000); await pg.screenshot({ path: 'bar7.png' });
  console.log(await pg.evaluate(() => { const r = [...document.querySelectorAll('#abar .ab:not(.gone)')].map(b => b.getBoundingClientRect()), u = [...document.querySelectorAll('#ubar .ab')].map(b => b.getBoundingClientRect());
    return `bar slots ${r.length}, size ${r[0].width.toFixed(0)}, left ${Math.min(...r.map(x => x.left)).toFixed(0)} right ${Math.max(...r.map(x => x.right)).toFixed(0)}; util row y ${u[0].top.toFixed(0)}-${u[0].bottom.toFixed(0)} vs bar top ${Math.min(...r.map(x => x.top)).toFixed(0)}`; }));
  console.log('errors', errs); await b.close(); })();
