// Plays the scenarios headless: node tools/scenarios.mjs [games] [scenario]. Shows how often a sensible player earns each medal.
import * as G from '../game/js/sim.js'; import * as D from '../game/js/data.js'; import * as Q from '../game/js/scenarios.js'; import * as C from '../game/js/coach.js'; import { bot } from './balance.mjs';
export function plan(S) { // what the goal needs, on top of ordinary good play
  const P = S.player, c = Q.active(S); if (!c) return;
  if (c.id === 'save') { if (P.loan > 0 && P.cash > P.loan + 1) G.repay(S, P.loan); }
  if (c.id === 'awards' && S.noms) for (const f of S.films.filter((x) => x.studio === 0 && x.noms && S.noms.cats[0].list.some((n) => n.film === x.id))) if (P.cash > 14 && !S.noms.campaign[f.id]) G.campaign(S, f.id, 5);
  if (c.id === 'franchise') { const fr = S.franchises[S.goal.fr], busy = [...S.scripts, ...S.projects.map((p) => p.script)].some((s) => s.franchise === fr.id) || S.writing.length || S.films.some((f) => f.status === 'open' && f.franchise === fr.id);
    if (!busy && S.week - fr.last > 24) { const src = S.films.find((f) => f.id === fr.films.at(-1)), w = G.byRole(S, 'writer').filter((p) => G.isFree(S, p) && G.fee(S, p) < P.cash * 0.05).sort((a, b) => b.skill - a.skill)[0]; if (w) G.commission(S, { writer: w.id, genre: src.genre, scale: P.cash > 330 ? 3 : P.cash > 105 ? 2 : 1, from: src.id, type: 'sequel' }); }
    const i = S.scripts.findIndex((s) => s.franchise === fr.id); if (i > 0) S.scripts.unshift(...S.scripts.splice(i, 1)); }
}
/** A careful player: checks the whole bill before every film, as the game advises. */
function careful(S) {
  const P = S.player, c = Q.active(S); bot(S, 'none'); // answers whatever has come up
  const plans = S.scripts.map((s) => { const o = C.pack(S, s); if (!o) return null; const k = G.packageOf(S, { script: s, ...o }), left = G.filmPlan(S, k, s.scale).left; return { s, o, left }; }).filter(Boolean);
  const go = plans.find((x) => x.left > 3); if (go && G.inProduction(S).length < G.slots(S)) G.greenlight(S, { script: go.s.id, ...go.o });
  if (!go && S.scripts.length < 3 && S.week % 2 === 0) { const room = P.cash - G.commitments(S).production - G.commitments(S).release, max = room > 170 ? 3 : room > 62 ? 2 : 1, drama = (s) => (c?.id === 'awards' ? D.GENRES[s.genre].award + D.GENRES[s.genre].crit : 0), best = S.market.filter((s) => s.scale <= max && !s.bid && s.price < room * 0.1).sort((a, b) => b.scale * 8 + G.coverage(S, b)[0] + drama(b) - a.scale * 8 - G.coverage(S, a)[0] - drama(a))[0]; if (best && room > 18) G.buyScript(S, best.id); }
  for (const p of S.projects.filter((x) => x.stage === 'ready')) { const r = C.release(S, p), usual = G.typicalMarketing(p.scale) - D.ROLLOUT[r.rollout].fee; r.marketing = Math.max(r.marketing, Math.min(usual, Math.floor(P.cash * 0.8 - D.ROLLOUT[r.rollout].fee))); if (G.schedule(S, p.id, r).ok) continue; const spend = P.cash - 4 - D.ROLLOUT.wide.fee; if (spend > 2) G.schedule(S, p.id, { ...r, rollout: 'wide', marketing: Math.min(r.marketing, spend) }); else if (P.cash < 1) G.borrow(S, 10); }
  if (P.cash < 0 && P.loan + 10 <= G.creditLimit(S)) G.borrow(S, 10);
}
export function run(id, seed) { const S = Q.start(id, { name: 'Test', seed }); while (!S.goal.done && !S.over) { G.tick(S); plan(S); careful(S); } return S; }
if (process.argv[1].endsWith('scenarios.mjs')) for (const c of Q.SCENARIOS.filter((x) => !process.argv[3] || x.id === process.argv[3])) {
  const n = +process.argv[2] || 60, r = { gold: 0, silver: 0, bronze: 0, missed: 0, bankrupt: 0 }, wk = [], end = [];
  for (let i = 0; i < n; i++) { const S = run(c.id, i * 131 + 9); r[S.over ? 'bankrupt' : S.goal.medal || 'missed']++; if (S.goal.medal) wk.push(S.goal.week); else end.push(Math.round(Q.progress(S).value)); }
  wk.sort((a, b) => a - b); const q = (p) => wk[Math.floor((wk.length - 1) * p)]; console.log(c.id, JSON.stringify(r), 'weeks p10/50/90', q(0.1), q(0.5), q(0.9), 'short at', end.sort((a, b) => a - b).join(' '));
}
