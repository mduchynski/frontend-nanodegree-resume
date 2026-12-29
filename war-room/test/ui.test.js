// Plays the real page in a browser. node test/ui.test.js [desk|phone|career|all] [screenshot folder]
const { chromium } = require('playwright'), path = require('path'), part = process.argv[2] || 'all', shots = process.argv[3];
(async () => {
  const b = await chromium.launch(), errs = [];
  const page = async (w, h) => { const p = await b.newPage({ viewport: { width: w, height: h } }); p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message)); await p.route(/^https?:/, r => r.abort()); await p.goto('file://' + path.resolve(__dirname, '../index.html')); return p; };
  const go = (p, a, v) => p.click(`[data-a=${a}]${v == null ? '' : `[data-v="${v}"]`}:not([disabled])`), shot = (p, n, full) => shots && p.screenshot({ path: `${shots}/${n}.png`, fullPage: !!full });
  const wide = async (p, n) => { const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) errs.push(`${n} overflows by ${o}px`); };
  const ok = (c, m) => { if (!c) errs.push(m); };
  const look = async (w, h, tag) => { // every screen, a trade, a signing, a firing and the film
    const p = await page(w, h); await shot(p, tag + '-title'); await wide(p, 'title'); await p.fill('#gm', '<b>Pat'); await go(p, 'new'); await go(p, 'adv', 1); await shot(p, tag + '-home', 1);
    for (const t of ['roster', 'scouting', 'trades', 'market', 'staff', 'league', 'history']) { await go(p, 'tab', t); await wide(p, t); await shot(p, `${tag}-${t}`); }
    await go(p, 'tab', 'scouting'); await p.click('main .mv [data-a=up] >> nth=3'); await p.click('main td .lnk >> nth=2'); await shot(p, tag + '-prospect'); await go(p, 'send'); await go(p, 'ivw'); await go(p, 'close');
    await go(p, 'tab', 'market'); await p.click('main [data-a=card] >> nth=-1'); await p.locator('#ns').evaluate(e => { e.value = e.max; e.dispatchEvent(new Event('input', { bubbles: true })); }); await shot(p, tag + '-offer'); ok(await p.textContent('#niv') === 'He would sign', 'a big offer should interest him'); await p.click('dialog [data-a=offer]'); ok(/signs/.test(await p.textContent('#toast')), 'signing: ' + await p.textContent('#toast')); await go(p, 'close');
    await go(p, 'tab', 'trades'); await p.click('[data-c=get] >> nth=1'); await go(p, 'sweet'); ok(/accept|jump/.test(await p.textContent('#tv')), 'sweeten: ' + await p.textContent('#tv')); await shot(p, tag + '-deal'); await go(p, 'trade'); ok(/Trade done/.test(await p.textContent('#toast')), 'trade: ' + await p.textContent('#toast'));
    await go(p, 'tab', 'staff'); await go(p, 'fire', 'hc'); await go(p, 'fire', 'hc'); ok(/interim/.test(await p.textContent('main')), 'no interim coach'); await go(p, 'meet'); const before = await p.textContent('main section:nth-child(1)'); await p.click('main [data-a=hire]:not([disabled]) >> nth=0'); await shot(p, tag + '-hired', 1); void before;
    await go(p, 'tab', 'home'); if (await p.$('[data-a=film]')) { await go(p, 'film'); await p.waitForTimeout(2300); await shot(p, tag + '-film'); await go(p, 'fnext'); await p.waitForTimeout(400); await go(p, 'close'); } await p.close();
  };
  const career = async () => { // two full years through the buttons
    const p = await page(1200, 900); await go(p, 'new'); let drafted = 0;
    for (let y = 0; y < 2; y++) {
      await go(p, 'adv', 10); await p.click('main .row [data-a=adv] >> nth=-1'); await p.click('main .row [data-a=adv] >> nth=-1'); if (!y) await shot(p, 'yr-review'); if (await p.$('[data-a=job]')) await go(p, 'job'); await go(p, 'toresign');
      if (await p.$('main [data-a=card]')) { await p.click('main td.r [data-a=card] >> nth=0'); await p.locator('#ns').evaluate(e => { e.value = e.max; e.dispatchEvent(new Event('input', { bubbles: true })); }); await p.click('dialog [data-a=offer]'); await go(p, 'close'); }
      if (!y) await shot(p, 'yr-contracts'); await go(p, 'tofa'); if (await p.$('[data-a=tofa]')) await go(p, 'tofa'); for (let i = 0; i < 5; i++) await go(p, 'faday');
      await p.click('main td .lnk >> nth=0'); await go(p, 'work'); await go(p, 'close'); await go(p, 'todraft'); let n = 0;
      while (!await p.$('[data-a=newseason]') && n++ < 40) {
        if (await p.$('[data-a=auto]')) { if (!y && n < 4) await shot(p, 'yr-draft' + n, n === 2); if (!y && await p.$('[data-a=downyes]')) await shot(p, 'yr-down', 1); await p.click('main td [data-a=draft] >> nth=0'); drafted++; }
        else if (!y && n === 1) { await go(p, 'run'); await p.waitForTimeout(1500); await go(p, 'run'); await go(p, 'callup'); ok(await p.$('#tv'), 'no trade desk'); await go(p, 'tab', 'home'); } else await go(p, 'tomine');
      }
      if (!y) await shot(p, 'yr-camp', 1); if (await p.$('[data-a=autocut]')) await go(p, 'autocut');
      for (let i = 0; i < 30 && await p.$('[data-a=newseason][disabled]'); i++) await p.click('[data-a=cutnow] >> nth=0'); await go(p, 'newseason'); await p.reload(); ok(await p.$('main'), 'did not resume');
    }
    ok(/2028, Week 1/.test(await p.textContent('header')), 'never reached 2028'); await go(p, 'tab', 'history'); await shot(p, 'yr-history', 1); console.log('drafted', drafted, 'players over two years'); await p.close();
  };
  const run = { desk: () => look(1280, 860, 'desk'), phone: () => look(390, 844, 'phone'), career };
  await Promise.all(Object.keys(run).filter(k => part === 'all' || part === k).map(k => run[k]().catch(e => errs.push(k + ': ' + e.message.slice(0, 400)))));
  await b.close(); console.log(errs.length ? 'ERRORS\n' + [...new Set(errs)].join('\n') : 'ok'); process.exit(errs.length ? 1 : 0);
})();
