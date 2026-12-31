// The whole game simulation. No DOM, no Date, no Math.random: it runs headless in Node for tests and balancing.
// Money is in millions of dollars. Time is in whole weeks since the studio was founded.
import * as D from './data.js';
import * as W from './world.js';
import * as Q from './scenarios.js';
import { applyStudios, rosterOf } from './names.js';

export const clamp = (x, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const sum = (a) => a.reduce((x, y) => x + y, 0);

/* ---------- seeded randomness (state is saved with the game) ---------- */
export function rnd(S) {
  S.rng = (S.rng + 0x6d2b79f5) | 0;
  let t = S.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const range = (S, a, b) => a + rnd(S) * (b - a);
export const int = (S, a, b) => Math.floor(range(S, a, b + 1));
export const pick = (S, a) => a[Math.floor(rnd(S) * a.length)];
export const gauss = (S) => (rnd(S) + rnd(S) + rnd(S) + rnd(S) - 2) * 1.73; // about sd 1
export function weighted(S, items, w) {
  const ws = items.map(w);
  let r = rnd(S) * sum(ws);
  for (let i = 0; i < items.length; i++) if ((r -= ws[i]) <= 0) return items[i];
  return items[items.length - 1];
}
export const id = (S) => ++S.nextId;

/* ---------- calendar ---------- */
export const yearOf = (w) => D.GAME.startYear + Math.floor(w / 52);
export const wk = (w) => ((w % 52) + 52) % 52;
export const dateOf = (w) => `${D.MONTHS[Math.min(11, Math.floor(wk(w) / 52 * 12))]} ${yearOf(w)}`;
export function season(week, genre) {
  const w = wk(week);
  let m = w < 4 ? 0.78 : w < 9 ? 0.85 : w < 17 ? 0.95 : w < 30 ? 1.25 : w < 34 ? 1 : w < 39 ? 0.78 : w < 45 ? 0.95 : w < 51 ? 1.3 : 1.1;
  if (genre === 'horror') m *= w >= 38 && w <= 43 ? 1.45 : w >= 44 ? 0.75 : 1;
  if (genre === 'romance') m *= w >= 4 && w <= 6 ? 1.5 : 1;
  if (genre === 'drama') m *= w >= 40 ? 1.12 : w >= 17 && w < 30 ? 0.8 : 1;
  if (genre === 'animation') m *= w >= 45 || (w >= 21 && w < 30) ? 1.1 : 0.95;
  return m;
}
export const seasonName = (w0) => { const w = wk(w0); return w < 4 ? 'January dump' : w >= 4 && w <= 6 ? 'Valentine’s' : w < 17 ? 'Spring' : w < 30 ? 'Summer season' : w < 38 ? 'Late summer lull' : w < 44 ? 'Halloween' : w < 51 ? 'Holiday season' : 'New Year'; };

/* ---------- people ---------- */
function newPerson(S, role, fresh) {
  let listed; do listed = S.roster?.[role].shift(); while (listed && S.names[listed.name]); // people from the player's names file come first
  const look = listed?.look || (rnd(S) < 0.5 ? 'f' : 'm');
  let name = listed?.name; if (!name) do name = `${pick(S, D.FIRST[look])} ${pick(S, D.LAST)}`; while (S.names[name]);
  S.names[name] = 1;
  const genres = Object.keys(D.GENRES);
  const likes = [pick(S, genres)]; let g; do g = pick(S, genres); while (g === likes[0]); likes.push(g);
  let bad; do bad = pick(S, genres); while (likes.includes(bad));
  const skill = clamp(Math.round(56 + gauss(S) * 14), 22, 96);
  const fame = fresh ? int(S, 2, 18) : clamp(Math.round(Math.pow(rnd(S), 1.5) * 88 + (skill - 55) * 0.4), 3, 97);
  const pool = role === 'actor' ? ['bankable', 'difficult', 'darling', 'crowd'] : role === 'director' ? ['perfection', 'workhorse', 'darling', 'crowd', 'thrifty', 'difficult'] : ['darling', 'crowd', 'perfection'];
  const p = { id: id(S), role, name, look, age: fresh ? int(S, 20, 32) : int(S, 24, 66), skill, fame, likes, bad, trait: rnd(S) < 0.45 ? pick(S, pool) : 'none', busy: 0, noms: 0, wins: 0, films: 0 };
  if (listed) { for (const k of ['fame', 'skill', 'age']) if (listed[k]) p[k] = listed[k]; p.custom = true; }
  S.people[p.id] = p;
  return p;
}
export const byRole = (S, role) => Object.values(S.people).filter((p) => p.role === role && !p.gone);
/** The multi-film deal you hold with someone, if any. */
export const dealOf = (S, pid) => (S.deals || []).find((d) => d.person === pid);
/** The rival a person is signed to. Buying that rival ends the lock. */
export const lockOf = (S, p) => (p.lock && p.lock.until > S.week && !S.rivals[p.lock.by - 1].owned ? p.lock : null);
/** Can this studio hire this person now? Studio 0 is you. */
export function isFree(S, p, studio = 0) {
  if (p.busy > S.week || p.gone) return false;
  const l = lockOf(S, p); return (!l || l.by === studio) && (studio === 0 || !dealOf(S, p.id));
}
export function fee(S, p, { studio = 0, franchise, universe, market } = {}) { // market: ignore any deal you hold
  const d = studio === 0 && !market && dealOf(S, p.id); if (d) return d.fee;
  const f = p.fame / 100, s = p.skill / 100;
  let v = p.role === 'actor' ? 0.15 + f ** 3 * 21 + s ** 5 * 5 : p.role === 'director' ? 0.2 + f ** 3 * 11 + s ** 5 * 8 : 0.08 + f ** 3 * 2 + s ** 5 * 3.2;
  if (studio === 0) v *= (1 + Math.max(0, p.fame - S.player.prestige - 45) / 60) * wealth(S) * W.bondCut(p); // stars charge unknown studios more, and rich ones too
  if ((franchise && S.franchises[franchise]?.people.includes(p.id)) || (universe && W.universeFaces(S, universe).includes(p.id))) v *= D.TALENT.sequel;
  v *= W.feeMood(S);
  return Math.round(v * 20) / 20 || 0.05;
}
/** Agents read the trades: after a $2.5B year everyone asks for double. */
export const wealth = (S) => 1 + Math.min(1.5, (S.player.year[yearOf(S.week) - 1] || 0) / 2500);
export const fit = (p, genre) => (p.likes.includes(genre) ? 8 : p.bad === genre ? -11 : 0);
const effSkill = (p, genre) => clamp(p.skill + fit(p, genre) + (p.trait === 'difficult' ? 4 : 0) + (p.trait === 'perfection' ? 4 : 0));

/* ---------- scripts ---------- */
function makeTitle(S, genre) {
  const t = D.TITLES[genre];
  for (let i = 0; i < 40; i++) {
    const s = pick(S, t.p).replace('{a}', pick(S, t.a)).replace('{b}', pick(S, t.b));
    const words = s.toLowerCase().match(/[\w’]{4,}/g) || []; if (!S.titles[s] && new Set(words).size === words.length) { S.titles[s] = 1; return s; }
  }
  const s = `${pick(S, t.a)} ${pick(S, t.b)} ${pick(S, ['Redux', 'Again', 'Forever', 'Rising', 'Blues'])}`; S.titles[s] = 1; return s;
}
export function logline(S, genre) {
  const s = `${pick(S, D.LOGLINES.heroes[genre])} ${pick(S, D.LOGLINES.plots[genre])}.`;
  return s[0].toUpperCase() + s.slice(1);
}
export function newScript(S, { genre, scale, q, writer, title, original }) {
  genre ||= pick(S, Object.keys(D.GENRES));
  return { id: id(S), title: title || makeTitle(S, genre), genre, scale: scale || weighted(S, [1, 2, 3], (x) => [0, 5, 4, 2][x]), q: clamp(q), err: gauss(S) * 0.5, writer: writer?.id, original: original ?? int(S, 25, 95), logline: logline(S, genre), rewrites: 0 };
}
/** Coverage is an estimate; the bungalow makes it tighter. */
export function coverage(S, sc) {
  const spread = [15, 9, 5, 2][S.player.fac.writers];
  const mid = clamp(sc.q + sc.err * spread, spread / 2, 100 - spread / 2);
  return [Math.round(clamp(mid - spread / 2)), Math.round(clamp(mid + spread / 2))];
}
export function idealBudget(sc) { return Math.round(D.SCALES[sc.scale].budget * D.GENRES[sc.genre].fx * (sc.universe ? D.UNIVERSE.budget : 1)); }
export function fillMarket(S) {
  while (S.market.length < 12) {
    const w = pick(S, byRole(S, 'writer'));
    const small = S.market.filter((x) => x.scale === 1).length < 4; // there is always something a new studio can afford
    const s = newScript(S, { q: w.skill * 0.8 + 6 + gauss(S) * 13, writer: w, scale: small || Q.onlySmall(S) ? 1 : undefined });
    const seen = (s.q + s.err * 8) / 100;
    s.price = Math.round((0.15 + Math.max(0, seen) ** 3.2 * 5) * [0, 0.5, 1, 1.9][s.scale] * range(S, 0.75, 1.3) * 20) / 20 || 0.1;
    s.until = S.week + int(S, 6, 22);
    S.market.push(s);
  }
}

/* ---------- ledger ---------- */
export function pay(S, amount, what) { // positive = income
  S.player.cash += amount;
  const y = yearOf(S.week), L = (S.ledger[y] ||= {});
  L[what] = (L[what] || 0) + amount;
}
export const news = (S, text, kind = '') => { S.news.unshift({ week: S.week, text, kind }); if (S.news.length > 60) S.news.pop(); };

/* ---------- new game ---------- */
export const DIFFICULTY = {
  easy:   { name: 'Golden age', loan: 90, rate: 0.06, note: '$90M loan at 6%' },
  normal: { name: 'Studio system', loan: 60, rate: 0.09, note: '$60M loan at 9%' },
  hard:   { name: 'Shoestring', loan: 35, rate: 0.12, note: '$35M loan at 12%' },
};
export function newGame({ name = 'New Studio', difficulty = 'normal', seed = 1, names } = {}) {
  const d = DIFFICULTY[difficulty];
  const S = {
    v: 1, rng: seed | 0, seed, nextId: 0, week: 0, difficulty, names: {}, titles: {}, people: {}, market: [], scripts: [], writing: [], projects: [], films: [], franchises: {}, news: [], queue: [], ledger: {}, awards: [], noms: null, trends: {}, history: [], redWeeks: 0, over: null,
    player: { name, cash: d.loan, loan: d.loan, rate: d.rate, prestige: 8, fac: { stages: 0, writers: 0, vfx: 0, marketing: 0, screening: 0 }, gross: 0, year: {}, wins: 0, noms: 0, released: 0 },
    rivals: D.RIVALS.map((r, i) => ({ i: i + 1, name: r.name, prestige: 35 + r.craft / 2, gross: 0, year: {}, wins: 0, noms: 0, released: 0, next: 0, past: 0 })),
  };
  if (names) { S.roster = rosterOf(names); applyStudios(S, names); }
  for (const g in D.GENRES) S.trends[g] = range(S, 0.88, 1.14);
  for (let i = 0; i < D.ACTORS; i++) newPerson(S, 'actor');
  for (let i = 0; i < 38; i++) newPerson(S, 'director');
  for (let i = 0; i < 26; i++) newPerson(S, 'writer');
  // A back catalogue so the all-time chart has something to beat.
  for (let i = 0; i < 60; i++) {
    const r = pick(S, S.rivals), f = rivalFilm(S, r, -int(S, 30, 1100));
    openFilm(S, f, true); while (f.status === 'open') playWeek(S, f, true);
    r.past += f.gross; f.weeks = [];
  }
  for (const r of S.rivals) { r.gross = 0; r.year = {}; r.released = 0; }
  for (const p of Object.values(S.people)) p.busy = 0;
  S.films.sort((a, b) => b.gross - a.gross);
  for (const r of S.rivals) for (let i = 0; i < 3; i++) announce(S, r, 2 + i * 7 + int(S, 0, 7));
  fillMarket(S);
  news(S, `${name} opens its gates with a $${d.loan}M loan and big plans.`, 'good');
  return S;
}

/* ---------- player actions: scripts ---------- */
export const fail = (why) => ({ ok: false, why });
export const OK = { ok: true };
export function buyScript(S, sid) {
  const s = S.market.find((x) => x.id === sid); if (!s) return fail('That script is gone.');
  if (S.player.cash < s.price) return fail('Not enough cash.');
  pay(S, -s.price, 'Scripts'); if (s.bid) { anger(S.rivals[s.bid.by - 1], 1); delete s.bid; } S.market.splice(S.market.indexOf(s), 1); S.scripts.push(s); fillMarket(S); return OK;
}
export const SEQUEL_TYPES = {
  sequel:  { name: 'Sequel', note: 'Full brand pull. Adds to franchise fatigue.' },
  prequel: { name: 'Prequel', note: 'Slightly less pull, a little fresher.' },
  spinoff: { name: 'Spin-off', note: 'Any genre. Less pull, far less fatigue.' },
  reboot:  { name: 'Reboot', note: 'Clears fatigue and starts the story over.' },
};
export function sequelTitle(S, film, type) {
  const fr = S.franchises[film.franchise], base = fr?.name || film.title, queued = fr ? [...S.projects.map((p) => p.script), ...S.scripts, ...(S.upcoming || [])].filter((s) => s.franchise === fr.id).length : 0, n = (fr?.films.length || 1) + 1 + queued;
  return type === 'sequel' ? (n > 4 ? `${base}: ${D.SUBTITLES[(n + film.id) % 12]}` : `${base} ${n}`) : type === 'prequel' ? `${base}: Origins` : type === 'reboot' ? `${base} Reborn` : `${base}: ${D.SUBTITLES[(film.id * 7 + n) % 12]}`;
}
export function commission(S, { writer, genre, scale, title, from, type, universe }) {
  if (W.onStrike(S, 'write')) return fail('Writers are on strike.');
  const u = universe && S.universes?.find((x) => x.id === universe); if (universe) { const why = u ? W.crossoverWhy(S, u) : 'That universe is gone.'; if (why) return fail(why); scale = 3; }
  if (scale > 1 && Q.onlySmall(S)) return fail('Small films only, until you win Best Picture.');
  const w = S.people[writer]; if (!w || !isFree(S, w)) return fail('That writer is busy.');
  const c = fee(S, w) * [0, 0.7, 1, 1.5][scale]; if (S.player.cash < c) return fail('Not enough cash.');
  const src = from && S.films.find((f) => f.id === from);
  if (from && (!src || !owns(S, src.studio))) return fail('You don’t own that film.');
  pay(S, -c, 'Scripts');
  const weeks = 5 + scale * 2 + (w.trait === 'perfection' ? 2 : 0);
  w.busy = S.week + weeks;
  S.writing.push({ id: id(S), writer, genre, scale, title: (title || '').trim().slice(0, 48), from: src?.id, type: src ? type || 'sequel' : null, universe: u?.id, done: S.week + weeks, start: S.week });
  return OK;
}
export function rewrite(S, sid, writer) {
  const s = S.scripts.find((x) => x.id === sid), w = S.people[writer]; if (W.onStrike(S, 'write')) return fail('Writers are on strike.');
  if (!s || s.rewrites >= 2) return fail('This script has had all the rewrites it can take.');
  if (!isFree(S, w)) return fail('That writer is busy.');
  const c = fee(S, w) * 0.5; if (S.player.cash < c) return fail('Not enough cash.');
  pay(S, -c, 'Scripts'); w.busy = S.week + 4;
  S.scripts.splice(S.scripts.indexOf(s), 1);
  S.writing.push({ id: id(S), writer, script: s, title: s.title, genre: s.genre, scale: s.scale, done: S.week + 4, start: S.week });
  return OK;
}
function finishWriting(S, j) {
  const w = S.people[j.writer], room = S.player.fac.writers * 2.5; let s;
  const potential = effSkill(w, j.genre) * 0.85 + 6 + room + gauss(S) * 9;
  if (j.script) {
    s = j.script; const before = s.q; s.q = clamp(s.q + Math.max(1, (potential - s.q) * 0.45 + 4)); s.rewrites++;
    S.queue.push({ type: 'note', title: `Rewrite finished: ${s.title}`, text: `${w.name} turned in a new draft. ${s.q - before > 6 ? 'It is a big step up.' : 'It is a modest improvement.'}` });
  } else {
    s = newScript(S, { genre: j.genre, scale: j.scale, q: potential, writer: w, title: j.title || undefined, original: j.from ? int(S, 8, 45) : undefined });
    if (j.from) { s.from = j.from; s.type = j.type; const f = S.films.find((x) => x.id === j.from); s.franchise = ensureFranchise(S, f).id; if (!j.title) s.title = sequelTitle(S, f, j.type); }
    if (j.universe) { s.universe = j.universe; const u = S.universes.find((x) => x.id === j.universe); if (!j.title) s.title = `${u.name}: ${pick(S, ['Collision', 'United', 'Convergence', 'All Together', 'The Gathering'])}`; }
    S.titles[s.title] = 1;
    S.queue.push({ type: 'note', title: `Script delivered: ${s.title}`, text: `${w.name} has finished the draft. Our readers put its quality at ${coverage(S, s).join('–')} out of 100.` });
  }
  S.scripts.push(s);
}
function ensureFranchise(S, f) {
  if (f.franchise) return S.franchises[f.franchise];
  const fr = { id: id(S), name: f.title, studio: f.studio, films: [f.id], people: [f.dir, ...f.cast], strength: clamp(brand(f) + (f.tease || 0)), fatigue: 20, last: f.week };
  S.franchises[fr.id] = fr; f.franchise = fr.id; return fr;
}
const brand = (f) => clamp((f.audience - 45) * 1.1 + Math.min(48, Math.sqrt(f.gross) * 1.8));
export const franchiseFuel = (fr) => fr.strength * (1 - fr.fatigue / 160);

/* ---------- multi-film deals ---------- */
const onYourFilm = (S, pid) => S.projects.some((p) => [p.dir, ...p.cast].includes(pid));
/** What an n-film deal costs, next to hiring film by film. `raise` is the premium for beating a rival's offer. */
export function dealTerms(S, p, n, raise = 1) {
  const now = fee(S, p, { market: true }), each = Math.round(now * D.TALENT.films[n] * raise * 20) / 20 || 0.05, l = lockOf(S, p);
  const why = dealOf(S, p.id) ? 'You already have a deal.' : l ? `Signed to ${S.rivals[l.by - 1].name} until ${dateOf(l.until)}.` : p.gone ? 'Retired.' : (S.deals || []).length >= D.TALENT.max ? `You can hold ${D.TALENT.max} deals at once.` : p.busy > S.week && !onYourFilm(S, p.id) ? 'Working on a rival’s film right now.' : p.fame > S.player.prestige + 60 ? `Won’t tie themselves to a studio this new. You need ${Math.ceil(p.fame - 60)} prestige.` : '';
  return { n, now, sequel: now * D.TALENT.sequel, fee: each, bonus: each * n * D.TALENT.bonus, total: each * n * (1 + D.TALENT.bonus), until: S.week + 52 * (1 + n * D.TALENT.years), why };
}
export function signDeal(S, pid, n, raise = 1) {
  const p = S.people[pid]; if (!p || p.role === 'writer' || !D.TALENT.films[n]) return fail('Pick an actor or director and a number of films.');
  const t = dealTerms(S, p, n, raise); if (t.why) return fail(t.why); if (S.player.cash < t.bonus) return fail('Not enough cash for the signing bonus.');
  pay(S, -t.bonus, 'Talent deals'); (S.deals ||= []).push({ person: pid, left: n, total: n, fee: t.fee, until: t.until });
  news(S, `${p.name} signs a ${n}-film deal with ${S.player.name}.`, 'you'); return OK;
}
/** How many of a franchise's familiar faces are in a package, and the share of brand pull that keeps. */
export function returning(S, fid, ids) {
  const fr = S.franchises[fid], back = fr ? ids.filter((x) => fr.people.includes(x)).length : 0;
  return { back, pull: 0.7 + 0.1 * Math.min(3, back) };
}

/* ---------- player actions: production ---------- */
export const slots = (S) => [2, 3, 4, 6][S.player.fac.stages] + S.rivals.filter((r) => r.owned === 'folded').length;
export const inProduction = (S) => S.projects.filter((p) => p.stage !== 'ready' && p.stage !== 'scheduled');
/** What a package would cost and how good it looks. Used by the wizard and by greenlight(). */
export function packageOf(S, { script, dir, cast, loc, budget }, studio = 0) {
  const L = D.LOCATIONS.find((l) => l.id === loc) || D.LOCATIONS[0], d = S.people[dir], seats = cast.map((c, i) => ({ p: S.people[c], ...D.ROLES[cast.length === 3 && i === 2 ? 2 : i] })), a = seats.filter((x) => x.p), g = script.genre;
  const w = [...D.SCALES[script.scale].weeks];
  if (d?.trait === 'perfection') w[1] += 3; if (d?.trait === 'workhorse') w[1] -= 2;
  const price = (p) => fee(S, p, { studio, franchise: script.franchise, universe: script.universe }), fees = [d ? price(d) : 0, ...seats.map((x) => (x.p ? price(x.p) * x.pay : 0))], people = sum(fees);
  const place = L.cost * [0, 0.5, 1, 2.2][script.scale] * w[1];
  const credit = (L.credit || 0) * budget;
  const ratio = budget * (d?.trait === 'thrifty' ? 1.1 : 1) / idealBudget(script);
  const pv = clamp(100 * (1 - Math.exp(-1.15 * ratio)) + (studio === 0 ? S.player.fac.vfx * 4 : 5));
  const locQ = clamp(L.look + (L.good.includes(g) ? 10 : L.bad.includes(g) ? -28 : 0));
  const castQ = a.length ? sum(a.map((x) => (effSkill(x.p, g) - (studio === 0 && x.p.sulk > S.week ? D.LIFE.sulk : 0)) * x.weight)) / sum(a.map((x) => x.weight)) : 0;
  const fames = a.map((x) => (x.p.fame + (x.p.trait === 'bankable' ? 10 : 0)) * (x.pay < 1 ? 0.85 : 1)).sort((x, y) => y - x); // a star in a small part sells a little less
  const star = clamp((fames[0] || 0) * 0.65 + (fames[1] || 0) * 0.35);
  const parts = { script: script.q, dir: d ? effSkill(d, g) : 0, cast: castQ, pv, loc: locQ };
  const feud = W.feudIn(S, [dir, ...cast]);
  const q = parts.script * 0.34 + parts.dir * 0.22 + parts.cast * 0.18 + pv * 0.16 + locQ * 0.10 - (feud ? D.LIFE.feudCost : 0);
  return { weeks: w, fees, people, place, credit, total: budget + people + place - credit, parts, q, star, L, feud };
}
export const typicalMarketing = (scale) => [0, 5, 18, 55][scale] + D.ROLLOUT[scale === 3 ? 'mega' : 'wide'].fee;
/** Bills already on the way for films in production: finishing them, then releasing them. */
export function commitments(S) {
  const production = sum(S.projects.map((p) => Math.max(0, p.total - p.spent)));
  return { production, release: sum(S.projects.filter((p) => p.stage !== 'scheduled').map((p) => typicalMarketing(p.scale))) };
}
export const freeCash = (S) => S.player.cash - commitments(S).production;
/** Everything a new film needs before it earns a cent, and what that leaves in the bank. */
export function filmPlan(S, k, scale) {
  const c = commitments(S), marketing = typicalMarketing(scale), wait = sum(k.weeks) + 4, lot = overhead(S) * wait;
  const need = k.total + marketing + lot, committed = c.production + c.release;
  return { make: k.total, marketing, lot, wait, need, committed, left: S.player.cash - committed - need };
}
/** Weeks until cash runs out if no film earned anything. null means more than a year. */
export function runway(S) {
  let cash = S.player.cash; const jobs = S.projects.map((p) => ({ left: Math.max(0, p.total - p.spent), weekly: p.weekly }));
  for (let w = 1; w <= 52; w++) { cash -= overhead(S) - sum(owned(S).map((r) => r.catalog)) - (S.service ? W.serviceNumbers(S).income : 0); for (const j of jobs) { const v = Math.min(j.left, j.weekly || 0); j.left -= v; cash -= v; } if (cash < 0) return w; }
  return null;
}
/** Fill the four parts from a list of performers, best first: [lead actor, lead actress, supporting actor, supporting actress]. */
export function fillCast(list) { const by = (l) => list.filter((p) => p.look === l), m = by('m'), f = by('f'); return [m[0], f[0], m[1], f[1]].map((p) => p?.id ?? null); }
/** The name of each part in a film, including older films with three. */
export const partsOf = (x) => (x.cast.length === 4 ? D.ROLES.map((r) => r.name) : D.OLD_ROLES);
export function greenlight(S, o) {
  const script = S.scripts.find((x) => x.id === o.script); if (!script) return fail('Pick a script.');
  if (inProduction(S).length >= slots(S)) return fail('All your soundstages are busy. Build more or wait for one to wrap.');
  const all = [o.dir, ...o.cast];
  if (o.cast.length !== 4 || all.some((x) => !S.people[x]) || new Set(all).size !== 5) return fail('You need a director and all four parts cast.');
  if (o.cast.some((x, i) => S.people[x].role !== 'actor' || S.people[x].look !== D.ROLES[i].look)) return fail('Someone is in the wrong part.');
  if (all.some((x) => !isFree(S, S.people[x]))) return fail('Someone on that list is no longer available.');
  const k = packageOf(S, { ...o, script }), up = k.total * 0.15;
  if (S.player.cash < up) return fail(`You need $${up.toFixed(1)}M up front.`);
  for (const x of all) { const d = dealOf(S, x); if (d && --d.left <= 0) S.deals.splice(S.deals.indexOf(d), 1); } // one film of the deal is used
  const total = sum(k.weeks), done = S.week + k.weeks[0] + k.weeks[1];
  all.forEach((x) => { S.people[x].busy = done; });
  S.scripts.splice(S.scripts.indexOf(script), 1);
  pay(S, -up, 'Production');
  const p = { id: id(S), script, title: (o.title || script.title).trim().slice(0, 48) || script.title, genre: script.genre, scale: script.scale, dir: o.dir, cast: [...o.cast], loc: k.L.id, budget: o.budget, total: k.total, spent: up, weekly: k.total * 0.85 / total, weeks: k.weeks, stage: 'pre', left: k.weeks[0], mod: 0, hype: 0, starMod: 0, parts: k.parts, star: k.star, base: k.q, luck: gauss(S) * 6.5, vision: W.vision(S, script.genre), art: int(S, 1, 1e9), events: 0 };
  S.projects.push(p); news(S, `${S.player.name} greenlights “${p.title}”.`, 'you');
  return { ok: true, project: p };
}
const prj = (S, pid) => S.projects.find((p) => p.id === pid);
export const projectQuality = (p) => clamp(p.base + p.mod + p.luck);
export const screeningCost = (S, p, kind) => D.SCREENINGS[kind].cost * p.scale * (S.player.fac.screening ? 0.5 : 1);
/** Show a finished film to an audience: a score, what they loved, and complaints you can pay to fix. */
export function testScreen(S, pid, kind = 'small') {
  const p = prj(S, pid), K = D.SCREENINGS[kind]; if (!K) return fail('Pick a kind of screening.');
  if (!p || p.stage !== 'ready') return fail('Only a finished film can be screened.');
  const c = screeningCost(S, p, kind); if (S.player.cash < c) return fail('Not enough cash.');
  pay(S, -c, 'Production'); p.total += c; p.spent += c; W.settle(S, p);
  p.test = Math.round(clamp(projectQuality(p) + gauss(S) * K.off * [1, 1, 0.7, 0.5][S.player.fac.screening]));
  const end = D.CHOICES.ending.opts[p.choice.ending], clash = W.fitOf(p.genre, D.CHOICES.tone.opts[p.choice.tone]) < 0, view = { ...p.parts, ending: 62 + (end.fun || 0) * 5 - (clash ? 6 : 0) }, order = Object.keys(view).sort((a, b) => view[a] - view[b]);
  p.notes = { kind, love: order.at(-1), hate: p.reshot ? [] : order.filter((k) => view[k] < 80).slice(0, K.notes) }; return OK;
}
/** What fixing a complaint costs, and how much it should help (quality points). */
export function noteFix(S, p, k) {
  const N = D.NOTES[k], e = p.choice?.ending;
  return { cost: p.budget * N.share, weeks: N.weeks, gain: k === 'ending' ? 1 : clamp((86 - p.parts[k]) * 0.07, 0.6, 3.5) * (1 + S.player.fac.screening * 0.1), swap: k === 'ending' ? (e === 'happy' ? 'open' : 'happy') : null };
}
export function fixNotes(S, pid, keys) {
  const p = prj(S, pid), l = [...new Set(keys)]; if (!p || p.stage !== 'ready' || !p.notes) return fail('Screen the film first.');
  if (p.reshot) return fail('This film has already had its reshoots.'); if (!l.length || l.some((k) => !p.notes.hate.includes(k))) return fail('Pick something to fix.');
  const f = l.map((k) => noteFix(S, p, k)), c = sum(f.map((x) => x.cost)); if (S.player.cash < c) return fail('Not enough cash.');
  pay(S, -c, 'Production'); p.total += c; p.spent += c; f.forEach((x) => { p.mod += x.gain; if (x.swap) p.choice.ending = x.swap; });
  p.reshot = true; p.test = null; p.notes = null; p.stage = 'post'; p.left = Math.max(...f.map((x) => x.weeks)); p.weekly = 0; return OK;
}
export const reshootCost = (p) => p.budget * 0.12;
export function reshoot(S, pid) {
  const p = prj(S, pid), c = p && reshootCost(p);
  if (!p || p.reshot || p.stage !== 'ready') return fail('Reshoots are only possible once, on a finished film.');
  if (S.player.cash < c) return fail('Not enough cash.');
  pay(S, -c, 'Production'); p.total += c; p.spent += c; p.reshot = true; p.test = null; p.notes = null;
  p.mod += Math.max(1, (78 - projectQuality(p)) * 0.22 + S.player.fac.screening); p.stage = 'post'; p.left = 4; p.weekly = 0; return OK;
}
export function shelve(S, pid) {
  const p = prj(S, pid); if (!p || p.stage === 'scheduled') return fail('Can’t cancel that.');
  S.projects.splice(S.projects.indexOf(p), 1); [p.dir, ...p.cast].forEach((x) => { if (S.people[x]) S.people[x].busy = Math.min(S.people[x].busy, S.week); });
  if (p.stage === 'ready') pay(S, p.total * 0.35, 'Library sales');
  news(S, p.stage === 'ready' ? `“${p.title}” is sold straight to streaming.` : `“${p.title}” is cancelled.`, 'bad'); return OK;
}
export function resolveEvent(S, q, choice) {
  const e = D.EVENTS.find((x) => x.id === q.event), p = prj(S, q.project), c = e[choice]; if (!p) return '';
  let out = '';
  if (c.cost) { const v = p.budget * c.cost; pay(S, -v, 'Production'); p.total += v; p.spent += v; }
  if (c.weeks) { p.left += c.weeks; out = `The schedule slips ${c.weeks} week${c.weeks > 1 ? 's' : ''}.`; }
  if (c.gamble) { const w = rnd(S) < 0.55; p.mod += w ? c.gamble : -c.gamble * 0.8; out = w ? 'It pays off beautifully.' : 'It was a mistake.'; }
  p.mod += c.q || 0; p.hype += c.hype || 0; p.starMod += c.star || 0;
  return out;
}

/* ---------- release ---------- */
export const angleBonus = (p, angle) => { const v = { star: p.star, spectacle: p.parts.pv * (p.scale === 1 ? 0.75 : 1), story: p.parts.script }[angle]; return v == null ? 1 : v >= 72 ? 1.25 : v >= 55 ? 1.05 : 0.85; };
export function schedule(S, pid, { week, marketing, angle = 'story', rollout = 'wide', where = 'theaters' }) {
  const p = prj(S, pid); if (!p || !['ready', 'scheduled'].includes(p.stage)) return fail('That film isn’t finished.');
  if (week < S.week + 2) return fail('You need at least two weeks to get prints out.');
  const cost = marketing + D.ROLLOUT[rollout].fee, back = p.plan ? p.plan.cost : 0;
  if (S.player.cash + back < cost) return fail('Not enough cash for that campaign.');
  const streamFee = where === 'both' && !S.service ? W.streamOffer(S, p) * D.STREAM.sameDayFee : 0;
  if (back) pay(S, back, 'Marketing');
  pay(S, -cost, 'Marketing'); p.plan = { week, marketing, angle, rollout, where, streamFee, cost }; p.stage = 'scheduled';
  news(S, `“${p.title}” is set for ${dateOf(week)}.`, 'you'); scareOff(S, p); return OK;
}
export const peopleNames = (S, f) => ({ dir: S.people[f.dir].name, cast: f.cast.map((c) => S.people[c].name), writer: S.people[f.writer]?.name || 'Staff' });

/** Turn a finished project into a film record, without its release plan. */
export function filmFrom(S, p) {
  W.settle(S, p);
  return {
    id: p.id, studio: 0, title: p.title, genre: p.genre, scale: p.scale, dir: p.dir, cast: p.cast, writer: p.script.writer, loc: p.loc, logline: p.script.logline, art: p.art, custom: p.custom, artN: p.artN, choice: p.choice, universe: p.script.universe,
    q: projectQuality(p), parts: p.parts, star: clamp(p.star + p.starMod), original: p.script.original, budget: p.total, hype: p.hype, week: S.week, franchise: p.script.franchise, type: p.script.type,
  };
}
function releaseProject(S, p) {
  const f = { ...filmFrom(S, p), mkt: p.plan.cost, spend: p.plan.marketing, angle: p.plan.angle, rollout: p.plan.rollout, where: p.plan.where || 'theaters' };
  const guess = forecast(S, p, p.plan); f.track = [guess.low, guess.high];
  S.projects.splice(S.projects.indexOf(p), 1);
  openFilm(S, f);
  if (f.where === 'both') { f.own = !!S.service; f.on = S.service?.name || W.buyerName(S); if (!S.service) { f.fee = Math.round(p.plan.streamFee * 10) / 10; f.net += f.fee; pay(S, f.fee, 'Streaming sales'); } }
  if (f.universe) { const u = S.universes.find((x) => x.id === f.universe); u.films.push(f.id); u.last = S.week; }
  S.queue.push({ type: 'opening', film: f.id });
}
export function competition(S, week, genre, scale, skip) {
  // Pressure from other films opening within two weeks, or strongly holding.
  let c = 0;
  const add = (o, gap) => { c += o.scale * (o.genre === genre ? 2 : 1) * (gap === 0 ? 0.07 : gap === 1 ? 0.035 : 0.015); };
  for (const o of S.upcoming || []) { const gap = Math.abs(o.week - week); if (o.id !== skip && gap <= 2) add(o, gap); }
  for (const o of S.projects) if (o.stage === 'scheduled' && o.id !== skip) { const gap = Math.abs(o.plan.week - week); if (gap <= 2) add(o, gap); }
  for (const o of S.films) if (o.status === 'open' && o.id !== skip && week - o.week <= 2 && week >= o.week) add(o, week - o.week);
  return Math.min(0.55, c);
}
const awareness = (spend, scale) => 1 - Math.exp(-1.1 * spend / [0, 5, 18, 55][scale]);
/** Opening-weekend demand in $M before the screen cap. The one formula behind both forecasts and results. */
function openingPower(S, f, { pull, critics, aware, comp }) {
  return DEMAND * D.GENRES[f.genre].size * D.SCALES[f.scale].pull * (0.18 + aware * 1.25) * (0.62 + f.star / 100 * 0.85) * (0.68 + f.parts.pv / 100 * 0.45) * (1 + pull / 100 * 1.35) * (1 + (f.hype || 0) / 100) * (0.72 + critics / 100 * 0.55) * season(f.week, f.genre) * S.trends[f.genre] * (1 - comp) * W.demand(S, f);
}
const DEMAND = 18.3;
/** Franchise pull for a film, including whether the familiar faces came back. */
function franchisePull(S, f) {
  if (f.universe) return W.crossoverPull(S, f.universe, [f.dir, ...f.cast]);
  const shared = f.franchise && W.universeOf(S, f.franchise);
  const fr = f.franchise && S.franchises[f.franchise]; if (!fr) return 0;
  return (f.type === 'reboot' ? fr.strength : franchiseFuel(fr)) * ({ prequel: 0.85, spinoff: 0.6, reboot: 0.7 }[f.type] || 1) * (f.type === 'reboot' || f.type === 'spinoff' ? 1 : returning(S, fr.id, [f.dir, ...f.cast]).pull) + (shared ? shared.heat * 0.15 : 0);
}
/** Tracking for the release planner. Quality is unknown unless you ran a test screening. */
export function forecast(S, p, { week, marketing, angle, rollout, where }) {
  const f = { genre: p.genre, scale: p.scale, star: clamp(p.star + p.starMod), parts: p.parts, hype: p.hype, week, dir: p.dir, cast: p.cast, franchise: p.script.franchise, type: p.script.type, universe: p.script.universe, choice: p.choice, where };
  const comp = competition(S, week, p.genre, p.scale, p.id), ro = D.ROLLOUT[rollout];
  const aware = awareness(marketing * (1 + S.player.fac.marketing * 0.12) * angleBonus(p, angle), p.scale);
  let v = openingPower(S, f, { pull: franchisePull(S, f), critics: p.test ?? 60, aware, comp }); v = v * ro.cap / (v + ro.cap);
  const k = angle === 'viral' ? 0.45 : p.test == null ? 0.32 : 0.22;
  return { low: v * (1 - k), high: v * (1 + k), aware, comp, season: season(week, p.genre) };
}
export function openFilm(S, f, quiet) {
  const g = D.GENRES[f.genre], ro = D.ROLLOUT[f.rollout], ppl = [f.dir, ...f.cast].map((x) => S.people[x]), has = (t) => ppl.some((p) => p?.trait === t);
  f.names = peopleNames(S, f);
  const fr = f.franchise && S.franchises[f.franchise];
    if (fr && f.type === 'reboot') fr.fatigue = 0;
  const pull = franchisePull(S, f);
  const t = W.taste(S, f);
  f.critics = Math.round(clamp(t.crit + f.q + g.crit + (f.original - 55) * 0.12 + (has('darling') ? 4 : 0) - (fr ? fr.fatigue * 0.06 : 0) + gauss(S) * 4, 3, 99));
  f.audience = Math.round(clamp(t.fun + f.q * 0.82 + f.parts.pv * 0.12 + 5 + g.fun + (has('crowd') ? 5 : 0) + (pull > 40 ? 3 : 0) + gauss(S) * 4, 5, 99));
  const work = (f.studio === 0 ? 1 + S.player.fac.marketing * 0.12 : 1.1) * (f.angle === 'viral' ? range(S, 0.55, 1.8) : angleBonus(f, f.angle));
  f.aware = awareness(f.spend * work, f.scale);
  let open = openingPower(S, f, { pull, critics: f.critics, aware: f.aware, comp: quiet ? 0.1 : competition(S, f.week, f.genre, f.scale, f.id) }) * Math.exp(gauss(S) * (f.scale === 1 ? 0.28 : 0.42));
  open = open * ro.cap / (open + ro.cap); // screens run out
  Object.assign(f, { status: 'open', next: open, theaters: ro.theaters, weeks: [], dom: 0, intl: 0, gross: 0, net: 0, noms: 0, wins: 0, home: 0 });
  f.hold = clamp(0.3 + 0.5 * (f.audience / 100) ** 1.15 + (f.rollout === 'limited' ? 0.09 : 0), 0.3, 0.86);
  if (fr) { fr.films.push(f.id); fr.last = f.week; for (const x of [f.dir, ...f.cast]) if (!fr.people.includes(x)) fr.people.push(x); }
  if (f.studio === 0) { f.reviews = writeReviews(S, f); const c = W.choiceQuote(S, f); if (c) f.reviews[1].text = c; }
  ownerOf(S, f.studio).released++;
  S.films.push(f);
  return f;
}
export const studioOf = (S, i) => (i === 0 ? S.player : S.rivals[i - 1]);
/** Who a studio's results count for: a rival you bought counts for you. */
export const owns = (S, i) => i === 0 || !!S.rivals[i - 1].owned;
/** How a film's first week splits into Friday, Saturday, Sunday and the weekdays. Good word of mouth holds up on Sunday. */
export function openingDays(f) {
  const kids = f.genre === 'animation' || f.genre === 'musical', love = (f.audience - 55) / 100, d = [(kids ? 0.2 : f.genre === 'horror' ? 0.3 : 0.26) - love * 0.1, kids ? 0.31 : 0.27, 0.19 + love * 0.08]; d.push(1 - sum(d));
  return d.map((x) => x * (f.weeks.at(-1) || 0));
}
const ownerOf = (S, i) => (owns(S, i) ? S.player : S.rivals[i - 1]);
export const studioName = (S, i) => studioOf(S, i).name;
export function writeReviews(S, f) {
  const outs = [...D.OUTLETS].sort(() => rnd(S) - 0.5).slice(0, 4), L = D.LOCATIONS.find((l) => l.id === f.loc);
  const keys = Object.entries(f.parts).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
  const used = new Set();
  return outs.map((o, i) => {
    const s = clamp(Math.round(f.critics + gauss(S) * 9), 2, 100), band = s >= 82 ? 'high' : s >= 64 ? 'good' : s >= 45 ? 'mid' : 'low';
    const order = band === 'high' || band === 'good' ? keys : [...keys].reverse();
    let k = [...order, 'any'][i === 3 ? 5 : i]; if (k === 'loc' && L.id === 'backlot') k = 'any'; if (used.has(k + band)) k = 'any'; used.add(k + band);
    return { by: o, score: s, text: D.QUOTES[band][k].replace('{dir}', f.names.dir).replace('{lead}', f.names.cast[0]).replace('{second}', f.names.cast[1]).replace('{loc}', L.name) };
  });
}
/** One week in theaters. The film stays until the studio's share no longer covers its running costs. */
function playWeek(S, f, quiet) {
  const g = D.GENRES[f.genre], noise = Math.exp(gauss(S) * 0.06), dom = f.next * noise;
  const n = f.weeks.length, intl = dom * g.intl * (f.scale === 1 ? 0.7 : 1) * (n ? 1 : 0.9);
  const rent = dom * 0.52 + intl * 0.4, run = f.theaters * 0.00022 + 0.05;
  if (n > 0 && rent < run) return closeFilm(S, f, quiet);
  f.weeks.push(+dom.toFixed(3)); f.dom += dom; f.intl += intl; f.gross += dom + intl; f.net += rent - run;
  const st = ownerOf(S, f.studio), y = yearOf(S.week); st.gross += dom + intl; if (!quiet) st.year[y] = (st.year[y] || 0) + dom + intl;
  if (f.studio > 0 && st === S.player) { const l = (S.player.labelYear ||= {}); l[y] = (l[y] || 0) + dom + intl; S.rivals[f.studio - 1].earned.gross += dom + intl; }
  if (f.studio === 0) { pay(S, rent - run, 'Box office'); }
  const pressure = quiet ? 0.05 : Math.min(0.14, competition(S, S.week + 1, f.genre, f.scale, f.id) * 0.3);
  const buzz = n < 4 && f.critics > 80 && f.rollout === 'limited' ? 1.28 : 1; // platform release catching fire
  f.next = dom * f.hold * (1 - pressure) * buzz;
  f.theaters = Math.round(Math.max(f.theaters * 0.72, Math.min(f.theaters * (buzz > 1 ? 1.4 : 1), f.next / 0.0025, 4500)));
  if (n > 40) closeFilm(S, f, quiet);
}
function closeFilm(S, f, quiet) {
  f.status = 'closed'; f.next = 0;
  f.home = f.gross * (0.1 + f.audience / 100 * 0.12) + D.SCALES[f.scale].budget * 0.07; f.homeLeft = f.home;
  const fr = f.franchise && S.franchises[f.franchise];
  if (fr) { const b = brand(f); fr.strength = f.type === 'reboot' ? b : clamp(fr.strength * 0.45 + b * 0.62); fr.fatigue = clamp(fr.fatigue + (f.type === 'spinoff' ? 9 : 24)); if (f.type !== 'spinoff') fr.people = [...new Set([...fr.people, f.dir, ...f.cast])].filter((x) => !S.people[x]?.gone); }
  if (f.where === 'both') f.home *= 0.3; f.home *= quiet ? 1 : W.homeMood(S); f.homeLeft = f.home;
  const hit = f.gross / Math.max(1, f.budget), before = Object.fromEntries([f.dir, ...f.cast].map((x) => [x, S.people[x]?.fame]));
  for (const x of [f.dir, ...f.cast]) {
    const p = S.people[x]; if (!p) continue; p.films++;
    if (quiet) continue;
    p.fame = clamp(p.fame + clamp((hit - 2.2) * 1.6, -4, 7) + (f.gross > 200 ? 3 : 0) * (1 - p.fame / 100), 1, 99); p.skill = clamp(p.skill + (f.q > 65 ? 1 : 0), 1, 97);
  }
  if (f.studio > 0 && !quiet) settleLabel(S, f);
  if (f.studio === 0) {
    const profit = f.net + f.home - f.budget - f.mkt; f.profit = profit;
    S.player.prestige = clamp(S.player.prestige + clamp((f.critics - 55) * 0.09, -3, 4) + clamp(profit / 25, -3, 4));
    S.queue.push({ type: 'closed', film: f.id }); W.afterRun(S, f, before);
    news(S, `“${f.title}” ends its run with $${f.gross.toFixed(1)}M worldwide.`, profit > 0 ? 'good' : 'bad');
  }
}

/* ---------- buying rivals ---------- */
/** Box office a year, averaged over up to three finished years. */
export function annualGross(S, r) { const y = yearOf(S.week), ys = [1, 2, 3].map((d) => y - d).filter((q) => q >= D.GAME.startYear); return ys.length ? sum(ys.map((q) => r.year[q] || 0)) / ys.length : r.past / 20; }
export const owned = (S) => S.rivals.filter((r) => r.owned);
const brandsOf = (S, r) => Object.values(S.franchises).filter((f) => f.studio === r.i);
export const catalog = (r) => (r.past + r.gross) * 0.00012; // weekly income from the back catalogue
export function price(S, r) {
  const worth = 40 + annualGross(S, r) * 0.75 + catalog(r) * 52 * 3 + sum(brandsOf(S, r).map((f) => f.strength * 0.5));
  return Math.round(worth * (1 + owned(S).length * 0.25) / 5) * 5;
}
/** Everything the offer screen needs, including the reason a deal is off the table. */
export function offer(S, r) {
  const cost = price(S, r), own = owned(S), last = Math.max(-1e9, ...own.map((x) => x.since));
  const why = r.owned ? 'You already own it.' : Q.onlySmall(S) ? 'Your backers won’t pay for a buyout in this scenario.' : own.length >= D.DEALS.max ? `Regulators won’t let you own more than ${D.DEALS.max} rivals.` : S.week < D.DEALS.earliest ? 'Nobody sells to a studio less than two years old.' : S.player.prestige < D.DEALS.prestige ? `The owners want a respected buyer. You need ${D.DEALS.prestige} prestige.` : S.week - last < D.DEALS.gap ? `Regulators are still reviewing your last deal. Try again in ${D.DEALS.gap - (S.week - last)} weeks.` : '';
  return { cost, why, catalog: catalog(r) * 52, brands: brandsOf(S, r), annual: annualGross(S, r), resale: cost * D.DEALS.resale };
}
export function buyStudio(S, i, plan) { // plan: 'label' keeps it releasing films, 'folded' absorbs it
  const r = S.rivals[i - 1]; if (!r || !['label', 'folded'].includes(plan)) return fail('Pick a studio and a plan.');
  const o = offer(S, r); if (o.why) return fail(o.why); if (S.player.cash < o.cost) return fail('Not enough cash.');
  pay(S, -o.cost, 'Studio buyouts'); r.owned = 'label'; r.since = S.week; r.paid = o.cost; r.earned = { gross: 0, profit: 0 }; r.catalog = catalog(r);
  for (const f of o.brands) f.studio = 0;
  S.player.prestige = clamp(S.player.prestige + 5);
  news(S, `${S.player.name} buys ${r.name} for $${o.cost >= 1000 ? (o.cost / 1000).toFixed(2) + 'B' : o.cost + 'M'}.`, 'good');
  return plan === 'folded' ? foldStudio(S, i) : OK;
}
export function foldStudio(S, i) { // one way: the label closes, you keep its stage, catalogue and franchises
  const r = S.rivals[i - 1]; if (r?.owned !== 'label') return fail('You don’t run that label.');
  r.owned = 'folded'; pay(S, r.paid * D.DEALS.resale, 'Studio buyouts'); news(S, `${r.name} closes its doors and joins ${S.player.name}.`, 'you'); return OK;
}
function settleLabel(S, f) { // the label pays its own bills, then sends you the profit or the loss
  const r = S.rivals[f.studio - 1]; if (!r.owned) return;
  f.profit = f.net + f.home - f.budget - f.spend; r.earned.profit += f.profit; pay(S, f.profit, 'Label profits');
  if (Math.abs(f.profit) > 40) news(S, `${r.name}’s “${f.title}” ${f.profit > 0 ? 'earns' : 'loses'} you $${Math.abs(f.profit).toFixed(0)}M.`, f.profit > 0 ? 'good' : 'bad');
}

/* ---------- rivals ---------- */
const fightLevel = (S) => (S.player.released ? D.FIGHT.level[S.difficulty] ?? 1 : 0); // nobody bothers a studio before its first film
const foe = (S, kind, ok = () => true) => { const l = S.rivals.filter((r) => !r.owned && D.RIVALS[r.i - 1].style[kind] && ok(r)); return l.length ? weighted(S, l, (r) => D.RIVALS[r.i - 1].style[kind] * (1 + (r.heat || 0) / 3)) : null; };
const anger = (r, x) => { r.heat = clamp((r.heat || 0) + x, 0, 6); };
/** Once a week: rivals bid for scripts, court your people and crowd your dates. */
function fightBack(S) {
  for (const r of S.rivals) if (r.heat) r.heat = Math.max(0, r.heat - 0.02);
  // a bidding war ends: the rival takes the script and films it
  for (const s of S.market.filter((x) => x.bid && x.bid.until <= S.week)) {
    S.market.splice(S.market.indexOf(s), 1); const r = S.rivals[s.bid.by - 1]; if (r.owned) continue;
    news(S, `${r.name} buys the script “${s.title}”.`, 'bad'); announce(S, r, int(S, 18, 28), s);
  }
  const lv = fightLevel(S), F = D.FIGHT, last = (S.fight ||= { poach: 0, bid: 0 }); if (!lv) return;
  if (S.week - last.bid >= F.bidGap && rnd(S) < F.bid * lv) {
    const l = S.market.filter((s) => !s.bid && s.until - S.week > F.bidWeeks && coverage(S, s)[0] >= 58), s = l.length && weighted(S, l, (x) => coverage(S, x)[0] - 50), r = s && foe(S, 'bid', (x) => D.RIVALS[x.i - 1].scales[s.scale - 1] > 0);
    if (r) { last.bid = S.week; s.price = Math.round(s.price * F.bidPrice * 20) / 20; s.bid = { by: r.i, until: S.week + F.bidWeeks }; news(S, `${r.name} is bidding for “${s.title}”. The price goes up, and it sells in ${F.bidWeeks} weeks.`, 'bad'); }
  }
  if (S.week - last.poach >= F.poachGap && rnd(S) < F.poach * lv) {
    const brands = new Set(Object.values(S.franchises).filter((f) => f.studio === 0).flatMap((f) => f.people)), seen = new Set([...brands, ...S.films.filter((f) => f.studio === 0 && S.week - f.week < 208).flatMap((f) => [f.dir, ...f.cast])]);
    const l = [...seen].map((x) => S.people[x]).filter((p) => p && !p.gone && p.fame >= 20 && p.busy <= S.week && !dealOf(S, p.id) && !lockOf(S, p)), p = l.length && weighted(S, l, (x) => (brands.has(x.id) ? 3 : 1) * (10 + x.fame)), r = p && foe(S, 'poach');
    if (r) { last.poach = S.week; S.queue.push({ type: 'poach', person: p.id, rival: r.i }); }
  }
  for (const p of S.projects) {
    const gap = p.stage === 'scheduled' ? p.plan.week - S.week : 0; if (p.war || gap < 4 || gap > 18) continue;
    p.war = 1; if (S.week - (last.date || 0) < F.dateGap || rnd(S) >= F.date * lv) continue;
    const can = (S.upcoming || []).filter((f) => f.scale >= p.scale && f.week - S.week >= 3 && f.week !== p.plan.week && Math.abs(f.week - p.plan.week) <= 10), r = foe(S, 'date', (x) => can.some((f) => f.studio === x.i)); if (!r) continue;
    const f = pick(S, can.filter((x) => x.studio === r.i)), before = forecast(S, p, p.plan), from = f.week; f.week = p.plan.week; last.date = S.week;
    news(S, `${r.name} moves “${f.title}” onto the opening week of “${p.title}”.`, 'bad'); S.queue.push({ type: 'date', project: p.id, film: f.id, rival: r.i, from, before: [before.low, before.high] });
  }
}
/** Answer a rival's offer to one of your people: match it with a deal of n films, or let them go. */
export function answerPoach(S, q, n) {
  const p = S.people[q.person], r = S.rivals[q.rival - 1];
  if (n) { const a = signDeal(S, q.person, n, D.FIGHT.counter); if (a.ok) anger(r, 1); return a; }
  p.lock = { by: r.i, until: S.week + D.FIGHT.poachWeeks }; news(S, `${p.name} signs with ${r.name}.`, 'bad'); return OK;
}
/** A big enough film clears its own weekend. */
function scareOff(S, p) {
  const fr = S.franchises[p.script.franchise], power = p.scale * 12 + p.star * 0.4 + (fr ? franchiseFuel(fr) * 0.4 : 0); if (power < 72) return;
  for (const f of (S.upcoming || []).filter((x) => x.scale <= p.scale && Math.abs(x.week - p.plan.week) <= 1 && x.week - S.week >= 4 && !owns(S, x.studio))) if (rnd(S) < 0.5) { f.week += 3; news(S, `${studioName(S, f.studio)} moves “${f.title}” out of the way of “${p.title}”.`, 'good'); }
}

function rivalFilm(S, r, week, bought) { // bought: a script it won in a bidding war
  const R = D.RIVALS[r.i - 1];
  const own = Object.values(S.franchises).filter((f) => f.studio === r.i && f.strength > 42 && f.fatigue < 55 && week - f.last > 80 && !(S.upcoming || []).some((u) => u.franchise === f.id) && !S.scripts.some((s) => s.franchise === f.id) && !S.projects.some((p) => p.script.franchise === f.id));
  const fr = !bought && own.length && rnd(S) < 0.4 ? pick(S, own) : null;
  let src = fr && S.films.find((f) => f.id === fr.films[0]);
  if (!fr && !bought && week > 0) { const hits = S.films.filter((f) => f.studio === r.i && !f.franchise && f.status === 'closed' && f.gross > 400 && f.audience > 64 && week - f.week > 80 && f.week > -400); if (hits.length && rnd(S) < 0.22) src = pick(S, hits); }
  const scale = bought ? bought.scale : src ? src.scale : weighted(S, [1, 2, 3], (x) => R.scales[x - 1]);
  const genre = bought ? bought.genre : src ? src.genre : rnd(S) < 0.62 ? pick(S, R.taste) : pick(S, Object.keys(D.GENRES));
  const w = (bought && S.people[bought.writer]) || pick(S, byRole(S, 'writer'));
  const F = src && ensureFranchise(S, src);
  const script = bought || newScript(S, { genre, scale, q: (R.craft + 9) * 0.55 + w.skill * 0.42 + gauss(S) * 11, writer: w, title: src ? sequelTitle(S, src, 'sequel') : undefined, original: src ? int(S, 10, 45) : undefined });
  S.titles[script.title] = 1;
  const want = [0, 20, 42, 66][scale];
  const cast = (role, n, look) => { const pool = byRole(S, role).filter((p) => (!look || p.look === look) && (isFree(S, p, r.i) || week < 0)), out = []; while (out.length < n && pool.length) { const p = weighted(S, pool, (p) => Math.exp(-(((p.fame - want) / 26) ** 2)) * (1 + p.skill / 60) + 0.01); pool.splice(pool.indexOf(p), 1); out.push(p.id); } return out; };
  const dir = cast('director', 1)[0], actors = fillCast([...cast('actor', 2, 'm'), ...cast('actor', 2, 'f')].map((x) => S.people[x]).sort((a, b) => b.fame - a.fame));
  if (!dir || actors.includes(null)) return null;
  const good = D.LOCATIONS.filter((l) => l.good.includes(genre)), loc = pick(S, good).id;
  const budget = Math.round(idealBudget(script) * range(S, 0.75, 1.45));
  const k = packageOf(S, { script, dir, cast: actors, loc, budget }, r.i);
  const lead = Math.max(0, week - S.week);
  if (week >= 0) [dir, ...actors].forEach((x) => { S.people[x].busy = S.week + Math.min(14, lead); });
  return { id: id(S), studio: r.i, title: script.title, genre, scale, dir, cast: actors, writer: w.id, loc, logline: script.logline, art: int(S, 1, 1e9), q: clamp(k.q + 3 + gauss(S) * 5), parts: k.parts, star: k.star, original: script.original, budget: k.total, mkt: 0, spend: [0, 7, 24, 66][scale] * range(S, 0.6, 1.3), angle: 'star', rollout: scale === 3 ? 'mega' : scale === 1 && rnd(S) < 0.35 ? 'limited' : 'wide', hype: 0, week, franchise: F?.id, type: F ? 'sequel' : undefined };
}
function announce(S, r, lead, bought) {
  let best = S.week + lead, bs = -1; // look for a decent slot nearby
  const f = rivalFilm(S, r, best, bought); if (!f) return;
  for (let d = 0; d < 9; d++) { const w = S.week + lead + d, s = season(w, f.genre) * (1 - competition(S, w, f.genre, f.scale)) * range(S, 0.85, 1.15); if (s > bs) { bs = s; best = w; } }
  f.week = best; (S.upcoming ||= []).push(f);
}

/* ---------- finance and studio ---------- */
export const creditLimit = (S) => Math.round(40 + S.player.prestige * 3 + Math.min(2000, S.player.gross * 0.1));
export function borrow(S, x) { if (S.player.loan + x > creditLimit(S)) return fail('The bank won’t lend that much yet.'); S.player.loan += x; pay(S, x, 'Loans'); return OK; }
export function repay(S, x) { x = Math.min(x, S.player.loan); if (S.player.cash < x) return fail('Not enough cash.'); S.player.loan -= x; pay(S, -x, 'Loans'); return OK; }
export function build(S, k) {
  const l = S.player.fac[k], c = D.FACILITIES[k].cost[l]; if (c == null) return fail('Fully upgraded.');
  if (S.player.cash < c) return fail('Not enough cash.');
  pay(S, -c, 'Facilities'); S.player.fac[k]++; news(S, `${S.player.name} upgrades its ${D.FACILITIES[k].name.toLowerCase()}.`, 'you'); return OK;
}
/** Last year's box office from films you made yourself, leaving out labels you own. */
const ownGross = (S) => (S.player.year[yearOf(S.week) - 1] || 0) - (S.player.labelYear?.[yearOf(S.week) - 1] || 0);
export const running = (S) => 0.09 + sum(Object.entries(S.player.fac).map(([k, l]) => l * D.FACILITIES[k].up)) + ownGross(S) * 0.0007 + Math.max(0, ownGross(S) - 500) * 0.0028; // big studios grow expensive habits // payroll grows with last year's box office
export const interest = (S) => S.player.loan * S.player.rate / 52;
export const overhead = (S) => running(S) + interest(S);

/* ---------- awards ---------- */
export const CATEGORIES = [
  { id: 'picture', name: 'Best Picture', s: (f) => f.critics },
  { id: 'director', name: 'Best Director', s: (f) => f.critics * 0.45 + f.parts.dir * 0.55, who: (f) => f.dir },
  { id: 'actor', name: 'Best Actor', part: 0 },
  { id: 'actress', name: 'Best Actress', part: 1 },
  { id: 'supactor', name: 'Best Supporting Actor', part: 2 },
  { id: 'supactress', name: 'Best Supporting Actress', part: 3 },
  { id: 'script', name: 'Best Screenplay', s: (f) => f.critics * 0.4 + f.parts.script * 0.6, who: (f) => f.writer },
  { id: 'effects', name: 'Best Visual Effects', s: (f) => f.parts.pv * 0.6 + f.scale * 14 + f.critics * 0.15, fx: true },
];
for (const c of CATEGORIES) if (c.part != null) { // who a film puts forward. Films from before the four parts go by their old billing.
  c.s = (f, S, who) => f.critics * 0.4 + (S.people[who]?.skill || 50) * 0.6;
  c.whos = (f, S) => (f.cast.length === 4 ? [f.cast[c.part]] : f.cast.filter((x, i) => (i < 2) === (c.part < 2) && S.people[x]?.look === D.ROLES[c.part].look));
}
/** A category by id, including two that were split up. */
export const categoryOf = (id) => CATEGORIES.find((c) => c.id === id) || { id, name: { lead: 'Best Lead Performance', support: 'Best Supporting Performance' }[id] || id };
function nominate(S) {
  const y = yearOf(S.week) - 1, pool = S.films.filter((f) => yearOf(f.week) === y && f.week >= 0);
  if (pool.length < 5) return;
  // voters like to spread the prizes around: every win last year costs the same studio a little
  const past = S.awards[0]?.year === y - 1 ? S.awards[0].cats.map((c) => S.films.find((f) => f.id === c.win.film).studio) : [];
  const fatigue = (s) => past.filter((x) => x === s || (owns(S, x) && owns(S, s))).length * 5;
  S.noms = { year: y, campaign: {}, cats: CATEGORIES.map((c) => {
    const all = pool.flatMap((f) => (c.whos ? c.whos(f, S) : [c.who?.(f)]).map((who) => ({ f, who }))).map(({ f, who }) => ({ film: f.id, who, score: c.s(f, S, who) + (c.fx ? 0 : D.GENRES[f.genre].award) + (wk(f.week) > 38 ? 3 : 0) - (f.where === 'stream' ? 2 : 0) - fatigue(f.studio) + gauss(S) * 6 })).sort((a, b) => b.score - a.score), seats = {};
    const list = all.filter((n) => { const s = S.films.find((x) => x.id === n.film).studio, k = owns(S, s) ? 0 : s; return (seats[k] = (seats[k] || 0) + 1) <= 2; }).slice(0, 5); // two nominees per owner in a category
    return { id: c.id, list };
  }).filter((c) => c.list.length) };
  for (const c of S.noms.cats) for (const n of c.list) { const f = S.films.find((x) => x.id === n.film); f.noms++; ownerOf(S, f.studio).noms++; if (n.who && S.people[n.who]) S.people[n.who].noms++; }
  S.queue.push({ type: 'noms' });
}
export function campaign(S, fid, amount) {
  if (!S.noms) return fail('There is no awards race right now.'); if (S.player.cash < amount) return fail('Not enough cash.');
  if ((S.noms.campaign[fid] || 0) + amount > 15) return fail('Voters are sick of your ads. $15M is the limit per film.');
  pay(S, -amount, 'Awards campaigns'); S.noms.campaign[fid] = (S.noms.campaign[fid] || 0) + amount; return OK;
}
function ceremony(S) {
  const N = S.noms; if (!N) return;
  const res = { year: N.year, cats: [] };
  for (const c of N.cats) {
    const boost = (n) => Math.sqrt(N.campaign[n.film] || 0) * 2.6 * (S.player.fac.screening === 3 ? 1.5 : 1);
    const odds = c.list.map((n) => Math.exp((n.score + boost(n)) / 10)), all = sum(odds), win = weighted(S, c.list, (n) => odds[c.list.indexOf(n)]);
    const f = S.films.find((x) => x.id === win.film), st = ownerOf(S, f.studio); f.wins++; st.wins++;
    if (c.id === 'picture') f.best = N.year;
    st.prestige = clamp(st.prestige + (c.id === 'picture' ? 12 : 4));
    if (win.who && S.people[win.who]) { const p = S.people[win.who]; p.wins++; p.fame = clamp(p.fame + 12); }
    if (f.status === 'open') f.next *= c.id === 'picture' ? 1.8 : 1.15;
    else if (f.studio === 0) f.homeLeft = (f.homeLeft || 0) + (c.id === 'picture' ? 8 : 1.5) * f.scale;
    res.cats.push({ id: c.id, win: { film: f.id, who: win.who }, list: c.list.map((n, i) => ({ film: n.film, who: n.who, odds: Math.round(odds[i] / all * 100) })) });
  }
  S.awards.unshift(res); S.noms = null; S.queue.push({ type: 'awards' });
  const bp = S.films.find((f) => f.id === res.cats[0].win.film); news(S, `“${bp.title}” (${studioName(S, bp.studio)}) wins Best Picture.`, bp.studio === 0 ? 'good' : '');
}

/* ---------- rankings ---------- */
export function standings(S, year) {
  return [S.player, ...S.rivals].map((s, i) => ({ i, s })).filter((x) => x.i === 0 || !x.s.owned).map(({ s, i }) => ({ i, name: s.name, gross: year ? s.year[year] || 0 : s.gross, wins: s.wins, noms: s.noms, films: s.released, past: s.past || 0 })).sort((a, b) => b.gross - a.gross);
}
export const topFilms = (S, filter = () => true, n = 50) => S.films.filter(filter).sort((a, b) => b.gross - a.gross).slice(0, n);

/* ---------- the weekly tick ---------- */
export function tick(S) {
  if (S.over) return;
  S.week++;
  const P = S.player, w = wk(S.week);
  pay(S, -running(S), 'Overhead'); pay(S, -interest(S), 'Interest');
  if (W.onStrike(S, 'write')) for (const j of S.writing) j.done++;
  for (const j of S.writing.filter((x) => x.done <= S.week)) { S.writing.splice(S.writing.indexOf(j), 1); finishWriting(S, j); }
  for (const p of [...S.projects]) advance(S, p);
  for (const f of (S.upcoming || []).filter((x) => x.week <= S.week)) {
    S.upcoming.splice(S.upcoming.indexOf(f), 1); openFilm(S, f);
    if (f.scale === 3) news(S, `${studioName(S, f.studio)} opens “${f.title}”. Critics: ${f.critics}.`);
  }
  for (const f of S.films) if (f.status === 'open') playWeek(S, f);
  for (const f of S.films) {
    if (f.studio === 0 && f.homeLeft > 0) { const v = Math.min(f.homeLeft, Math.max(0.02, f.homeLeft * 0.06)); f.homeLeft = v < 0.021 ? 0 : f.homeLeft - v; pay(S, v, 'Home & streaming'); }
    if (f.studio > 0 && f.status === 'closed' && f.weeks.length) f.weeks = [];
  }
  for (const r of S.rivals) if (r.owned) pay(S, r.catalog, 'Catalog income');
  if (S.week === D.DEALS.earliest) news(S, 'Rival owners are ready to talk. You can now buy studios from the Bank page.', 'you');
  for (const r of S.rivals) if (r.owned !== 'folded' && S.week >= r.next && !W.onStrike(S, 'shoot')) { announce(S, r, int(S, 16, 26)); r.next = S.week + Math.round(range(S, 8, 13) / D.RIVALS[r.i - 1].size); }
  if (!S.guide) fightBack(S); // rivals leave you alone while you learn
  W.weekly(S);
  for (const d of [...(S.deals || [])]) {
    const p = S.people[d.person], n = `${d.left} film${d.left > 1 ? 's' : ''}`;
    if (p.gone || d.until <= S.week) { S.deals.splice(S.deals.indexOf(d), 1); news(S, `Your deal with ${p.name} ends with ${n} unused.`, 'bad'); }
    else if (d.until - S.week === 26) news(S, `Your deal with ${p.name} runs out in six months, with ${n} left.`, 'you');
  }
  for (const s of S.market.filter((x) => x.until <= S.week)) S.market.splice(S.market.indexOf(s), 1);
  fillMarket(S);
  for (const g in S.trends) S.trends[g] = clamp(S.trends[g] + gauss(S) * 0.012 + (1 - S.trends[g]) * 0.01, 0.65, 1.4);
  for (const k in S.franchises) S.franchises[k].fatigue = Math.max(0, S.franchises[k].fatigue - 0.22);
  if (w === 3) nominate(S);
  if (w === 9) ceremony(S);
  if (w === 0) newYear(S);
  if (S.goal) Q.judge(S);
  if (S.week % 2 === 0) { S.history.push([S.week, Math.round(P.cash * 10) / 10]); if (S.history.length > 520) S.history.shift(); }
  if (P.cash < 0) { S.redWeeks++; if (S.redWeeks === 1) S.queue.push({ type: 'alert', title: 'You’re out of cash', text: 'The bank gives you 10 weeks to get back above zero. Borrow more, sell a finished film to streaming, or cancel a production.' }); if (S.redWeeks >= 10) { S.over = 'bankrupt'; S.queue.push({ type: 'over' }); } } else S.redWeeks = 0;
}
function advance(S, p) {
  if (p.stage === 'scheduled') { if (p.plan.week <= S.week) releaseProject(S, p); return; }
  if (p.stage === 'ready') return;
  p.held = p.stage === 'pre' && p.left <= 1 && W.onStrike(S, 'shoot'); if (p.held) { for (const x of [p.dir, ...p.cast]) S.people[x].busy++; return; }
  if (p.weekly) { const v = Math.min(p.weekly, Math.max(0, p.total - p.spent)); p.spent += v; pay(S, -v, 'Production'); }
  p.left--;
  if (p.left <= 0) {
    const next = { pre: 'shoot', shoot: 'post', post: 'ready' }[p.stage]; p.stage = next;
    if (next === 'ready') { const rest = p.total - p.spent; if (rest > 0.001) { pay(S, -rest, 'Production'); p.spent = p.total; } S.queue.push({ type: 'ready', project: p.id }); } else { p.left = p.weeks[next === 'shoot' ? 1 : 2]; W.onStage(S, p); }
    return;
  }
  const L = D.LOCATIONS.find((l) => l.id === p.loc), hard = [p.dir, ...p.cast].some((x) => S.people[x]?.trait === 'difficult');
  const chance = p.events >= 3 ? 0 : 0.055 + (p.stage === 'shoot' ? L.risk * 0.35 : 0) + (hard ? 0.04 : 0);
  if (rnd(S) < chance) {
    const e = pick(S, D.EVENTS.filter((e) => e.stage === p.stage && !(e.outdoor && L.id === 'backlot') && !(p.seen || []).includes(e.id)));
    if (e) { p.events++; (p.seen ||= []).push(e.id); S.queue.push({ type: 'event', event: e.id, project: p.id, text: e.text.replaceAll('{title}', `“${p.title}”`).replaceAll('{dir}', S.people[p.dir].name).replaceAll('{lead}', S.people[p.cast[0]].name).replaceAll('{second}', S.people[p.cast[1]].name).replaceAll('{loc}', L.name) }); }
  }
}
function newYear(S) {
  const y = yearOf(S.week) - 1, active = new Set((S.deals || []).map((d) => d.person));
  for (const p of S.projects) [p.dir, ...p.cast].forEach((x) => active.add(x)); for (const f of S.upcoming) [f.dir, ...f.cast].forEach((x) => active.add(x)); for (const j of S.writing) active.add(j.writer);
  for (const p of Object.values(S.people)) {
    if (p.gone) continue; p.age++; if (p.age < 35) p.skill = clamp(p.skill + int(S, 0, 2), 1, 95); p.fame = clamp(p.fame * 0.975, 1);
    if (p.age > 62 && !active.has(p.id) && rnd(S) < (p.age - 60) * 0.035) { p.gone = true; newPerson(S, p.role, true); if (p.fame > 60) news(S, `${p.name} retires after a storied career.`); }
  }
  for (let n = Math.min(10, D.ACTORS - byRole(S, 'actor').length); n > 0; n--) newPerson(S, 'actor', true); // older saves catch up
  S.queue.push({ type: 'year', year: y });
  if (S.week === D.GAME.campaignYears * 52) S.queue.push({ type: 'final' });
}
