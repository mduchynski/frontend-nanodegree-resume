import test from 'node:test'; import assert from 'node:assert/strict';
import * as G from '../game/js/sim.js'; import * as D from '../game/js/data.js'; import { bot } from '../tools/balance.mjs';
import { createRequire } from 'node:module'; const { generate } = createRequire(import.meta.url)('../electron/ai.cjs');
const play = (seed, weeks, style = 'smart') => { const S = G.newGame({ seed, difficulty: 'easy' }); while (S.week < weeks && !S.over) { G.tick(S); bot(S, style); } return S; };
const drain = (S) => { for (const q of S.queue.splice(0)) if (q.type === 'event') G.resolveEvent(S, q, 'b'); };

test('the same seed plays out identically', () => assert.equal(JSON.stringify(play(3, 200)), JSON.stringify(play(3, 200))));
test('a saved game continues exactly where it left off', () => { const a = play(5, 120), b = JSON.parse(JSON.stringify(a)); for (let i = 0; i < 60; i++) { G.tick(a); bot(a, 'smart'); G.tick(b); bot(b, 'smart'); } assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b))); });
test('twenty years: numbers stay sane, books balance, save stays small', () => {
  for (const seed of [1, 2, 9]) {
    const S = play(seed, 1040); const text = JSON.stringify(S); assert.ok(!/null,null|NaN/.test(text)); assert.ok(text.length < 4e6, `save is ${text.length}`);
    const booked = Object.values(S.ledger).flatMap(Object.values).reduce((a, b) => a + b, 0); assert.ok(Math.abs(S.player.cash - booked - G.DIFFICULTY.easy.loan) < 1e-3, 'ledger matches cash');
    for (const f of S.films) for (const k of ['critics', 'audience', 'gross', 'dom', 'intl']) assert.ok(Number.isFinite(f[k]) && f[k] >= 0, `${f.title} ${k}`);
    if (!S.over) assert.equal(S.awards.length, 19);
  }
});
function make(S, scale = 1) {
  const s = S.market.find((x) => x.scale === scale) || S.market[0]; assert.ok(G.buyScript(S, s.id).ok);
  const free = (r) => G.byRole(S, r).filter((p) => G.isFree(S, p)).sort((a, b) => G.fee(S, a) - G.fee(S, b));
  const r = G.greenlight(S, { script: s.id, dir: free('director')[0].id, cast: free('actor').slice(0, 3).map((x) => x.id), loc: 'backlot', budget: G.idealBudget(s), title: 'Test Film' }); assert.ok(r.ok, r.why); return r.project;
}
test('script to screen to sequel', () => {
  const S = G.newGame({ seed: 21, difficulty: 'easy' }), p = make(S); let n = 0;
  while (p.stage !== 'ready') { G.tick(S); drain(S); assert.ok(++n < 80); }
  assert.ok(Math.abs(p.spent - p.total) < 1e-6, 'fully paid at wrap');
  assert.equal(G.schedule(S, p.id, { week: S.week + 1, marketing: 5 }).ok, false);
  assert.ok(G.schedule(S, p.id, { week: S.week + 3, marketing: 5, rollout: 'wide' }).ok);
  const cash = S.player.cash; assert.ok(G.schedule(S, p.id, { week: S.week + 4, marketing: 5, rollout: 'wide' }).ok); assert.ok(Math.abs(cash - S.player.cash) < 1e-9, 'rebooking does not charge twice');
  while (!S.films.some((f) => f.id === p.id)) { G.tick(S); drain(S); } const f = S.films.find((x) => x.id === p.id); assert.equal(f.reviews.length, 4);
  while (f.status === 'open') { G.tick(S); drain(S); }
  const w = G.byRole(S, 'writer').find((x) => G.isFree(S, x)); assert.ok(G.commission(S, { writer: w.id, genre: f.genre, scale: 1, from: f.id, type: 'sequel' }).ok);
  while (!S.scripts.length) { G.tick(S); drain(S); } assert.equal(S.scripts[0].title, 'Test Film 2'); assert.equal(S.franchises[S.scripts[0].franchise].films[0], f.id);
});
test('you cannot overspend, double-book people or exceed your stages', () => {
  const S = G.newGame({ seed: 8, difficulty: 'easy' }); S.player.cash = 500; make(S); make(S); const s = S.market[0]; G.buyScript(S, s.id);
  assert.match(G.greenlight(S, { script: s.id, cast: [], budget: 5 }).why, /soundstages/); S.player.cash = 0; assert.equal(G.buyScript(S, S.market[0].id).ok, false); assert.equal(G.build(S, 'vfx').ok, false); assert.equal(G.borrow(S, 1e6).ok, false);
});
test('ten weeks in the red ends the game', () => { const S = G.newGame({ seed: 4 }); S.player.cash = -50; for (let i = 0; i < 10; i++) G.tick(S); assert.equal(S.over, 'bankrupt'); });
test('better films earn more', () => { // same release, only quality differs
  const run = (q) => { let t = 0; for (let s = 1; s < 25; s++) { const S = G.newGame({ seed: s, difficulty: 'easy' }), p = make(S); p.stage = 'ready'; p.base = q; p.luck = 0; G.schedule(S, p.id, { week: 4, marketing: 5 }); while (S.week < 45) { G.tick(S); drain(S); } t += S.films.find((f) => f.id === p.id).gross; } return t; };
  assert.ok(run(85) > run(45) * 1.6);
});
test('every location, genre and event refers to something real', () => { for (const l of D.LOCATIONS) for (const g of [...l.good, ...l.bad]) assert.ok(D.GENRES[g], g); for (const g in D.GENRES) { assert.ok(D.TITLES[g] && D.LOGLINES.heroes[g] && D.LOGLINES.plots[g]); assert.ok(D.LOCATIONS.some((l) => l.good.includes(g))); } });
test('AI providers send the right request and explain failures', async () => {
  const seen = [], reply = (o, ok = true) => async (u, i) => { seen.push([u, JSON.parse(i.body), i.headers]); return { ok, status: ok ? 200 : 401, text: async () => JSON.stringify(o) }; };
  assert.equal(await generate({ provider: 'openai', key: 'k' }, 'a duck', reply({ data: [{ b64_json: 'iVBOR' }] })), 'data:image/png;base64,iVBOR'); assert.equal(seen[0][0], 'https://api.openai.com/v1/images/generations'); assert.equal(seen[0][2].authorization, 'Bearer k'); assert.equal(seen[0][1].size, '1024x1536');
  assert.match(await generate({ provider: 'sdwebui' }, 'x', reply({ images: ['/9j/AA'] })), /^data:image\/jpeg/);
  await assert.rejects(generate({ provider: 'openai' }, 'x', reply({})), /API key/); await assert.rejects(generate({ provider: 'proxy' }, 'x', reply({})), /address/); await assert.rejects(generate({ provider: 'openai', key: 'k' }, 'x', reply({ error: { message: 'Bad key' } }, false)), /Bad key/);
});
test('no studio releases the same title twice', () => { const S = play(2, 520), t = S.films.filter((f) => f.week >= 0).map((f) => f.title); assert.deepEqual(t.filter((x, i) => t.indexOf(x) !== i), []); });
test('the bill shown before greenlighting matches what is really charged', () => {
  for (const seed of [3, 14, 30]) {
    const S = G.newGame({ seed, difficulty: 'easy' }), s = S.market.find((x) => x.scale === 1); G.buyScript(S, s.id);
    const free = (r) => G.byRole(S, r).filter((p) => G.isFree(S, p)).sort((a, b) => G.fee(S, a) - G.fee(S, b)), o = { script: s.id, dir: free('director')[0].id, cast: free('actor').slice(0, 3).map((x) => x.id), loc: 'prague', budget: G.idealBudget(s) };
    const k = G.packageOf(S, { ...o, script: s }), plan = G.filmPlan(S, k, 1), before = S.player.cash;
    assert.ok(Math.abs(k.fees.reduce((a, b) => a + b, 0) + o.budget + k.place - k.credit - k.total) < 1e-9, 'lines add up to the total');
    const p = G.greenlight(S, o).project; assert.ok(Math.abs(G.commitments(S).production - k.total * 0.85) < 1e-6);
    p.events = 3; const weeks = p.weeks.reduce((a, b) => a + b, 0); for (let i = 0; i < weeks; i++) { G.tick(S); S.queue.length = 0; } assert.equal(p.stage, 'ready');
    G.schedule(S, p.id, { week: S.week + 4, marketing: 5, rollout: 'wide' }); for (let i = 0; i < 3; i++) G.tick(S);
    assert.ok(Math.abs(before - plan.need - S.player.cash) < 0.2, `promised ${before - plan.need}, got ${S.player.cash}`);
  }
});
test('the cash warning predicts the week the money runs out', () => { const S = G.newGame({ seed: 6, difficulty: 'easy' }); S.player.cash = 200; const p = make(S, 1); p.events = 3; S.player.cash = p.total * 0.4; const w = G.runway(S); let n = 0; while (S.player.cash >= 0) { G.tick(S); S.queue.length = 0; n++; } assert.equal(n, w); });
const mogul = (seed = 8) => { const S = G.newGame({ seed }); S.player.prestige = 60; while (S.week < 110) { S.player.cash = 5000; G.tick(S); S.queue.length = 0; } return S; };
test('buying a rival moves its box office, awards and franchises to you', () => {
  const S = mogul(), r = S.rivals[0], o = G.offer(S, r), cash = S.player.cash, before = r.gross, mine = S.player.gross; assert.equal(o.why, '');
  assert.ok(G.buyStudio(S, 1, 'label').ok); assert.ok(Math.abs(cash - o.cost - S.player.cash) < 1e-9); assert.ok(o.brands.every((f) => f.studio === 0));
  assert.equal(G.standings(S).length, 6); assert.ok(!G.standings(S).some((x) => x.i === 1));
  for (let i = 0; i < 80; i++) { G.tick(S); S.queue.length = 0; }
  assert.equal(r.gross, before, 'its own tally stops'); assert.ok(S.player.gross > mine && Math.abs(S.player.gross - mine - r.earned.gross) < 1e-6);
  const L = Object.values(S.ledger).reduce((a, y) => a + (y['Label profits'] || 0), 0); assert.ok(Math.abs(L - r.earned.profit) < 1e-6, 'profits reach your account once');
});
test('buyout limits hold', () => {
  const young = G.newGame({ seed: 8 }); young.player.cash = 9e3; assert.ok(!G.buyStudio(young, 1, 'label').ok);
  const S = mogul(), n = G.slots(S); assert.ok(!G.buyStudio(S, 1, 'nonsense').ok); S.player.cash = 1; assert.ok(!G.buyStudio(S, 6, 'folded').ok); S.player.cash = 5000;
  assert.ok(G.buyStudio(S, 6, 'folded').ok); assert.equal(G.slots(S), n + 1); assert.ok(!G.buyStudio(S, 5, 'label').ok, 'regulators make you wait'); assert.ok(!G.foldStudio(S, 6).ok);
  for (const i of [5, 4]) { S.week += 80; S.player.cash = 5000; assert.ok(G.buyStudio(S, i, 'label').ok); } S.week += 80; S.player.cash = 9000; assert.ok(!G.buyStudio(S, 3, 'label').ok, 'three is the limit');
});
test('a folded studio never releases another film', () => { const S = mogul(); G.buyStudio(S, 2, 'folded'); for (let i = 0; i < 40; i++) { G.tick(S); S.queue.length = 0; } const n = S.films.filter((f) => f.studio === 2).length; for (let i = 0; i < 60; i++) { G.tick(S); S.queue.length = 0; } assert.equal(S.films.filter((f) => f.studio === 2).length, n); });
test('a save from before buyouts still plays', () => { const S = G.newGame({ seed: 9 }); for (let i = 0; i < 60; i++) { G.tick(S); S.queue.length = 0; } const T = JSON.parse(JSON.stringify(S)); delete T.player.labelYear; for (const r of T.rivals) delete r.owned; T.player.cash = 5000; for (let i = 0; i < 60; i++) { G.tick(T); T.queue.length = 0; } assert.ok(Number.isFinite(T.player.cash)); });
