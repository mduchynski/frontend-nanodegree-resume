// The world around the studio: industry shifts, streaming, creative choices, stars' lives, shared universes and the museum.
// Like sim.js this has no DOM and uses only the saved random state.
import * as D from './data.js';
import * as G from './sim.js';
const { clamp } = { clamp: (x, a = 0, b = 100) => Math.max(a, Math.min(b, x)) };
const sum = (a) => a.reduce((x, y) => x + y, 0), r2 = (v) => Math.round(v * 20) / 20;

/* ---------- a changing industry ---------- */
export const shift = (S) => (S.mood?.now ? D.SHIFTS.find((x) => x.id === S.mood.now) : null);
export const onStrike = (S, what) => shift(S)?.hold === what;
export const feeMood = (S) => shift(S)?.fees || 1;
export const homeMood = (S) => shift(S)?.home || 1;
const crazeFor = (S, g) => (S.craze?.genre === g ? (S.week < S.craze.until ? D.CRAZE.up : D.CRAZE.down) : 1);
/** How the times change ticket sales for a film: the shift, the craze, its age rating and same-day streaming. */
export function demand(S, f) {
  const m = shift(S);
  return (m?.demand || 1) * (m?.size?.[f.scale] || 1) * crazeFor(S, f.genre) * (D.CHOICES.rating.opts[f.choice?.rating]?.size || 1) * (f.where === 'both' ? D.STREAM.sameDay : 1);
}
function industry(S) {
  const M = (S.mood ||= { now: null, until: 0, next: null, at: Math.max(S.week, 0) + G.int(S, 60, 90) });
  if (M.now && S.week >= M.until) { G.news(S, `The ${shift(S).name.toLowerCase()} is over.`, 'you'); M.last = M.now; M.now = null; M.next = null; M.at = S.week + G.int(S, 30, 60); }
  if (!M.now && !M.next && S.week >= M.at - 8) { const x = G.pick(S, D.SHIFTS.filter((q) => q.id !== M.last)); M.next = x.id; M.at = Math.max(M.at, S.week + 6); G.news(S, x.rumor, 'you'); }
  if (!M.now && M.next && S.week >= M.at) {
    if (!S.player.released) M.at = S.week + 4; // wait until the first film is out
    else { const x = D.SHIFTS.find((q) => q.id === M.next); M.now = x.id; M.since = S.week; M.until = S.week + G.int(S, ...x.weeks); G.news(S, `${x.name}: ${x.text}`, 'bad'); S.queue.push({ type: 'shift', shift: x.id }); }
  }
  if (S.craze && S.week === S.craze.until) G.news(S, `Audiences are tired of ${D.GENRES[S.craze.genre].name.toLowerCase()} films.`, 'bad');
  if (S.craze && S.week >= S.craze.until + D.CRAZE.after) S.craze = null;
  if (!S.craze && S.week > 40 && G.rnd(S) < 0.02) { const g = G.pick(S, Object.keys(D.GENRES)); S.craze = { genre: g, until: S.week + G.int(S, ...D.CRAZE.weeks) }; G.news(S, `Audiences suddenly can’t get enough ${D.GENRES[g].name.toLowerCase()} films.`, 'good'); }
}

