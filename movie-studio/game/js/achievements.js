// Achievements: what they are and when they're earned. Pure rules, no DOM. The ids double as Steam API names, so don't rename them after release.
import * as D from './data.js';
import * as G from './sim.js';
import { SCENARIOS } from './scenarios.js';

const any = (l, f) => l.some(f);
// c: { S, P, mine: films you released, done: those that finished their run, night: your wins at the latest awards, medals }
export const LIST = [
  ['FIRST_FILM', 'Opening night', 'Release your first film.', 'ticket', '', (c) => c.mine.length > 0],
  ['IN_THE_BLACK', 'In the black', 'Make a profit on a film.', 'coin', '', (c) => any(c.done, (f) => f.profit > 0)],
  ['GROSS_100M', 'Full house', 'Gross $100M with one film.', 'ticket', '100M', (c) => any(c.mine, (f) => f.gross >= 100)],
  ['GROSS_500M', 'Blockbuster', 'Gross $500M with one film.', 'ticket', '500M', (c) => any(c.mine, (f) => f.gross >= 500)],
  ['GROSS_1B', 'The billion club', 'Gross $1B with one film.', 'ticket', '1B', (c) => any(c.mine, (f) => f.gross >= 1000)],
  ['CRITICS_90', 'Critics’ darling', 'Score 90 or more with critics.', 'star', '90', (c) => any(c.mine, (f) => f.critics >= 90)],
  ['AUDIENCE_90', 'Crowd favorite', 'Score 90 or more with audiences.', 'heart', '90', (c) => any(c.mine, (f) => f.audience >= 90)],
  ['SMALL_WONDER', 'Small wonder', 'Gross $150M with a small film.', 'star', '150M', (c) => any(c.mine, (f) => f.scale === 1 && f.gross >= 150)],
  ['BIG_FLOP', 'Box office poison', 'Lose $50M on one film.', 'crash', '', (c) => any(c.done, (f) => f.profit <= -50)],
  ['COMEBACK', 'Back from the brink', 'Spend 5 weeks out of cash, then climb back above zero.', 'climb', '', (c) => c.S.brink && c.P.cash >= 0],
  ['DEBT_FREE', 'Paid in full', 'Release three films and owe the bank nothing.', 'coin', '0', (c) => c.mine.length >= 3 && c.P.loan < 0.005 && c.P.cash >= 0],
  ['NOMINATED', 'An honor to be nominated', 'Earn an awards nomination.', 'envelope', '', (c) => any(c.mine, (f) => f.noms > 0)],
  ['FIRST_WIN', 'And the winner is', 'Win an award.', 'trophy', '', (c) => any(c.mine, (f) => f.wins > 0)],
  ['BEST_PICTURE', 'Best Picture', 'Win Best Picture.', 'trophy', '1st', (c) => any(c.mine, (f) => f.best)],
  ['SWEEP', 'Clean sweep', 'Win five awards in one night.', 'trophy', '5', (c) => c.night >= 5],
  ['TRILOGY', 'Trilogy', 'Release three films in one franchise.', 'reels', '3', (c) => any(Object.values(c.brands), (l) => l.length >= 3)],
  ['BRAND_1B', 'Household name', 'Take one franchise past $1B.', 'reels', '1B', (c) => any(Object.values(c.brands), (l) => l.reduce((a, f) => a + f.gross, 0) >= 1000)],
  ['CROSSOVER', 'Worlds collide', 'Release a crossover film.', 'globe', '', (c) => any(c.mine, (f) => f.universe)],
  ['LOCKED_IN', 'Locked in', 'Sign someone to a multi-film deal.', 'pen', '', (c) => (c.S.deals || []).length > 0],
  ['LOYALTY', 'Friends in the business', 'Earn someone’s loyalty.', 'heart', '', (c) => any(Object.values(c.S.people), (p) => p.bond >= 3)],
  ['TAKEOVER', 'Hostile takeover', 'Buy a rival studio.', 'gate', '', (c) => any(c.S.rivals, (r) => r.owned)],
  ['STREAMER', 'Now streaming', 'Launch your own streaming service.', 'tv', '', (c) => !!c.S.service],
  ['DREAM_LOT', 'Dream factory', 'Fully upgrade every building on the lot.', 'gate', 'MAX', (c) => any([1], () => Object.entries(D.FACILITIES).every(([k, f]) => c.P.fac[k] >= f.cost.length))],
  ['ALL_GENRES', 'Something for everyone', 'Make a profit in every genre.', 'reels', 'ALL', (c) => Object.keys(D.GENRES).every((g) => any(c.done, (f) => f.genre === g && f.profit > 0))],
  ['TOP_YEAR', 'Studio of the year', 'Finish a year as the highest-grossing studio.', 'crown', '', (c) => c.S.week >= 52 && G.standings(c.S, G.yearOf(c.S.week) - 1)[0].i === 0],
  ['LEGEND', 'You run this town', 'Be the highest-grossing studio after 20 years.', 'crown', '20', (c) => c.S.week >= D.GAME.campaignYears * 52 && G.standings(c.S)[0].i === 0],
  ['MEDAL_SAVE', 'Turnaround artist', 'Earn any medal in Save the studio.', 'medal', '', (c) => !!c.medals.save],
  ['MEDAL_AWARDS', 'Small but mighty', 'Earn any medal in Awards or bust.', 'medal', '', (c) => !!c.medals.awards],
  ['MEDAL_FRANCHISE', 'More goblins', 'Earn any medal in Franchise machine.', 'medal', '', (c) => !!c.medals.franchise],
  ['ALL_GOLD', 'Good as gold', 'Earn gold in the first three scenarios.', 'medal', '1st', (c) => SCENARIOS.slice(0, 3).every((x) => c.medals[x.id]?.medal === 'gold')],
].map(([id, name, text, icon, label, test]) => ({ id, name, text, icon, label, test }));

/** The ids newly earned, given what the player already has. Films inherited from a scenario's past don't count. */
export function earned(S, have = {}, medals = {}) {
  if (S.redWeeks >= 5) S.brink = 1;
  const mine = S.films.filter((f) => f.studio === 0 && f.week >= 0), brands = {}; for (const f of mine) if (f.franchise) (brands[f.franchise] ||= []).push(f);
  const night = S.awards[0] ? S.awards[0].cats.filter((c) => mine.some((f) => f.id === c.win.film)).length : 0, c = { S, P: S.player, mine, done: mine.filter((f) => f.status === 'closed' && f.profit != null), brands, night, medals };
  return LIST.filter((a) => !have[a.id] && a.test(c)).map((a) => a.id);
}

/* ---------- the player's profile: progress that outlives any one save ---------- */
const RANK = { gold: 0, silver: 1, bronze: 2 };
const better = (a, b) => (!a ? b : !b ? a : RANK[a.medal] < RANK[b.medal] || (a.medal === b.medal && a.week <= b.week) ? a : b);
/** Combine two copies (this computer's and the cloud's) so nothing earned on either is ever lost. */
export function merge(a, b) {
  const x = a && typeof a === 'object' ? a : {}, y = b && typeof b === 'object' ? b : {}, medals = {}, got = { ...y.got, ...x.got };
  for (const k of new Set([...Object.keys(x.medals || {}), ...Object.keys(y.medals || {})])) medals[k] = better(x.medals?.[k], y.medals?.[k]);
  for (const k in got) got[k] = Math.min(x.got?.[k] ?? Infinity, y.got?.[k] ?? Infinity); return { medals, got, guided: !!(x.guided || y.guided) };
}
