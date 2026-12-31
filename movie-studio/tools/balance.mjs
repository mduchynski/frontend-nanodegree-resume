// Headless playtest: node tools/balance.mjs [games] [years]. Prints how different play styles fare.
import * as G from '../game/js/sim.js'; import * as D from '../game/js/data.js';
export function bot(S, style) {
  for (const q of S.queue.splice(0)) if (q.type === 'event') G.resolveEvent(S, q, style === 'random' ? 'b' : 'a');
  const P = S.player, smart = style === 'smart';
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
    const sel = (role, n) => { const c = G.byRole(S, role).filter((p) => G.isFree(S, p) && G.fee(S, p) < cap); return (smart ? c.sort((a, b) => (b.skill + b.fame * 0.7 + G.fit(b, s.genre)) - (a.skill + a.fame * 0.7 + G.fit(a, s.genre))) : c).slice(0, n).map((p) => p.id); };
    const o = { script: s.id, dir: sel('director', 1)[0], cast: sel('actor', 3), loc, budget: ideal };
    if (ideal * 1.5 < afford * 2) G.greenlight(S, o);
  }
  for (const p of S.projects.filter((x) => x.stage === 'ready')) {
    const mk = Math.min([0, 5, 18, 55][p.scale] * 1.1, P.cash * 0.6);
    let w = S.week + 3; if (smart) { let b = 0; for (let i = 3; i < 16; i++) { const v = G.season(S.week + i, p.genre) * (1 - G.competition(S, S.week + i, p.genre, p.scale, p.id)) - i * 0.01; if (v > b) { b = v; w = S.week + i; } } }
    if (mk > 1) G.schedule(S, p.id, { week: w, marketing: mk, angle: smart ? ['star', 'spectacle', 'story'].sort((a, b) => G.angleBonus(p, b) - G.angleBonus(p, a))[0] : 'story', rollout: p.scale === 3 ? 'mega' : 'wide' });
  }
  if (smart && P.cash > 150) for (const k of ['stages', 'marketing', 'writers', 'vfx']) if (D.FACILITIES[k].cost[P.fac[k]] < P.cash * 0.12) { G.build(S, k); break; }
}
if (process.argv[1].endsWith('balance.mjs')) {
  const N = +process.argv[2] || 20, Y = +process.argv[3] || 10;
  for (const style of ['smart', 'random']) {
    let bust = 0; const cash = [], rank = [], roi = { 1: [], 2: [], 3: [] }, rr = { 1: [], 2: [], 3: [] }; let wins = 0, top = 0; const annual = [], y3 = [];
    for (let i = 0; i < N; i++) {
      const S = G.newGame({ seed: i * 77 + 5 });
      while (S.week < Y * 52 && !S.over) { G.tick(S); bot(S, style); if (S.week === 156) y3.push(S.player.cash); }
      if (S.over) bust++; cash.push(S.player.cash - S.player.loan); rank.push(G.standings(S).findIndex((x) => x.i === 0) + 1); wins += S.player.wins;
      for (const f of S.films) { if (f.week < 0 || f.status === 'open') continue; if (f.studio === 0) roi[f.scale].push(f.profit / (f.budget + f.mkt)); else rr[f.scale].push(f.gross); }
      top = Math.max(top, G.topFilms(S)[0].gross); annual.push(...S.rivals.map((r) => r.gross / Y));
    }
    const q = (a, p) => { const b = [...a].sort((x, y) => x - y); return b.length ? +b[Math.floor((b.length - 1) * p)].toFixed(2) : null; }, s = (a) => `n${a.length} p10 ${q(a, .1)} med ${q(a, .5)} p90 ${q(a, .9)}`;
    console.log(`\n== ${style}: bankrupt ${bust}/${N}; y3 cash ${s(y3)}; net ${s(cash)}; rank ${s(rank)}; wins/game ${wins / N}; top film ${top | 0}`);
    for (const k of [1, 2, 3]) console.log(`  scale ${k}: player ROI ${s(roi[k])} | rival gross ${s(rr[k])}`);
    console.log('  rival gross per year', s(annual));
  }
}
