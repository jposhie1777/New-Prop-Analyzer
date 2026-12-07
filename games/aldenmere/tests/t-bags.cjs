const { chromium } = require('playwright');
const url = process.argv[2] || 'http://localhost:8766/aldenmere/';
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  const pg = await b.newPage({ viewport: { width: 390, height: 760 } }); pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
  await pg.goto(url); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.click('#t-new'); await pg.waitForTimeout(2500);
  const ev = async f => console.log(await pg.evaluate(f));
  await ev(() => { const p = Sim.player(), sec = () => [0, 1, 2].map(b => p.bags.slice(b * BAG_N, (b + 1) * BAG_N).filter(Boolean).map(it => it.cons || (it.junk ? 'J:' + it.name : it.name + '/r' + it.rarity)).join(',')).join(' | ');
    const a = `new: len ${p.bags.length} ${sec()}`;
    // an old save: one 20-slot bag, everything mixed
    const g1 = Sim.makeItem('legs', 10, 2);
    p.bags = [{ cons: 'potion', n: 3 }, { junk: true, name: 'Wolf Fang', n: 4, value: 2 }, g1, { cons: 'el_might1', n: 1 }, { slot: 'chest', name: 'Tattered Rag', rarity: 0, value: 1, cls: p.cls, stats: {} }, null, null, ...new Array(13).fill(null)];
    Sim.load(Sim.save()); const q = Sim.player(); const s2 = [0, 1, 2].map(b => q.bags.slice(b * BAG_N, (b + 1) * BAG_N).filter(Boolean).map(it => it.cons || it.name).join(',')).join(' | ');
    // loot routing
    Sim.addItem(q, { junk: true, name: 'Bone Chip', n: 2, value: 1 }); Sim.addItem(q, { cons: 'bread', n: 5 }); for (let i = 0; i < 40; i++) Sim.addItem(q, { junk: true, name: 'Pebble' + i, n: 1, value: 1 });
    const full = Sim.addItem(q, { junk: true, name: 'Extra', n: 1, value: 1 });
    const gfit = Sim.addItem(q, Sim.makeItem('chest', 12, 2));
    return `${a}\nmigrated: len ${q.bags.length} ${s2}\njunk bag full refuses: ${!full}; gear still fits: ${gfit}; counts ${[0, 1, 2].map(b => q.bags.slice(b * BAG_N, (b + 1) * BAG_N).filter(Boolean).length)}`; });
  await pg.evaluate(() => UI.character()); await pg.waitForTimeout(400); await pg.evaluate(() => document.querySelector('.btabs').scrollIntoView()); await pg.screenshot({ path: 'bag-0.png' });
  await pg.click('[data-bt="2"]'); await pg.waitForTimeout(300); await pg.evaluate(() => document.querySelector('.btabs').scrollIntoView()); await pg.screenshot({ path: 'bag-2.png' });
  await ev(() => { const p = Sim.player(); const g = p.bags.findIndex((it, i) => it && it.slot && i < BAG_N); const old = p.gear[p.bags[g].slot]; Sim.equip(p, g); const where = old ? Math.floor(p.bags.findIndex(x => x === old) / BAG_N) : 'none';
    Sim.sortBags(p); const v = Sim.sellJunk(); return `equip ok, old item now in bag ${where} (${old && old.name} r${old && old.rarity}); sold junk ${v}g; junk left ${p.bags.slice(64).filter(Boolean).length}`; });
  await pg.evaluate(() => UI.vendor()); await pg.waitForTimeout(300); await pg.evaluate(() => UI.stash && Sim.inTown(Sim.player()) && UI.stash());
  console.log('errors', errs); await b.close(); })();
