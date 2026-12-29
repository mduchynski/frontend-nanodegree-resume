// node head-coach/test/engine.test.js [stats|seasons|plays]   (no argument runs all three)
const E = require('../engine.js'), assert = require('assert'), only = process.argv[2], want = k => !only || only === k;
// 1. League-wide averages should look like pro football.
if (want('stats')) {
  const L = E.newLeague('Test', 0), tot = { pts: 0, n: 0, ra: 0, ry: 0, pa: 0, pc: 0, py: 0, int: 0, sk: 0, plays: 0, home: 0, tie: 0, fga: 0, fgm: 0, tk: 0 };
  for (let i = 0; i < 1500; i++) {
    const h = E.ri(0, 15), a = (h + E.ri(1, 15)) % 16, g = E.simGame(L, E.newGame(L, h, a));
    assert.equal(g.phase, 'over'); tot.n++; tot.pts += g.score[0] + g.score[1]; tot.home += g.score[0] > g.score[1]; tot.tie += g.score[0] === g.score[1]; tot.plays += g.ts[0].plays + g.ts[1].plays;
    for (const s of [0, 1]) assert.equal(g.lines[s].reduce((x, y) => x + (y || 0), 0), g.score[s], 'line score adds up');
    for (const id in g.st) for (const k in g.st[id]) if (k in tot && k !== 'n') tot[k] += g.st[id][k];
  }
  const r = { 'points/team': tot.pts / tot.n / 2, 'yards/carry': tot.ry / tot.ra, 'comp%': tot.pc / tot.pa * 100, 'yards/att': tot.py / tot.pa, 'int%': tot.int / tot.pa * 100, 'sacks/team': tot.sk / tot.n / 2, 'plays/team': tot.plays / tot.n / 2, 'home win%': tot.home / tot.n * 100, 'fg%': tot.fgm / tot.fga * 100, 'tie%': tot.tie / tot.n * 100 };
  console.table(Object.fromEntries(Object.entries(r).map(([k, v]) => [k, +v.toFixed(2)])));
  const band = { 'points/team': [18, 27], 'yards/carry': [3.8, 5], 'comp%': [58, 69], 'yards/att': [6, 8], 'int%': [1.5, 3.5], 'sacks/team': [1.6, 3.4], 'plays/team': [54, 72], 'home win%': [48, 62], 'fg%': [76, 93], 'tie%': [0, 1.5] };
  for (const k in band) assert(r[k] >= band[k][0] && r[k] <= band[k][1], `${k} = ${r[k]}`);
}
// 2. Twelve full seasons: rosters, cap and phases stay legal.
if (want('seasons')) {
  const L = E.newLeague('Test', 3); let jobs = 0;
  for (let y = 0; y < 12; y++) {
    let guard = 0;
    while (L.phase === 'season' || L.phase === 'playoffs') {
      assert(guard++ < 25); E.applyPlan(L); if (L.event) E.answerEvent(L, 0);
      if (E.short(L.teams[L.me]).length) for (const pos of E.short(L.teams[L.me])) { const f = L.fa.find(p => p.pos === pos && !p.inj); if (f) E.sign(L, L.teams[L.me], f, 1); }
      E.finishWeek(L);
    }
    assert.equal(L.phase, 'review');
    for (const t of L.teams) assert.equal(t.rec.w + t.rec.l + t.rec.t, 15);
    console.log('  coach', L.review.w, 'goal', L.review.goal, 'trust', L.teams[L.me].trust); if (L.review.fired) { jobs++; E.takeJob(L, L.offers[0]); } else E.toResign(L);
    for (const p of L.teams[L.me].ros.filter(p => p.yrs <= 0)) E.resign(L, p, 2);
    E.toFA(L); while (L.phase === 'fa') { const me = L.teams[L.me]; for (const p of L.fa.slice().sort((a, b) => b.ovr - a.ovr).slice(0, 60)) { const st = E.starters(me, p.pos).slice(-1)[0]; if ((!st || p.ovr > st.ovr + 1) && !E.canSign(L, me, p)) E.sign(L, me, p, 2); } E.faDay(L); }
    while (L.phase === 'draft') E.cpuPick(L);
    assert.equal(L.picks.length, 80); E.nextSeason(L);
    const ids = L.teams.flatMap(t => t.ros.map(p => p.id)); assert.equal(new Set(ids).size, ids.length, 'no player on two teams');
    for (const t of L.teams) { if (t.id !== L.me) assert(E.payroll(t) <= E.CAP + 3, 'cap ' + E.payroll(t)); assert.equal(E.short(t).length, 0); }
    const o = L.teams.map(t => E.teamOvr(t).all), pay = L.teams.map(E.payroll);
    console.log(L.year, 'team ovr', Math.min(...o), '-', Math.max(...o), 'payroll', Math.min(...pay), '-', Math.max(...pay), 'save KB', Math.round(JSON.stringify(L).length / 1024));
  }
  console.log('fired', jobs, 'times in 12 seasons');
}
const rows = Object.keys(E.OFF).filter(k => !['hail', 'sneak'].includes(k)), cols = Object.keys(E.DEF).filter(d => d !== 'goal'), M = {};
// 3. Play calling matters: a smart mix beats spamming one play, and counters work.
if (want('plays')) {
  const L = E.newLeague('Test', 0), ypp = (off, def, spam) => { let y = 0, n = 0; for (let i = 0; i < 9000; i++) { const h = i % 16, g = E.newGame(L, h, (h + 1 + (i >> 4) % 15) % 16); g.phase = 'play'; g.poss = 0; g.ball = 30; g.hist[0] = spam ? Array(6).fill(off) : ['power', 'draw', 'toss', 'sneak', 'zone']; const e = E.step(L, g, { off, def }); if (e.k !== 'flag') { y += e.k === 'int' ? -40 : e.gain; n++; } } return y / n; };
  for (const o of rows) { M[o] = {}; for (const d of cols) M[o][d] = +ypp(o, d).toFixed(1); M[o].spam = +ypp(o, 'c3', true).toFixed(1); }
  console.table(M);
  assert(M.screen.blitz > M.screen.c2 + 1); assert(M.zone.stuff < M.zone.nickel); assert(M.verts.quarters < M.verts.stuff);
  for (const o of ['zone', 'slants', 'curls']) assert(M[o].spam < M[o].c3, o + ' spam should be worse');
}
if (want('plays')) {
  const v = o => Object.keys(E.DEF).filter(d => ['c2', 'c3', 'nickel', 'man', 'stuff', 'zblitz'].includes(d)).reduce((a, d) => a + M[o][d] / 6, 0);
  for (const o of rows) { const x = v(o); console.log(o, x.toFixed(1)); assert(x > 3 && x < 9.5, o + ' is out of balance'); }
}
console.log('ok');
