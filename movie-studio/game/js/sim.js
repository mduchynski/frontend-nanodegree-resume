// The whole game simulation. No DOM, no Date, no Math.random: it runs headless in Node for tests and balancing.
// Money is in millions of dollars. Time is in whole weeks since the studio was founded.
import * as D from './data.js';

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
const int = (S, a, b) => Math.floor(range(S, a, b + 1));
const pick = (S, a) => a[Math.floor(rnd(S) * a.length)];
const gauss = (S) => (rnd(S) + rnd(S) + rnd(S) + rnd(S) - 2) * 1.73; // about sd 1
function weighted(S, items, w) {
  const ws = items.map(w);
  let r = rnd(S) * sum(ws);
  for (let i = 0; i < items.length; i++) if ((r -= ws[i]) <= 0) return items[i];
  return items[items.length - 1];
}
const id = (S) => ++S.nextId;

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
  const look = rnd(S) < 0.5 ? 'f' : 'm';
  let name; do name = `${pick(S, D.FIRST[look])} ${pick(S, D.LAST)}`; while (S.names[name]);
  S.names[name] = 1;
  const genres = Object.keys(D.GENRES);
  const likes = [pick(S, genres)]; let g; do g = pick(S, genres); while (g === likes[0]); likes.push(g);
  let bad; do bad = pick(S, genres); while (likes.includes(bad));
  const skill = clamp(Math.round(56 + gauss(S) * 14), 22, 96);
  const fame = fresh ? int(S, 2, 18) : clamp(Math.round(Math.pow(rnd(S), 1.5) * 88 + (skill - 55) * 0.4), 3, 97);
  const pool = role === 'actor' ? ['bankable', 'difficult', 'darling', 'crowd'] : role === 'director' ? ['perfection', 'workhorse', 'darling', 'crowd', 'thrifty', 'difficult'] : ['darling', 'crowd', 'perfection'];
  const p = { id: id(S), role, name, look, age: fresh ? int(S, 20, 32) : int(S, 24, 66), skill, fame, likes, bad, trait: rnd(S) < 0.45 ? pick(S, pool) : 'none', busy: 0, noms: 0, wins: 0, films: 0 };
  S.people[p.id] = p;
  return p;
}
export const byRole = (S, role) => Object.values(S.people).filter((p) => p.role === role && !p.gone);
export const isFree = (S, p) => p.busy <= S.week && !p.gone;
export function fee(S, p, { studio = 0, franchise } = {}) {
  const f = p.fame / 100, s = p.skill / 100;
  let v = p.role === 'actor' ? 0.15 + f ** 3 * 21 + s ** 5 * 5 : p.role === 'director' ? 0.2 + f ** 3 * 11 + s ** 5 * 8 : 0.08 + f ** 3 * 2 + s ** 5 * 3.2;
  if (studio === 0) v *= (1 + Math.max(0, p.fame - S.player.prestige - 45) / 60) * wealth(S); // stars charge unknown studios more, and rich ones too
  if (franchise && S.franchises[franchise]?.people.includes(p.id)) v *= 1.3;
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
function logline(S, genre) {
  const s = `${pick(S, D.LOGLINES.heroes[genre])} ${pick(S, D.LOGLINES.plots[genre])}.`;
  return s[0].toUpperCase() + s.slice(1);
}
function newScript(S, { genre, scale, q, writer, title, original }) {
  genre ||= pick(S, Object.keys(D.GENRES));
  return { id: id(S), title: title || makeTitle(S, genre), genre, scale: scale || weighted(S, [1, 2, 3], (x) => [0, 5, 4, 2][x]), q: clamp(q), err: gauss(S) * 0.5, writer: writer?.id, original: original ?? int(S, 25, 95), logline: logline(S, genre), rewrites: 0 };
}
/** Coverage is an estimate; the bungalow makes it tighter. */
export function coverage(S, sc) {
  const spread = [15, 9, 5, 2][S.player.fac.writers];
  const mid = clamp(sc.q + sc.err * spread, spread / 2, 100 - spread / 2);
  return [Math.round(clamp(mid - spread / 2)), Math.round(clamp(mid + spread / 2))];
}
export function idealBudget(sc) { return Math.round(D.SCALES[sc.scale].budget * D.GENRES[sc.genre].fx); }
function fillMarket(S) {
  while (S.market.length < 12) {
    const w = pick(S, byRole(S, 'writer'));
    const small = S.market.filter((x) => x.scale === 1).length < 4; // there is always something a new studio can afford
    const s = newScript(S, { q: w.skill * 0.8 + 6 + gauss(S) * 13, writer: w, scale: small ? 1 : undefined });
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
const news = (S, text, kind = '') => { S.news.unshift({ week: S.week, text, kind }); if (S.news.length > 60) S.news.pop(); };

/* ---------- new game ---------- */
export const DIFFICULTY = {
  easy:   { name: 'Golden age', loan: 90, rate: 0.06, note: '$90M loan at 6%' },
  normal: { name: 'Studio system', loan: 60, rate: 0.09, note: '$60M loan at 9%' },
  hard:   { name: 'Shoestring', loan: 35, rate: 0.12, note: '$35M loan at 12%' },
};
export function newGame({ name = 'New Studio', difficulty = 'normal', seed = 1 } = {}) {
  const d = DIFFICULTY[difficulty];
  const S = {
    v: 1, rng: seed | 0, seed, nextId: 0, week: 0, difficulty, names: {}, titles: {}, people: {}, market: [], scripts: [], writing: [], projects: [], films: [], franchises: {}, news: [], queue: [], ledger: {}, awards: [], noms: null, trends: {}, history: [], redWeeks: 0, over: null,
    player: { name, cash: d.loan, loan: d.loan, rate: d.rate, prestige: 8, fac: { stages: 0, writers: 0, vfx: 0, marketing: 0, screening: 0 }, gross: 0, year: {}, wins: 0, noms: 0, released: 0 },
    rivals: D.RIVALS.map((r, i) => ({ i: i + 1, name: r.name, prestige: 35 + r.craft / 2, gross: 0, year: {}, wins: 0, noms: 0, released: 0, next: 0, past: 0 })),
  };
  for (const g in D.GENRES) S.trends[g] = range(S, 0.88, 1.14);
  for (let i = 0; i < 95; i++) newPerson(S, 'actor');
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
const fail = (why) => ({ ok: false, why });
const OK = { ok: true };
export function buyScript(S, sid) {
  const s = S.market.find((x) => x.id === sid); if (!s) return fail('That script is gone.');
  if (S.player.cash < s.price) return fail('Not enough cash.');
  pay(S, -s.price, 'Scripts'); S.market.splice(S.market.indexOf(s), 1); S.scripts.push(s); fillMarket(S); return OK;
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
export function commission(S, { writer, genre, scale, title, from, type }) {
  const w = S.people[writer]; if (!w || !isFree(S, w)) return fail('That writer is busy.');
  const c = fee(S, w) * [0, 0.7, 1, 1.5][scale]; if (S.player.cash < c) return fail('Not enough cash.');
  const src = from && S.films.find((f) => f.id === from);
  if (from && (!src || !owns(S, src.studio))) return fail('You don’t own that film.');
  pay(S, -c, 'Scripts');
  const weeks = 5 + scale * 2 + (w.trait === 'perfection' ? 2 : 0);
  w.busy = S.week + weeks;
  S.writing.push({ id: id(S), writer, genre, scale, title: (title || '').trim().slice(0, 48), from: src?.id, type: src ? type || 'sequel' : null, done: S.week + weeks, start: S.week });
  return OK;
}
export function rewrite(S, sid, writer) {
  const s = S.scripts.find((x) => x.id === sid), w = S.people[writer];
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
    S.titles[s.title] = 1;
    S.queue.push({ type: 'note', title: `Script delivered: ${s.title}`, text: `${w.name} has finished the draft. Coverage puts it at ${coverage(S, s).join('–')} out of 100.` });
  }
  S.scripts.push(s);
}
function ensureFranchise(S, f) {
  if (f.franchise) return S.franchises[f.franchise];
  const fr = { id: id(S), name: f.title, studio: f.studio, films: [f.id], people: [f.dir, ...f.cast], strength: brand(f), fatigue: 20, last: f.week };
  S.franchises[fr.id] = fr; f.franchise = fr.id; return fr;
}
const brand = (f) => clamp((f.audience - 45) * 1.1 + Math.min(48, Math.sqrt(f.gross) * 1.8));
export const franchiseFuel = (fr) => fr.strength * (1 - fr.fatigue / 160);

/* ---------- player actions: production ---------- */
export const slots = (S) => [2, 3, 4, 6][S.player.fac.stages] + S.rivals.filter((r) => r.owned === 'folded').length;
export const inProduction = (S) => S.projects.filter((p) => p.stage !== 'ready' && p.stage !== 'scheduled');
/** What a package would cost and how good it looks. Used by the wizard and by greenlight(). */
export function packageOf(S, { script, dir, cast, loc, budget }, studio = 0) {
  const L = D.LOCATIONS.find((l) => l.id === loc) || D.LOCATIONS[0], d = S.people[dir], a = cast.map((c) => S.people[c]).filter(Boolean), g = script.genre;
  const w = [...D.SCALES[script.scale].weeks];
  if (d?.trait === 'perfection') w[1] += 3; if (d?.trait === 'workhorse') w[1] -= 2;
  const fees = [d, ...a].map((p, i) => (p ? fee(S, p, { studio, franchise: script.franchise }) * (i === 3 ? 0.6 : 1) : 0)), people = sum(fees); // the supporting role costs 60%
  const place = L.cost * [0, 0.5, 1, 2.2][script.scale] * w[1];
  const credit = (L.credit || 0) * budget;
  const ratio = budget * (d?.trait === 'thrifty' ? 1.1 : 1) / idealBudget(script);
  const pv = clamp(100 * (1 - Math.exp(-1.15 * ratio)) + (studio === 0 ? S.player.fac.vfx * 4 : 5));
  const locQ = clamp(L.look + (L.good.includes(g) ? 10 : L.bad.includes(g) ? -28 : 0));
  const weights = [0.42, 0.33, 0.25];
  const castQ = a.length ? sum(a.map((p, i) => effSkill(p, g) * weights[i])) / sum(weights.slice(0, a.length)) : 0;
  const fames = a.map((p) => p.fame + (p.trait === 'bankable' ? 10 : 0)).sort((x, y) => y - x);
  const star = clamp((fames[0] || 0) * 0.65 + (fames[1] || 0) * 0.35);
  const parts = { script: script.q, dir: d ? effSkill(d, g) : 0, cast: castQ, pv, loc: locQ };
  const q = parts.script * 0.34 + parts.dir * 0.22 + parts.cast * 0.18 + pv * 0.16 + locQ * 0.10;
  return { weeks: w, fees, people, place, credit, total: budget + people + place - credit, parts, q, star, L };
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
  for (let w = 1; w <= 52; w++) { cash -= overhead(S) - sum(owned(S).map((r) => r.catalog)); for (const j of jobs) { const v = Math.min(j.left, j.weekly || 0); j.left -= v; cash -= v; } if (cash < 0) return w; }
  return null;
}
export function greenlight(S, o) {
  const script = S.scripts.find((x) => x.id === o.script); if (!script) return fail('Pick a script.');
  if (inProduction(S).length >= slots(S)) return fail('All your soundstages are busy. Build more or wait for one to wrap.');
  const all = [o.dir, ...o.cast];
  if (o.cast.length !== 3 || all.some((x) => !S.people[x]) || new Set(all).size !== 4) return fail('You need a director and three actors.');
  if (all.some((x) => !isFree(S, S.people[x]))) return fail('Someone on that list is no longer available.');
  const k = packageOf(S, { ...o, script }), up = k.total * 0.15;
  if (S.player.cash < up) return fail(`You need $${up.toFixed(1)}M up front.`);
  const total = sum(k.weeks), done = S.week + k.weeks[0] + k.weeks[1];
  all.forEach((x) => { S.people[x].busy = done; });
  S.scripts.splice(S.scripts.indexOf(script), 1);
  pay(S, -up, 'Production');
  const p = { id: id(S), script, title: (o.title || script.title).trim().slice(0, 48) || script.title, genre: script.genre, scale: script.scale, dir: o.dir, cast: [...o.cast], loc: k.L.id, budget: o.budget, total: k.total, spent: up, weekly: k.total * 0.85 / total, weeks: k.weeks, stage: 'pre', left: k.weeks[0], mod: 0, hype: 0, starMod: 0, parts: k.parts, star: k.star, base: k.q, luck: gauss(S) * 6.5, art: int(S, 1, 1e9), events: 0 };
  S.projects.push(p); news(S, `${S.player.name} greenlights “${p.title}”.`, 'you');
  return { ok: true, project: p };
}
const prj = (S, pid) => S.projects.find((p) => p.id === pid);
export const projectQuality = (p) => clamp(p.base + p.mod + p.luck);
export function testScreen(S, pid) {
  const p = prj(S, pid); if (!S.player.fac.screening) return fail('Build a screening theater first.');
  if (!p || !['post', 'ready'].includes(p.stage)) return fail('The film isn’t ready to screen.');
  const c = 0.1 * p.scale; if (S.player.cash < c) return fail('Not enough cash.');
  pay(S, -c, 'Production'); p.total += c; p.spent += c;
  p.test = Math.round(clamp(projectQuality(p) + gauss(S) * [0, 5, 2, 1.5][S.player.fac.screening])); return OK;
}
export const reshootCost = (p) => p.budget * 0.12;
export function reshoot(S, pid) {
  const p = prj(S, pid), c = p && reshootCost(p);
  if (!p || p.reshot || p.stage !== 'ready') return fail('Reshoots are only possible once, on a finished film.');
  if (S.player.cash < c) return fail('Not enough cash.');
  pay(S, -c, 'Production'); p.total += c; p.spent += c; p.reshot = true; p.test = null;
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
export function schedule(S, pid, { week, marketing, angle = 'story', rollout = 'wide' }) {
  const p = prj(S, pid); if (!p || !['ready', 'scheduled'].includes(p.stage)) return fail('That film isn’t finished.');
  if (week < S.week + 2) return fail('You need at least two weeks to get prints out.');
  const cost = marketing + D.ROLLOUT[rollout].fee, back = p.plan ? p.plan.cost : 0;
  if (S.player.cash + back < cost) return fail('Not enough cash for that campaign.');
  if (back) pay(S, back, 'Marketing');
  pay(S, -cost, 'Marketing'); p.plan = { week, marketing, angle, rollout, cost }; p.stage = 'scheduled';
  news(S, `“${p.title}” is set for ${dateOf(week)}.`, 'you'); return OK;
}
const peopleNames = (S, f) => ({ dir: S.people[f.dir].name, cast: f.cast.map((c) => S.people[c].name), writer: S.people[f.writer]?.name || 'Staff' });

function releaseProject(S, p) {
  const f = {
    id: p.id, studio: 0, title: p.title, genre: p.genre, scale: p.scale, dir: p.dir, cast: p.cast, writer: p.script.writer, loc: p.loc, logline: p.script.logline, art: p.art, custom: p.custom,
    q: projectQuality(p), parts: p.parts, star: clamp(p.star + p.starMod), original: p.script.original, budget: p.total, mkt: p.plan.cost, spend: p.plan.marketing, angle: p.plan.angle, rollout: p.plan.rollout, hype: p.hype, week: S.week, franchise: p.script.franchise, type: p.script.type,
  };
  S.projects.splice(S.projects.indexOf(p), 1);
  openFilm(S, f);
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
  return DEMAND * D.GENRES[f.genre].size * D.SCALES[f.scale].pull * (0.18 + aware * 1.25) * (0.62 + f.star / 100 * 0.85) * (0.68 + f.parts.pv / 100 * 0.45) * (1 + pull / 100 * 1.35) * (1 + (f.hype || 0) / 100) * (0.72 + critics / 100 * 0.55) * season(f.week, f.genre) * S.trends[f.genre] * (1 - comp);
}
const DEMAND = 18.4;
/** Franchise pull for a film, including whether the familiar faces came back. */
function franchisePull(S, f) {
  const fr = f.franchise && S.franchises[f.franchise]; if (!fr) return 0;
  const back = [f.dir, ...f.cast].filter((x) => fr.people.includes(x)).length;
  return (f.type === 'reboot' ? fr.strength : franchiseFuel(fr)) * ({ prequel: 0.85, spinoff: 0.6, reboot: 0.7 }[f.type] || 1) * (f.type === 'reboot' || f.type === 'spinoff' ? 1 : 0.82 + 0.09 * Math.min(2, back));
}
/** Tracking for the release planner. Quality is unknown unless you ran a test screening. */
export function forecast(S, p, { week, marketing, angle, rollout }) {
  const f = { genre: p.genre, scale: p.scale, star: clamp(p.star + p.starMod), parts: p.parts, hype: p.hype, week, dir: p.dir, cast: p.cast, franchise: p.script.franchise, type: p.script.type };
  const comp = competition(S, week, p.genre, p.scale, p.id), ro = D.ROLLOUT[rollout];
  const aware = awareness(marketing * (1 + S.player.fac.marketing * 0.12) * angleBonus(p, angle), p.scale);
  let v = openingPower(S, f, { pull: franchisePull(S, f), critics: p.test ?? 60, aware, comp }); v = v * ro.cap / (v + ro.cap);
  const k = angle === 'viral' ? 0.45 : p.test == null ? 0.32 : 0.22;
  return { low: v * (1 - k), high: v * (1 + k), aware, comp, season: season(week, p.genre) };
}
function openFilm(S, f, quiet) {
  const g = D.GENRES[f.genre], ro = D.ROLLOUT[f.rollout], ppl = [f.dir, ...f.cast].map((x) => S.people[x]), has = (t) => ppl.some((p) => p?.trait === t);
  f.names = peopleNames(S, f);
  const fr = f.franchise && S.franchises[f.franchise];
    if (fr && f.type === 'reboot') fr.fatigue = 0;
  const pull = franchisePull(S, f);
  f.critics = Math.round(clamp(f.q + g.crit + (f.original - 55) * 0.12 + (has('darling') ? 4 : 0) - (fr ? fr.fatigue * 0.06 : 0) + gauss(S) * 4, 3, 99));
  f.audience = Math.round(clamp(f.q * 0.82 + f.parts.pv * 0.12 + 5 + g.fun + (has('crowd') ? 5 : 0) + (pull > 40 ? 3 : 0) + gauss(S) * 4, 5, 99));
  const work = (f.studio === 0 ? 1 + S.player.fac.marketing * 0.12 : 1.1) * (f.angle === 'viral' ? range(S, 0.55, 1.8) : angleBonus(f, f.angle));
  f.aware = awareness(f.spend * work, f.scale);
  let open = openingPower(S, f, { pull, critics: f.critics, aware: f.aware, comp: quiet ? 0.1 : competition(S, f.week, f.genre, f.scale, f.id) }) * Math.exp(gauss(S) * (f.scale === 1 ? 0.28 : 0.42));
  open = open * ro.cap / (open + ro.cap); // screens run out
  Object.assign(f, { status: 'open', next: open, theaters: ro.theaters, weeks: [], dom: 0, intl: 0, gross: 0, net: 0, noms: 0, wins: 0, home: 0 });
  f.hold = clamp(0.3 + 0.5 * (f.audience / 100) ** 1.15 + (f.rollout === 'limited' ? 0.09 : 0), 0.3, 0.86);
  if (fr) { fr.films.push(f.id); fr.last = f.week; for (const x of [f.dir, ...f.cast]) if (!fr.people.includes(x)) fr.people.push(x); }
  if (f.studio === 0) f.reviews = writeReviews(S, f);
  ownerOf(S, f.studio).released++;
  S.films.push(f);
  return f;
}
export const studioOf = (S, i) => (i === 0 ? S.player : S.rivals[i - 1]);
/** Who a studio's results count for: a rival you bought counts for you. */
export const owns = (S, i) => i === 0 || !!S.rivals[i - 1].owned;
const ownerOf = (S, i) => (owns(S, i) ? S.player : S.rivals[i - 1]);
export const studioName = (S, i) => studioOf(S, i).name;
function writeReviews(S, f) {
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
  if (fr) { const b = brand(f); fr.strength = f.type === 'reboot' ? b : clamp(fr.strength * 0.45 + b * 0.62); fr.fatigue = clamp(fr.fatigue + (f.type === 'spinoff' ? 9 : 24)); }
  const hit = f.gross / Math.max(1, f.budget);
  for (const x of [f.dir, ...f.cast]) {
    const p = S.people[x]; if (!p) continue; p.films++;
    if (quiet) continue;
    p.fame = clamp(p.fame + clamp((hit - 2.2) * 1.6, -4, 7) + (f.gross > 200 ? 3 : 0) * (1 - p.fame / 100), 1, 99); p.skill = clamp(p.skill + (f.q > 65 ? 1 : 0), 1, 97);
  }
  if (f.studio > 0 && !quiet) settleLabel(S, f);
  if (f.studio === 0) {
    const profit = f.net + f.home - f.budget - f.mkt; f.profit = profit;
    S.player.prestige = clamp(S.player.prestige + clamp((f.critics - 55) * 0.09, -3, 4) + clamp(profit / 25, -3, 4));
    S.queue.push({ type: 'closed', film: f.id });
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
  const why = r.owned ? 'You already own it.' : own.length >= D.DEALS.max ? `Regulators won’t let you own more than ${D.DEALS.max} rivals.` : S.week < D.DEALS.earliest ? 'Nobody sells to a studio less than two years old.' : S.player.prestige < D.DEALS.prestige ? `The owners want a respected buyer. You need ${D.DEALS.prestige} prestige.` : S.week - last < D.DEALS.gap ? `Regulators are still reviewing your last deal. Try again in ${D.DEALS.gap - (S.week - last)} weeks.` : '';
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
function rivalFilm(S, r, week) {
  const R = D.RIVALS[r.i - 1];
  const own = Object.values(S.franchises).filter((f) => f.studio === r.i && f.strength > 42 && f.fatigue < 55 && week - f.last > 80 && !(S.upcoming || []).some((u) => u.franchise === f.id) && !S.scripts.some((s) => s.franchise === f.id) && !S.projects.some((p) => p.script.franchise === f.id));
  const fr = own.length && rnd(S) < 0.4 ? pick(S, own) : null;
  let src = fr && S.films.find((f) => f.id === fr.films[0]);
  if (!fr && week > 0) { const hits = S.films.filter((f) => f.studio === r.i && !f.franchise && f.status === 'closed' && f.gross > 400 && f.audience > 64 && week - f.week > 80 && f.week > -400); if (hits.length && rnd(S) < 0.22) src = pick(S, hits); }
  const scale = src ? src.scale : weighted(S, [1, 2, 3], (x) => R.scales[x - 1]);
  const genre = src ? src.genre : rnd(S) < 0.62 ? pick(S, R.taste) : pick(S, Object.keys(D.GENRES));
  const w = pick(S, byRole(S, 'writer'));
  const F = src && ensureFranchise(S, src);
  const script = newScript(S, { genre, scale, q: (R.craft + 9) * 0.55 + w.skill * 0.42 + gauss(S) * 11, writer: w, title: src ? sequelTitle(S, src, 'sequel') : undefined, original: src ? int(S, 10, 45) : undefined });
  S.titles[script.title] = 1;
  const want = [0, 20, 42, 66][scale];
  const cast = (role, n) => { const pool = byRole(S, role).filter((p) => isFree(S, p) || week < 0), out = []; while (out.length < n && pool.length) { const p = weighted(S, pool, (p) => Math.exp(-(((p.fame - want) / 26) ** 2)) * (1 + p.skill / 60) + 0.01); pool.splice(pool.indexOf(p), 1); out.push(p.id); } return out; };
  const dir = cast('director', 1)[0], actors = cast('actor', 3);
  if (!dir || actors.length < 3) return null;
  const good = D.LOCATIONS.filter((l) => l.good.includes(genre)), loc = pick(S, good).id;
  const budget = Math.round(idealBudget(script) * range(S, 0.75, 1.45));
  const k = packageOf(S, { script, dir, cast: actors, loc, budget }, r.i);
  const lead = Math.max(0, week - S.week);
  if (week >= 0) [dir, ...actors].forEach((x) => { S.people[x].busy = S.week + Math.min(14, lead); });
  return { id: id(S), studio: r.i, title: script.title, genre, scale, dir, cast: actors, writer: w.id, loc, logline: script.logline, art: int(S, 1, 1e9), q: clamp(k.q + 3 + gauss(S) * 5), parts: k.parts, star: k.star, original: script.original, budget: k.total, mkt: 0, spend: [0, 7, 24, 66][scale] * range(S, 0.6, 1.3), angle: 'star', rollout: scale === 3 ? 'mega' : scale === 1 && rnd(S) < 0.35 ? 'limited' : 'wide', hype: 0, week, franchise: F?.id, type: F ? 'sequel' : undefined };
}
function announce(S, r, lead) {
  let best = S.week + lead, bs = -1; // look for a decent slot nearby
  const f = rivalFilm(S, r, best); if (!f) return;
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
  { id: 'lead', name: 'Best Lead Performance', person: 0 },
  { id: 'support', name: 'Best Supporting Performance', person: 2 },
  { id: 'script', name: 'Best Screenplay', s: (f) => f.critics * 0.4 + f.parts.script * 0.6, who: (f) => f.writer },
  { id: 'effects', name: 'Best Visual Effects', s: (f) => f.parts.pv * 0.6 + f.scale * 14 + f.critics * 0.15, fx: true },
];
for (const c of CATEGORIES) if (c.person != null) { c.s = (f, S) => f.critics * 0.4 + (S.people[f.cast[c.person]]?.skill || 50) * 0.6; c.who = (f) => f.cast[c.person]; }
function nominate(S) {
  const y = yearOf(S.week) - 1, pool = S.films.filter((f) => yearOf(f.week) === y && f.week >= 0);
  if (pool.length < 5) return;
  // voters like to spread the prizes around: every win last year costs the same studio a little
  const past = S.awards[0]?.year === y - 1 ? S.awards[0].cats.map((c) => S.films.find((f) => f.id === c.win.film).studio) : [];
  const fatigue = (s) => past.filter((x) => x === s || (owns(S, x) && owns(S, s))).length * 5;
  S.noms = { year: y, campaign: {}, cats: CATEGORIES.map((c) => {
    const all = pool.map((f) => ({ film: f.id, who: c.who?.(f), score: c.s(f, S) + (c.fx ? 0 : D.GENRES[f.genre].award) + (wk(f.week) > 38 ? 3 : 0) - fatigue(f.studio) + gauss(S) * 6 })).sort((a, b) => b.score - a.score), seats = {};
    const list = all.filter((n) => { const s = S.films.find((x) => x.id === n.film).studio, k = owns(S, s) ? 0 : s; return (seats[k] = (seats[k] || 0) + 1) <= 2; }).slice(0, 5); // two nominees per owner in a category
    return { id: c.id, list };
  }) };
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
    const win = weighted(S, c.list, (n) => Math.exp((n.score + boost(n)) / 10));
    const f = S.films.find((x) => x.id === win.film), st = ownerOf(S, f.studio); f.wins++; st.wins++;
    if (c.id === 'picture') f.best = N.year;
    st.prestige = clamp(st.prestige + (c.id === 'picture' ? 12 : 4));
    if (win.who && S.people[win.who]) { const p = S.people[win.who]; p.wins++; p.fame = clamp(p.fame + 12); }
    if (f.status === 'open') f.next *= c.id === 'picture' ? 1.8 : 1.15;
    else if (f.studio === 0) f.homeLeft = (f.homeLeft || 0) + (c.id === 'picture' ? 8 : 1.5) * f.scale;
    res.cats.push({ id: c.id, win: { film: f.id, who: win.who }, list: c.list.map((n) => ({ film: n.film, who: n.who })) });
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
  for (const r of S.rivals) if (r.owned !== 'folded' && S.week >= r.next) { announce(S, r, int(S, 16, 26)); r.next = S.week + Math.round(range(S, 8, 13) / D.RIVALS[r.i - 1].size); }
  for (const s of S.market.filter((x) => x.until <= S.week)) S.market.splice(S.market.indexOf(s), 1);
  fillMarket(S);
  for (const g in S.trends) S.trends[g] = clamp(S.trends[g] + gauss(S) * 0.012 + (1 - S.trends[g]) * 0.01, 0.65, 1.4);
  for (const k in S.franchises) S.franchises[k].fatigue = Math.max(0, S.franchises[k].fatigue - 0.22);
  if (w === 3) nominate(S);
  if (w === 9) ceremony(S);
  if (w === 0) newYear(S);
  if (S.week % 2 === 0) { S.history.push([S.week, Math.round(P.cash * 10) / 10]); if (S.history.length > 520) S.history.shift(); }
  if (P.cash < 0) { S.redWeeks++; if (S.redWeeks === 1) S.queue.push({ type: 'alert', title: 'You’re out of cash', text: 'The bank gives you 10 weeks to get back above zero. Borrow more, sell a finished film to streaming, or cancel a production.' }); if (S.redWeeks >= 10) { S.over = 'bankrupt'; S.queue.push({ type: 'over' }); } } else S.redWeeks = 0;
}
function advance(S, p) {
  if (p.stage === 'scheduled') { if (p.plan.week <= S.week) releaseProject(S, p); return; }
  if (p.stage === 'ready') return;
  if (p.weekly) { const v = Math.min(p.weekly, Math.max(0, p.total - p.spent)); p.spent += v; pay(S, -v, 'Production'); }
  p.left--;
  if (p.left <= 0) {
    const next = { pre: 'shoot', shoot: 'post', post: 'ready' }[p.stage]; p.stage = next;
    if (next === 'ready') { const rest = p.total - p.spent; if (rest > 0.001) { pay(S, -rest, 'Production'); p.spent = p.total; } S.queue.push({ type: 'ready', project: p.id }); } else p.left = p.weeks[next === 'shoot' ? 1 : 2];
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
  const y = yearOf(S.week) - 1, active = new Set();
  for (const p of S.projects) [p.dir, ...p.cast].forEach((x) => active.add(x)); for (const f of S.upcoming) [f.dir, ...f.cast].forEach((x) => active.add(x)); for (const j of S.writing) active.add(j.writer);
  for (const p of Object.values(S.people)) {
    if (p.gone) continue; p.age++; if (p.age < 35) p.skill = clamp(p.skill + int(S, 0, 2), 1, 95); p.fame = clamp(p.fame * 0.975, 1);
    if (p.age > 62 && !active.has(p.id) && rnd(S) < (p.age - 60) * 0.035) { p.gone = true; newPerson(S, p.role, true); if (p.fame > 60) news(S, `${p.name} retires after a storied career.`); }
  }
  S.queue.push({ type: 'year', year: y });
  if (S.week === D.GAME.campaignYears * 52) S.queue.push({ type: 'final' });
}
