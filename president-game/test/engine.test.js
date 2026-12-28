// Run with: npm test
require('../js/data.js'); require('../js/policy.js'); const PG = require('../js/engine.js');
const { test } = require('node:test'), assert = require('node:assert'), E = PG.engine;

const opts = (o = {}) => ({ name: 'Test', party: 'D', home: 'PA', background: 'governor', lane: 0, seed: 1, ...o });
function primaryBot(s, offer = 'ask') {
  const p = s.primary; let guard = 60;
  while (p.winner === undefined) {
    if (p.event !== null) E.trailChoice(s, 0);
    const states = E.rounds(s)[p.round].states;
    if (E.debateThisRound(s)) E.primaryAct(s, 'prep');
    while (p.hours > 0) { if (p.money < 4) E.primaryAct(s, 'fundraise'); else if (p.hours === 2) E.primaryAct(s, 'media'); else if (E.primaryAct(s, 'ground', states[p.hours % states.length])) break; }
    for (const st of states) if (p.money > E.adCost(st) + 3) E.primaryAct(s, 'ads', st);
    const r = p.round, was = p.cands.map(c => c.active); E.primaryVote(s); assert(guard-- > 0);
    if (r >= 2) p.cands.forEach(c => { if (was[c.id] && !c.active && (p.pending || []).includes(c.id)) assert(p.cands.some(x => x.active && x.delegates > c.delegates), 'the delegate leader quit'); });
    while (E.pendingQuitter(s)) { assert.equal(p.winner, undefined); assert.equal(E.primaryVote(s), null); if (!E.bargain(s, offer)) assert(E.bargain(s, 'ask')); }
    // Delegates move between candidates but are never lost, and Democratic quitters keep none.
    const awarded = E.rounds(s).slice(0, r + 1).flatMap(x => x.states).reduce((n, st) => n + E.delegates(s.me.party, st), 0);
    assert.equal(p.cands.reduce((n, c) => n + c.delegates, 0), awarded);
    assert(p.cands.every(c => c.delegates >= 0 && Number.isInteger(c.delegates)));
    if (s.me.party === 'D') assert(p.cands.every(c => c.active || c.delegates === 0));
  }
  assert(p.cands[p.winner].active, 'a candidate who quit won the nomination');
}
function generalBot(s) { if (s.phase === 'convention') E.pickVP(s, 0); while (s.phase === 'general') { if (s.general.event !== null) E.trailChoice(s, 0); E.autoGeneral(s); E.endGeneralTurn(s); } }
function presBot(s) { let g = 40; while (s.phase === 'president') { E.autoQuarter(s); check(s); assert(g-- > 0); } }
function check(s) {
  const p = s.pres;
  [p.approval, p.capital, p.unity, p.standing, p.scandal, p.legacy, ...Object.values(p.econ)].forEach(v => assert(Number.isFinite(v)));
  assert(s.congress.houseD >= 155 && s.congress.houseD <= 290);
  assert.equal(s.court.D + s.court.R + (p.vacancy ? 1 : 0), 9);
}

