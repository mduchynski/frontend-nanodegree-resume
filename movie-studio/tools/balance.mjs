// Headless playtest: node tools/balance.mjs [games] [years]. Prints how different play styles fare.
import * as G from '../game/js/sim.js'; import * as D from '../game/js/data.js'; import * as W from '../game/js/world.js';
export const log = { poach: 0, date: 0, life: 0, shift: 0 };
export function bot(S, style) {
  for (const q of S.queue.splice(0)) if (q.type === 'event') G.resolveEvent(S, q, style === 'random' ? 'b' : 'a'); else if (q.type === 'poach') { log.poach++; const p = S.people[q.person], t = G.dealTerms(S, p, 2, D.FIGHT.counter); if (!(style !== 'random' && !t.why && t.bonus < S.player.cash * 0.05 && G.answerPoach(S, q, 2).ok)) G.answerPoach(S, q, 0); } else if (q.type === 'date') log.date++; else if (q.type === 'life') { log.life++; W.answerLife(S, q, q.kind === 'raise' ? 'pay' : 'quiet'); } else if (q.type === 'shift') log.shift++; else if (q.type === 'creative' && style !== 'random') for (const k of q.keys) { const p = S.projects.find((x) => x.id === q.project); if (p) W.choose(S, p.id, k, p.vision[k]); }
  if (style === 'none') return;
  const P = S.player, smart = style !== 'random';
  if (style === 'mogul' && S.week % 13 === 0) { const t = S.rivals.filter((r) => !G.offer(S, r).why && G.offer(S, r).cost < P.cash - G.commitments(S).production - 60).sort((a, b) => G.offer(S, b).cost - G.offer(S, a).cost)[0]; if (t && (t.year[G.yearOf(S.week) - 1] || 0) > 0) G.buyStudio(S, t.i, 'label'); }
  if (style === 'mogul' && !S.service && P.cash > 1100 && W.serviceNumbers(S).later > 2) W.launchService(S);
  if (S.week % 3 === 0 && S.scripts.length < 1) {
    const max = P.cash > 330 ? 3 : P.cash > 75 ? 2 : 1;
    const c = S.market.filter((s) => s.scale <= max && s.price < P.cash * 0.1);
    const best = smart ? c.sort((a, b) => b.scale * 12 + G.coverage(S, b)[0] - a.scale * 12 - G.coverage(S, a)[0])[0] : c[0];
    if (best) G.buyScript(S, best.id);
  }
  const s = S.scripts[0];
  if (s && G.inProduction(S).length < G.slots(S)) {
    const afford = P.cash * (smart ? 0.42 : 0.6), ideal = G.idealBudget(s);
    const loc = smart ? D.LOCATIONS.filter((l) => l.good.includes(s.genre)).sort((a, b) => a.cost - b.cost)[0].id : D.LOCATIONS[S.week % 11].id;
    const cap = ideal * 0.22;
    const sel = (role) => { const c = G.byRole(S, role).filter((p) => G.isFree(S, p) && G.fee(S, p) < cap); return (smart ? c.sort((a, b) => (b.skill + b.fame * 0.7 + G.fit(b, s.genre)) - (a.skill + a.fame * 0.7 + G.fit(a, s.genre))) : c); };
    const o = { script: s.id, dir: sel('director')[0]?.id, cast: G.fillCast(sel('actor')), loc, budget: ideal };
    if (ideal * 1.5 < afford * 2) G.greenlight(S, o);
  }
  for (const p of S.projects.filter((x) => x.stage === 'ready')) {
    const mk = Math.min([0, 5, 18, 55][p.scale] * 1.1, P.cash * 0.6);
    let w = S.week + 3; if (smart) { let b = 0; for (let i = 3; i < 16; i++) { const v = G.season(S.week + i, p.genre) * (1 - G.competition(S, S.week + i, p.genre, p.scale, p.id)) - i * 0.01; if (v > b) { b = v; w = S.week + i; } } }
    if (style === 'stream') { W.streamFilm(S, p.id, 'sell'); continue; }
    if (mk > 1) G.schedule(S, p.id, { week: w, marketing: mk, angle: smart ? ['star', 'spectacle', 'story'].sort((a, b) => G.angleBonus(p, b) - G.angleBonus(p, a))[0] : 'story', rollout: p.scale === 3 ? 'mega' : 'wide' });
  }
  if (smart && P.cash > 150) for (const k of ['stages', 'marketing', 'writers', 'vfx']) if (D.FACILITIES[k].cost[P.fac[k]] < P.cash * 0.12) { G.build(S, k); break; }
}
if (process.argv[1].endsWith('balance.mjs')) {
  const N = +process.argv[2] || 10, Y = +process.argv[3] || 20, styles = (process.argv[4] || 'random,smart,mogul').split(',');
  const q = (a, p = 0.5) => { const b = [...a].sort((x, y) => x - y); return b.length ? +b[Math.floor((b.length - 1) * p)].toFixed(2) : null; };
  for (const style of styles) {
    const out = [], roi = {}, scale = {}; let made = 0, hits = 0;
    for (let i = 0; i < N; i++) {
      const S = G.newGame({ seed: i * 77 + 5 }), cash = {};
      while (S.week < Y * 52 && !S.over) { G.tick(S); bot(S, style); if (S.week % 260 === 0) cash[S.week / 52] = Math.round(S.player.cash); }
      out.push({ over: S.over, rank: G.standings(S).findIndex((x) => x.i === 0) + 1, wins: S.player.wins, cash, bought: G.owned(S).length, service: S.service, gross: S.player.gross, top: Math.max(...S.rivals.map((r) => r.gross)) });
      for (const f of S.films) if (f.studio === 0 && f.status === 'closed') { const v = f.profit / (f.budget + f.mkt); (roi[f.genre] ||= []).push(v); (scale[f.scale] ||= []).push(v); made++; if (v > 0) hits++; }
    }
    const live = out.filter((o) => !o.over), c = (y) => q(live.map((o) => o.cash[y] || 0));
    console.log(`\n== ${style}: bankrupt ${N - live.length}/${N}; ranks ${live.map((o) => o.rank).sort().join('')}; awards ${q(live.map((o) => o.wins))}; profitable ${Math.round(hits / made * 100)}%; cash y5/10/15/20 ${[5, 10, 15, 20].map(c).join('/')}; gross ${q(live.map((o) => o.gross))} vs top rival ${q(live.map((o) => o.top))}; bought ${q(live.map((o) => o.bought))}; service ${live.filter((o) => o.service).length}, earned ${q(live.filter((o) => o.service).map((o) => o.service.earned))}`);
    console.log(`   rivals, per 20 years: ${(log.poach / N).toFixed(1)} offers to your people, ${(log.date / N).toFixed(1)} date clashes, ${(log.life / N).toFixed(1)} scandals and raises, ${(log.shift / N).toFixed(1)} industry shifts`); log.poach = log.date = log.life = log.shift = 0;
    console.log('   ROI by size', Object.entries(scale).map(([k, v]) => `${k}: ${q(v)} (n${v.length})`).join('  '), '\n   ROI by genre', Object.entries(roi).sort((a, b) => q(b[1]) - q(a[1])).map(([k, v]) => `${k} ${q(v)}`).join(', '));
  }
}
