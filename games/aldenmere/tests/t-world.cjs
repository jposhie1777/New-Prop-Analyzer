const { chromium } = require('playwright');
const url = process.argv[2] || 'http://localhost:8766/aldenmere/', tag = url.includes('3d') ? '3d' : '2d';
(async () => { const b = await chromium.launch(); const errs = []; const p = await b.newPage({ viewport: { width: 390, height: 760 } }); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto(url); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.click('#t-new'); await p.waitForTimeout(3000);
  console.log(await p.evaluate(() => { const s = Sim.s, pl = Sim.player(); return 'wb ' + s.ents.filter(e => e.wb).map(e => Sim.mobName(e) + ' lv' + e.level + ' hp' + e.hpMax).join() + ' | rares ' + s.ents.filter(e => e.rare).map(e => e.name).join(); }));
  // event
  console.log(await p.evaluate(() => { const s = Sim.s, pl = Sim.player(); pl.level = 5; Sim.recalc(pl); Sim.startEvent(pl, 'raid'); Sim.worldTick(pl); const mobs = s.ents.filter(e => e.ev && e.state !== 'dead'); const out = ['event mobs ' + mobs.length + ' types ' + mobs.map(m => m.type + m.level).join()];
    for (let i = 0; i < 30 && s.ev; i++) { const m = s.ents.find(e => e.ev && e.state !== 'dead'); if (!m) { Sim.worldTick(pl); continue; } m.hp = 0; Sim.die(m, pl); if (s.ev && i % 3 === 0) Sim.worldTick(pl); }
    out.push('event done ' + !s.ev + ' gold ' + pl.gold + ' mats ' + JSON.stringify(pl.mats) + ' bag ' + pl.bags.filter(x => x && x.slot).map(x => x.name).join()); return out.join('\n'); }));
  // event timeout
  console.log(await p.evaluate(() => { const s = Sim.s, pl = Sim.player(); Sim.startEvent(pl, 'wolves'); Sim.worldTick(pl); s.t = s.ev.endT + 1; Sim.worldTick(pl); return 'timeout: ev=' + s.ev + ' leftover ' + s.ents.filter(e => e.ev && e.state !== 'dead').length; }));
  // event banner
  await p.evaluate(() => { Sim.startEvent(Sim.player(), 'raid'); Sim.worldTick(Sim.player()); }); await p.waitForTimeout(600); await p.screenshot({ path: `w-ev-${tag}.png` });
  // rare + world boss kill
  console.log(await p.evaluate(() => { const s = Sim.s, pl = Sim.player(); pl.level = 10; Sim.recalc(pl); const R = RARES.greymane; const m = Sim.spawnMob(R.type, R.level, pl.x + 3, pl.y, { rare: 'greymane', name: R.name }); m.hp = 0; Sim.die(m, pl);
    const loot = m.loot ? m.loot.items.map(i => i.name + '(' + i.rarity + ')').join() : 'none'; const w = s.ents.find(e => e.wb); w.x = pl.x + 2; w.y = pl.y; w.hp = 0; Sim.die(w, pl);
    return 'rare loot ' + loot + ' rareT set ' + !!pl.rareT.greymane + ' | wb loot ' + (w.loot ? w.loot.items.map(i => i.name + '(' + i.rarity + ')').join() : 'auto-looted') + ' wbT ' + Math.round((pl.wbT.thornvale - Date.now()) / 60000) + 'min mats ' + JSON.stringify(pl.mats); }));
  console.log(await p.evaluate(() => { const pl = Sim.player(); Sim.worldTick(pl); return 'wb after tick (should stay dead): ' + Sim.s.ents.filter(e => e.wb && e.state !== 'dead').length; }));
  // forge
  console.log(await p.evaluate(() => { const pl = Sim.player(); pl.gold = 5000; pl.mats = { scrap: 60, dust: 40, shard: 20, ember: 5 }; const w = pl.gear.weapon, before = JSON.stringify(w.dmg) + ' ilvl' + w.ilvl;
    for (let i = 0; i < 6; i++) Sim.upgradeItem(pl, w); const after = w.name + ' ' + JSON.stringify(w.dmg) + ' ilvl' + w.ilvl;
    const it = Sim.craft(pl, 'rare', 'head', 'tank'); const st0 = JSON.stringify(it.stats); const from = Object.keys(it.stats).find(k => PCT_STATS.includes(k)); Sim.reforge(pl, it, from, 'hit'); Sim.upgradeItem(pl, it);
    const bi = pl.bags.findIndex(x => x && x.slot && x !== it); const sv = bi >= 0 ? JSON.stringify(Sim.salvage(pl, bi)) : 'n/a';
    Sim.craft(pl, 'potion'); return `upgrade ${before} -> ${after}\ncrafted ${it.name} ${st0} -> ${JSON.stringify(it.stats)}\nsalvage ${sv} mats ${JSON.stringify(pl.mats)} potions ${pl.bags.find(x => x && x.cons === 'potion').n}`; }));
  for (const t of ['up', 'ref', 'craft', 'salv']) { await p.evaluate(t => UI.forge(t), t); await p.waitForTimeout(150); await p.screenshot({ path: `w-forge-${t}-${tag}.png` }); }
  // world boss visible
  await p.evaluate(() => { UI.close(); const pl = Sim.player(); pl.wbT = {}; Sim.s.ents = Sim.s.ents.filter(e => !e.wb); Sim.worldTick(pl); const w = Sim.s.ents.find(e => e.wb); pl.x = w.x - 4; pl.y = w.y + 1; pl.target = w.id; }); await p.waitForTimeout(tag === '3d' ? 6000 : 1200); await p.screenshot({ path: `w-wb-${tag}.png` });
  // backup round trip
  await p.evaluate(() => { UI.close(); Main.save(); Main.backup(); }); await p.waitForTimeout(500); await p.screenshot({ path: `w-backup-${tag}.png` });
  const code = await p.$eval('textarea.code', t => t.value); console.log('code', code.slice(0, 12), code.length, 'chars; raw', await p.evaluate(() => localStorage.getItem(SAVE_KEY).length));
  await p.evaluate(() => { localStorage.clear(); }); await p.goto(url); await p.waitForSelector('#t-restore'); await p.click('#t-restore'); await p.fill('[data-paste]', code);
  await Promise.all([p.waitForNavigation(), p.click('[data-restore]')]); await p.waitForSelector('#t-cont'); console.log('restored:', await p.textContent('#t-cont'));
  await p.click('#t-cont'); await p.waitForTimeout(1500); console.log(await p.evaluate(() => { const pl = Sim.player(); return 'after restore weapon ' + pl.gear.weapon.name + ' mats ' + JSON.stringify(pl.mats); }));
  console.log('errors', errs); await b.close(); })();
