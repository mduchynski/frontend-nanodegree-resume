// Run with: npm test
require('../js/data.js'); require('../js/people.js'); require('../js/policy.js'); require('../js/world.js'); require('../js/platform.js'); const PG = require('../js/engine.js');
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
      assert.equal(a.general.notice, null); assert.match(b.general.notice, /passed over/);
    }
    generalBot(s); const due = s.general.cabinet.length; if (s.night.winner !== s.me.party) continue;
    E.afterNight(s); const p = s.pres; assert.equal((p.promises || []).length, due); seen.cabinet += due;
    if (due) { const u = p.unity; p.capital = 50; assert.equal(E.nominateCabinet(s, 'state', 'promised', true), null); assert.equal(p.promises.length, due - 1); assert(p.unity > u - 1); const v = p.unity; p.event = null; p.rival = null; E.endQuarter(s); assert.equal(p.promises.length, 0); if (due > 1) assert(p.unity < v - 5); }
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
test('platform: every position leads to a law, and only matching ones reach the agenda', () => {
  assert.equal(new Set(PG.BILLS.map(b => b.id)).size, PG.BILLS.length); assert.equal(new Set(PG.ORDERS.map(b => b.id)).size, PG.ORDERS.length);
  PG.ISSUES.forEach(i => [-1, 0, 1].forEach(side => { assert.equal(PG.BILLS.filter(b => b.issue === i.id && b.side === side).length, 1); assert(i.positions[side]); }));
  assert.deepEqual(['D', 'R'].map(p => E.laneOf(p, PG.TYPICAL[p])), [0, 0]);
  [-1, 0, 1].forEach(l => ['D', 'R'].forEach(p => assert.equal(E.laneOf(p, E.platformFor(p, l)), l, p + l)));
  for (const party of ['D', 'R']) for (const side of [-1, 0, 1]) {
    const stances = Object.fromEntries(PG.ISSUES.map(i => [i.id, side])), s = E.newGame(opts({ party, stances, mode: 'office' })); s.pres.rival = null;
    [...E.bills(s), ...E.orders(s)].forEach(b => assert(!b.issue || b.side === side));
      assert.equal(E.bills(s).filter(b => b.issue).length, 8);
  }
});
test('a Republican can pass a Democratic idea with a Democratic Congress, at a cost to unity', () => {
  const stances = { ...PG.TYPICAL.R, health: -1 }, s = E.newGame(opts({ party: 'R', stances, mode: 'office' })), b = PG.BILLS.find(x => x.id === 'd-health');
  const f = E.forecast(s, b, 'recon'); assert.deepEqual(f.blocked, []); assert(f.chance > 0.5, String(f.chance)); assert(E.effects(s, b).unity < 0);
});
test('changing position costs capital, breaks the promise, and swaps the agenda', () => {
  const s = E.newGame(opts({ mode: 'office' })), cap = s.pres.capital, ap = s.pres.approval;
  assert.equal(E.changeStance(s, 'guns', 1), null); assert.equal(s.pres.capital, cap - 10); assert(s.pres.approval < ap);
  assert(E.bills(s).some(b => b.id === 'r-guns')); assert(!E.bills(s).some(b => b.id === 'd-guns')); assert.equal(E.promises(s).broken, 1); assert(E.changeStance(s, 'guns', 0));
});
test('whip count: matches the forecast, swaying helps, and saves survive', () => {
  let base = 0, worked = 0, deals = 0, fc = 0, n = 0;
  for (let seed = 0; seed < 1500; seed++) {
    const mk = () => { const s = E.newGame(opts({ seed, mode: 'office', party: seed % 2 ? 'D' : 'R' })); s.pres.event = null; return s; };
    let s = mk(); const id = ['b-infra', 'b-ai', 'b-drugs', 'd-health', 'd-climate', 'b-permit'][seed % 6], st = ['party', 'compromise'][seed % 2], b = PG.BILLS.find(x => x.id === id);
    const f = E.forecast(s, b, st, false); if (E.startWhip(s, id, st)) continue;
    s = JSON.parse(JSON.stringify(s)); const w = s.pres.whip; assert.equal(w.list.length, 8); assert(w.firm + 8 >= w.need, 'hopeless vote');  assert.equal(new Set(w.list.map(x => x.key)).size, 8); assert(E.endQuarter(s));
    n++; fc += f.chance; const c0 = E.whipChance(s).both; base += c0;
    for (let i = 0; i < 8 && s.pres.capital >= 7; i++) { assert.equal(E.sway(s, i, 'deal'), null); assert(E.sway(s, i, 'deal')); deals++; }
    assert(E.whipChance(s).both >= c0 - 1e-9); worked += E.whipChance(s).both;
    E.holdVote(s); assert.equal(w.done.votes.length, 8); assert.equal(s.pres.passed.includes(id), w.done.ok); E.closeWhip(s); assert.equal(s.pres.whip, null); check(s);
  }
  console.log('whip', n, 'forecast', (fc / n).toFixed(2), 'start', (base / n).toFixed(2), 'after deals', (worked / n).toFixed(2), 'deals', (deals / n).toFixed(1));
  assert(Math.abs(fc - base) / n < 0.1); assert(worked > base);
});
test('following the chief of staff never leads to an error', () => {
  for (let i = 0; i < 300; i++) {
    const s = E.newGame(opts({ party: i % 2 ? 'D' : 'R', lane: i % 3 - 1, seed: i * 7, mode: 'office' })); let g = 40;
    while (s.phase === 'president' && g--) {
      const p = s.pres; while (p.event) E.choose(s, E.adviseChoice(s).i);
      for (let a = E.advise(s), k = 0; a; a = E.advise(s)) { assert(k++ < 5); assert.equal(a.type === 'bill' ? E.startWhip(s, a.id, a.strategy) : E.doAdvice(s, a), null); if (p.whip) { E.holdVote(s); E.closeWhip(s); } }
      assert.equal(E.endQuarter(s), null);
    }
  }
});
test('each quarter allows two laws, two orders and one activity', () => {
  const s = E.newGame(opts({ mode: 'office' })), p = s.pres; p.event = null; p.rival = null;
  const law = () => { p.capital = 100; const e = E.startWhip(s, E.bills(s).find(b => b.party === 'B').id, 'compromise'); if (!e) { E.holdVote(s); E.closeWhip(s); } return e; };
  const order = () => { p.capital = 100; return E.order(s, E.orders(s)[0].id); };
  assert.equal(E.simple(s, 'trip'), null); assert(E.simple(s, 'court'));
  assert.equal(law(), null); assert.equal(law(), null); assert.match(law(), /two laws/); assert.equal(order(), null); assert.equal(order(), null); assert.match(order(), /two orders/);
  E.endQuarter(s); assert.deepEqual(E.left(s), { law: 2, order: 2, act: 1 });
});
test('the other party’s bills: schedule, blocking, burying, signing and vetoing', () => {
  const n = {}, inc = k => { n[k] = (n[k] || 0) + 1; }; let est = 0, act = 0, worked = 0;
  for (let i = 0; i < 1500; i++) {
    const party = i % 2 ? 'D' : 'R', s = E.newGame(opts({ mode: 'office', party, seed: i * 11 })), p = s.pres;
    assert.equal(!!p.rival, party === 'R', 'only a hostile Congress brings one in the first quarter'); // Democrats hold this Congress
    p.event = null; E.endQuarter(s); if (p.event && p.q === 1) { E.choose(s, 1); E.endQuarter(s); }
    assert.equal(p.q, 2); assert(p.rival); p.event = null; const r = E.rivalInfo(s); assert.equal(r.b.party, E.other(party)); est += r.pass; inc('all');
    assert(!E.bills(s).some(b => b.id === r.b.id));
    const c = JSON.parse(JSON.stringify(s));
    // Working senators, stepping away and coming back keeps the progress.
    assert.equal(E.startRival(c), null); c.pres.capital = 100; for (let k = 0; k < 4; k++) assert.equal(E.sway(c, k, 'deal'), null); const best = E.whipChance(c).both; E.pauseRival(c); assert.equal(E.startRival(c), null); assert.equal(E.whipChance(c).both, best); worked += 1 - best; E.holdVote(c); assert.equal(!!c.pres.event, !c.pres.whip.done.ok); E.closeWhip(c);
    const d = JSON.parse(JSON.stringify(s)); d.pres.capital = 50; if (party === 'D') { assert.equal(E.buryRival(d), null); assert.equal(d.pres.capital, 30); assert.equal(d.pres.rival, null); } else assert(E.buryRival(d));
    assert.equal(E.endQuarter(s), null);
    if (p.q === 2) { act++; const ev = E.eventData(s); assert.equal(ev.choices.length, 2); const was = p.passed.length; E.choose(s, i % 4 < 2 ? 0 : 1); if (i % 4 < 2) assert.equal(p.passed.length, was + 1); else { inc('veto'); if (p.passed.length > was) inc('override'); } p.passed.forEach(E.lawName); assert.equal(E.endQuarter(s), null); assert.equal(p.q, 3); }
    check(s);
  }
  console.log('rival bills', JSON.stringify(n), 'forecast', (est / n.all).toFixed(2), 'passed', (act / n.all).toFixed(2), 'after four deals', (worked / n.all).toFixed(2));
  assert(Math.abs(est - act) / n.all < 0.05); assert(worked < est * 0.6);
});
test('positions move votes in the primary and in November', () => {
  PG.STATES.forEach(c => assert(E.votersWant(c).length, c + ' has no issue')); assert.deepEqual(E.votersWant('M2'), E.votersWant('ME')); assert.deepEqual(E.votersWant('MT'), PG.VOTERS_WANT.MT);
  Object.keys(PG.RIVAL_VIEWS).forEach(n => assert(E.rivalStances(n)));
  ['D', 'R'].forEach(p => Object.keys(PG.UNITS).forEach(c => assert.equal(Math.abs(E.platformPoints(PG.TYPICAL[p], p, c)), 0)));
  const oil = { ...PG.TYPICAL.D, energy: 1 }, steel = { ...PG.TYPICAL.D, trade: 1 };
  assert(E.platformPoints(oil, 'D', 'TX') > 1 && E.platformPoints(oil, 'D', 'CA') < -1); assert(E.platformPoints(steel, 'D', 'MI') > 0.3 && E.platformPoints(steel, 'D', 'IA') < 0);
  const share = (stances, st) => { const s = E.newGame(opts({ stances })); return E.primaryPoll(s, st).find(x => x.id === 0).share; };
  assert(share(oil, 'CA') < share(PG.TYPICAL.D, 'CA')); assert(share({ ...PG.TYPICAL.D, immig: -1 }, 'NM') > share(PG.TYPICAL.D, 'NM'));
  // No platform should be a free win: try sweeping changes and compare primary and November results.
  const kinds = { typical: p => PG.TYPICAL[p], centre: () => Object.fromEntries(PG.ISSUES.map(i => [i.id, 0])), pure: p => E.platformFor(p, 1), crossed: p => ({ ...PG.TYPICAL[p], energy: E.sgn(p), trade: E.sgn(p), guns: E.sgn(p) }) }, out = {};
  for (const k in kinds) { let a = 0, b = 0; const n = 400; for (let i = 0; i < n; i++) { const party = i % 2 ? 'D' : 'R', s = E.newGame(opts({ party, stances: kinds[k](party), seed: i * 53 + 1 })); primaryBot(s); a += s.primary.winner === 0; s.primary.winner = 0; E.afterPrimary(s); generalBot(s); b += s.night.winner === party; } out[k] = [(a / n).toFixed(2), (b / n).toFixed(2)]; }
  console.log('platforms [primary, november]', JSON.stringify(out));
});
test('re-election needs party unity above 50, and approval below 35 brings challengers', () => {
  const at = (unity, approval, seed = 5, o = {}) => { const s = E.newGame(opts({ mode: 'office', seed, party: seed % 2 ? 'D' : 'R', ...o })); Object.assign(s.pres, { unity, approval, q: 15, term: 1 }); s.phase = 'reelect'; s.year = 2032; return s; };
  assert.deepEqual([[50, 60], [50.4, 20], [51, 35], [51, 34], [70, 30], [70, 29], [70, 12]].map(x => { const r = E.renomination(at(...x)); return [r.allowed, r.challengers]; }), [[false, 0], [false, 0], [true, 0], [true, 1], [true, 1], [true, 2], [true, 2]]);
  let s = at(50, 60); assert(E.runAgain(s)); assert.equal(s.phase, 'reelect'); E.retire(s); assert.match(s.end.reason, /Denied/);
  s = at(51, 35); assert(!E.runAgain(s)); assert.equal(s.phase, 'convention');
  // Win the primary, then a second term keeps the record; lose it and someone else takes over.
  const odds = {};
  for (const a of [34, 30, 29, 25, 20]) { let w = 0, n = 300; for (let i = 0; i < n; i++) {
    s = at(65, a, i * 17 + 1); E.changeStance(s, 'tax', 0); s.pres.approval = a; E.runAgain(s); assert.equal(s.phase, 'primary'); assert.equal(s.primary.cands.length, a < 30 ? 3 : 2);
    if (i % 2) s = JSON.parse(JSON.stringify(s)); primaryBot(s); const won = s.primary.winner === 0; w += won; E.afterPrimary(s); assert.equal(s.spectator, !won); if (won) assert.equal(s.general.me.stances.tax, 0);
    generalBot(s); E.afterNight(s); if (s.pres.name === 'Test') { assert.equal(s.pres.term, 2); assert(s.pres.mine); } else assert.equal(s.pres.term, 1); if (!won) assert(!s.pres.mine);
  } odds[a] = (w / n).toFixed(2); }
  console.log('renomination win rate by approval', JSON.stringify(odds));
  // Computer presidents: barred or beaten ones are not on the ballot in November.
  for (let i = 0; i < 200; i++) for (const mine of ['D', 'R']) {
    s = at(i % 2 ? 40 : 70, 25, i, { party: mine }); const p = s.pres; p.mine = false; p.name = PG.RIVALS.D[i % 5][0]; p.party = 'D'; s.spectator = true; s.phase = 'president'; E.endQuarter(s);
    if (s.phase !== 'reelect') continue; if (i % 2) assert.equal(p.renom, 'barred');
    const ran = p.renom === 'yes'; if (i % 4 === 1) { E.challenge(s); assert(!s.primary.cands.some(c => c.name === p.name)); primaryBot(s); E.afterPrimary(s); } else E.runAgain(s);
    assert.equal([s.general.me.name, s.general.opp.name].includes(p.name), ran);
  }
});
test('cabinet: a friendly Senate confirms more, posts can be refilled, and second terms lose two people', () => {
  const odds = { D: {}, R: {} };
  for (let i = 0; i < 200; i++) for (const party of ['D', 'R']) { const s = E.newGame(opts({ mode: 'office', party, seed: i * 3 })); PG.CABINET.forEach(c => E.cabinetPicks(s, c.id).forEach(k => { odds[party][k.kind] = (odds[party][k.kind] || 0) + k.chance / 1000; assert(k.pushed >= k.chance); })); }
  ['pro', 'loyal', 'bold'].forEach(k => assert(odds.D[k] > odds.R[k])); assert(odds.R.pro > 0.5 && odds.R.loyal < 0.2); console.log('cabinet odds', JSON.stringify(odds));
  let ok = 0, est = 0;
  for (let i = 0; i < 600; i++) { const s = E.newGame(opts({ mode: 'office', seed: i })), x = E.cabinetPicks(s, 'justice')[2]; est += x.chance; assert.equal(E.nominateCabinet(s, 'justice', 'bold', false), null); assert(E.nominateCabinet(s, 'justice', 'pro', false)); const got = !!E.cabinetSeat(s, 'justice'); ok += got; if (!got) { s.pres.q++; assert.equal(E.nominateCabinet(s, 'justice', 'pro', true), null); } }
  assert(Math.abs(ok - est) / 600 < 0.05);
});
test('crises: every path ends, each term has one major crisis, and it takes at least two decisions', () => {
  const ends = {};
  PG.CRISES.forEach(c => { const walk = (stage, depth, path) => { const st = c.stages[stage]; assert(st, c.id + ' ' + stage); if (path.includes(stage)) return; assert(st.choices.length >= 2);
    st.choices.forEach(ch => { assert(!!ch.then !== !!ch.win, ch.label); if (ch.skill) assert(PG.CABINET.some(x => x.id === ch.skill)); (ch.then ? [ch.then] : [ch.win, ch.lose]).forEach(o => { assert(o.text); if (o.next) walk(o.next, depth + 1, [...path, stage]); else ends[c.id] = Math.min(ends[c.id] || 9, depth); }); }); }; walk('start', 1, []); });
  PG.CRISES.filter(c => c.major).forEach(c => assert(ends[c.id] >= 2, c.id)); assert(PG.CRISES.filter(c => c.major).length >= 3);
  for (let i = 0; i < 200; i++) { const s = E.newGame(opts({ mode: 'office', party: i % 2 ? 'D' : 'R', seed: i * 7 })); let n = 0, g = 200; while (s.phase === 'president' && g--) { while (s.pres.event) { if (E.eventData(s).major) n++; E.choose(s, E.adviseChoice(s).i); } E.autoQuarter(s); } if (s.phase === 'reelect') { assert(n >= 1); assert.equal(s.pres.crises.filter(id => PG.CRISES.find(c => c.id === id).major).length, 1); } }
});
test('a second term never repeats a law or a standing order, and has its own agenda', () => {
  let n = 0;
  for (let i = 0; i < 60; i++) {
    const party = i % 2 ? 'D' : 'R', s = E.newGame(opts({ mode: 'office', party, seed: i * 7 })); assert(![...E.bills(s), ...E.orders(s)].some(x => x.term === 2)); presBot(s); if (s.phase !== 'reelect') continue;
    const laws = [...s.pres.passed], orders = Object.keys(s.pres.orders); Object.assign(s.pres, { unity: 70, approval: 60 }); E.runAgain(s); generalBot(s); if (s.night.winner !== party) continue; E.afterNight(s); n++;
    assert.equal(s.pres.term, 2); assert(s.pres.forming); assert.equal(s.legacies.length, 0); let g = 60;
    while (s.phase === 'president' && g--) { assert(!E.bills(s).some(b => laws.includes(b.id))); assert(!E.orders(s).some(o => orders.includes(o.id))); if (s.pres.q === 1) assert(E.bills(s).some(b => b.term === 2) && E.orders(s).some(o => o.term === 2)); E.autoQuarter(s); }
    assert.equal(s.legacies.length, 1); assert(s.legacies[0].score >= 0 && s.legacies[0].score <= 100); assert.equal(s.legacies[0].to - s.legacies[0].from, s.end.removed ? s.legacies[0].to - s.legacies[0].from : 8);
  }
  assert(n > 20);
  // A blocked order can be tried again after a year.
  const s = E.newGame(opts({ mode: 'office' })), p = s.pres, o = E.orders(s)[0]; p.blocked[o.id] = 1; assert(!E.orders(s).includes(o)); p.q = 5; assert(E.orders(s).includes(o));
  assert.deepEqual([100, 90, 85, 71, 60, 59].map(E.grade), ['A+', 'A−', 'B', 'C−', 'D−', 'F']); assert(Math.abs(E.scoreParts(s).reduce((n, x) => n + x[1], 0) - E.score(s)) < 0.51);
});
test('platform: every real candidate can be played, faces the others, and old rivals still work', () => {
  const ids = PG.ISSUES.map(i => i.id).sort(); assert.equal(PG.PEOPLE.length, 12);
  ['D', 'R'].forEach(p => { const l = PG.PEOPLE.filter(x => x.party === p); assert.equal(l.length, 6); [-1, 0, 1].forEach(w => assert(l.some(x => x.lane === w))); });
  PG.PEOPLE.forEach((x, n) => {
    assert.deepEqual(Object.keys(x.stances).sort(), ids); assert(Object.values(x.stances).every(v => [-1, 0, 1].includes(v))); assert(PG.BACKGROUNDS[x.background]); assert.equal(PG.UNITS[x.home].region, x.region);
    assert.deepEqual(E.rivalStances(x.name), x.stances);
    for (let i = 0; i < 6; i++) {
      const s = E.newGame({ candidate: x.name, seed: n * 50 + i }), names = s.primary.cands.map(c => c.name); assert.equal(names.length, 6); assert.equal(new Set(names).size, 6); assert.equal(names[0], x.name); assert.equal(s.primary.cands[0].title, x.title); assert.equal(s.me.lane, x.lane);
      primaryBot(s); E.afterPrimary(s); const g = s.general; assert(!g.veeps.some(v => v.name === x.name || v.name === g.me.name)); assert.equal(new Set(g.veeps.map(v => v.name)).size, g.veeps.length); g.veeps.filter(v => !v.promised).forEach(v => assert.notEqual(v.home, g.me.home));
      generalBot(s); E.afterNight(s); presBot(s); assert(['reelect', 'end'].includes(s.phase)); if (s.phase === 'reelect') { E.runAgain(s); if (s.general && s.phase === 'convention') assert.notEqual(s.general.opp.name, s.general.me.name); }
    }
  });
  // Making your own candidate still works, against all six. A borrowed name does not produce a double.
  assert.equal(E.newGame(opts()).primary.cands.length, 7); assert.equal(E.newGame(opts({ name: 'Josh Shapiro' })).primary.cands.length, 6);
  Object.values(PG.PAST_RIVALS).flat().forEach(r => assert(E.rivalStances(r[0])));
  // A former rival in the cabinet leaves over policy, not scandal.
  let quits = 0; for (let i = 0; i < 400; i++) { const s = E.newGame(opts({ mode: 'office', seed: i })), p = s.pres; p.event = p.rival = null; p.cabinet = { state: { kind: 'promised', name: 'Josh Shapiro' } }; E.endQuarter(s); const r = p.report.find(x => x.title.startsWith('Josh Shapiro')); if (r) { quits++; assert.match(r.text, /policy disagreement/); assert.equal(p.scandal, 0); } } assert(quits > 0);
});
test('older saves without a platform still play', () => {
  const s = E.newGame(opts({ mode: 'office' })); ['stances', 'kept', 'mood', 'whip', 'left', 'rival', 'cabinet', 'cabTried', 'forming', 'blocked', 'queue', 'crises', 'scores', 'leaving'].forEach(k => delete s.pres[k]); delete s.me.stances; s.pres.event = { kind: 'opp', i: 1 }; assert(E.eventData(s).title); presBot(s); assert.notEqual(s.phase, 'president');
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
      if (s.phase === 'reelect') { const inc = s.pres; add('approval q15', inc.approval); add('bills', inc.passed.length); const r = E.renomination(s); add('incumbent barred or challenged', +(!r.allowed || r.challengers > 0)); if (inc.mine && !r.allowed) { E.retire(s); break; } E.runAgain(s); if (s.phase === 'primary') { primaryBot(s); E.afterPrimary(s); } generalBot(s); add('incumbent party re-elected', +(s.night.winner === inc.party)); }
    }
    if (s.phase === 'end') add('score', s.end.score);
  }
  for (const k in t) { const a = t[k].sort((x, y) => x - y); console.log(k.padEnd(32), 'mean', (a.reduce((x, y) => x + y, 0) / a.length).toFixed(2), ' p10', (+a[a.length * .1 | 0]).toFixed(1), ' p90', (+a[a.length * .9 | 0]).toFixed(1)); }
});