test('electoral votes total 538 and the 2024 baseline gives 312-226', () => {
  assert.equal(Object.values(PG.UNITS).reduce((n, u) => n + u.ev, 0), 538);
  assert.equal(E.tally(Object.fromEntries(Object.values(PG.UNITS).map(u => [u.code, u.m24]))), 226);
});
test('120th Congress: 260-175 House, 56-44 Senate, two senators per state', () => {
  const s = E.newGame(opts()), n = {};
  assert.equal(E.senateD(s.congress), 56); assert.equal(E.seats(s.congress, 'house', 'R'), 175);
  [1, 2, 3].forEach(k => Object.keys(s.congress.senate[k]).forEach(st => { n[st] = (n[st] || 0) + 1; }));
  assert.equal(Object.keys(n).length, 50); assert(Object.values(n).every(x => x === 2));
});
test('every state votes exactly once in each primary; map tiles and waves are complete', () => {
  ['D', 'R'].forEach(p => assert.deepEqual(PG.CALENDAR[p].flatMap(r => r.states).sort(), [...PG.STATES].sort()));
  assert.equal(new Set(Object.values(PG.UNITS).map(u => u.col + ',' + u.row)).size, 56);
  assert.deepEqual(PG.WAVES.flat().sort(), Object.keys(PG.UNITS).sort());
});
test('filibuster and reconciliation change the Senate threshold', () => {
  const s = E.newGame(opts({ mode: 'office' })), b = PG.BILLS.find(x => x.id === 'd-health');
  assert.equal(E.forecast(s, b, 'party').senate.need, 60); assert.equal(E.forecast(s, b, 'recon').senate.need, 50);
  assert(E.forecast(s, b, 'recon').chance > 0.8); assert(E.forecast(s, b, 'party').chance < 0.1);
});
test('a hostile Congress blocks partisan bills', () => {
  const s = E.newGame(opts({ mode: 'office', party: 'R' })), f = E.forecast(s, PG.BILLS.find(x => x.id === 'r-tax'), 'recon');
  assert.deepEqual(f.blocked, ['house', 'senate']); assert.equal(f.chance, 0);
});
test('same seed gives the same game, and saves survive JSON', () => {
  const run = trip => { let s = E.newGame(opts({ seed: 9 })); if (trip) s = JSON.parse(JSON.stringify(s)); primaryBot(s); if (trip) s = JSON.parse(JSON.stringify(s)); E.afterPrimary(s); generalBot(s); return JSON.stringify(s); };
  assert.equal(run(false), run(true));
});
test('a contested convention never picks a candidate who quit, even one with the most delegates', () => {
  for (const party of ['D', 'R']) for (let seed = 0; seed < 200; seed++) {
    const s = E.newGame(opts({ party, seed })), p = s.primary, last = E.rounds(s).length - 1;
    p.round = last; p.event = null;
    // As in an old save: a quitter leads, with no recorded endorsement.
    p.cands.forEach((c, i) => { c.active = i < 3; c.delegates = [500, 450, 400, 900, 0, 0][i]; });
    E.primaryVote(s); while (E.pendingQuitter(s)) E.bargain(s, 'ask');
    assert(p.cands[p.winner].active); assert.equal(p.cands[3].delegates, 0);
  }
});
test('offers: limits hold, promises come due, and broken ones cost you', () => {
  const seen = { vp: 0, cabinet: 0 }, wins = {};
  for (const offer of ['ask', 'debt', 'cabinet', 'vp']) { let w = 0; for (let seed = 0; seed < 600; seed++) {
    const s = E.newGame(opts({ seed: seed * 13, party: seed % 2 ? 'D' : 'R' })); primaryBot(s, offer);
    const d = s.primary.deals; assert(d.cabinet.length <= 2); assert(s.primary.money >= 0);
    if (s.primary.winner !== 0) continue; w++;
    E.afterPrimary(s);
    if (d.vp) {
      seen.vp++; assert.equal(s.general.veeps[0].name, d.vp); assert.equal(new Set(s.general.veeps.map(v => v.name)).size, 3);
      const a = JSON.parse(JSON.stringify(s)), b = JSON.parse(JSON.stringify(s)); E.pickVP(a, 0); E.pickVP(b, 1);
      assert.equal(a.general.notice, null); assert.match(b.general.notice, /broke your word/);
    }
    generalBot(s); const due = s.general.cabinet.length; if (s.night.winner !== s.me.party) continue;
    E.afterNight(s); let n = 0; while (s.pres.event && s.pres.event.kind === 'promise') { E.choose(s, n % 2); n++; } assert.equal(n, due); seen.cabinet += n;
  } wins[offer] = (w / 600).toFixed(2); }
  assert(seen.vp > 20 && seen.cabinet > 20); console.log('primary win rate by offer', JSON.stringify(wins));
});
test('trailing rivals quit after Super Tuesday, so contested conventions are rare', () => {
  for (const party of ['D', 'R']) {
    let contested = 0; const n = 1000;
    for (let i = 0; i < n; i++) { const s = E.newGame(opts({ party, seed: i * 101, lane: i % 3 - 1 })); primaryBot(s); if (s.primary.results.some(r => r.notes.some(x => /convention chose/.test(x)))) contested++; }
    console.log('contested conventions', party, (contested / n).toFixed(3)); assert(contested / n < 0.12);
  }
});
test('state blocs: both parties can hold them, perks apply, every state belongs to one', () => {
  assert.deepEqual([...new Set(PG.BLOCS.flatMap(b => b.states))].sort(), [...PG.STATES].sort());
  PG.BLOCS.forEach(b => assert(b.need > b.states.length / 2 && b.need <= b.states.length));
  assert(Object.values(E.blocHolders(() => 1)).every(x => x === 'D')); assert(Object.values(E.blocHolders(() => -1)).every(x => x === 'R'));
  const s = E.newGame(opts()); s.primary.winner = 0; E.afterPrimary(s); E.pickVP(s, 0); const g = s.general;
  g.blocs = {}; const base = E.margin(s, 'NC'), price = E.adPrice(s, 'NC');
  g.blocs = { deep: 'R' }; assert(Math.abs(E.margin(s, 'NC') - (base - 0.8)) < 1e-9);
  g.blocs = { rust: 'D', sun: 'D', southwest: 'D' }; assert(Math.abs(E.margin(s, 'NC') - (base + 0.8)) < 1e-9); assert(E.adPrice(s, 'NC') < price); assert.equal(E.generalDays(s), 6);
  g.blocs = { sun: 'R', southwest: 'R' }; assert.equal(E.adPrice(s, 'NC'), price); assert.equal(E.generalDays(s), 5);
  delete g.blocs; assert(Math.abs(E.margin(s, 'NC') - base) < 1e-9); E.endGeneralTurn(s); assert(g.blocs); // older saves
});
test('a big lead usually holds if you campaign, and moderates help in swing states', () => {
  let n = 0, w = 0;
  for (let i = 0; i < 500; i++) {
    const party = i % 2 ? 'D' : 'R', s = E.newGame(opts({ party, seed: i * 97 + 3 })); s.primary.winner = 0; E.afterPrimary(s); s.general.nat += E.sgn(party) * 3; E.pickVP(s, 0);
    if (E.winChance(s) < 0.8) continue; generalBot(s); n++; w += s.night.winner === party;
  }
  assert(n > 100 && w / n > 0.85, `held ${w} of ${n}`);
  const m = lane => { const s = E.newGame(opts({ lane })); s.primary.winner = 0; E.afterPrimary(s); s.general.vp = null; return E.margin(s, 'WI'); };
  assert(m(-1) > m(0) && m(0) > m(1));
});
test('2000 full games finish, with reasonable balance', () => {
  const t = {}; const add = (k, v) => { (t[k] = t[k] || []).push(v); };
  for (let i = 0; i < 2000; i++) {
    const party = i % 2 ? 'D' : 'R', bg = Object.keys(PG.BACKGROUNDS)[i % 5], s = E.newGame(opts({ seed: i * 7919, party, background: bg, lane: i % 3 - 1 }));
    primaryBot(s); add('primary ' + party, +(s.primary.winner === 0)); add('primary ' + bg, +(s.primary.winner === 0));
    E.afterPrimary(s); generalBot(s);
    add('D wins white house', +(s.night.winner === 'D')); add('player party wins ' + party, +(s.night.winner === party));
    add('house D', s.congress.houseD); add('senate D', E.senateD(s.congress));
    let terms = 0;
    while (s.phase !== 'end' && terms++ < 6) {
      if (s.phase === 'night') E.afterNight(s);
      presBot(s);
      if (s.phase === 'reelect') { const inc = s.pres; add('approval q15', inc.approval); add('bills', inc.passed.length); E.runAgain(s); generalBot(s); add('incumbent party re-elected', +(s.night.winner === inc.party)); }
    }
    if (s.phase === 'end') add('score', s.end.score);
  }
  for (const k in t) { const a = t[k].sort((x, y) => x - y); console.log(k.padEnd(32), 'mean', (a.reduce((x, y) => x + y, 0) / a.length).toFixed(2), ' p10', (+a[a.length * .1 | 0]).toFixed(1), ' p90', (+a[a.length * .9 | 0]).toFixed(1)); }
});
