// Scenarios: a set starting position, one goal and a deadline. Same simulation as the open game. Pure rules, no DOM.
// Medals go by speed. `by` is the last week that still earns gold, silver and bronze.
import * as D from './data.js';
import * as G from './sim.js';
import * as W from './world.js';

export const MEDALS = ['gold', 'silver', 'bronze'];
export const SCENARIOS = [
  { id: 'save', name: 'Save the studio', by: [78, 104, 156], limit: '3 years', cash: 70, loan: 110, rate: 0.1, prestige: 22, fac: { stages: 1, writers: 1 },
    blurb: 'The old owners left you a mountain of debt, a tired franchise and a film that’s only half shot.', goal: 'Pay off the whole loan within 3 years.',
    start: ['A $110M loan at 10% interest, and $70M in the bank', 'A mid-size thriller, halfway through its shoot', '“Steel Meridian”, an action franchise audiences are tired of'],
    tips: 'Repay from the Bank page. The goal is met when you owe nothing and still have cash.',
    setup(S) { franchise(S, 'Steel Meridian', 'action', 40, 45, [[-420, 390, 71, 74, 2], [-265, 310, 58, 66, 2], [-120, 175, 44, 55, 2]]); halfFilm(S, 'The Quiet Reactor', 'thriller', 66); } },
  { id: 'awards', name: 'Awards or bust', by: [113, 165, 269], limit: '5 awards nights', cash: 32, loan: 32, rate: 0.08, prestige: 14, fac: {}, small: true,
    blurb: 'You promised your backers a masterpiece. They gave you just enough money to make small ones.', goal: 'Win Best Picture with a small film within 5 awards nights.',
    start: ['A $32M loan at 8% interest, all of it still in the bank', 'Small films only, until you win', 'No buying rival studios'],
    tips: 'Voters like dramas and fresh ideas. If you’re nominated, you can pay for an awards campaign.',
    setup() {} },
  { id: 'franchise', name: 'Franchise machine', by: [312, 416, 520], limit: '10 years', cash: 60, loan: 40, rate: 0.09, prestige: 26, fac: { stages: 1 },
    blurb: 'Your little adventure film came out of nowhere and everyone wants more. How far can you take it?', goal: 'Grow “Goblin Season” into a $3B franchise within 10 years.',
    start: ['“Goblin Season”, a surprise hit with $210M so far', 'A $40M loan at 9% interest, and $60M in the bank', 'A cast who’d like a raise'], target: 3000,
    tips: 'Every sequel, prequel, spin-off and reboot counts. Rush them and the audience gets tired.',
    setup(S) { S.goal.fr = franchise(S, 'Goblin Season', 'adventure', 66, 14, [[-60, 210, 79, 86, 1]]).id; } },
];
export const byId = (id) => SCENARIOS.find((x) => x.id === id);
/** The scenario still being played, or null in an open game or once it's settled. */
export const active = (S) => (S.goal && !S.goal.done ? byId(S.goal.id) : null);
export const onlySmall = (S) => !!active(S)?.small;

