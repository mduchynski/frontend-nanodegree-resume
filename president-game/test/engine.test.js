// Run with: npm test
require('../js/data.js'); require('../js/people.js'); require('../js/policy.js'); require('../js/world.js'); require('../js/platform.js'); require('../js/home.js'); require('../js/voters.js'); require('../js/staff.js'); require('../js/campaign.js'); require('../js/presidents.js'); const PG = require('../js/engine.js');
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
  const s = E.newGame(opts({ mode: 'office' })); ['stances', 'kept', 'mood', 'whip', 'left', 'rival', 'cabinet', 'cabTried', 'forming', 'blocked', 'queue', 'crises', 'scores', 'leaving', 'later', 'homeCrisis', 'hist'].forEach(k => delete s.pres[k]); delete s.me.stances; delete s.capitol; delete s.papers; delete s.front; s.pres.event = { kind: 'opp', i: 1 }; assert(E.eventData(s).title); presBot(s); assert.notEqual(s.phase, 'president');
});
const office = (o = {}) => E.newGame(opts({ mode: 'office', ...o }));
test('debates: preparation, reading the room and not repeating yourself all help, and the margin counts', () => {
  const run = (prep, how, seed, general) => {
    const s = E.newGame(opts({ seed })); if (general) { s.primary.winner = 0; E.afterPrimary(s); E.pickVP(s, 0); s.general.turn = 3; s.general.prep = prep; } else s.primary.prep = prep;
    assert(E.debateDue(s)); E.startDebate(s); assert(!E.debateDue(s)); const h = general ? s.general : s.primary; let n = 0;
    while (!h.debate.done) { const o = E.debateOptions(s), best = [...o].sort((a, b) => b.odds * (b.win - b.lose) + b.lose - a.odds * (a.win - a.lose) - a.lose)[0]; o.forEach(x => assert(x.odds > 0 && x.odds < 1)); E.debateSay(s, how === 'best' ? best.id : o.find(x => x.id === 'detail') ? 'detail' : 'script'); assert(++n < 9); }
    assert.equal(n, 4); E.debateSay(s, 'heart'); assert.equal(h.debate.step, 4); E.endDebate(s); assert(!E.debateDue(s)); const m = h.debateMargin, before = general ? h.nat : h.cands[0].mom;
    if (general) { E.endGeneralTurn(s); return [m, h.nat - before]; } E.primaryVote(s); return [m, h.results[0].notes[0].startsWith('Test won') ? 1 : 0];
  };
  const avg = (...a) => { const r = Array.from({ length: 400 }, (_, i) => run(a[0], a[1], i * 17, a[2])); return [0, 1].map(k => r.reduce((n, x) => n + x[k], 0) / r.length); };
  const [ready, unready, dull, nov, nov0] = [avg(3, 'best'), avg(0, 'best'), avg(3, 'same'), avg(3, 'best', true), avg(0, 'same', true)];
  console.log('debates: margin prepared', ready[0].toFixed(2), 'unprepared', unready[0].toFixed(2), 'repeating', dull[0].toFixed(2), '| primary win', ready[1].toFixed(2), unready[1].toFixed(2), dull[1].toFixed(2), '| November swing', nov[1].toFixed(2), nov0[1].toFixed(2));
  assert(ready[0] > unready[0] && ready[0] > dull[0] && nov[1] > nov0[1] + 0.5);
  const s = E.newGame(opts()); E.startDebate(s); E.endDebate(s, true); assert.equal(s.primary.debateMargin, null); assert(E.primaryVote(s).notes[0].endsWith('won the debate.'));
});
test('leaders: warmth moves votes, promises are remembered, and control of a chamber changes the leader', () => {
  const s = office({ party: 'D' }), p = s.pres; p.event = null; p.capital = 100; const b = PG.BILLS.find(x => x.id === 'd-voting');
  const at = r => { ['house', 'senate'].forEach(c => { s.capitol[c].rel = r; }); return E.forecast(s, b, 'party').house.mean; };
  assert(at(95) > at(60) + 5 && at(60) > at(20) + 5); at(60);
  const L = E.leader(s, 'house'); assert.equal(L.side, 'own'); assert(L.want);
  assert.equal(E.dealWith(s, 'house', 'promise'), null); assert(E.dealWith(s, 'house', 'dinner')); assert.equal(E.leader(s, 'house').owe.id, L.want);
  const warm = s.capitol.house.rel, copy = JSON.parse(JSON.stringify(s));
  for (let i = 0; i < 6; i++) { s.pres.event = null; s.pres.queue = []; s.pres.rival = null; E.endQuarter(s); } assert.equal(s.capitol.house.owe, null); assert(s.capitol.house.rel < warm - 8); assert(s.capitol.house.log.some(x => /never delivered/.test(x.why)));
  // Keeping it instead
  copy.pres.capital = 100; copy.pres.cooldown = {}; let g = 0; while (!copy.pres.passed.includes(L.want) && g++ < 60) { copy.pres.left.law = 2; copy.pres.capital = 100; copy.pres.cooldown = {}; copy.capitol.house.owe = { id: L.want, by: 99 }; E.propose(copy, L.want, 'recon', true) && E.propose(copy, L.want, 'compromise', true); }
  if (copy.pres.passed.includes(L.want)) assert(copy.capitol.house.log.some(x => /kept your promise/.test(x.why)));
  const t = office({ party: 'D' }); t.capitol.house.rel = 90; const n0 = E.leader(t, 'house').name; assert.equal(E.dealWith(t, 'house', 'favor'), null); assert(E.dealWith(t, 'house', 'favor'));
  t.congress = { ...t.congress, houseD: 200 }; assert.notEqual(E.leader(t, 'house').name, n0); assert.equal(E.leader(t, 'house').side, 'opp'); assert.equal(E.dealWith(t, 'house', 'threat'), null); assert.equal(t.capitol.house.party, 'R');
  // Looking never changes the game
  const u = office(), was = JSON.stringify(u); E.leader(u, 'house'); E.advise(u); E.bills(u); assert.equal(JSON.stringify(u), was);
  // Every visit can be answered every way
  PG.LEADER_EVENTS.forEach(e => e.choices.forEach((_, i) => { const v = office({ party: e.side === 'opp' ? 'R' : 'D' }); v.pres.event = { kind: 'leader', id: e.id, ch: 'senate' }; const d = E.eventData(v); assert(!/[{}]/.test([d.title, d.text, d.from, ...d.choices.map(c => c.label)].join())); const r = v.capitol.senate.rel; E.choose(v, i); assert.notEqual(v.capitol.senate.rel, r); check(v); }));
});
test('laws that backfire: the risk is as shown, trouble arrives later, and every answer works', () => {
  let hit = 0, n = 0; const b = PG.BILLS.find(x => x.id === 'b-infra');
  for (let i = 0; i < 1500; i++) { const s = office({ seed: i * 3 }); s.pres.event = null; s.pres.capital = 100; E.propose(s, b.id, 'party', true); if (!s.pres.passed.includes(b.id)) continue; n++; if (s.pres.later.length) hit++; }
  const risk = E.backfireRisk(office(), b, 'party'); assert(Math.abs(hit / n - risk) < 0.04, hit / n + ' vs ' + risk); assert(E.backfireRisk(office(), b, 'compromise') < risk); assert(E.backfireRisk(office({ difficulty: 'easy' }), b, 'party') < risk);
  for (const id of ['b-infra', 'r-tax', 'd-health']) for (let c = 0; c < 3; c++) { const s = office({ seed: 5 }); s.pres.passed = [id]; s.pres.later = [{ id, at: 2 }]; s.pres.event = null; s.pres.rival = null; E.endQuarter(s); let g = 9; while (s.pres.event && s.pres.event.kind !== 'backfire' && g--) E.choose(s, 0); assert.equal(s.pres.event.kind, 'backfire'); assert.equal(s.pres.later.length, 0); E.choose(s, c); check(s); }
});
test('crises at home: every path ends, and a term brings a few without piling up', () => {
  PG.CRISES.filter(c => c.home).forEach(c => { const seen = new Set(), walk = (k, depth) => { assert(c.stages[k], c.id + ' ' + k); assert(depth < 8, c.id + ' loops'); seen.add(k); c.stages[k].choices.forEach(ch => (ch.then ? [ch.then] : [ch.win, ch.lose]).forEach(o => { assert(o.text); if (o.next) walk(o.next, depth + 1); else assert.equal(c.head.length, 2); })); }; walk('start', 1); assert.equal(seen.size, Object.keys(c.stages).length, c.id); });
  let starts = 0, steps = 0; for (let i = 0; i < 200; i++) { const s = office({ seed: i * 11, party: i % 2 ? 'D' : 'R' }); let g = 20; while (s.phase === 'president' && g--) { let k = 0; while (s.pres.event) { assert(k++ < 14); const e = E.eventData(s); if (e.home) { steps++; if (e.step === 1) starts++; } E.choose(s, E.adviseChoice(s).i); } E.autoQuarter(s); check(s); } }
  console.log('home crises per term', (starts / 200).toFixed(1), 'decisions each', (steps / starts).toFixed(1)); assert(starts / 200 > 1.5 && starts / 200 < 4 && steps / starts >= 2);
});
test('front pages: big moments make the paper, one a quarter, and nothing is left blank', () => {
  const kinds = new Set();
  for (let i = 0; i < 60; i++) {
    const s = E.newGame(opts({ seed: i * 41, party: i % 2 ? 'D' : 'R' })); primaryBot(s); assert.equal(s.front.kind, 'convention'); E.closeFront(s); assert.equal(s.front, null); E.afterPrimary(s); generalBot(s); assert.equal(s.front.kind, 'election'); assert.equal(s.front.map.length, Object.keys(PG.UNITS).length); E.afterNight(s); assert.equal(s.front.kind, 'oath'); kinds.add('oath'); presBot(s);
    const keys = s.papers.map(x => x.key).filter(Boolean); assert.equal(new Set(keys).size, keys.length); assert(s.papers.length <= 24);
    s.papers.forEach(x => { kinds.add(x.kind); assert(x.head && x.deck && x.when && x.side.length === 3); assert(!/undefined|NaN|null/.test(JSON.stringify([x.head, x.deck, x.side])), JSON.stringify(x)); });
  }
  ['law', 'midterm', 'home', 'world', 'oath'].forEach(k => assert(kinds.has(k), k));
});
test('trailing polls and rivals: the opponent plan is public, followed, and blunted when you get there first', () => {
  let alone = 0, met = 0;
  for (let i = 1; i <= 60; i++) for (const answer of [false, true]) {
    const s = E.newGame(opts({ seed: i })); s.primary.winner = 0; E.afterPrimary(s); E.pickVP(s, 0); const g = s.general, plan = E.rivalPlan(s), c = plan.visits[0], P = g.me.party === 'D' ? 1 : -1;
    assert(Object.keys(plan.stops).length >= 4 && plan.visits.length === 2); [...plan.visits, ...plan.ads].forEach(x => assert(plan.stops[x]));
    if (answer) { g.money = 99; assert.equal(E.generalAct(s, 'rally', c), null); }
    const was = g.effort[c] || 0; g.event = null; E.endGeneralTurn(s); const lost = -P * (g.effort[c] - was); assert(lost > 0); answer ? met += lost : alone += lost;
    assert(g.report[0].includes(PG.UNITS[c].name) || g.report[0].includes(g.opp.name)); assert.equal(E.rivalPlan(s) !== null, true); assert.deepEqual(g.mine, {});
  }
  assert(met < alone * 0.65, `${met} ${alone}`);
  const s = E.newGame(opts({ seed: 2 })); s.primary.winner = 0; E.afterPrimary(s); E.pickVP(s, 0); ['plan', 'mine', 'spent', 'rivalWeek'].forEach(k => delete s.general[k]); generalBot(s); assert.equal(s.phase, 'night'); // older saves
});
test('electoral count: it always ends at the real result, and no state is called for the wrong side', () => {
  let flips = 0;
  for (let i = 1; i <= 60; i++) {
    const s = E.newGame(opts({ seed: i * 3 })); s.primary.winner = 0; E.afterPrimary(s); E.pickVP(s, 0); generalBot(s); const n = s.night, plan = E.nightPlan(n); assert.deepEqual(plan, E.nightPlan(n));
    for (const c of Object.keys(PG.UNITS)) { assert.equal(E.nightState(n, plan, c, plan.at[c].close - 1), null); let was = null; for (let t = 0; t <= plan.last; t++) { const x = E.nightState(n, plan, c, t); if (!x) continue; if (x.called) assert.equal(x.lead > 0, n.margins[c] > 0); else if (was !== null && was !== x.lead > 0) flips++; was = x.lead > 0; } assert(E.nightState(n, plan, c, plan.last).called); }
  }
  assert(flips > 60); assert.equal(E.nightClock(0), '7:00 p.m.'); assert.equal(E.nightClock(21), '12:15 a.m.');
});
test('blocs of voters: they average to national approval, laws split them, and they count at the ballot box', () => {
  const near = (a, b, d = 0.01) => assert(Math.abs(a - b) < d, `${a} ${b}`), mean = s => PG.GROUPS.reduce((n, g) => n + g.size * s.pres.groups[g.id], 0), by = (s, id) => E.voters(s).find(v => v.id === id).at;
  [...PG.BILLS, ...PG.ORDERS, ...PG.OPPOSITION_BILLS.D, ...PG.OPPOSITION_BILLS.R].forEach(b => { assert(PG.TILT[b.id], b.id); near(PG.GROUPS.reduce((n, g) => n + g.size * E.tilt(b.id)[g.id], 0), 0); });
  PG.GROUPS.forEach(g => g.states.split(' ').forEach(c => assert(PG.UNITS[c], c)));
  const s = office({ seed: 4 }); s.pres.event = null; near(mean(s), 0); const u = by(s, 'y') - by(s, 'o'); E.order(s, 'o-d-debt'); if (s.pres.orders['o-d-debt']) assert(by(s, 'y') - by(s, 'o') > u + 8);
  const was = by(s, 'r'); assert.equal(E.meetGroup(s, 'r'), null); assert(by(s, 'r') > was + 6); near(mean(s), 0); assert(E.meetGroup(s, 'r'));
  for (let i = 0; i < 12 && s.phase === 'president'; i++) { E.autoQuarter(s); near(mean(s), 0); check(s); }
  const old = office({ seed: 4 }); ['groups', 'groupWhy'].forEach(k => delete old.pres[k]); near(E.groupPull(old, 'FL'), 0); for (let i = 0; i < 3; i++) E.autoQuarter(old); near(mean(old), 0); // older saves
  const hi = office({ seed: 4 }); hi.pres.groups = { ...hi.pres.groups, s: hi.pres.groups.s + 14 }; assert(E.groupPull(hi, 'FL') > 1); near(E.groupPull(hi, 'IN'), 0); assert(E.midtermTurnout(hi) > 1);
});
// Take a presidency to the end of its second term.
function twoTerms(seed, party = 'D') { for (let k = seed; ; k += 100) { const s = office({ seed: k, party }); presBot(s); if (s.phase !== 'reelect' || !E.renomination(s).allowed) continue; E.runAgain(s); if (s.phase === 'primary') continue; generalBot(s); if (s.night.winner !== party) continue; E.afterNight(s); return s; } }
test('second term and after: people line up to follow you, and your backing counts once', () => {
  const s = twoTerms(3); assert(!s.pres.heirs); while (s.pres.q < 9) E.autoQuarter(s); const l = s.pres.heirs; assert.equal(l.length, 4); assert.equal(new Set(l.map(h => h.name)).size, 4); assert(!l.some(h => h.name === s.pres.name)); assert.equal(l[0].title, 'Vice President');
  l.forEach(h => assert.equal(Object.keys(E.rivalStances(h.name, s)).length, 8)); const u = s.pres.unity, lead = l[2].lead, x = E.endorsement(s); assert.equal(E.endorse(s, 2), null); assert(s.pres.unity < u); assert(Math.abs(s.pres.heirs[2].lead - lead - x.boost) < 0.02); assert(E.endorse(s, 1));
  presBot(s); assert.equal(s.phase, 'end'); assert.equal(s.legacies.slice(-1)[0].backed, l[2].name);
  const n = twoTerms(5); presBot(n); delete n.pres.gone; E.openHandoff(n); assert.equal(n.hand.kind, 'heirs'); E.playAs(n, 0); assert(!n.pres.backed, 'staying neutral is allowed');
});
test('second term and after: a successor inherits the country, the laws and half the grudges, and never repeats a law', () => {
  for (const [seed, party] of [[3, 'D'], [8, 'R']]) {
    const s = twoTerms(seed, party), old = s.pres.name; presBot(s); const laws = [...s.pres.passed], court = { ...s.court }, year = s.pres.startYear + 3; E.openHandoff(s); assert.equal(s.phase, 'handoff'); assert.equal(s.year, year); E.closeHandoff(s); assert.equal(s.phase, 'end'); E.openHandoff(s);
    const list = E.handList(s).map(h => h.name); assert.equal(list.length, 4); E.playAs(s, 1); assert.equal(s.me.name, list[1]); assert.equal(s.me.heirOf, old); assert.equal(s.phase, 'primary'); assert(s.primary.cands.length <= 7); assert(list.every(n => s.primary.cands.some(c => c.name === n)));
    s.primary.winner = 0; E.afterPrimary(s); assert(s.general.tie); const nat = s.general.nat; E.setTie(s, 'apart'); E.setTie(s, 'close'); E.setTie(s, 'some'); assert(Math.abs(s.general.nat - nat) < 1e-9);
    generalBot(s); s.night.winner = party; E.afterNight(s); assert.equal(s.legacies.find(x => x.name === old).how, 'Completed two terms'); assert.equal(s.pres.heirOf, old); assert.equal(s.pres.term, 1); { const n = { ...s.court }; if (s.pres.vacancy) n[s.pres.vacancy]++; assert.deepEqual(n, court); } laws.forEach(id => assert(s.book[id])); const fresh = E.bills(s).filter(b => !E.onBooks(s, b.id)); assert(!fresh.some(b => laws.includes(b.id)));
    presBot(s); check(s);
  }
});
test('second term and after: decades of play never run out of candidates, and presidents never exceed two terms', () => {
  for (let i = 0; i < 12; i++) {
    const s = office({ seed: i * 13 + 1, party: i % 2 ? 'D' : 'R' }), terms = {}; let g = 40;
    while (s.year < 2072 && g--) {
      if (s.phase === 'president') { if (s.pres.q === 1) terms[s.pres.name] = (terms[s.pres.name] || 0) + 1; presBot(s); }
      else if (s.phase === 'reelect') { if (s.pres.mine && !E.renomination(s).allowed) E.retire(s); else { E.runAgain(s); if (s.phase === 'primary') { s.primary.winner = 0; E.afterPrimary(s); } generalBot(s); } }
      else if (s.phase === 'end') { E.openHandoff(s); assert.equal(E.handList(s).length, 4); assert.equal(new Set(E.handList(s).map(h => h.name.split(' ').pop())).size, 4); E.handList(s).forEach(h => assert(!terms[h.name], h.name)); if (i % 3) { E.playAs(s, i % 4); s.primary.winner = 0; E.afterPrimary(s); } else E.watchNext(s); generalBot(s); }
      if (s.phase === 'night') E.afterNight(s);
    }
    assert(g > 0); Object.entries(terms).forEach(([n, x]) => assert(x <= 2, n)); const L = E.lineage(s); assert.equal(L.reduce((n, r) => n + r.list.length, 0), s.legacies.length);
  }
});
const crew = (o = {}, picks = {}) => { const s = E.newGame(opts(o)); assert.equal(E.hire(s, { manager: 'pro', speech: 'steady', strategy: 'numbers', ...picks }), null); return s; };
test('trailing or leading, a campaign team costs money, helps, and names never repeat', () => {
  for (let i = 0; i < 40; i++) {
    const s = E.newGame(opts({ seed: i * 31, background: 'business' })), l = E.hiringFor(s).flatMap(j => E.staffPool(s, j)); assert.equal(l.length, 9); assert.equal(new Set(l.map(x => x.name.split(' ').pop())).size, 9);
    const m = s.primary.money; assert.equal(E.hire(s, { manager: 'star', speech: 'bold', strategy: 'brawler' }), null); assert(Math.abs(m - s.primary.money - 8) < 0.01); assert.equal(E.hiringFor(s).length, 0); assert.equal(s.primary.tips.length > 0, true);
    s.primary.tips.forEach(x => assert(!x.st || E.rounds(s)[0].states.includes(x.st)));
  }
  const poor = E.newGame(opts({ background: 'general' })); assert.equal(E.hire(poor, { manager: 'star', speech: 'bold', strategy: 'brawler' }), 'Not enough money.'); assert.equal(E.hiringFor(poor).length, 3);
  const s = crew(), st = E.rounds(s)[0].states[0]; assert(E.primaryAd(s, st) <= E.adCost(st)); const w = E.moveWorth(s, 'ground', st); assert(w > 0); const was = E.primaryPoll(s, st).find(x => x.id === 0).share; assert.equal(E.primaryAct(s, 'ground', st), null); assert(Math.abs(E.primaryPoll(s, st).find(x => x.id === 0).share - was - w) < 1e-9);
});
test('trailing or leading, a team that is ignored gets unhappy, warns you first, and can leak, quit or be replaced', () => {
  let warned = 0, quit = 0, feuds = 0, blew = 0;
  for (let i = 0; i < 60; i++) {
    const s = crew({ seed: i * 17, background: 'business' }, { manager: 'star', speech: 'bold', strategy: 'brawler' }), p = s.primary; let g = 40; const told = {};
    while (p.winner === undefined && g--) {
      const q = s.staff.issue; if (q && q.kind === 'upset') { warned++; told[q.job] = 1; assert(E.staffIssue(s).title); E.staffChoice(s, 1); } else if (q) { feuds++; assert.equal(E.staffIssue(s).choices.length, 4); E.staffChoice(s, i % 2 ? 3 : 0); }
      if (s.staff.hire) { quit++; assert(told[s.staff.hire], 'quit without warning'); if (i % 3) E.skipHire(s); else { const j = s.staff.hire; assert.equal(E.hire(s, { [j]: Object.keys(PG.STAFF[j].types)[0] }), null); assert(s.staff.people[j].from > s.staff.clock); told[j] = 0; } }
      p.event = null; E.primaryVote(s); while (E.pendingQuitter(s)) E.bargain(s, 'ask'); if (/blew up/.test(p.notice || '')) blew++; Object.values(s.staff.people).forEach(m => assert(!m || (m.mood >= 0 && m.mood <= 100))); assert(p.money >= 0);
    }
  }
  console.log(`staff: ${warned} warnings, ${quit} quit, ${feuds} feuds, ${blew} blew up in 60 ignored campaigns`); assert(warned > 20 && quit > 3 && feuds > 5 && blew > 0);
  const s = crew(), m = s.primary.money; assert.equal(E.fire(s, 'speech'), null); assert(Math.abs(m - 1 - s.primary.money) < 0.01); assert.deepEqual(E.hiringFor(s), ['speech']); E.skipHire(s); assert.equal(E.hiringFor(s).length, 0);
  const t = crew(); t.primary.tips.forEach((x, i) => E.followTip(t, i)); assert(t.primary.tips.every(x => x.done)); const mood = t.staff.people.manager.mood; E.primaryVote(t); assert(t.staff.people.manager.mood > mood - 8); assert(t.primary.tips.every(x => !x.done));
});
test('trailing or leading, the team stays for the general election, and the manager can become chief of staff', () => {
  let picked = 0;
  for (let i = 0; i < 24; i++) {
    const s = crew({ seed: i * 13 }), name = s.staff.people.manager.name; s.primary.winner = 0; E.afterPrimary(s); E.pickVP(s, 0); assert.equal(E.team(s).people.manager.name, name); assert(s.general.tips.length); while (s.phase === 'general') { E.trailChoice && (s.general.event = null); E.autoGeneral(s); E.endGeneralTurn(s); }
    if (s.night.winner !== 'D') continue; E.afterNight(s); assert(s.pres.needChief); const l = E.chiefChoices(s), kept = s.staff.people.manager; assert.equal(l.length, kept ? 4 : 3); if (!kept) continue; picked++; const other = JSON.parse(JSON.stringify(s)), u = s.pres.unity;
    assert.equal(E.pickChief(s, 'manager'), null); assert.equal(s.pres.chief.name, kept.name); assert.equal(s.pres.unity, u); assert(!s.pres.needChief);
    assert.equal(E.pickChief(other, 'insider'), null); assert(other.pres.unity < u); const c = other.pres.capital; E.openChief(other); assert.equal(E.pickChief(other, 'enforcer'), null); assert.equal(other.pres.capital, c - E.CHIEF_SWAP); E.autoQuarter(other); check(other);
  }
  assert(picked > 5);
  // Opponents do more once you have a team, but not in a race that began before there were teams.
  const gain = f => { const s = crew({ seed: 5 }); f(s); s.primary.winner = 0; E.afterPrimary(s); E.pickVP(s, 0); s.general.nat = 0; const e = () => Object.values(s.general.effort).reduce((n, x) => n + Math.abs(x), 0), was = e(); E.endGeneralTurn(s); return e() - was; };
  const now = gain(() => {}), before = gain(s => { s.staff.late = true; }); assert(now > before * 1.5, `${now} ${before}`);
  // Games from before there were teams.
  const o = E.newGame(opts()); delete o.staff; delete o.primary.tips; delete o.primary.did; primaryBot(o); assert.equal(E.team(o), null); E.openTeam(o); assert.equal(E.hiringFor(o).length, 3);
});
test('charts: one point a quarter, carried into a second term, and older saves keep their approval line', () => {
  const s = office({ seed: 9 }); for (let i = 0; i < 5; i++) E.autoQuarter(s); const h = E.history(s); assert.equal(h.length, 6); assert.deepEqual([h[5].y, h[5].q], [E.presYear(s), E.quarter(s)]);
  delete s.pres.hist; assert.equal(E.history(s).length, 6); E.autoQuarter(s); assert.equal(s.pres.hist.length, 7); assert.equal(s.pres.hist[0].g, undefined); assert.equal(typeof s.pres.hist[6].g, 'number');
});
test('electoral attacks: opponents go after real weak points, every answer works, and doing nothing means ignoring it', () => {
  const kinds = new Set(), used = new Set(); let seen = 0;
  for (let i = 0; i < 60; i++) {
    const s = E.newGame(opts({ seed: i * 13, party: i % 2 ? 'D' : 'R', stances: Object.fromEntries(PG.ISSUES.map((x, j) => [x.id, (i + j) % 3 - 1])) }));
    assert.equal(E.hire(s, { manager: 'friend', speech: 'graduate', strategy: 'volunteer' }), null); s.primary.winner = 0; E.afterPrimary(s); E.pickVP(s, 0); const name = s.general.opp.name;
    while (s.phase === 'general') {
      const g = s.general, q = E.smear(s);
      if (q) {
        seen++; kinds.add(g.smear.kind); assert.match(q.title, new RegExp(name)); assert.doesNotMatch(q.title + q.text, /undefined|null|NaN|scandal/); if (g.smear.states) assert(g.smear.states.length && g.smear.states.every(c => E.battlegrounds(s).includes(c)));
        const c = q.choices[(seen + i) % q.choices.length], P = E.sgn(s.me.party), nat = g.nat, hours = g.hours, money = g.money, err = E.answerSmear(s, c.id);
        if (c.off) { assert(err); assert(g.smear); E.answerSmear(s, 'ignore'); } else { assert.equal(err, null); used.add(c.id); assert.equal(g.hours, hours - (c.id === 'answer')); if (c.id === 'hit') assert(g.money < money); if (c.id !== 'hit') assert(P * (g.nat - nat) < 0); }
        assert.equal(g.smear, null); assert.equal(E.answerSmear(s, 'ignore'), null);
      }
      g.event = null; E.autoGeneral(s); E.endGeneralTurn(s);
    }
    assert((s.general.smears || []).length <= 4); assert.equal(new Set(s.general.smears).size, (s.general.smears || []).length, 'the same attack twice');
  }
  assert(seen > 60); assert(kinds.has('position') && kinds.has('mate') && kinds.has('rookie')); assert.deepEqual([...used].sort(), ['answer', 'hit', 'ignore', 'mate']);
});
test('filibuster and court: the more the Supreme Court leans your way, the fewer orders it blocks', () => {
  for (const party of ['D', 'R']) {
    const s = office({ seed: 4, party }), them = party === 'D' ? 'R' : 'D', o = PG.ORDERS.find(x => x.risk === 0.5), risk = n => { s.court = { [party]: n, [them]: 9 - n }; return E.strikeRisk(s, o); };
    for (let n = 1; n <= 9; n++) assert(risk(n) < risk(n - 1), `${n} justices`); assert(risk(3) > risk(6) * 2);
    s.court = { [party]: 6, [them]: 3 }; const l = E.courtLean(s); assert(l.lean > 0 && E.courtTilt(s) < 1);
  }
});
const toMidterm = (seed, approval, o = {}) => { const s = office({ seed, ...o }); let g = 30; while (s.phase === 'president' && s.pres.q < 8 && g--) E.autoQuarter(s); s.pres.event = null; s.pres.queue = []; s.pres.rival = null; s.pres.approval = approval; E.endQuarter(s); return s; };
test('blocs and midterms: you campaign before the vote, a popular president helps and an unpopular one can hurt', () => {
  let s = toMidterm(3, 60); assert.equal(s.phase, 'president'); assert.equal(s.pres.q, 8); s = JSON.parse(JSON.stringify(s)); const m = s.pres.mid; assert.equal(m.races.length, 8); assert.equal(E.endQuarter(s), null); assert.equal(s.pres.q, 8, 'the election waits for you');
  const st = m.races[0].st, was = E.midLead(s, m.races[0]), w = E.midWorth(s, 'you', st); assert(w > 0.5); assert.equal(E.midAct(s, 'you', st), null); assert(Math.abs(E.midLead(s, s.pres.mid.races[0]) - was - w) < 0.02); assert(E.midWorth(s, 'you', st) < w); assert(E.midAct(s, 'you', 'ZZ'));
  for (let i = 0; i < 4; i++) assert.equal(E.midAct(s, 'you', 'S'), null); assert(E.midAct(s, 'you', 'S')); E.midAuto(s); assert.equal(s.pres.mid.vp, 0); assert(s.pres.mid.money < 8);
  E.holdMidterm(s); assert.equal(s.pres.q, 9); assert.equal(s.pres.mid, null); assert(Number.isInteger(s.pres.midResult.house)); assert(E.holdMidterm(s) === null && s.pres.q === 9);
  const low = toMidterm(3, 28), race = [...low.pres.mid.races].sort((a, b) => E.midWorth(low, 'you', a.st) - E.midWorth(low, 'you', b.st))[0]; assert(E.midWorth(low, 'you', race.st) < 0); E.midAuto(low); assert(!Object.keys(low.pres.mid.n).some(k => !k.endsWith('$') && E.midWorth(low, 'you', k) < -1.5 && low.pres.mid.push[k] < 0), 'staff sent an unpopular president where they hurt');
  // Hard work is worth something, but does not decide everything.
  let work = 0, none = 0; for (let i = 0; i < 60; i++) { const a = toMidterm(i, 47), b = JSON.parse(JSON.stringify(a)); E.midAuto(a); E.holdMidterm(a); E.holdMidterm(b); work += a.pres.midResult.house + a.pres.midResult.senate * 5; none += b.pres.midResult.house + b.pres.midResult.senate * 5; } console.log('midterm: worked', (work / 60).toFixed(1), 'ignored', (none / 60).toFixed(1)); assert(work > none);
});
test('second term and vice president: the job shapes their name, their help and their chances to follow you', () => {
  const s = office({ seed: 6 }), v = E.vicePresident(s); assert(v && v.name && v.rep === 50); assert.equal(E.giveJob(s, 'abroad'), null); assert(E.giveJob(s, 'abroad')); const cap = s.pres.capital; assert.equal(E.giveJob(s, 'congress'), null); assert.equal(s.pres.capital, cap - E.VP_SWAP);
  Object.keys(PG.VP_JOBS).forEach(j => assert(PG.VP_JOBS[j].fit.every(b => PG.BACKGROUNDS[b])));
  const lead = rep => { let n = 0; for (let i = 0; i < 40; i++) { const x = office({ seed: i }); x.pres.term = 2; x.pres.vpRep = rep; let g = 20; while (x.phase === 'president' && !x.pres.heirs && g--) { E.autoQuarter(x); if (!x.pres.heirs) x.pres.vpRep = rep; } const h = (x.pres.heirs || []).find(y => y.name === x.pres.vp); n += h ? h.lead : 0; } return n / 40; }; assert(lead(95) > lead(10) + 1.5);
  let good = 0, bad = 0; for (let i = 0; i < 150; i++) { const x = office({ seed: i }); const j = Object.keys(PG.VP_JOBS).find(k => E.vpFits(x, k)); E.giveJob(x, j); for (let q = 0; q < 6; q++) E.autoQuarter(x); if (x.pres.vpRep > 50) good++; if (x.pres.vpRep < 50) bad++; } assert(good > bad && bad > 5);
  const old = office({ seed: 8 }); ['vp', 'vpRep', 'vpJob'].forEach(k => delete old.pres[k]); E.autoQuarter(old); assert(E.vicePresident(old), 'older saves get a vice president');
});
test('second term and real presidents: every score finds its place in the list', () => {
  const l = PG.PRESIDENTS; assert.equal(l.length, 45); assert.equal(new Set(l.map(x => x.name)).size, 45); assert(l.every(x => (x.score === null ? x.why : x.score > 0 && x.score <= 100)));
  assert.equal(E.compare(100).rank, 1); assert.equal(E.compare(100).ahead, null); assert.equal(E.compare(0).rank, 42); assert.equal(E.compare(0).behind, null); for (let n = 1; n <= 100; n++) { const c = E.compare(n); assert(c.rank <= E.compare(n - 1).rank); if (c.ahead) assert(c.ahead.score >= n); if (c.behind) assert(c.behind.score < n); }
});
test('second term and the story: told from what happened, for new games and older saves', () => {
  for (let i = 0; i < 30; i++) {
    const s = E.newGame(opts({ seed: i * 101, party: i % 2 ? 'D' : 'R', mode: i % 3 ? 'office' : 'full' })); if (!(i % 3)) { s.primary.winner = 0; E.afterPrimary(s); generalBot(s); if (s.night.winner !== s.me.party) continue; E.afterNight(s); }
    presBot(s); if (i % 5 === 0) { s.history.forEach(h => { delete h.map; delete h.loser; }); delete s.pres.closest; delete s.pres.hist; } if (s.phase === 'reelect') E.retire(s); if (s.phase !== 'end') continue;
    const x = s.legacies.find(l => l.name === s.pres.name), all = JSON.stringify(x.story); assert(x.story.parts.length >= 5); assert.doesNotMatch(all, /undefined|NaN|null|\[object|,,| \./); assert(x.story.maps.every(([y, m]) => y > 2000 && m.length === Object.keys(PG.UNITS).length)); if (s.pres.closest) assert.match(all, /closest vote/);
  }
});
// Two halves, so they can run side by side.
for (const half of [0, 1]) test(`2000 full games finish, with reasonable balance, part ${half + 1}`, () => {
  const t = {}; const add = (k, v) => { (t[k] = t[k] || []).push(v); };
  for (let i = half * 1000; i < half * 1000 + 1000; i++) {
    const party = i % 2 ? 'D' : 'R', bg = Object.keys(PG.BACKGROUNDS)[i % 5], s = E.newGame(opts({ seed: i * 7919, party, background: bg, lane: i % 3 - 1 }));
    primaryBot(s); add('primary ' + party, +(s.primary.winner === 0)); add('primary ' + bg, +(s.primary.winner === 0));
    E.afterPrimary(s); generalBot(s);
    add('D wins white house', +(s.night.winner === 'D')); add('player party wins ' + party, +(s.night.winner === party));
    add('house D', s.congress.houseD); add('senate D', E.senateD(s.congress));
    let terms = 0;
    while (s.phase !== 'end' && terms++ < 6) {
      if (s.phase === 'night') E.afterNight(s);
      presBot(s);
      if (s.phase === 'reelect') { const inc = s.pres; add('approval q15', inc.approval); add('bills', inc.passed.length); const r = E.renomination(s); add('incumbent barred or challenged', +(!r.allowed || r.challengers > 0)); if (inc.mine && !r.allowed) { E.retire(s); break; } E.runAgain(s); if (s.phase === 'primary') { primaryBot(s); E.afterPrimary(s); } generalBot(s); add('incumbent party re-elected', +(s.night.winner === inc.party)); if (inc.mine) add('you re-elected', +(s.night.winner === inc.party)); }
    }
    if (s.phase === 'end') add('score', s.end.score);
  }
  for (const k in t) { const a = t[k].sort((x, y) => x - y); console.log(k.padEnd(32), 'mean', (a.reduce((x, y) => x + y, 0) / a.length).toFixed(2), ' p10', (+a[a.length * .1 | 0]).toFixed(1), ' p90', (+a[a.length * .9 | 0]).toFixed(1)); }
});