/* ---------- streaming ---------- */
export const buyerName = (S) => (S.rivals[D.STREAM.buyer].owned ? S.otherBuyer || D.STREAM.other : S.rivals[D.STREAM.buyer].name);
/** What a streamer pays for a finished film, up front. They guess at quality, so the offer can be a bargain or a gift. */
export function streamOffer(S, p) {
  const guess = clamp(G.projectQuality(p) + ((p.id * 37) % 17) - 8), fr = S.franchises[p.script.franchise], recent = S.films.filter((f) => f.studio === 0 && f.fee && S.week - f.week < D.STREAM.tiredWeeks).length;
  return Math.round(D.SCALES[p.scale].budget * D.GENRES[p.genre].fx * (0.7 + clamp(p.star + p.starMod) * 0.01 + guess * 0.011) * (1 + (fr ? G.franchiseFuel(fr) * 0.004 : 0)) * (shift(S)?.stream || 1) * Math.max(0.4, 1 - recent * D.STREAM.tired) * 10) / 10;
}
/** Skip theaters. to: 'sell' takes the offer, 'own' puts the film on your service. */
export function streamFilm(S, pid, to) {
  const p = S.projects.find((x) => x.id === pid); if (!p || p.stage !== 'ready') return G.fail('That film isn’t finished.');
  if (to === 'own' && !S.service) return G.fail('You don’t have a streaming service.'); if (!['own', 'sell'].includes(to)) return G.fail('Pick who gets the film.');
  const pay = to === 'sell' ? streamOffer(S, p) : 0, f = G.openFilm(S, { ...G.filmFrom(S, p), mkt: 0, spend: 0, angle: 'story', rollout: 'wide', where: 'stream', on: to === 'own' ? S.service.name : buyerName(S), own: to === 'own' });
  S.projects.splice(S.projects.indexOf(p), 1);
  Object.assign(f, { status: 'closed', next: 0, theaters: 0, fee: pay, net: pay, home: 0, homeLeft: 0, profit: pay - f.budget });
  if (pay) G.pay(S, pay, 'Streaming sales');
  S.player.prestige = clamp(S.player.prestige + clamp((f.critics - 55) * 0.06, -2, 3));
  for (const x of [f.dir, ...f.cast]) { const q = S.people[x]; if (q) { q.films++; q.fame = clamp(q.fame + (f.audience - 58) * 0.08, 1, 99); } }
  const fr = S.franchises[f.franchise]; if (fr) { fr.strength = clamp(fr.strength * 0.8 + (f.audience - 45) * 0.3); fr.fatigue = clamp(fr.fatigue + 12); }
  G.news(S, `“${f.title}” goes straight to ${f.on}.`, 'you'); S.queue.push({ type: 'streamed', film: f.id }); return { ok: true, film: f };
}
/** How strong your library looks to subscribers. New and well-liked films count most, and films made for the service count more. */
export const appeal = (S) => sum(S.films.filter((f) => f.status === 'closed' && f.week > S.week - 520 && G.owns(S, f.studio) && !(f.where === 'stream' && !f.own)).map((f) => [0, 1, 2.2, 4][f.scale] * (f.audience / 60) ** 2 * Math.exp(-(S.week - f.week) / 130) * (f.own ? 2.5 : f.where === 'both' ? 1.5 : 1)));
export function serviceNumbers(S) {
  const target = 1.25 * appeal(S) ** 0.82 * (S.mood?.now === 'stream' ? 1.2 : 1), at = (subs) => subs * D.STREAM.price - D.STREAM.fixed - subs * D.STREAM.perSub;
  return { target, income: at(S.service?.subs || 0), later: at(target), breakEven: D.STREAM.fixed / (D.STREAM.price - D.STREAM.perSub) };
}
export function launchService(S, name) {
  const T = D.STREAM; if (S.service) return G.fail('You already have a service.');
  if (S.player.released < T.needFilms) return G.fail(`You need ${T.needFilms} films to fill a service. You have released ${S.player.released}.`);
  if (S.player.prestige < T.needPrestige) return G.fail(`You need ${T.needPrestige} prestige.`); if (S.player.cash < T.launch) return G.fail('Not enough cash.');
  G.pay(S, -T.launch, 'Streaming service'); S.service = { name: (name || '').trim().slice(0, 24) || `${S.player.name}+`, since: S.week, subs: 2, earned: -T.launch };
  G.news(S, `${S.player.name} launches its own streaming service, ${S.service.name}.`, 'good'); return G.OK;
}
export function closeService(S) { if (!S.service) return G.fail('You don’t have a service.'); G.news(S, `${S.service.name} shuts down.`, 'bad'); S.service = null; return G.OK; }
function service(S) { const s = S.service; if (!s) return; const n = serviceNumbers(S); G.pay(S, n.income, 'Streaming service'); s.earned += n.income; s.subs += (n.target - s.subs) * 0.03; }

