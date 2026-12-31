// Runs the real interface against a tiny stand-in page, so a screen that crashes while drawing fails the test.
const { test } = require('node:test'), assert = require('node:assert'), fs = require('fs'), vm = require('vm'), path = require('path');
const files = ['data', 'people', 'policy', 'world', 'platform', 'home', 'voters', 'staff', 'campaign', 'presidents', 'engine', 'art', 'map', 'sound', 'ui'].map(f => [f, fs.readFileSync(path.join(__dirname, '../js', f + '.js'), 'utf8')]);
function open() {
  const on = {}, store = {}, app = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [], addEventListener: (k, f) => { on[k] = f; } };
  const w = { document: { getElementById: () => app, querySelector: () => null, activeElement: null }, localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } }, scrollTo() {}, setInterval: f => { w.tick = f; return 1; }, clearInterval() { w.tick = null; }, console };
  w.window = w; vm.createContext(w); files.forEach(([f, src]) => vm.runInContext(src, w, { filename: f + '.js' }));
  const click = (act, arg) => on.click({ preventDefault() {}, target: { closest: () => ({ disabled: false, dataset: { act, arg } }) } });
  const buttons = () => { // only what a player could press: inside the dialog if one is open
    const h = app.innerHTML, m = h.indexOf('class="modal'), html = m < 0 ? h : h.slice(m);
    return [...html.matchAll(/<button([^>]*)>/g)].map(x => x[1]).filter(a => /data-act=/.test(a) && !/\sdisabled/.test(a)).map(a => [a.match(/data-act="([^"]*)"/)[1], (a.match(/data-arg="([^"]*)"/) || [])[1]]);
  };
  const load = s => { store['road-to-the-oval'] = JSON.stringify(s); click('menu'); click('continue'); };
  return { app, store, tick: () => w.tick && w.tick(), click, buttons, load, PG: w.PG, state: () => JSON.parse(store['road-to-the-oval']) };
}
test('every presidency tab opens, and activities, advice and ending the quarter all work from each', () => {
  for (const party of ['D', 'R']) for (const quarters of [0, 1, 4]) {
    const g = open(), E = g.PG.engine, s = E.newGame({ name: 'T', party, home: 'PA', background: 'senator', stances: g.PG.TYPICAL[party], seed: 3, mode: 'office' });
    for (let i = 0; i < quarters; i++) E.autoQuarter(s); s.pres.event = null; s.pres.queue = []; s.front = null; s.pres.forming = false; s.pres.capital = 60;
    for (const tab of ['bills', 'orders', 'platform', 'cabinet', 'leaders', 'other', 'charts']) {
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
      const s = g.state(), b = g.buttons().filter(x => !['menu', 'setup', 'sel'].includes(x[0])); seen.add(s.phase + ' ' + (b.find(x => x[0] === 'hold') ? 'whip' : b.find(x => x[0] === 'smear') ? 'attack' : b.find(x => x[0] === 'midhold') ? 'midterm' : b.find(x => x[0] === 'copystory') ? 'story' : ''));
      if (s.phase === 'end' && (rnd(3) || s.year > 2050)) { ended++; assert.match(g.app.innerHTML, /out of 100/); if (s.pres.mine) { g.click('story', s.legacies.find(x => x.name === s.pres.name).id); assert.match(g.app.innerHTML, /<h2>How it ended/); g.click('copystory'); assert.match(g.app.innerHTML, /copybox|Copied/); g.click('closestory'); assert.match(g.app.innerHTML, /out of 100/); g.click('menu'); assert.match(g.app.innerHTML, /Past presidencies/); g.click('records'); assert.match(g.app.innerHTML, /Your legacy scores/); } break; }
      assert(b.length, 'nothing to press in ' + s.phase); const go = b.filter(x => ['endq', 'vote', 'g-end', 'rival', 'hold', 'autoq', 'formed'].includes(x[0])), l = go.length && rnd(3) === 0 ? go : b; g.click(...l[rnd(l.length)]);
    }
  }
  assert(ended > 5);
  ['primary ', 'convention ', 'general ', 'night ', 'president ', 'president whip', 'president midterm', 'reelect ', 'end ', 'handoff '].forEach(x => assert(seen.has(x), 'never reached ' + x));
});

