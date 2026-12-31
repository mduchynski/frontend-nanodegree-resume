// The names file: a plain text list players can edit to change who is in the game. Read here, stored by platform.js.
import * as D from './data.js';

const STUDIOS = [...D.RIVALS.map((r) => r.name), D.STREAM.other];
// Section titles, with the job and portrait style each one stands for.
const SECTIONS = { studios: null, actors: ['actor', 'm'], actresses: ['actor', 'f'], directors: ['director'], writers: ['writer'] };
export const LIMIT = 200000; // characters

const HELP = `# Names for Greenlight: Movie Mogul
#
# Change or add names below, one on each line. Lines that start with # are ignored.
# People you list appear in new games. The game invents everyone else.
#
# You can add details after a name, in any order. Leave them out and the game decides.
#     Jane Example | fame 90 | skill 85 | age 41
# Fame and skill go up to 99. For directors and writers you can also add "woman" or "man" to choose the portrait.
`;
const body = (lists, studios = {}) => `${HELP}
[Studios]
# Change the name to the right of the = sign.
# Couchside is the streaming service that buys films if you take over Bingeworks.
${STUDIOS.map((s) => `${s} = ${studios[s] || s}`).join('\n')}

[Actors]
${lists.actors}
[Actresses]
${lists.actresses}
[Directors]
${lists.directors}
[Writers]
${lists.writers}`;
export const TEMPLATE = body({ actors: '', actresses: '', directors: '', writers: '' });

/** Write out everyone in a game, most famous first, so players can swap names and keep the star power. */
export function fromGame(S, studios) {
  const list = (role, look) => Object.values(S.people).filter((p) => !p.gone && p.role === role && (!look || p.look === look)).sort((a, b) => b.fame - a.fame).map((p) => `${p.name} | fame ${Math.round(p.fame)} | skill ${p.skill} | age ${p.age}${look ? '' : p.look === 'f' ? ' | woman' : ' | man'}\n`).join('');
  return body({ actors: list('actor', 'm'), actresses: list('actor', 'f'), directors: list('director'), writers: list('writer') }, studios);
}

const clean = (s) => s.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e]/g, '').replace(/\s+/g, ' ').trim();
/** Read the file. Lines that make no sense are skipped and reported, never fatal. */
export function parse(text) {
  const out = { studios: {}, people: [], problems: [] }, seen = new Set(); let sec = null;
  const bad = (i, why) => out.problems.push(`Line ${i + 1}: ${why}`);
  String(text || '').slice(0, LIMIT).replace(/^\ufeff/, '').split(/\r\n|\r|\n/).forEach((raw, i) => {
    const line = clean(raw); if (!line || line[0] === '#') return;
    const h = line.match(/^\[(.*)\]$/); if (h) { const k = h[1].trim().toLowerCase(); sec = Object.hasOwn(SECTIONS, k) ? k : null; if (!sec) bad(i, `there is no section called “${h[1]}”.`); return; }
    if (!sec) return bad(i, 'this isn’t under a section, so it was skipped.');
    if (sec === 'studios') {
      const at = line.indexOf('='), from = clean(line.slice(0, at)), to = clean(line.slice(at + 1)), key = STUDIOS.find((s) => s.toLowerCase() === from.toLowerCase());
      if (at < 0 || !key) return bad(i, 'keep the original studio name on the left of the = sign.'); if (!to || to.length > 30) return bad(i, 'studio names need 1 to 30 characters.');
      if (to !== key) out.studios[key] = to; return;
    }
    const [name, ...rest] = line.split('|').map(clean), p = { name, role: SECTIONS[sec][0] }; if (SECTIONS[sec][1]) p.look = SECTIONS[sec][1];
    if (!name || name.length > 40) return bad(i, 'names need 1 to 40 characters.'); if (seen.has(name.toLowerCase())) return bad(i, `${name} is listed twice.`);
    for (const r of rest) {
      const m = r.match(/^(fame|skill|age)\s*[:=]?\s*(\d{1,3})$/i), w = r.toLowerCase();
      if (m) { const [lo, hi] = { fame: [1, 99], skill: [22, 99], age: [18, 90] }[m[1].toLowerCase()]; p[m[1].toLowerCase()] = Math.max(lo, Math.min(hi, +m[2])); }
      else if (w === 'woman' || w === 'man') p.look = w === 'woman' ? 'f' : 'm'; else if (r) bad(i, `“${r}” wasn’t understood.`);
    }
    seen.add(name.toLowerCase()); out.people.push(p);
  });
  return out;
}
export const rosterOf = (N) => { const r = { actor: [], director: [], writer: [] }; for (const p of N.people) r[p.role].push({ ...p }); return r; };

// Text that mentions people or studios by name is stored in the save, so a rename has to reach it.
function rewrite(S, map) {
  if (!map.size) return; const re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${[...map.keys()].sort((a, b) => b.length - a.length).map((k) => k.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('|')})(?![\\p{L}\\p{N}])`, 'gu'), fix = (t) => (typeof t === 'string' ? t.replace(re, (m) => map.get(m)) : t);
  for (const n of S.news) n.text = fix(n.text);
  for (const f of S.films) { for (const r of f.reviews || []) r.text = fix(r.text); }
  for (const q of S.queue) for (const k of ['title', 'text']) if (q[k]) q[k] = fix(q[k]);
}
/** Studio names follow the file every time a game is opened. */
export function applyStudios(S, N) {
  const map = new Map(); S.rivals.forEach((r, i) => { const to = N.studios[D.RIVALS[i].name] || D.RIVALS[i].name; if (r.name !== to) map.set(r.name, to); r.name = to; });
  S.otherBuyer = N.studios[D.STREAM.other]; rewrite(S, map);
}
/** Give people in a game that has already started the names in the file. Only the name changes, not the career. Returns how many changed. */
export function renamePeople(S, N) {
  const listed = new Set(N.people.map((p) => p.name)), map = new Map(), left = { actor: [], director: [], writer: [] };
  const pool = Object.values(S.people).filter((p) => !p.gone && !listed.has(p.name)).sort((a, b) => b.fame - a.fame);
  for (const e of [...N.people].sort((a, b) => (b.fame || 0) - (a.fame || 0))) {
    if (S.names[e.name]) continue;
    const l = pool.filter((p) => p.role === e.role && (!e.look || p.look === e.look)), off = (p) => (e.fame ? Math.abs(p.fame - e.fame) : 0) + (e.skill ? Math.abs(p.skill - e.skill) : 0) + (e.age ? Math.abs(p.age - e.age) / 10 : 0);
    const p = l.length ? l.reduce((a, b) => (off(b) < off(a) ? b : a)) : null; if (!p) { left[e.role].push({ ...e }); continue; }
    pool.splice(pool.indexOf(p), 1); map.set(p.name, e.name); delete S.names[p.name]; S.names[e.name] = 1; p.name = e.name; p.custom = true;
  }
  for (const f of S.films) if (f.names) for (const k of ['dir', 'writer']) f.names[k] = map.get(f.names[k]) || f.names[k];
  for (const f of S.films) if (f.names) f.names.cast = f.names.cast.map((x) => map.get(x) || x);
  for (const x of S.player.found || []) x.name = map.get(x.name) || x.name;
  rewrite(S, map); S.roster = left; return map.size;
}