/* ---------- creative choices ---------- */
export const fitOf = (genre, o) => (o.fits?.includes(genre) ? 1 : o.clash?.includes(genre) ? -5 : 0);
/** What the director would pick: something that suits the genre, with a personal streak. */
export function vision(S, genre) {
  const v = {}; for (const k in D.CHOICES) { const o = D.CHOICES[k].opts; v[k] = G.weighted(S, Object.keys(o), (x) => ({ 1: 4, 0: 1.5, '-5': 0 })[fitOf(genre, o[x])]); } return v;
}
export function choose(S, pid, key, val) {
  const p = S.projects.find((x) => x.id === pid), o = D.CHOICES[key]?.opts[val]; if (!p || !o) return G.fail('That isn’t an option.'); if (p.choice?.[key]) return G.fail('That’s already decided.');
  p.vision ||= vision(S, p.genre); (p.choice ||= {})[key] = val; p.mod += fitOf(p.genre, o) + (p.vision[key] === val ? D.FOLLOW : -D.OVERRULE); return G.OK;
}
/** Settle anything the player left open, the director's way. */
export function settle(S, p, keys = Object.keys(D.CHOICES)) { p.vision ||= vision(S, p.genre); for (const k of keys) if (!p.choice?.[k]) choose(S, p.id, k, p.vision[k]); }
export function onStage(S, p) { // called when shooting or editing begins
  const keys = p.stage === 'shoot' ? ['tone', 'rating'] : p.stage === 'post' ? ['ending'] : []; if (!keys.length || keys.every((k) => p.choice?.[k])) return;
  if (S.player.auto) settle(S, p, keys); else S.queue.push({ type: 'creative', project: p.id, keys });
}
/** Critic and audience points from the choices. Gambles are decided on opening night. */
export function taste(S, f) {
  const out = { crit: 0, fun: 0 }; if (!f.choice) return out;
  for (const k in f.choice) { const o = D.CHOICES[k].opts[f.choice[k]]; out.crit += o.crit || 0; out.fun += o.fun || 0; if (o.gamble) { const v = G.rnd(S) < 0.4 + f.q / 400 ? 8 : -7; (f.luck ||= {})[f.choice[k]] = v > 0; out.crit += v; if (o.gamble === 'both') out.fun += v; } }
  return out;
}
export function choiceQuote(S, f) { const l = Object.values(f.choice || {}).filter((x) => D.CHOICE_QUOTES[x]); if (!l.length) return null; const x = G.pick(S, l); return D.CHOICE_QUOTES[x][(f.luck?.[x] ?? f.critics >= 58) ? 0 : 1]; }

