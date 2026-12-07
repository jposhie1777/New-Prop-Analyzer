const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 390, height: 760 } }), errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
  await pg.goto(process.argv[2] || 'http://localhost:8766/aldenmere/'); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.click('#t-new'); await pg.waitForTimeout(2000);
  for (const z of ['thornvale', 'emberreach', 'frostspire', 'mirewood', 'dreadlands']) console.log(await pg.evaluate(z => { Sim.travel(z); const Z = Sim.s.zone, N = Z.W * Z.H; let trees = 0, open = 0; for (let i = 0; i < N; i++) { if (Z.obs[i] === OB.TREE) trees++; if (!Z.obs[i]) open++; }
    // flood fill from the player: how much open ground is reachable, and the biggest tree blob
    const p = Sim.player(), seen = new Uint8Array(N), q = [Math.floor(p.y) * Z.W + Math.floor(p.x)]; seen[q[0]] = 1; let n = 0;
    for (let h = 0; h < q.length; h++) { const i = q[h]; n++; const x = i % Z.W, y = (i / Z.W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = (y + dy) * Z.W + x + dx; if (!seen[j] && !Z.obs[j]) { seen[j] = 1; q.push(j); } } }
    const s2 = new Uint8Array(N); let big = 0; for (let i = 0; i < N; i++) if (Z.obs[i] === OB.TREE && !s2[i]) { let c = 0; const qq = [i]; s2[i] = 1; for (let h = 0; h < qq.length; h++) { const k = qq[h]; c++; const x = k % Z.W, y = (k / Z.W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = (y + dy) * Z.W + x + dx; if (!s2[j] && Z.obs[j] === OB.TREE) { s2[j] = 1; qq.push(j); } } } big = Math.max(big, c); }
    return `${z}: trees ${(trees / N * 100).toFixed(1)}%, biggest wood ${big} tiles, open reachable ${(n / open * 100).toFixed(1)}%`; }, z));
  console.log('errors', errs); await b.close(); })();
