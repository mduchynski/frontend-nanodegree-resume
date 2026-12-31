// Desktop smoke test: node test/desktop.cjs (Linux without a screen: xvfb-run -a node test/desktop.cjs)
// Starts the real app with a throwaway profile and a fake image server, then checks saving and AI posters.
const { _electron } = require('playwright'), http = require('node:http'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), assert = require('node:assert');
(async () => {
  const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg=='; let got;
  const srv = http.createServer((q, s) => { let b = ''; q.on('data', (d) => (b += d)).on('end', () => { got = { url: q.url, auth: q.headers.authorization, ...JSON.parse(b) }; s.end(JSON.stringify({ data: [{ b64_json: PNG }] })); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-')), env = { ...process.env, BB_USER_DATA: dir }; delete env.NODE_OPTIONS;
  fs.mkdirSync(path.join(dir, 'saves')); fs.writeFileSync(path.join(dir, 'saves', 'profile.json'), JSON.stringify({ medals: { save: { medal: 'gold', week: 60 } }, got: { MEDAL_SAVE: 1 } })); // as if Steam Cloud brought it from another computer
  Object.assign(env, { BB_STEAM_APP_ID: '480', SteamDeck: '1' });
  const app = await _electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', path.join(__dirname, '..')], env });
  try {
    const p = await app.firstWindow(); p.setDefaultTimeout(8000); p.on('pageerror', (e) => { throw e; });
    await p.waitForSelector("#guide"); const st = await p.evaluate(() => desktop.steam.info()); assert.equal(st.on, false); assert.ok(st.why && !/find module|dlopen|shared object/i.test(st.why), `the real Steam library loads, then reports that Steam isn't running: ${st.why}`); if (process.env.SHOT) console.log('steam:', st.why);
    assert.deepEqual([st.deck, await p.evaluate(() => document.documentElement.style.getPropertyValue('--t'))], [true, '1.2']); assert.equal(await p.evaluate(() => desktop.steam.unlock(['FIRST_FILM', 'bad id'])), 0);
    await p.click('[data-act=startmode][data-v=scen]'); assert.match(await p.textContent('.scen[data-v=save]'), /Best: gold/); await p.click('[data-act=startmode][data-v=new]');
    await p.click('form .go'); await p.click('.dlg [data-act=close]');
    await p.evaluate(async (url) => { await desktop.ai.setConfig({ provider: 'openai', url, key: 'secret-key' }); }, `http://127.0.0.1:${srv.address().port}`);
    const cfg = await p.evaluate(() => desktop.ai.config()); assert.equal(cfg.hasKey, true); assert.ok(!JSON.stringify(cfg).includes('secret-key'));
    assert.ok(!fs.readFileSync(path.join(dir, 'ai.json'), 'utf8').includes('secret-key'), 'key is not stored in plain text');
    await p.evaluate(() => { const S = __game.S, s = S.market.find((x) => x.scale === 1); __game.G.buyScript(S, s.id); const f = (r) => __game.G.byRole(S, r).filter((x) => __game.G.isFree(S, x)).sort((a, b) => a.fame - b.fame); const r = __game.G.greenlight(S, { script: s.id, dir: f('director')[0].id, cast: __game.G.fillCast(f('actor')), loc: 'backlot', budget: 6 }); if (!r.ok) throw new Error(r.why); });
    await p.click('[data-act=nextweek]'); await p.keyboard.press('Escape'); await p.click('main [data-act=project]'); await p.click('.dlg [data-act=artroom]'); await p.click('.dlg [data-act=aiart]'); await p.waitForSelector('.dlg [data-act=houseart]');
    assert.equal(got.url, '/images/generations'); assert.equal(got.auth, 'Bearer secret-key'); assert.match(got.prompt, /Movie poster illustration/);
    assert.equal(fs.readdirSync(path.join(dir, 'art')).length, 1); assert.ok(JSON.parse(fs.readFileSync(path.join(dir, 'saves', 'auto.json'))).player);
    const nf = path.join(dir, 'names.txt'); assert.match(fs.readFileSync(nf, 'utf8'), /\[Actresses\]/); fs.appendFileSync(nf, '\nOutside Editor | fame 80\n'); // edited in another program while the game runs
    await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await p.click('[data-act=menu]'); await p.click('.dlg [data-act=names]'); assert.match(await p.inputValue('textarea.names'), /Outside Editor/); await p.click('.dlg [data-act=namesapply]'); await p.waitForSelector('.dlg', { state: 'detached' });
    assert.ok(await p.evaluate(() => Object.values(__game.S.people).some((x) => x.name === 'Outside Editor' && x.role === 'writer')));
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
    console.log('desktop smoke test passed');
  } finally { await app.close(); srv.close(); fs.rmSync(dir, { recursive: true, force: true }); }
})().catch((e) => { console.error(e); process.exit(1); });