/* ---------- stars' lives ---------- */
const nameOf = (S, i) => S.people[i].name;
export const feudIn = (S, ids) => (S.feuds || []).find((f) => ids.includes(f.a) && ids.includes(f.b));
export const bondCut = (p) => 1 - D.LIFE.bond * (p.bond || 0);
const bond = (p, n) => { p.bond = clamp((p.bond || 0) + n, 0, 5); };
function startFeud(S, a, b, why) { if (a === b || feudIn(S, [a, b])) return; (S.feuds ||= []).push({ a, b, until: S.week + D.LIFE.feudWeeks }); G.news(S, `${nameOf(S, a)} and ${nameOf(S, b)} are feuding ${why}. Casting them together would be asking for trouble.`, 'bad'); }
export const projectOf = (S, pid) => S.projects.find((p) => [p.dir, ...p.cast].includes(pid));
/** The choices when someone is in a scandal, with what each costs. */
export function scandalTerms(S, q) {
  const p = S.people[q.person], pr = projectOf(S, q.person), base = G.fee(S, p, { market: true });
  const early = pr && ['pre', 'shoot'].includes(pr.stage), role = pr && (pr.dir === p.id ? 'director' : 'actor');
  const sub = early ? G.byRole(S, role).filter((x) => G.isFree(S, x) && x.id !== p.id && (role === 'director' || x.look === p.look) && ![pr.dir, ...pr.cast].includes(x.id)).sort((a, b) => Math.abs(a.fame + a.skill - p.fame - p.skill) - Math.abs(b.fame + b.skill - p.fame - p.skill))[0] : null;
  return { project: pr, stand: r2(Math.max(0.2, base * 0.2)), sub, recast: sub ? r2(G.fee(S, sub) * (pr.cast.indexOf(p.id) >= 2 ? D.ROLES[2].pay : 1) + pr.budget * (pr.stage === 'shoot' ? 0.15 : 0.03)) : 0, weeks: pr?.stage === 'shoot' ? 3 : 1 };
}
export function answerLife(S, q, a) {
  const p = S.people[q.person], d = G.dealOf(S, q.person);
  if (q.kind === 'raise') {
    if (!d) return G.OK;
    if (a === 'pay') { d.fee = raiseTo(S, p, d); bond(p, 1); } else if (a === 'refuse') { p.sulk = S.week + 78; bond(p, -2); G.news(S, `${p.name} is unhappy with their deal.`, 'bad'); } else if (a === 'release') { S.deals.splice(S.deals.indexOf(d), 1); G.news(S, `${p.name} leaves their deal with ${S.player.name}.`, 'you'); } else return G.fail('Pick an answer.');
    return G.OK;
  }
  const t = scandalTerms(S, q), pr = t.project;
  if (a === 'stand') { if (S.player.cash < t.stand) return G.fail('Not enough cash.'); G.pay(S, -t.stand, 'Publicity'); if (pr) pr.hype -= 3; p.fame = clamp(p.fame * 0.92, 1); bond(p, 2); }
  else if (a === 'quiet') { if (pr) pr.hype -= 10; p.fame = clamp(p.fame * 0.8, 1); bond(p, -1); }
  else if (a === 'recast') {
    if (!t.sub) return G.fail('Nobody can step in.'); if (S.player.cash < t.recast) return G.fail('Not enough cash.');
    G.pay(S, -t.recast, 'Production'); pr.total += t.recast; pr.spent += t.recast; pr.left += t.weeks; if (pr.dir === p.id) pr.dir = t.sub.id; else pr.cast[pr.cast.indexOf(p.id)] = t.sub.id;
    t.sub.busy = p.busy; p.busy = S.week; p.fame = clamp(p.fame * 0.75, 1); p.bond = 0; if (d) S.deals.splice(S.deals.indexOf(d), 1);
    const k = G.packageOf(S, { script: pr.script, dir: pr.dir, cast: pr.cast, loc: pr.loc, budget: pr.budget }); pr.parts = k.parts; pr.star = k.star; pr.base = k.q; G.news(S, `${t.sub.name} replaces ${p.name} in “${pr.title}”.`, 'you');
  } else return G.fail('Pick an answer.');
  return G.OK;
}
export const raiseTo = (S, p, d) => r2(d.fee + (G.fee(S, p, { market: true }) - d.fee) * 0.55);
function lives(S) {
  for (const f of [...(S.feuds || [])]) if (S.week >= f.until || S.people[f.a].gone || S.people[f.b].gone) { S.feuds.splice(S.feuds.indexOf(f), 1); if (S.week >= f.until) G.news(S, `${nameOf(S, f.a)} and ${nameOf(S, f.b)} have made up.`); }
  const L = (S.life ||= { last: 0 }); if (!S.player.released || S.week - L.last < D.LIFE.gap || G.rnd(S) >= D.LIFE.chance) return;
  L.last = S.week; const all = Object.values(S.people).filter((p) => !p.gone && p.role !== 'writer'), roll = G.rnd(S);
  if (roll < 0.45) {
    const mine = all.filter((p) => G.dealOf(S, p.id) || projectOf(S, p.id)), yours = mine.length && G.rnd(S) < 0.6, p = G.weighted(S, yours ? mine : all, (x) => 5 + x.fame), what = p.custom ? D.LIFE.mild : G.pick(S, D.LIFE.scandals); // never invent specifics about someone the player named
    G.news(S, `${p.name} ${what}.`, 'bad'); if (G.dealOf(S, p.id) || projectOf(S, p.id)) S.queue.push({ type: 'life', kind: 'scandal', person: p.id, what }); else p.fame = clamp(p.fame * 0.8, 1);
  } else if (roll < 0.72) { const a = G.weighted(S, all, (x) => 5 + x.fame), b = G.weighted(S, all.filter((x) => x !== a), (x) => 5 + x.fame); startFeud(S, a.id, b.id, 'in the press'); }
  else { const l = all.filter((p) => p.age > 44 && p.skill > 66 && p.fame < 40); if (l.length) { const p = G.pick(S, l); p.fame = clamp(p.fame + 28); G.news(S, `Everyone is talking about ${p.name} again. It’s the comeback of the year.`, 'good'); } }
}

