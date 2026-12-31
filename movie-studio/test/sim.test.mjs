import test from 'node:test'; import assert from 'node:assert/strict';
import * as W from '../game/js/world.js';
import * as C from '../game/js/coach.js';
import * as Q from '../game/js/scenarios.js';
import * as N from '../game/js/names.js';
import * as D2 from '../game/js/data.js';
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
  const r = G.greenlight(S, { script: s.id, dir: free('director')[0].id, cast: G.fillCast(free('actor')), loc: 'backlot', budget: G.idealBudget(s), title: 'Test Film' }); assert.ok(r.ok, r.why); return r.project;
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
    const free = (r) => G.byRole(S, r).filter((p) => G.isFree(S, p)).sort((a, b) => G.fee(S, a) - G.fee(S, b)), o = { script: s.id, dir: free('director')[0].id, cast: G.fillCast(free('actor')), loc: 'prague', budget: G.idealBudget(s) };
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
const cheap = (S, role) => G.byRole(S, role).filter((p) => G.isFree(S, p)).sort((a, b) => G.fee(S, a) - G.fee(S, b));
test('a multi-film deal locks the fee, keeps rivals away and counts down', () => {
  const S = G.newGame({ seed: 12, difficulty: 'easy' }), star = cheap(S, 'actor').find((p) => p.fame > 25 && p.fame < 60), t = G.dealTerms(S, star, 2), cash = S.player.cash;
  assert.equal(t.why, ''); assert.ok(G.signDeal(S, star.id, 2).ok); assert.ok(Math.abs(cash - t.bonus - S.player.cash) < 1e-9); assert.ok(!G.signDeal(S, star.id, 2).ok);
  assert.ok(G.isFree(S, star) && !G.isFree(S, star, 1)); star.fame = 95; assert.equal(G.fee(S, star), t.fee); assert.ok(G.fee(S, star, { market: true }) > t.fee * 2);
  for (const left of [1, 0]) {
    S.player.cash = 200; star.busy = 0; G.buyScript(S, S.market.find((s) => s.scale === 1).id); const s = S.scripts[0], o = { script: s.id, dir: cheap(S, 'director')[0].id, cast: G.fillCast([star, ...cheap(S, 'actor').filter((p) => p !== star)]), loc: 'prague', budget: 8 };
    assert.equal(G.packageOf(S, { ...o, script: s }).fees[1 + o.cast.indexOf(star.id)], t.fee); assert.ok(G.greenlight(S, o).ok); assert.equal(G.dealOf(S, star.id)?.left || 0, left);
  }
});
test('deals run out', () => { const S = G.newGame({ seed: 12 }), p = cheap(S, 'actor')[5]; assert.ok(G.signDeal(S, p.id, 2).ok); const until = S.deals[0].until; while (S.week < until) { S.player.cash = 50; G.tick(S); S.queue.length = 0; } assert.equal(S.deals.length, 0); });
test('losing a bidding war puts the script in a rival’s film', () => {
  const S = G.newGame({ seed: 5 }), s = S.market[0]; s.until = 99; s.bid = { by: 2, until: 1 }; G.tick(S);
  assert.ok(!S.market.includes(s)); assert.ok(S.upcoming.some((f) => f.title === s.title && f.studio === 2));
});
test('someone who signs with a rival is out of reach until it ends or you buy that rival', () => {
  const S = mogul(), p = cheap(S, 'actor')[3]; G.answerPoach(S, { person: p.id, rival: 4 }, 0); assert.ok(!G.isFree(S, p) && G.isFree(S, p, 4) && !G.isFree(S, p, 5)); assert.ok(!G.signDeal(S, p.id, 2).ok);
  S.player.cash = 9000; assert.ok(G.buyStudio(S, 4, 'label').ok); assert.ok(G.isFree(S, p)); assert.ok(G.signDeal(S, p.id, 2).ok);
});
test('rivals leave a new studio alone until its first film is out, then push back', () => {
  let hits = 0; for (let seed = 1; seed < 7; seed++) { const S = G.newGame({ seed }); for (let i = 0; i < 80; i++) { S.player.cash = 50; G.tick(S); assert.ok(!S.queue.some((q) => ['poach', 'date'].includes(q.type)) && !S.market.some((s) => s.bid)); S.queue.length = 0; } S.player.released = 1; for (let i = 0; i < 80; i++) { S.player.cash = 50; G.tick(S); hits += S.market.filter((s) => s.bid).length; S.queue.length = 0; } } assert.ok(hits > 0);
});
test('keeping the cast keeps the franchise pull', () => { const S = G.newGame({ seed: 2 }), fr = Object.values(S.franchises)[0] || (S.franchises[1] = { people: [1, 2, 3, 4] }), id = Object.keys(S.franchises).find((k) => S.franchises[k] === fr); assert.equal(G.returning(S, id, []).pull, 0.7); assert.equal(G.returning(S, id, fr.people).pull, 1); });
test('every fee is a number however many people are picked', () => { const S = G.newGame({ seed: 4 }), s = S.market[0], a = cheap(S, 'actor'); for (const n of [0, 1, 2, 3]) { const k = G.packageOf(S, { script: s, dir: null, cast: a.slice(0, n).map((p) => p.id), loc: 'backlot', budget: 9 }); assert.equal(k.fees.length, n + 1); assert.ok(k.fees.every(Number.isFinite) && Number.isFinite(k.total)); } });
test('you can always answer a rival’s offer when it arrives', () => { let n = 0; for (let seed = 1; seed < 9; seed++) { const S = G.newGame({ seed, difficulty: 'hard' }); S.player.released = 1; S.player.prestige = 100; const ids = cheap(S, 'actor').filter((p) => p.fame > 30).slice(0, 12).map((p) => p.id); S.franchises.x = { id: 'x', studio: 0, films: [], people: ids, strength: 50, fatigue: 0, last: 0 }; for (let i = 0; i < 150; i++) { S.player.cash = 500; G.tick(S); for (const q of S.queue.splice(0)) if (q.type === 'poach') { n++; assert.equal(G.dealTerms(S, S.people[q.person], 2).why, ''); G.answerPoach(S, q, n % 2 ? 2 : 0); } } } assert.ok(n > 5); });
const readyFilm = (S, scale = 1) => { const s = S.market.find((x) => x.scale === scale) || S.market[0]; S.player.cash = 900; G.buyScript(S, s.id); const f = (r) => cheap(S, r), p = G.greenlight(S, { script: s.id, dir: f('director')[2].id, cast: G.fillCast(f('actor').slice(4)), loc: 'prague', budget: G.idealBudget(s) }).project; p.events = 3; while (p.stage !== 'ready') { G.tick(S); S.queue.length = 0; } return p; };
test('selling to a streamer pays the offer once and skips the box office', () => {
  const S = G.newGame({ seed: 21 }), p = readyFilm(S), o = W.streamOffer(S, p), cash = S.player.cash, gross = S.player.gross, r = W.streamFilm(S, p.id, 'sell'); assert.ok(r.ok); assert.ok(Math.abs(S.player.cash - cash - o) < 1e-9);
  assert.ok(Math.abs(r.film.profit - (o - r.film.budget)) < 1e-9); for (let i = 0; i < 30; i++) { G.tick(S); S.queue.length = 0; } assert.equal(S.player.gross, gross); assert.equal(S.projects.length, 0); assert.ok(!W.streamFilm(S, p.id, 'sell').ok); assert.ok(W.streamOffer(S, readyFilm(S)) > 0);
});
test('same-day streaming pays its fee at opening and cuts ticket sales', () => {
  const S = G.newGame({ seed: 22 }), p = readyFilm(S), plan = { week: S.week + 4, marketing: 5, angle: 'story', rollout: 'wide' }, a = G.forecast(S, p, plan), b = G.forecast(S, p, { ...plan, where: 'both' }); assert.ok(b.high < a.high * 0.8);
  const fee = W.streamOffer(S, p) * D2.STREAM.sameDayFee; G.schedule(S, p.id, { ...plan, where: 'both' }); p.war = 1; for (let i = 0; i < 4; i++) G.tick(S); const f = S.films.find((x) => x.id === p.id); assert.ok(Math.abs(f.fee - fee) < 0.06, `${f.fee} vs ${fee}`); assert.ok(Object.values(S.ledger).some((y) => Math.abs((y['Streaming sales'] || 0) - f.fee) < 1e-9));
});
test('your own service gains and loses subscribers with its library', () => {
  const S = mogul(); assert.ok(!W.launchService(S).ok); S.player.released = 9; const cash = S.player.cash; assert.ok(W.launchService(S, 'Test+').ok); assert.equal(S.player.cash, cash - D2.STREAM.launch);
  for (const s of [1, 1, 1]) { const p = readyFilm(S, s); assert.ok(W.streamFilm(S, p.id, 'own').ok); } const t = W.serviceNumbers(S).target; assert.ok(t > 1); for (let i = 0; i < 60; i++) { S.player.cash = 500; G.tick(S); S.queue.length = 0; } assert.ok(S.service.subs > 1 && W.serviceNumbers(S).target < t); assert.ok(W.closeService(S).ok && !S.service);
});
test('an actors’ strike holds films before shooting without charging for them', () => {
  const S = G.newGame({ seed: 23 }); S.player.released = 1; const p = make(S, 1); S.mood = { now: 'actors', since: S.week, until: S.week + 12 }; while (p.left > 1) G.tick(S); const spent = p.spent; for (let i = 0; i < 5; i++) G.tick(S); assert.ok(p.held && p.stage === 'pre' && p.spent === spent);
  S.mood.until = S.week; for (let i = 0; i < 3; i++) G.tick(S); assert.equal(p.stage, 'shoot'); assert.ok(p.cast.every((x) => S.people[x].busy > S.week));
  S.mood = { now: 'writers', since: S.week, until: S.week + 9 }; assert.ok(!G.commission(S, { writer: cheap(S, 'writer')[0].id, genre: 'drama', scale: 1 }).ok);
});
test('nothing shakes the industry until your first film is out', () => { for (let seed = 1; seed < 6; seed++) { const S = G.newGame({ seed }); for (let i = 0; i < 160; i++) { S.player.cash = 50; G.tick(S); assert.ok(!S.queue.some((q) => ['shift', 'life'].includes(q.type))); S.queue.length = 0; } S.player.released = 1; let n = 0; for (let i = 0; i < 200; i++) { S.player.cash = 50; G.tick(S); n += S.queue.filter((q) => q.type === 'shift').length; S.queue.length = 0; } assert.ok(n > 0); } });
test('creative choices apply once, and anything left open follows the director', () => {
  const S = G.newGame({ seed: 24 }), p = readyFilm(S), m = p.mod, v = p.vision; assert.ok(W.choose(S, p.id, 'tone', v.tone).ok); assert.ok(p.mod > m - 5); assert.ok(!W.choose(S, p.id, 'tone', 'dark').ok); assert.ok(!W.choose(S, p.id, 'ending', 'nope').ok);
  G.schedule(S, p.id, { week: S.week + 3, marketing: 4 }); p.war = 1; for (let i = 0; i < 3; i++) G.tick(S); const f = S.films.find((x) => x.id === p.id); assert.deepEqual(f.choice, { tone: v.tone, rating: v.rating, ending: v.ending });
});
test('a scandal answer costs what it says', () => {
  for (const a of ['stand', 'quiet', 'recast']) { const S = G.newGame({ seed: 25 }); S.player.cash = 300; const p = make(S, 1), who = p.cast[0], q = { kind: 'scandal', person: who }, t = W.scandalTerms(S, q), cash = S.player.cash, total = p.total; assert.ok(W.answerLife(S, q, a).ok); assert.ok(Math.abs(cash - S.player.cash - { stand: t.stand, quiet: 0, recast: t.recast }[a]) < 1e-9);
    if (a === 'recast') { assert.ok(p.cast[0] === t.sub.id && !G.isFree(S, t.sub) && G.isFree(S, S.people[who])); assert.ok(Math.abs(p.total - total - t.recast) < 1e-9 && Number.isFinite(p.base)); } }
});
test('a feud hurts a film that casts both people', () => { const S = G.newGame({ seed: 26 }), s = S.market[0], a = G.fillCast(cheap(S, 'actor')), o = { script: s, dir: null, cast: a, loc: 'backlot', budget: 9 }, q = G.packageOf(S, o).q; S.feuds = [{ a: a[0], b: a[1], until: 99 }]; assert.ok(Math.abs(q - G.packageOf(S, o).q - D2.LIFE.feudCost) < 1e-9); });
test('a universe links franchises, and a crossover rises or falls with all of them', () => {
  const S = mogul(), ids = [901, 902]; for (const i of ids) S.franchises[i] = { id: i, name: `F${i}`, studio: 0, films: [], people: cheap(S, 'actor').slice(i - 901, i - 900).map((x) => x.id), strength: 70, fatigue: 10, last: 0 };
  assert.ok(!W.createUniverse(S, 'U', [901]).ok); assert.ok(W.createUniverse(S, 'U', ids).ok); const u = S.universes[0], w = cheap(S, 'writer')[0]; assert.ok(!G.commission(S, { writer: w.id, genre: 'action', scale: 1, universe: u.id }).ok); u.heat = 60; assert.ok(G.commission(S, { writer: w.id, genre: 'action', scale: 1, universe: u.id }).ok);
  while (!S.scripts.length) { G.tick(S); S.queue.length = 0; } const s = S.scripts[0]; assert.equal(s.scale, 3); assert.equal(s.universe, u.id); const faces = W.universeFaces(S, u.id); assert.ok(W.crossoverPull(S, u.id, faces) > W.crossoverPull(S, u.id, []) && W.crossoverPull(S, u.id, faces) > 70);
  const f = { universe: u.id, profit: -50, audience: 40, dir: w.id, cast: faces, title: 'X' }, was = S.franchises[901].strength; W.afterRun(S, f, {}); assert.ok(S.franchises[901].strength < was * 0.75 && u.heat === 0);
});
test('the museum and an old save both hold up', () => { const S = G.newGame({ seed: 27 }); assert.equal(W.museum(S).trophies.length, 0); const p = readyFilm(S); G.schedule(S, p.id, { week: S.week + 3, marketing: 4 }); for (let i = 0; i < 40; i++) { G.tick(S); S.queue.length = 0; } assert.ok(W.museum(S).records.length > 3); for (const k of ['mood', 'craze', 'feuds', 'life', 'universes', 'service', 'deals', 'fight']) delete S[k]; for (const x of S.projects) delete x.vision; for (let i = 0; i < 60; i++) { S.player.cash = 50; G.tick(S); S.queue.length = 0; } assert.ok(Number.isFinite(S.player.cash)); });
const LIST = `﻿# c\r\n[Studios]\r\nMultiversal = Star & <b>Co\r\nNope = X\r\n[Actresses]\r\nAnn Example | fame 95 | skill 90 | age 41\r\nAnn Example\r\nBea Example | tall\r\n[Actors]\r\nCal Example\r\n[Directors]\r\nDee Example | woman | fame 200\r\n[constructor]\r\nLost\r\n`;
test('the names file is read, with mistakes reported and skipped', () => {
  const n = N.parse(LIST); assert.deepEqual(n.studios, { Multiversal: 'Star & <b>Co' }); assert.deepEqual(n.people.map((p) => p.name), ['Ann Example', 'Bea Example', 'Cal Example', 'Dee Example']); assert.equal(n.people[3].fame, 99); assert.equal(n.problems.length, 5); assert.deepEqual(N.parse(N.TEMPLATE), { studios: {}, people: [], problems: [] });
  for (const junk of [null, '', '\0\0', '[', '=|=|', '[actors]\n|||', 'x'.repeat(3e5)]) N.parse(junk);
});
test('listed people and studios appear in a new game, and an empty list changes nothing', () => {
  assert.deepEqual(JSON.stringify({ ...G.newGame({ seed: 5, names: N.parse(N.TEMPLATE) }), roster: undefined }), JSON.stringify(G.newGame({ seed: 5 })));
  const S = G.newGame({ seed: 5, names: N.parse(LIST) }), ann = Object.values(S.people).find((p) => p.name === 'Ann Example'); assert.ok(ann.fame === 95 && ann.skill === 90 && ann.look === 'f' && ann.role === 'actor'); assert.equal(S.rivals[0].name, 'Star & <b>Co'); assert.equal(Object.keys(S.people).length, Object.keys(G.newGame({ seed: 5 }).people).length);
  let long = '[Writers]\n'; for (let i = 0; i < 40; i++) long += `W${i} Example\n`; const T = G.newGame({ seed: 6, names: N.parse(long) }); assert.equal(T.roster.writer.length, 14); assert.ok(G.byRole(T, 'writer').every((p) => p.custom));
});
test('renaming people mid-game keeps their careers and reaches old films', () => {
  const S = play(3, 160), actor = G.byRole(S, 'actor').filter((p) => p.look === 'f').sort((a, b) => b.fame - a.fame)[0], old = actor.name, f = S.films.find((x) => x.names.cast.includes(old)), n = N.parse('[Studios]\nB25 = Indie Co\n[Actresses]\nNew Name'), fame = actor.fame;
  N.applyStudios(S, n); assert.equal(N.renamePeople(S, n), 1); assert.ok(actor.name === 'New Name' && actor.fame === fame); assert.ok(!JSON.stringify([S.films, S.news, S.people]).includes(old)); if (f) assert.ok(f.names.cast.includes('New Name')); assert.ok(!S.news.some((x) => /\bB25\b/.test(x.text))); assert.equal(N.renamePeople(S, n), 0);
  // swapping a name in a filled-in list renames that exact person
  const who = G.byRole(S, 'director')[4], was = who.name; assert.ok(N.parse(N.fromGame(S)).problems.length === 0); N.renamePeople(S, N.parse(N.fromGame(S).replace(was, 'Swapped Person'))); assert.equal(who.name, 'Swapped Person'); for (let i = 0; i < 60; i++) { S.player.cash = 50; G.tick(S); S.queue.length = 0; }
});
test('a test screening costs what it says, and fixing notes charges once', () => {
  for (const kind of ['small', 'full']) for (const theater of [0, 1]) {
    const S = G.newGame({ seed: 31 }), p = readyFilm(S); S.player.fac.screening = theater; const cost = G.screeningCost(S, p, kind), cash = S.player.cash; assert.ok(G.testScreen(S, p.id, kind).ok); assert.ok(Math.abs(cash - S.player.cash - cost) < 1e-9); assert.ok(p.test > 0 && p.notes.hate.length <= D2.SCREENINGS[kind].notes);
    if (theater) assert.ok(Math.abs(cost - D2.SCREENINGS[kind].cost * p.scale / 2) < 1e-9); if (!p.notes.hate.length) continue;
    const ks = p.notes.hate, fx = ks.map((k) => G.noteFix(S, p, k)), total = fx.reduce((a, x) => a + x.cost, 0), c2 = S.player.cash, mod = p.mod; assert.ok(!G.fixNotes(S, p.id, []).ok && !G.fixNotes(S, p.id, ['nope']).ok); assert.ok(G.fixNotes(S, p.id, [...ks, ks[0]]).ok); assert.ok(Math.abs(c2 - S.player.cash - total) < 1e-9 && p.mod > mod && p.left === Math.max(...fx.map((x) => x.weeks)));
    while (p.stage !== 'ready') { G.tick(S); S.queue.length = 0; } assert.ok(G.testScreen(S, p.id, 'full').ok); assert.equal(p.notes.hate.length, 0); assert.ok(!G.fixNotes(S, p.id, ks).ok);
  }
});
test('opening days add up to the first week, and awards carry odds', () => { const S = play(4, 130), a = S.awards[0]; for (const f of S.films.filter((x) => x.status === 'open')) { const d = G.openingDays(f); assert.ok(d.every((x) => x >= 0) && Math.abs(d.reduce((x, y) => x + y, 0) - f.weeks.at(-1)) < 1e-9); } for (const c of a.cats) { const t = c.list.reduce((x, n) => x + n.odds, 0); assert.ok(t > 96 && t < 104); } });
test('the guided first film never runs out of money and usually pays off', () => {
  let won = 0, n = 0; for (const difficulty of ['easy', 'normal', 'hard']) for (let seed = 1; seed < 16; seed++) {
    const S = Object.assign(G.newGame({ seed: seed * 13, difficulty }), { guide: true }), seen = new Set([C.stage(S)]), s = C.script(S); assert.ok(G.buyScript(S, s.id).ok); seen.add(C.stage(S)); assert.ok(G.greenlight(S, { script: s.id, ...C.pack(S, s) }).ok);
    for (let i = 0; i < 120 && C.stage(S) !== 'done'; i++) { seen.add(C.stage(S)); G.tick(S); for (const q of S.queue.splice(0)) { assert.ok(!['poach', 'date', 'life', 'shift'].includes(q.type)); if (q.type === 'event') G.resolveEvent(S, q, 'a'); } assert.ok(S.player.cash > 0); const p = S.projects[0]; if (p?.stage === 'ready') { seen.add('ready'); assert.ok(G.schedule(S, p.id, C.release(S, p)).ok); } }
    assert.equal(C.stage(S), 'done'); assert.equal(seen.size, 6); n++; if (S.films.find((f) => f.studio === 0).profit > 0) won++;
  } assert.ok(won / n > 0.7, `${won} of ${n}`);
});
test('every film has four parts, and each competes for its own award', () => {
  const S = play(8, 130), y = S.awards[0]; assert.deepEqual(y.cats.map((c) => c.id), G.CATEGORIES.map((c) => c.id)); const part = { actor: 0, actress: 1, supactor: 2, supactress: 3 };
  for (const f of S.films) f.cast.forEach((x, i) => assert.equal(S.people[x].look, D2.ROLES[i].look)); for (const c of y.cats) if (part[c.id] != null) for (const n of c.list) assert.equal(S.films.find((f) => f.id === n.film).cast[part[c.id]], n.who);
  const T = G.newGame({ seed: 3 }), s = T.market[0]; T.player.cash = 500; G.buyScript(T, s.id); const l = cheap(T, 'actor'), good = G.fillCast(l), o = { script: s.id, dir: cheap(T, 'director')[0].id, loc: 'prague', budget: 9 }; assert.ok(!G.greenlight(T, { ...o, cast: [good[1], good[0], good[2], good[3]] }).ok && !G.greenlight(T, { ...o, cast: good.slice(0, 3) }).ok && !G.greenlight(T, { ...o, cast: [good[0], good[1], good[0], good[3]] }).ok);
  const k = G.packageOf(T, { ...o, script: s, cast: good }); good.forEach((x, i) => assert.ok(Math.abs(k.fees[i + 1] - G.fee(T, T.people[x]) * D2.ROLES[i].pay) < 1e-9)); assert.ok(G.greenlight(T, { ...o, cast: good }).ok);
});
test('a save from before the four parts still plays and holds its awards', () => {
  const S = play(9, 60); for (const f of [...S.films, ...S.upcoming, ...S.projects]) { f.cast = f.cast.slice(0, 3); if (f.names) f.names.cast = f.names.cast.slice(0, 3); } for (const p of G.byRole(S, 'actor').slice(0, 30)) if (!S.projects.some((x) => x.cast.includes(p.id))) p.gone = true; S.awards = [{ year: 2020, cats: [{ id: 'lead', win: { film: S.films[0].id, who: S.films[0].cast[0] }, list: [{ film: S.films[0].id, who: S.films[0].cast[0] }] }] }];
  const n = G.byRole(S, 'actor').length; for (let i = 0; i < 120; i++) { S.player.cash = 200; G.tick(S); bot(S, 'smart'); } assert.deepEqual([S.awards.length >= 2, S.awards[0].cats.length === G.CATEGORIES.length, G.byRole(S, 'actor').length > n], [true, true, true], `${S.awards.map((y) => y.cats.map((c) => c.id))} ${n} ${G.byRole(S, 'actor').length}`); assert.equal(G.categoryOf('lead').name, 'Best Lead Performance'); assert.ok(W.museum(S).years.length);
});
test('scenarios start as described, play by their rules and settle once', () => {
  for (const c of Q.SCENARIOS) for (const seed of [1, 2, 3, 4, 5, 6]) {
    const S = Q.start(c.id, { name: 'Palm', seed }), P = S.player; assert.deepEqual([P.cash, P.loan, P.rate, S.week, S.queue.length, S.goal.done], [c.cash, c.loan, c.rate, 0, 0, undefined]); assert.ok(!Q.progress(S).met && c.by[0] < c.by[1] && c.by[1] < c.by[2]);
    assert.ok(!/undefined|NaN/.test(JSON.stringify(S))); assert.deepEqual(JSON.parse(JSON.stringify(S)).goal, S.goal); for (let i = 0; i < 12; i++) G.tick(S); assert.ok(Number.isFinite(P.cash) && !S.over); W.museum(S);
  }
  const S = Q.start('save', { name: 'Palm', seed: 3 }), p = S.projects[0]; assert.equal(p.stage, 'shoot'); assert.ok(p.spent < p.total && p.spent > p.total * 0.4); assert.equal(Object.values(S.franchises).find((f) => !f.studio).films.length, 3);
  S.player.cash = 300; G.repay(S, 999); G.tick(S); assert.equal(S.goal.medal, 'gold'); assert.equal(S.queue.filter((q) => q.type === 'medal').length, 1); G.tick(S); assert.equal(S.queue.filter((q) => q.type === 'medal').length, 1); assert.equal(Q.active(S), null);
});
test('every scenario starts on 300 seeds, and with a names file', () => {
  const names = N.parse('ACTORS\nPat Vale\nSam Reed\nACTRESSES\nJo Lark\nDIRECTORS\nKit Moss\n'); for (const c of Q.SCENARIOS) for (let seed = 1; seed <= 100; seed++) { const S = Q.start(c.id, { name: 'P', seed: seed * 7919, names: seed % 4 ? undefined : names }); assert.equal(S.goal.id, c.id); if (c.id === 'save') assert.equal(S.projects.length, 1); }
});
test('medals follow the calendar, and time runs out', () => {
  for (const [week, want] of [[77, 'gold'], [78, 'silver'], [104, 'bronze'], [155, 'bronze'], [156, undefined]]) { const S = Q.start('save', { name: 'P', seed: 8 }); S.week = week; S.player.cash = 300; if (want) G.repay(S, 999); G.tick(S); assert.equal(S.goal.medal, want, `week ${week}`); assert.equal(S.goal.done, want ? 'won' : 'missed'); }
});
test('awards or bust allows only small films, and only your own win counts', () => {
  const S = Q.start('awards', { name: 'P', seed: 4 }); assert.ok(S.market.every((s) => s.scale === 1)); for (let i = 0; i < 60; i++) { S.player.cash = 50; G.tick(S); } assert.ok(S.market.every((s) => s.scale === 1)); const w = cheap(S, 'writer')[0]; assert.ok(!G.commission(S, { writer: w.id, genre: 'drama', scale: 2 }).ok && G.offer(S, S.rivals[0]).why);
  const f = S.films.find((x) => x.scale === 1), top = (st) => { f.studio = st; S.awards = [{ year: 2027, cats: [{ id: 'picture', win: { film: f.id }, list: [] }] }]; return Q.progress(S).met; }; assert.ok(!top(2) && top(0)); G.tick(S); assert.ok(S.goal.done === 'won' && G.commission(S, { writer: w.id, genre: 'drama', scale: 2 }).ok);
});
test('the franchise goal counts only that franchise', () => {
  const S = Q.start('franchise', { name: 'P', seed: 4 }), base = Q.progress(S).value; assert.equal(base, 210); const o = S.films.find((f) => f.studio); o.studio = 0; assert.equal(Q.progress(S).value, base); o.franchise = S.goal.fr; o.gross = 2800; G.tick(S); assert.equal(S.goal.medal, 'gold');
});
