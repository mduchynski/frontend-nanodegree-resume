import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
import * as H from '../game/js/achievements.js'; import * as G from '../game/js/sim.js'; import * as Q from '../game/js/scenarios.js'; import { badge } from '../game/js/badges.js'; import { nearest } from '../game/js/pad.js'; import { bot } from '../tools/balance.mjs';
const { connect } = createRequire(import.meta.url)('../electron/steam.cjs');
test('achievements are well formed and none are free', () => {
  assert.equal(new Set(H.LIST.map((a) => a.id)).size, H.LIST.length); assert.ok(H.LIST.length <= 100); for (const a of H.LIST) { assert.match(a.id, /^[A-Z0-9_]{1,40}$/); assert.ok(a.name && a.text.endsWith('.')); assert.match(badge(a.id), /^<svg.*<\/svg>$/); }
  for (let seed = 1; seed < 20; seed++) { assert.deepEqual(H.earned(G.newGame({ seed })), []); for (const c of Q.SCENARIOS) assert.deepEqual(H.earned(Q.start(c.id, { name: 'P', seed })), [], c.id); }
});
test('achievements arrive through ordinary play, once each', () => {
  const S = G.newGame({ seed: 5 }), got = {}; while (S.week < 260 && !S.over) { G.tick(S); bot(S, 'smart'); for (const id of H.earned(S, got)) { assert.ok(!got[id]); got[id] = S.week; } }
  for (const id of ['FIRST_FILM', 'IN_THE_BLACK', 'GROSS_100M', 'NOMINATED']) assert.ok(got[id], id); assert.ok(got.FIRST_FILM <= got.IN_THE_BLACK);
});
test('coming back from the red needs both halves', () => { const S = G.newGame({ seed: 2 }); S.redWeeks = 5; S.player.cash = -2; assert.ok(!H.earned(S).includes('COMEBACK')); S.redWeeks = 0; S.player.cash = 3; assert.ok(H.earned(S).includes('COMEBACK')); });
test('merging two profiles never loses progress', () => {
  const a = { medals: { save: { medal: 'gold', week: 70 }, awards: { medal: 'bronze', week: 200 } }, got: { X: 5, Y: 9 }, guided: true }, b = { medals: { save: { medal: 'silver', week: 90 }, awards: { medal: 'bronze', week: 180 } }, got: { X: 3, Z: 1 } }, want = { medals: { save: { medal: 'gold', week: 70 }, awards: { medal: 'bronze', week: 180 } }, got: { X: 3, Y: 9, Z: 1 }, guided: true };
  assert.deepEqual(H.merge(a, b), want); assert.deepEqual(H.merge(b, a), want); assert.deepEqual(H.merge(a, null), H.merge(a, a)); assert.deepEqual(H.merge(null, 'junk'), { medals: {}, got: {}, guided: false });
});
test('the Steam link unlocks, and stays out of the way when it can’t', () => {
  const done = [], lib = (fail) => () => ({ init: (n) => { assert.equal(n, 77); if (fail) throw new Error('Steam is not running'); return { achievement: { isActivated: (x) => done.includes(x), activate: (x) => { if (x === 'BAD') throw 0; done.push(x); return true; } } }; } });
  const s = connect(77, lib()); assert.ok(s.on); assert.equal(s.unlock(['A', 'BAD', 'B']), 2); assert.equal(s.unlock(['A']), 1); assert.deepEqual(done, ['A', 'B']);
  assert.deepEqual([connect(77, lib(true)).on, connect(0, lib()).on, connect(0).unlock(['A'])], [false, false, 0]); assert.equal(connect(77, () => { throw new Error('missing'); }).why, 'missing');
});
test('the controller picks the control you’d expect', () => {
  const r = (left, top, w = 100, h = 40) => ({ left, top, right: left + w, bottom: top + h }), from = r(200, 200), all = [r(320, 200), r(200, 260), r(80, 200), r(200, 100), r(500, 205), r(330, 262)];
  assert.deepEqual(['right', 'down', 'left', 'up'].map((d) => nearest(from, all, d)), [0, 1, 2, 3]); assert.equal(nearest(from, [r(80, 200)], 'right'), -1);
});