/* ---------- shared universes ---------- */
export const universeOf = (S, fid) => (S.universes || []).find((u) => u.members.includes(fid));
export const linkable = (S) => Object.values(S.franchises).filter((f) => f.studio === 0 && f.strength >= D.UNIVERSE.strength && !universeOf(S, f.id));
export function createUniverse(S, name, ids) {
  const l = linkable(S).filter((f) => ids.includes(f.id)); if (l.length < 2) return G.fail('Pick at least two strong franchises.');
  (S.universes ||= []).push({ id: G.id(S), name: (name || '').trim().slice(0, 30) || `${l[0].name} Universe`, members: l.map((f) => f.id), heat: 20, films: [], last: -999 }); G.news(S, `${S.player.name} announces a shared universe: ${S.universes.at(-1).name}.`, 'good'); return G.OK;
}
export function joinUniverse(S, uid, fid) { const u = S.universes?.find((x) => x.id === uid); if (!u || !linkable(S).some((f) => f.id === fid)) return G.fail('That franchise can’t join.'); u.members.push(fid); return G.OK; }
/** Why a crossover can't be written yet, or ''. */
export function crossoverWhy(S, u) {
  const busy = [...S.scripts, ...S.projects.map((p) => p.script), ...S.writing].some((x) => x.universe === u.id), wait = D.UNIVERSE.gap - (S.week - u.last);
  return busy ? 'A crossover is already on its way.' : wait > 0 ? `Too soon after the last one. Wait ${wait} weeks.` : u.heat < D.UNIVERSE.heat ? `Audiences aren’t ready. Make well-liked films in these franchises until buzz reaches ${D.UNIVERSE.heat}.` : '';
}
export const universeFaces = (S, uid) => [...new Set((S.universes?.find((u) => u.id === uid)?.members || []).flatMap((m) => S.franchises[m].people))];
export const represented = (S, uid, ids) => (S.universes?.find((u) => u.id === uid)?.members || []).filter((m) => S.franchises[m].people.some((x) => ids.includes(x))).length;
export function crossoverPull(S, uid, ids) {
  const u = S.universes?.find((x) => x.id === uid); if (!u) return 0; const l = u.members.map((m) => G.franchiseFuel(S.franchises[m])).sort((a, b) => b - a);
  return Math.min(D.UNIVERSE.maxPull, l[0] + sum(l.slice(1)) * 0.6 + u.heat * 0.25) * (0.7 + 0.15 * Math.min(2, represented(S, uid, ids)));
}

