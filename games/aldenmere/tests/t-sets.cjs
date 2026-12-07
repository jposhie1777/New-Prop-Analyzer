const { chromium } = require('playwright');
const url = process.argv[2] || 'http://localhost:8766/aldenmere/';
(async () => {
  const b = await chromium.launch(); const errs = []; const p = await b.newPage({ viewport: { width: 390, height: 760 } }); p.on('pageerror', e => errs.push(e.message));
  p.on('dialog', d => d.accept(d.type() === 'prompt' ? (globalThis.NEXT || '') : undefined));
  await p.goto(url); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForSelector('#t-new'); await p.click('#t-new'); await p.waitForTimeout(1500);
  // make an old-style save: no sets, no util, bread+hearth on bar
  console.log(await p.evaluate(() => { const pl = Sim.player(); pl.level = 6; for (const sp of pl.specs) { delete sp.sets; delete sp.setIdx; } delete pl.util; pl.specs[0].bar[3] = 'bread'; pl.specs[0].bar[4] = 'hearth'; pl.bar = pl.specs[0].bar; Main.save(); return 'old bar ' + JSON.stringify(pl.bar); }));
  await p.reload(); await p.waitForSelector('#t-cont'); await p.click('#t-cont'); await p.waitForTimeout(1500);
  console.log(await p.evaluate(() => { const pl = Sim.player(); return 'migrated bar ' + JSON.stringify(pl.bar) + ' util ' + JSON.stringify(pl.util) + ' sets ' + pl.specs.map(s => s.sets.length); }));
  // open editor, add set
  await p.evaluate(() => Main.arrange()); await p.waitForTimeout(200);
  await p.evaluate(() => { window.prompt = () => 'Solo'; }); await p.click('[data-add]'); await p.waitForTimeout(200);
  await p.selectOption('select[data-i="0"]', ''); await p.waitForTimeout(100);
  await p.screenshot({ path: 'sets-ed-' + (url.includes("3d") ? "3d" : "2d") + '.png' });
  console.log(await p.evaluate(() => { const sp = Sim.player().specs[0]; return 'sets ' + sp.sets.map(s => s.name + ':' + s.bar[0]).join(' | ') + ' idx ' + sp.setIdx + ' alias ' + (Sim.player().bar === sp.sets[sp.setIdx].bar); }));
  await p.evaluate(() => UI.close());
  await p.click('#setbtn'); await p.waitForTimeout(100);
  console.log(await p.evaluate(() => { const pl = Sim.player(), sp = pl.specs[0]; return 'after ⇄ idx ' + sp.setIdx + ' bar0 ' + pl.bar[0] + ' label ' + document.querySelector('#setname').textContent; }));
  // setup 2 is separate
  console.log(await p.evaluate(() => { const pl = Sim.player(); Sim.finishSwitch(1); const r = 'setup2 sets ' + pl.specs[1].sets.length + ' alias ' + (pl.bar === pl.specs[1].bar); Sim.finishSwitch(0); return r + ' back idx ' + pl.specs[0].setIdx + ' alias ' + (pl.bar === pl.specs[0].sets[pl.specs[0].setIdx].bar); }));
  // utility slot press (bread)
  console.log(await p.evaluate(() => { const pl = Sim.player(); pl.hp = 5; const i = pl.util.indexOf('bread'); document.querySelectorAll('#ubar .ab')[i].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return 'bread pressed, buffs ' + (pl.buffs || []).map(b => b.k || b.id).join(','); }));
  await p.evaluate(() => Main.save()); await p.reload(); await p.click('#t-cont'); await p.waitForTimeout(1500);
  console.log(await p.evaluate(() => { const pl = Sim.player(), sp = pl.specs[0]; sp.setIdx; Sim.nextBarSet(); return 'after reload sets ' + sp.sets.map(s => s.name).join(',') + ' alias ' + (pl.bar === sp.sets[sp.setIdx].bar); }));
  await p.screenshot({ path: 'sets-hud-' + (url.includes("3d") ? "3d" : "2d") + '.png' });
  console.log('errors', errs); await b.close();
})();
