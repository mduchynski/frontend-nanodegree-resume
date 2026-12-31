// Advice for the guided first film: sensible picks that leave money in the bank. Pure rules, no DOM.
import * as D from './data.js';
import * as G from './sim.js';

const KEEP = 0.3; // share of today's cash a first film should leave untouched
/** The script to start with: small, affordable and well liked by the readers. */
export function script(S) {
  const small = S.market.filter((s) => s.scale === 1 && !s.bid && s.price < S.player.cash * 0.12), any = small.length ? small : S.market.filter((s) => s.price < S.player.cash * 0.12);
  return any.sort((a, b) => a.scale - b.scale || G.coverage(S, b)[0] - b.price * 4 - (G.coverage(S, a)[0] - a.price * 4))[0] || null;
}
/** A director, cast, location and budget that suit the script and the bank balance. */
export function pack(S, s) {
  const ideal = G.idealBudget(s), loc = D.LOCATIONS.filter((l) => !l.bad.includes(s.genre)).sort((a, b) => a.cost - (a.good.includes(s.genre) ? 0.25 : 0) - b.cost + (b.good.includes(s.genre) ? 0.25 : 0))[0].id;
  const best = (role, n, cap) => G.byRole(S, role).filter((p) => G.isFree(S, p) && G.fee(S, p) <= cap).sort((a, b) => b.skill + b.fame * 0.7 + G.fit(b, s.genre) - a.skill - a.fame * 0.7 - G.fit(a, s.genre)).slice(0, n).map((p) => p.id);
  let out = null;
  for (const [cap, size] of [[0.24, 1], [0.18, 1], [0.13, 1], [0.1, 0.9], [0.08, 0.8], [0.06, 0.65]]) {
    const o = { dir: best('director', 1, ideal * cap)[0], cast: best('actor', 3, ideal * cap), loc, budget: Math.max(2, Math.round(ideal * size)) }; if (!o.dir || o.cast.length < 3) continue;
    out = o; const k = G.packageOf(S, { script: s, ...o }); if (G.filmPlan(S, k, s.scale).left >= S.player.cash * KEEP) break;
  }
  return out;
}
/** A release plan: the best open week soon, a typical campaign and the angle that suits the film. */
export function release(S, p) {
  let week = S.week + 3, top = -1; for (let i = 3; i < 14; i++) { const w = S.week + i, v = G.season(w, p.genre) * (1 - G.competition(S, w, p.genre, p.scale, p.id)) - i * 0.012; if (v > top) { top = v; week = w; } }
  const rollout = p.scale === 3 ? 'mega' : 'wide', usual = [0, 5, 18, 55][p.scale];
  return { week, rollout, where: 'theaters', marketing: Math.max(1, Math.min(usual, Math.floor(S.player.cash * 0.5 - D.ROLLOUT[rollout].fee))), angle: ['story', 'star', 'spectacle'].sort((a, b) => G.angleBonus(p, b) - G.angleBonus(p, a))[0] };
}
/** Where a new player is in their first film. */
export function stage(S) {
  const mine = S.films.find((f) => f.studio === 0), p = S.projects[0];
  if (mine) return mine.status === 'closed' ? 'done' : 'open';
  if (p) return p.stage === 'ready' ? 'ready' : p.stage === 'scheduled' ? 'booked' : 'making';
  return S.scripts.length ? 'greenlight' : S.writing.length ? 'writing' : 'script';
}