/* ---------- after a film leaves theaters ---------- */
export function afterRun(S, f, before) { // before: each person's fame when the run ended, to spot breakouts
  const won = f.profit > 0, ids = [f.dir, ...f.cast];
  for (const x of ids) {
    const p = S.people[x]; if (!p || p.gone) continue; bond(p, won ? 1 : -1);
    if (won && f.audience > 62 && before[x] < 25 && !(S.player.found || []).some((y) => y.person === x)) { p.fame = clamp(p.fame + 18); bond(p, 1); (S.player.found ||= []).push({ person: x, name: p.name, film: f.id, week: S.week }); G.news(S, `You made a star. ${p.name} is suddenly in demand after “${f.title}”.`, 'good'); }
    const d = G.dealOf(S, x); if (d && G.fee(S, p, { market: true }) > d.fee * D.LIFE.raise && !d.asked) { d.asked = true; S.queue.push({ type: 'life', kind: 'raise', person: x }); }
  }
  if (!won && G.rnd(S) < 0.3) { const a = G.pick(S, ids), b = G.pick(S, ids.filter((x) => x !== a)); startFeud(S, a, b, `after “${f.title}” flopped`); }
  const open = f.choice && D.CHOICES.ending.opts[f.choice.ending]?.brand; if (open) { const fr = S.franchises[f.franchise]; if (fr) fr.strength = clamp(fr.strength + open); else f.tease = open; }
  const u = f.franchise && universeOf(S, f.franchise); if (u) u.heat = clamp(u.heat + clamp((f.audience - 50) * 0.9, -20, 25));
  const x = f.universe && S.universes.find((y) => y.id === f.universe);
  if (x) { const good = won && f.audience >= 58; for (const m of x.members) { const fr = S.franchises[m]; fr.strength = clamp(good ? fr.strength + 10 : fr.strength * 0.7); fr.fatigue = clamp(fr.fatigue + 18); } x.heat = good ? 55 : 0; G.news(S, good ? `The ${x.name} is bigger than ever.` : `“${f.title}” has hurt every franchise in the ${x.name}.`, good ? 'good' : 'bad'); }
}
export function weekly(S) { service(S); if (!S.guide) { industry(S); lives(S); } }

/* ---------- the museum ---------- */
export function museum(S) {
  const mine = S.films.filter((f) => f.studio === 0), done = mine.filter((f) => f.status === 'closed'), shown = done.filter((f) => f.where !== 'stream'), top = (l, v) => l.reduce((a, b) => (a && v(a) >= v(b) ? a : b), null);
  const trophies = S.awards.flatMap((a) => a.cats.map((c) => ({ year: a.year, cat: c.id, who: c.win.who, film: c.win.film }))).filter((t) => G.owns(S, S.films.find((f) => f.id === t.film).studio));
  const rec = (name, f, value) => f && { name, film: f, value };
  const records = [rec('Highest gross', top(shown, (f) => f.gross), 'gross'), rec('Biggest opening week', top(shown, (f) => f.weeks[0] || 0), 'open'), rec('Most profitable', top(done, (f) => f.profit), 'profit'), rec('Best reviewed', top(mine, (f) => f.critics), 'critics'), rec('Audience favorite', top(mine, (f) => f.audience), 'audience'), rec('Longest run', top(shown, (f) => f.weeks.length), 'weeks'), rec('Biggest flop', top(done.filter((f) => f.profit < 0), (f) => -f.profit), 'profit')].filter(Boolean);
  const years = []; for (let y = D.GAME.startYear; y <= G.yearOf(S.week); y++) { const l = mine.filter((f) => G.yearOf(f.week) === y), st = G.standings(S, y); years.push({ year: y, films: l, gross: S.player.year[y] || 0, rank: st.findIndex((x) => x.i === 0) + 1, of: st.length, wins: trophies.filter((t) => t.year === y).length }); }
  return { trophies, records, years: years.reverse(), found: S.player.found || [] };
}