test('save slots and real presidents: the comparison is there before you finish a game, and yours are slotted in after', () => {
  const g = open(), E = g.PG.engine; g.click('records'); assert.match(g.app.innerHTML, /not finished a presidency yet/); assert.match(g.app.innerHTML, /Abraham Lincoln/); assert.match(g.app.innerHTML, /Not scored:.*Joe Biden/); assert.doesNotMatch(g.app.innerHTML, /\(you\)|undefined|null/);
  const s = E.newGame({ mode: 'office', name: 'Zed <i>', party: 'D', home: 'PA', background: 'senator', seed: 4 }); s.legacies = [{ id: 'z', name: 'Zed <i>', party: 'D', mine: true, from: 2029, to: 2037, score: 83, how: 'Completed two terms', laws: 9 }]; g.load(s); g.click('menu'); g.click('records');
  assert.match(g.app.innerHTML, /John F\. Kennedy[\s\S]*Zed &lt;i&gt;<\/b> <b>\(you\)[\s\S]*Ronald Reagan/); assert.match(g.app.innerHTML, /would rank 9th of 42/);
});
test('electoral night: the count stops at every call until the player continues, and every state is shown once', () => {
  for (const party of ['D', 'R']) {
    const g = open(), E = g.PG.engine, s = E.newGame({ name: 'T', party, home: 'PA', background: 'senator', seed: 5 }); s.primary.winner = 0; E.afterPrimary(s); E.pickVP(s, 0); while (s.phase === 'general' && s.general.turn < 7) { s.general.event = null; E.autoGeneral(s); E.endGeneralTurn(s); } s.general.event = null; s.general.smear = null; if (s.staff) s.staff.issue = null; s.front = null;
    g.load(s); g.click('g-end'); let guard = 200, stops = 0; const seen = []; if (g.state().phase === 'general') { while (g.state().phase === 'general' && guard--) { const b = g.buttons(); g.click(...(b.find(x => ['say', 'debatedone', 'g-end', 'smear', 'trail'].includes(x[0])) || b[0])); } }
    while (g.buttons().some(b => b[0] === 'skipnight') && guard--) {
      if (g.buttons().some(b => b[0] === 'nextcall')) { stops++; const panel = g.app.innerHTML.split('class="callsides"')[1].split('</div><p>')[0]; seen.push(...[...panel.matchAll(/<li><b>([^<]+)<\/b>/g)].map(m => m[1])); const was = g.app.innerHTML; g.tick(); assert.equal(g.app.innerHTML, was, 'the count did not wait'); g.click('nextcall'); } else g.tick();
    }
    assert(guard > 0); assert(stops > 8); assert.equal(seen.length, Object.keys(g.PG.UNITS).length); assert.equal(new Set(seen).size, seen.length); assert.match(g.app.innerHTML, /wins the presidency/);
  }
});
test('save slots and tips: each tip shows until read, and tips can be turned off and brought back', () => {
  const g = open(), E = g.PG.engine, s = E.newGame({ name: 'T', party: 'D', home: 'PA', background: 'senator', seed: 1 }); g.load(s); let n = 0; assert.match(g.app.innerHTML, /Good help costs money/); g.click('tipnext'); g.click('hire'); assert.match(g.app.innerHTML, / advises</);
  while (/class="guide"/.test(g.app.innerHTML)) { g.click('tipnext'); assert(++n < 9); } assert.equal(n, 5);
  E.hire(s, { manager: 'pro', speech: 'steady', strategy: 'numbers' }); s.primary.winner = 0; E.afterPrimary(s); E.pickVP(s, 0); s.front = null; g.load(s); assert.match(g.app.innerHTML, /Now you need 270/); g.click('tipsonoff'); assert.doesNotMatch(g.app.innerHTML, /class="guide"/);
  g.click('menu'); g.click('options'); g.click('tipsagain'); g.load(s); assert.match(g.app.innerHTML, /Now you need 270/); g.click('mute'); assert.match(g.app.innerHTML, /Sound off/);
});
test('blocs and map: every state and district has a shape, a label spot and something to press', () => {
  const g = open(), E = g.PG.engine, s = E.newGame({ name: 'T', party: 'D', home: 'PA', background: 'senator', seed: 1 }); assert.deepEqual(Object.keys(g.PG.MAP).sort(), Object.keys(g.PG.UNITS).sort());
  Object.values(g.PG.MAP).forEach(([d, x, y]) => { assert.match(d, /^M[-\d.,lMZ]+Z$/); assert(x > 0 && x < 975 && y > 0 && y < 610); });
  const on = () => new Set([...g.app.innerHTML.matchAll(/<g class="st[^>]*data-arg="(\w+)"/g)].map(m => m[1]));
  g.load(s); assert.equal(on().size, 51); s.primary.winner = 0; E.afterPrimary(s); E.pickVP(s, 0); s.front = null; g.load(s); assert.equal(on().size, 56); g.click('sel', 'N2'); assert.match(g.app.innerHTML, /<h2>Nebraska 2nd District/);
});
test('save slots: an older single save is game 1, and games can be copied, played and deleted apart', () => {
  const g = open(), E = g.PG.engine, K = 'road-to-the-oval'; assert.doesNotMatch(g.app.innerHTML, /Saved games/);
  g.store[K] = JSON.stringify(E.newGame({ name: 'First Person', party: 'D', home: 'PA', background: 'senator', seed: 1 })); g.click('menu'); g.click('saves'); assert.match(g.app.innerHTML, /Game 1: First Person/);
  g.click('copyslot', '1'); assert.match(g.app.innerHTML, /Game 2: First Person/); g.click('loadslot', '2'); g.click('fundraise'); assert.equal(JSON.parse(g.store[K]).primary.hours, 4); assert.equal(JSON.parse(g.store[K + '-2']).primary.hours, 3);
  g.click('menu'); g.click('continue'); assert.match(g.app.innerHTML, /Campaign days <b>3/); // the last one played
  g.click('menu'); g.click('saves'); g.click('askdel', '2'); assert(g.store[K + '-2']); g.click('keepslot'); g.click('askdel', '2'); g.click('delslot', '2'); assert(!g.store[K + '-2']); assert(g.store[K]);
  for (let i = 0; i < 4; i++) g.click('copyslot', '1'); assert.match(g.app.innerHTML, /All five/); g.click('setup'); assert.match(g.app.innerHTML, /Choose a game to replace/);
});
test('debates and front pages can be played through on screen', () => {
  for (const act of ['say', 'skipdebate']) {
    const g = open(), E = g.PG.engine; g.load(E.newGame({ name: 'T', party: 'D', home: 'PA', background: 'senator', seed: 2 })); g.click('vote'); assert.match(g.app.innerHTML, /Question 1/);
    if (act === 'say') { for (let i = 0; i < 4; i++) g.click(...g.buttons().find(b => b[0] === 'say')); g.click('debatedone'); } else g.click(act);
    assert.match(g.app.innerHTML, /results<\/h2>/); assert.equal(g.state().primary.round, 1);
  }
  const g = open(), E = g.PG.engine, s = E.newGame({ name: 'T', party: 'D', home: 'PA', background: 'senator', seed: 2, mode: 'office' }); for (let i = 0; i < 9; i++) E.autoQuarter(s); s.pres.event = null; s.pres.queue = [];
  g.load(s); if (g.state().front) g.click('closepaper'); assert.equal(g.state().front, null); g.click('openpaper', '0'); assert.match(g.app.innerHTML, /The Federal Lantern/); g.click('closepaper'); assert.doesNotMatch(g.app.innerHTML, /class="paper"/);
});