/** Past films, borrowing the shape of one from the back catalogue. Each: [week, gross, critics, audience, scale]. */
function franchise(S, name, genre, strength, fatigue, list) {
  const known = (role) => G.byRole(S, role).sort((a, b) => Math.abs(a.fame - 42) - Math.abs(b.fame - 42)), dir = known('director')[0], cast = G.fillCast(known('actor'));
  const fr = { id: G.id(S), name, studio: 0, films: [], people: [dir.id, ...cast], strength, fatigue, last: list.at(-1)[0] }; S.franchises[fr.id] = fr; S.titles[name] = 1;
  list.forEach(([week, gross, critics, audience, scale], i) => {
    const old = S.films.find((f) => f.studio && f.genre === genre) || S.films[0], share = 1 / (1 + D.GENRES[genre].intl * 0.95), budget = D.SCALES[scale].budget * D.GENRES[genre].fx, mkt = [0, 5, 18, 55][scale];
    const f = { ...old, id: G.id(S), studio: 0, title: i ? `${name} ${i + 1}` : name, genre, scale, dir: dir.id, cast: [...cast], week, critics, audience, q: critics, budget, mkt, spend: mkt, art: G.int(S, 1, 1e9), rollout: 'wide', dom: gross * share, intl: gross * (1 - share), gross, noms: 0, wins: 0, best: undefined, franchise: fr.id, type: i ? 'sequel' : undefined, status: 'closed', next: 0, weeks: [], homeLeft: 0, logline: G.logline(S, genre), luck: undefined, choice: undefined };
    f.net = f.dom * 0.5 + f.intl * 0.39; f.home = gross * 0.18; f.profit = f.net + f.home - budget - mkt; f.names = G.peopleNames(S, f); f.reviews = G.writeReviews(S, f);
    S.films.push(f); fr.films.push(f.id); S.player.released++;
  });
  return fr;
}
/** A mid-size film already greenlit and halfway through its shoot. The creative calls are made. */
function halfFilm(S, title, genre, q) {
  const s = G.newScript(S, { genre, scale: 2, q, title, writer: G.byRole(S, 'writer')[0], original: 60 }), ideal = G.idealBudget(s), crew = (role, look) => G.byRole(S, role).filter((p) => !look || p.look === look).sort((a, b) => G.isFree(S, b) - G.isFree(S, a) || Math.abs(G.fee(S, a) - ideal * 0.07) - Math.abs(G.fee(S, b) - ideal * 0.07)); // solid, mid-priced people
  const dir = crew('director')[0].id, cast = G.fillCast([...crew('actor', 'm').slice(0, 2), ...crew('actor', 'f').slice(0, 2)]); for (const x of [dir, ...cast]) S.people[x].busy = 0; // yours before anyone else booked them
  S.scripts.push(s); S.player.cash = 500; const r = G.greenlight(S, { script: s.id, dir, cast, loc: 'prague', budget: Math.round(ideal * 0.9) }), p = r.project;
  const shot = Math.floor(p.weeks[1] / 2), gone = p.weeks[0] + shot; p.stage = 'shoot'; p.left = p.weeks[1] - shot; p.spent += p.weekly * gone; for (const x of [p.dir, ...p.cast]) S.people[x].busy -= gone;
  W.settle(S, p, ['tone', 'rating']); return p;
}
export function start(id, { name, seed, names } = {}) {
  const c = byId(id), S = G.newGame({ name, seed, names, difficulty: 'normal' }), P = S.player; S.goal = { id };
  c.setup(S);
  Object.assign(P, { cash: c.cash, loan: c.loan, rate: c.rate, prestige: c.prestige }); Object.assign(P.fac, c.fac);
  if (c.small) { S.market = []; G.fillMarket(S); }
  S.films.sort((a, b) => b.gross - a.gross); S.ledger = {}; S.queue = []; S.news = []; G.news(S, `${P.name} has a job to do. ${c.goal}`, 'you');
  return S;
}

/** How far along the goal is: value, target, and whether it's met. */
export function progress(S) {
  const c = byId(S.goal.id);
  if (c.id === 'save') return { value: c.loan - S.player.loan, target: c.loan, met: S.player.loan < 0.005 && S.player.cash >= 0 };
  if (c.id === 'franchise') { const v = S.films.filter((f) => f.studio === 0 && f.franchise === S.goal.fr).reduce((a, f) => a + f.gross, 0); return { value: v, target: c.target, met: v >= c.target }; }
  const nights = S.awards.filter((a) => a.year >= D.GAME.startYear), won = nights.flatMap((a) => a.cats).filter((x) => x.id === 'picture').map((x) => S.films.find((f) => f.id === x.win.film)).some((f) => f?.studio === 0 && f.scale === 1);
  return { value: nights.length, target: 5, met: won };
}
/** The best medal still within reach in a given week: 0 gold, 1 silver, 2 bronze, -1 none. */
export const reach = (c, week) => c.by.findIndex((w) => week <= w);
/** Called every week. Settles the scenario once: a medal, or time's up. */
export function judge(S) {
  const c = active(S); if (!c || S.over) return;
  if (progress(S).met) { S.goal.done = 'won'; S.goal.week = S.week; S.goal.medal = MEDALS[Math.max(0, reach(c, S.week))]; S.queue.push({ type: 'medal' }); G.news(S, `Goal met: ${c.name}. You earn a ${S.goal.medal} medal.`, 'good'); }
  else if (S.week >= c.by[2]) { S.goal.done = 'missed'; S.goal.week = S.week; S.queue.push({ type: 'missed' }); G.news(S, `Time’s up for “${c.name}”.`, 'bad'); }
}
