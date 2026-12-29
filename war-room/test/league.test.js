// node test/league.test.js [games|seasons|trades]   (no argument runs all three)
const E = require('../league.js'), assert = require('assert'), only = process.argv[2], want = k => !only || only === k;
if (want('games')) { // league averages should look like pro football
  const L = E.newLeague('T', 0), a = { n: 0, pts: 0, ra: 0, ry: 0, pa: 0, pc: 0, py: 0, int: 0, sk: 0, home: 0, plays: 0 };
  for (let i = 0; i < 1200; i++) { const h = E.ri(0, 31), g = E.playGame(L, h, (h + E.ri(1, 31)) % 32); a.n++; a.pts += g.score[0] + g.score[1]; a.home += g.score[0] > g.score[1]; a.plays += g.ts[0].plays + g.ts[1].plays; for (const s of [0, 1]) assert.equal(E.sum(g.lines[s].map(v => v || 0)), g.score[s]); for (const id in g.st) for (const k in g.st[id]) if (k in a) a[k] += g.st[id][k]; }
  const r = { points: a.pts / a.n / 2, ypc: a.ry / a.ra, comp: a.pc / a.pa * 100, ypa: a.py / a.pa, int: a.int / a.pa * 100, sacks: a.sk / a.n / 2, plays: a.plays / a.n / 2, home: a.home / a.n * 100 }; console.log(Object.entries(r).map(([k, v]) => k + ' ' + v.toFixed(1)).join(', '));
  const B = { points: [18, 27], ypc: [3.8, 5], comp: [57, 69], ypa: [6, 8], int: [1.5, 3.7], sacks: [1.6, 3.6], plays: [54, 74], home: [47, 62] }; for (const k in B) assert(r[k] >= B[k][0] && r[k] <= B[k][1], k + ' ' + r[k]);
}
function offseason(L, smart) {
  if (L.review.fired) E.takeJob(L, L.offers[0]); E.toResign(L); const me = () => L.teams[L.me];
  for (const p of me().ros.filter(p => p.c.y <= 0)) if (p.ovr > 70) E.offer(L, p, E.market(p) * 1.1, E.prefers(p), .4);
  E.toFA(L); while (L.phase === 'fa') { if (smart) for (const p of L.fa.slice().sort((a, b) => b.ovr - a.ovr).slice(0, 25)) if (p.ovr > E.unit(me(), p.pos) + 2 && E.room(me()) > E.want(L, p) + 12) E.offer(L, p, E.want(L, p) * 1.12, E.prefers(p), .4); E.faDay(L); }
  assert.equal(L.phase, 'combine'); E.toDraft(L); assert.equal(L.d.order.length, 224);
  const cls = L.cls.slice(); while (L.phase === 'draft') E.onClock(L).t === L.me ? E.take(L, E.myBest(L)) : E.cpuTake(L); L._cls = cls;
  const m = L.card.picks, reach = E.sum(m.map(x => Math.max(-40, Math.min(40, x.diff)))) / Math.max(1, m.length); if (m.length) { if (reach > 13) assert.equal(L.card.g, 'C'); if (reach < -13) assert.equal(L.card.g, 'A'); }
}
if (want('seasons')) {
  const L = E.newLeague('T', 5); let fired = 0, W = 0, N = 10; const hit = {};
  for (let y = 0; y < N; y++) {
    const cnt = {}; for (const w of L.sched) { assert.equal(new Set(w.flat()).size, 32); w.flat().forEach(i => cnt[i] = (cnt[i] || 0) + 1); }
    while (L.phase === 'season' || L.phase === 'playoffs') { E.autoFill(L); assert.equal(E.short(L.teams[L.me]).length, 0); E.advance(L); }
    for (const t of L.teams) assert.equal(t.rec.w + t.rec.l + t.rec.t, 17); assert.equal(L.phase, 'review'); W += L.review.w; fired += L.review.fired;
    const me = L.teams[L.me].rec; offseason(L, true); const rank = L._cls.slice(0, 200); L._cls = null;
    { const t = L.teams[L.me]; let n = 0; while (E.campCheck(L) && n++ < 60) E.release(L, t, t.ros.filter(p => E.byPos(t, p.pos).length > E.START[p.pos]).sort((a, b) => a.ovr - b.ovr)[0] || t.ros[0]); if (E.payroll(t) > E.CAP) { const x = t.ros.filter(p => p.c.s > 3 && E.byPos(t, p.pos).length > E.START[p.pos]).sort((a, b) => a.ovr / a.c.s - b.ovr / b.c.s)[0]; if (x) E.release(L, t, x); } assert.equal(E.campCheck(L), ''); }
    E.nextSeason(L); const ids = L.teams.flatMap(t => t.ros.map(p => p.id)); assert.equal(new Set(ids).size, ids.length);
    for (const t of L.teams) { if (t.id !== L.me) { assert(E.payroll(t) <= E.CAP + 2, t.name + E.payroll(t)); assert.equal(E.short(t).length, 0); assert(t.ros.length <= E.MAXR); } }
    const o = L.teams.map(t => E.strength(t).all), pay = L.teams.map(E.payroll), all = L.teams.flatMap(t => t.ros); console.log(L.year, `me ${me.w}-${me.l}`, 'strength', Math.min(...o).toFixed(0), (E.sum(o) / 32).toFixed(1), Math.max(...o).toFixed(0), 'payroll', (E.sum(pay) / 32).toFixed(0), '90+:', all.filter(p => p.ovr >= 90).length, '80+:', all.filter(p => p.ovr >= 80).length, 'KB', Math.round(JSON.stringify({ ...L, reel: null }).length / 1024));
  }
  console.log('average wins', W / N, 'fired', fired);
}
if (want('trades')) {
  { const f = E.newLeague('T', 0); assert(Math.max(...f.fa.map(p => p.ovr)) < 80, 'no stars unsigned on day one'); for (const t of f.teams) assert(E.payroll(t) <= E.CAP); }
  const L = E.newLeague('T', 3), me = L.teams[3]; for (let i = 0; i < 4; i++) E.advance(L); let off = 0, sw = 0;
  for (const p of me.ros.slice()) { const o = E.shop(L, 'p' + p.id); off += o.length; for (const x of o) assert(E.verdict(L, L.teams[x.c], x.give, x.get).ok); }
  const c = L.teams[9]; for (const p of c.ros.filter(p => p.ovr > 74).slice(0, 8)) { const g = E.sweeten(L, c, [], ['p' + p.id]); if (g) { sw++; const v = E.verdict(L, c, g, ['p' + p.id]); assert(v.ok, v.why); } }
  const star = L.teams.slice(4).flatMap(t => t.ros.map(p => ({ p, t }))).sort((a, b) => E.valueTo(L, b.t, 'p' + b.p.id) - E.valueTo(L, a.t, 'p' + a.p.id))[0], junk = me.ros.slice().sort((a, b) => a.ovr - b.ovr).slice(0, 6).map(p => 'p' + p.id); assert(!E.verdict(L, star.t, junk, ['p' + star.p.id]).ok, 'junk cannot buy a star');
  // flipping one asset around the league must not print money
  let v0 = E.sum(E.picksOf(L, me).map(k => E.valueTo(L, me, 'k' + k.id))) + E.sum(me.ros.map(p => Math.max(0, E.valueTo(L, me, 'p' + p.id)))); for (let i = 0; i < 40; i++) { const p = E.pick(me.ros), o = E.shop(L, 'p' + p.id)[0]; if (o) E.swap(L, L.teams[o.c], o.give, o.get); } const v1 = E.sum(E.picksOf(L, me).map(k => E.valueTo(L, me, 'k' + k.id))) + E.sum(me.ros.map(p => Math.max(0, E.valueTo(L, me, 'p' + p.id))));
  console.log('offers per player', (off / 40).toFixed(1), 'asks answered', sw, 'asset value before/after 40 best offers', Math.round(v0), Math.round(v1)); assert(v1 < v0 * 1.35);
  // scouting should pay off: a sharp look predicts talent better than the public ranking
  const cor = (a, b) => { const m = x => E.sum(x) / x.length, p = m(a), q = m(b); return E.sum(a.map((v, i) => (v - p) * (b[i] - q))) / Math.sqrt(E.sum(a.map(v => (v - p) ** 2)) * E.sum(b.map(v => (v - q) ** 2))); }, t = L.cls.slice(0, 100).filter(p => p.pos !== 'K'), tr = t.map(p => p.ovr * .38 + p.pot * .62), at = k => { t.forEach(p => p.k = k); return cor(t.map(p => { const v = E.view(p); return v.ovr * .38 + v.pot * .62; }), tr); };
  const pub = cor(t.map(p => p.con), tr), raw = at(14), half = at(55), full = at(92); console.log('talent correlation: public', pub.toFixed(2), 'unscouted', raw.toFixed(2), 'half', half.toFixed(2), 'full', full.toFixed(2)); assert(full > .9 && full > pub && half > pub && raw < pub);
}
console.log('ok');
