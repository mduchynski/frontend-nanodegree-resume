// Plays the real page in a browser: a full game, then a full season and offseason. node test/ui.test.js [desk|phone|career|all] [shot dir]
const { chromium } = require('playwright'), path = require('path'), part = process.argv[2] || 'all', shots = process.argv[3];
(async () => {
  const b = await chromium.launch(), errs = [];
  const page = async (w, h) => { const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', e => errs.push(e.message)); await p.route(/^https?:/, r => r.abort()); await p.goto('file://' + path.resolve(__dirname, '../index.html')); return p; };
  const shot = (p, n, full) => shots && p.screenshot({ path: `${shots}/${n}.png`, fullPage: !!full });
  const wide = async (p, n) => { const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) errs.push(`${n} overflows by ${o}px`); };
  const visual = async (w, h, tag) => {
    const p = await page(w, h); await p.waitForTimeout(2200); await shot(p, tag + '-title'); await wide(p, 'title');
    await p.fill('#coach', '<b>Pat'); await p.click('.teams button >> nth=8'); await p.click('[data-a=new]'); await shot(p, tag + '-office', 1); await wide(p, 'office');
    for (const t of ['roster', 'market', 'trade', 'staff', 'league']) { await p.click(`[data-a=tab][data-v=${t}]`); await wide(p, t); if (t !== 'market') await shot(p, `${tag}-${t}`); }
    await p.click('[data-a=tab][data-v=office]'); await p.click('[data-a=kick]'); await p.waitForTimeout(400); let pics = 0;
    for (let i = 0; i < 14; i++) {
      await p.waitForFunction(() => { const s = document.querySelector('#sheet'); return !s.inert && document.querySelector('.play,[data-a=off],[data-a=adj],[data-a=final]'); }, null, { timeout: 40000 });
      const k = await p.evaluate(() => document.querySelector('[data-a=off].play') ? 'off' : document.querySelector('[data-a=def]') ? 'def' : 'x');
      if (i === 1) { await p.waitForTimeout(500); await shot(p, tag + '-call-' + k, 1); }
      if (k === 'off') await p.click(`[data-a=off][data-v=${['toss', 'curls', 'verts', 'zone', 'flood'][i % 5]}]`); else if (k === 'def') await p.click('[data-a=def][data-v=man]'); else await p.click('#sheet [data-a]');
      if (pics < 5) { await p.waitForTimeout(k === 'off' ? 1100 : 900); await shot(p, `${tag}-live${pics++}-${k}`); }
    }
    await wide(p, 'game'); await p.close();
  };
  const career = async () => { // results only, through one season and an offseason
    const p = await page(1200, 900); await p.click('[data-a=new]'); let games = 0, y2 = false;
    for (let i = 0; i < 400 && !y2; i++) {
      const a = await p.evaluate(() => { const q = s => [...document.querySelectorAll(s)].filter(b => !b.disabled && b.offsetParent); return ['kick', 'simweek', 'job', 'toresign', 'tofa', 'faday', 'autopick', 'tomypick', 'newseason'].find(k => q(`main [data-a=${k}]`).length) || (document.querySelector('main') ? 'stuck' : 'game'); });
      if (a === 'kick' && games < 1) {
        games++; await p.click('[data-a=kick]'); await p.selectOption('#speed', '99'); let snaps = 0;
        while (snaps++ < 400) {
          await p.waitForFunction(() => !document.querySelector('#sheet').inert && document.querySelector('#sheet [data-a]:not([data-a=skip])'), null, { timeout: 15000 });
          if (await p.$('[data-a=final]')) break;
          await p.evaluate(() => { const t = document.querySelector('[data-a=talk]'); if (t) t.click(); (document.querySelector('.play.rec') || document.querySelector('#sheet .go') || document.querySelector('#sheet [data-a]:not([data-a=tempo])')).click(); });
        }
        console.log('hand-played game took', snaps, 'calls:', await p.textContent('#sheet h2')); await shot(p, 'final', 1); await p.click('[data-a=final]');
        await p.reload(); if (!await p.$('main')) errs.push('did not resume after reload'); continue;
      }
      if (a === 'stuck') { const s = await p.textContent('main'); if (/enough healthy/.test(s)) { const pos = s.match(/players at (\w+)/)[1]; await p.click('[data-a=tab][data-v=market]'); await p.click(`[data-a=fpos][data-v=${pos}]`); await p.click('[data-a=sign]:not([disabled])'); await p.click('[data-a=tab][data-v=office]'); continue; }
        if (/over the cap|The limit is/.test(s)) { await p.click('[data-a=tab][data-v=roster]'); await p.click('[data-a=rpos][data-v=OL]'); const c = p.locator('[data-a=cut]').last(); await c.click(); await c.click(); await p.click('[data-a=tab][data-v=office]'); continue; } errs.push('stuck: ' + s.slice(0, 200)); break; }
      if (a === 'resign') await p.click('[data-a=resign]');
      if (['toresign', 'tofa', 'faday', 'autopick', 'newseason'].includes(a)) await shot(p, 'off-' + a);
      if (a === 'newseason') y2 = true;
      await p.evaluate(k => document.querySelector(`main [data-a=${k === 'kick' ? 'simweek' : k}]:not([disabled])`).click(), a);
    }
    if (!y2 || !/2027, Week 1/.test(await p.textContent('header'))) errs.push('never reached season two'); else console.log('reached season two'); await p.close();
  };
  const run = { desk: () => visual(1280, 860, 'desk'), phone: () => visual(390, 844, 'phone'), career };
  await Promise.all(Object.keys(run).filter(k => part === 'all' || part === k).map(k => run[k]()));
  await b.close(); console.log(errs.length ? 'ERRORS\n' + [...new Set(errs)].join('\n') : 'ok'); process.exit(errs.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
