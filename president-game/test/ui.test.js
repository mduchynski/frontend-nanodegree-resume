// Runs the real interface against a tiny stand-in page, so a screen that crashes while drawing fails the test.
const { test } = require('node:test'), assert = require('node:assert'), fs = require('fs'), vm = require('vm'), path = require('path');
const files = ['data', 'people', 'policy', 'world', 'platform', 'engine', 'art', 'ui'].map(f => [f, fs.readFileSync(path.join(__dirname, '../js', f + '.js'), 'utf8')]);
function open() {
  const on = {}, store = {}, app = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [], addEventListener: (k, f) => { on[k] = f; } };
  const w = { document: { getElementById: () => app, querySelector: () => null, activeElement: null }, localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } }, scrollTo() {}, setInterval: () => 0, clearInterval() {}, console };
  w.window = w; vm.createContext(w); files.forEach(([f, src]) => vm.runInContext(src, w, { filename: f + '.js' }));
  const click = (act, arg) => on.click({ preventDefault() {}, target: { closest: () => ({ disabled: false, dataset: { act, arg } }) } });
  const buttons = () => { // only what a player could press: inside the dialog if one is open
    const h = app.innerHTML, m = h.indexOf('class="modal'), html = m < 0 ? h : h.slice(m);
    return [...html.matchAll(/<button([^>]*)>/g)].map(x => x[1]).filter(a => /data-act=/.test(a) && !/\sdisabled/.test(a)).map(a => [a.match(/data-act="([^"]*)"/)[1], (a.match(/data-arg="([^"]*)"/) || [])[1]]);
  };
  const load = s => { store['road-to-the-oval'] = JSON.stringify(s); click('menu'); click('continue'); };
  return { app, click, buttons, load, PG: w.PG, state: () => JSON.parse(store['road-to-the-oval']) };
}
test('every presidency tab opens, and activities, advice and ending the quarter all work from each', () => {
  for (const party of ['D', 'R']) for (const quarters of [0, 1, 4]) {
    const g = open(), E = g.PG.engine, s = E.newGame({ name: 'T', party, home: 'PA', background: 'senator', stances: g.PG.TYPICAL[party], seed: 3, mode: 'office' });
    for (let i = 0; i < quarters; i++) E.autoQuarter(s); s.pres.event = null; s.pres.forming = false; s.pres.capital = 60;
    for (const tab of ['bills', 'orders', 'platform', 'cabinet', 'other']) {
      g.load(s); g.click('tab', tab); assert.match(g.app.innerHTML, new RegExp(`aria-selected="true" data-act="tab" data-arg="${tab}"`));
      const save = g.state();
      for (const [act, arg] of g.buttons().filter(b => !['menu', 'setup', 'tab'].includes(b[0]))) {
        g.load(save); g.click('tab', tab); const before = g.app.innerHTML; g.click(act, arg); assert.notEqual(g.app.innerHTML, before, `${act} ${arg || ''} did nothing on the ${tab} tab`);
      }
    }
    g.load(s); g.click('tab', 'other'); g.click('simple', 'trip'); assert.equal(g.state().pres.left.act, 0);
  }
});
test('random play through every screen never crashes or gets stuck', () => {
  let seed = 7; const rnd = n => { seed = (seed * 48271) % 2147483647; return seed % n; }, seen = new Set(); let ended = 0;
  for (let i = 0; i < 40; i++) {
    const g = open(), E = g.PG.engine, party = i % 2 ? 'D' : 'R';
    g.load(E.newGame({ name: 'T', party, home: 'PA', background: 'senator', stances: g.PG.TYPICAL[party], seed: i * 31, mode: i % 4 ? 'office' : 'full' }));
    for (let k = 0; k < 700; k++) {
      const s = g.state(), b = g.buttons().filter(x => !['menu', 'setup', 'sel'].includes(x[0])); seen.add(s.phase + ' ' + (b.find(x => x[0] === 'hold') ? 'whip' : ''));
      if (s.phase === 'end') { ended++; assert.match(g.app.innerHTML, /out of 100/); if (s.pres.mine) { g.click('menu'); assert.match(g.app.innerHTML, /Past presidencies/); g.click('records'); assert.match(g.app.innerHTML, /Your legacy scores/); } break; }
      assert(b.length, 'nothing to press in ' + s.phase); const go = b.filter(x => ['endq', 'vote', 'g-end', 'rival', 'hold', 'autoq', 'formed'].includes(x[0])), l = go.length && rnd(3) === 0 ? go : b; g.click(...l[rnd(l.length)]);
    }
  }
  assert(ended > 5);
  ['primary ', 'convention ', 'general ', 'night ', 'president ', 'president whip', 'reelect ', 'end '].forEach(x => assert(seen.has(x), 'never reached ' + x));
});
