/* Screens and input for the GM game. All rules live in league.js. */
{
  const E = League, KEY = 'warroom-save-1', $ = s => document.querySelector(s), app = $('#app'), dlg = $('#dlg');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let L = null, tab = 'home', title = { team: 29, name: '' }, F = null, timer = 0, run = 0, storeOk = true, neg = null;
  const fresh = () => ({ pos: 'All', fpos: 'All', bpos: 'All', bsort: 'mine', bstar: false, n: 40, give: [], get: [], other: null, shop: null, stat: 'py', role: 'hc' }); let ui = fresh();

  // ---------- saving ----------
  const pack = () => JSON.stringify({ ...L, reel: null });
  const save = () => { try { localStorage.setItem(KEY, pack()); } catch (e) { if (storeOk) { storeOk = false; toast('This browser is not saving. Copy your save code under History.'); } } };
  const load = txt => { const d = JSON.parse(txt); if (!d || d.v !== 1 || !Array.isArray(d.teams) || !d.gm) throw 0; L = d; E.setNid(L); ui = fresh(); tab = 'home'; };
  const has = () => { try { return !!localStorage.getItem(KEY); } catch (e) { return false; } };
  let tt; const toast = m => { if (!m) return; const t = $('#toast'); t.textContent = m; try { if (t.matches(':popover-open')) t.hidePopover(); t.showPopover(); } catch (e) { /* plain fixed box */ } t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => { t.classList.remove('on'); try { t.hidePopover(); } catch (e) { /* already closed */ } }, 3400); };

  // ---------- bits ----------
  const T = i => L.teams[i], me = () => T(L.me), last = E.last, $m = n => `$${(+n).toFixed(1)}M`, off = () => !['season', 'playoffs'].includes(L.phase);
  const lum = h => { const n = parseInt(h.slice(1), 16); return (n >> 16) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114; }, on = h => lum(h) < 150 ? '#fff' : '#13211a';
  const helm = (t, flip) => `<svg class="helm" viewBox="0 0 60 50" aria-hidden="true"${flip ? ' style="transform:scaleX(-1)"' : ''}><path d="M6 30C4 12 17 3 31 3c14 0 23 9 24 22l-13 3c-3 1-4 3-3 6l1 6c-9 4-21 4-27 0-4-2-6-5-7-10z" fill="${t.c1}"/><path d="M31 3c14 0 23 9 24 22l-5 1C48 14 40 7 27 7 19 7 12 11 8 18 11 8 21 3 31 3z" fill="#fff" opacity=".18"/><path d="M12 11C20 5 40 3 49 14" fill="none" stroke="${t.c2}" stroke-width="4"/><circle cx="29" cy="30" r="4" fill="${t.c2}"/><path d="M40 33h17M41 40h14M55 26l2 7-2 7" fill="none" stroke="#7d8a83" stroke-width="2.6" stroke-linecap="round"/></svg>`;
  const ov = n => `<span class="ov ${n >= 84 ? 'a' : n >= 76 ? 'b' : n < 64 ? 'd' : ''}">${n}</span>`;
  const btn = (a, label, v = '', c = '', dis = '') => `<button data-a="${a}" data-v="${v}" class="${c}" ${dis ? `disabled title="${dis}"` : ''}>${label}</button>`;
  const lnk = p => `<button class="lnk" data-a="card" data-v="${p.id}">${p.n}</button>`;
  const rec = r => `${r.w}-${r.l}${r.t ? '-' + r.t : ''}`, mood = m => m >= 80 ? 'Fired up' : m >= 62 ? 'Good' : m >= 45 ? 'Flat' : 'Unhappy';
  const meter = (v, c = '') => `<div class="meter ${c || (v < 35 ? 'low' : '')}"><i style="width:${Math.max(0, Math.min(100, v))}%"></i></div>`;
  const opts = (list, cur) => list.map(([v, l]) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${l}</option>`).join('');
  const seg = (a, list, cur, label) => `<div class="seg" role="group" aria-label="${label}">${list.map(([v, l]) => `<button data-a="${a}" data-v="${v}" aria-pressed="${v === cur}">${l}</button>`).join('')}</div>`;
  const posBar = (a, cur) => seg(a, ['All', ...E.POS].map(p => [p, p]), cur, 'Position');
  const ord = n => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th'), clock = c => `${Math.floor(c / 60)}:${String(Math.floor(c % 60)).padStart(2, '0')}`;
  const ht = i => `${Math.floor(i / 12)}'${i % 12}"`;
  const who = id => { id = +id; for (const t of L.teams) { const p = t.ros.find(x => x.id === id); if (p) return { p, t }; } let p = L.fa.find(x => x.id === id); if (p) return { p }; p = L.cls.find(x => x.id === id); return p ? { p, cls: 1 } : null; };
  const setTeam = t => { const s = document.documentElement.style; s.setProperty('--c1', t.c1); s.setProperty('--c2', t.c2); s.setProperty('--on', on(t.c1)); };
  const STAT = { QB: s => `${s.pc || 0}/${s.pa || 0}, ${s.py || 0} yds, ${s.ptd || 0} TD, ${s.int || 0} INT`, RB: s => `${s.ra || 0} car, ${s.ry || 0} yds, ${s.rtd || 0} TD`, WR: s => `${s.rc || 0} rec, ${s.rey || 0} yds, ${s.retd || 0} TD`, OL: s => `${s.gs || 0} starts`, K: s => `${s.fgm || 0} of ${s.fga || 0} FG` };
  STAT.TE = STAT.WR; for (const p of ['DL', 'LB', 'CB', 'S']) STAT[p] = s => `${s.tk || 0} tkl, ${s.sk || 0} sacks, ${s.di || 0} INT`;
  const PLAN = { normal: ['Balanced', 'The best lineup plays.'], now: ['Win now', 'Starters play sharper. Young players develop slower.'], kids: ['Play the kids', 'Players under 25 get the snaps and grow faster. It costs you some games.'] };
  const phaseName = () => ({ season: `Week ${L.week + 1} of ${E.WEEKS}`, playoffs: 'Playoffs', review: 'Season review', resign: 'Expiring contracts', fa: `Free agency, day ${L.day} of 5`, combine: 'Combine and workouts', draft: 'The draft', camp: 'Training camp' }[L.phase]);
  const roundName = () => ['Wild card round', 'Divisional round', 'Conference finals', 'Championship'][L.po.round];

  // ---------- title ----------
  const magnet = (n, t, p, c = '') => `<div class="mag ${c}" style="background:${t.c1};color:${on(t.c1)}"><small>${n} ${t.ab}</small><b>${p.nm.split(' ').slice(1).join(' ')}</b><small>${p.pos}, ${p.col}</small></div>`;
  function titleScreen() {
    stop(); const D = E.newLeague('demo', 0), wall = D.cls.slice(0, 64).map((p, i) => magnet(i + 1, D.teams[(i * 13 + 5) % 32], { nm: p.n, pos: p.pos, col: p.col })).join(''), saved = has();
    app.innerHTML = `<div class="hero"><div class="wall" aria-hidden="true" style="background:#f3f5f1">${wall}</div><div class="cap"><h1>War room</h1><p>Scout them. Draft them. Trade them. Build a winner.</p></div></div>
    <div class="wrap pad">${saved ? `<div class="pane row"><h2>Your franchise is saved in this browser</h2><span class="push"></span>${btn('continue', 'Continue', '', 'go')}</div>` : ''}
    <div class="pane"><h2>Take over a front office</h2><div class="row" style="align-items:end"><label style="flex:1 1 220px" for="gm">GM name<input id="gm" maxlength="28" autocomplete="off" value="${esc(title.name)}"></label>${btn('new', 'Start as GM', '', 'go')}</div>
    <div class="teams">${E.TEAMS.map((t, i) => `<button data-a="pickteam" data-v="${i}" aria-pressed="${i === title.team}">${helm({ c1: t[3], c2: t[4] })}<b>${t[0]}</b><span>${t[1]}</span></button>`).join('')}</div>
    <p class="sm muted">Every team, college and player is fictional.${saved ? ' Starting over replaces the saved franchise.' : ''}</p>
    <details><summary>Load a save code</summary><div style="display:grid;gap:8px;padding-top:8px"><textarea id="code" rows="3" aria-label="Save code"></textarea>${btn('import', 'Load it', '', 'alt')}</div></details></div></div>`;
  }
  const stop = () => { clearTimeout(timer); if (F) { F.stop(); F = null; } };

  // ---------- shell ----------
  const TABS = { home: 'Front office', roster: 'Roster', scouting: 'Scouting', trades: 'Trades', market: 'Free agents', staff: 'Coaches', league: 'League', history: 'History' };
  function render() {
    if (!L) return titleScreen(); const t = me(); setTeam(t);
    const H = { season: officeS, playoffs: officeS, review: reviewS, resign: resignS, fa: faS, combine: combineS, draft: draftS, camp: campS }[L.phase];
    const body = { home: H, roster: rosterS, scouting: scoutS, trades: tradeS, market: marketS, staff: staffS, league: leagueS, history: historyS }[tab]();
    app.innerHTML = `<header class="top"><div class="wrap"><b>${t.city} ${t.name}</b><span>${rec(t.rec)}</span><span>${L.year}, ${phaseName()}</span><span class="push">Cap room ${$m(E.room(t))}</span></div></header>
      <nav aria-label="Sections"><div class="wrap">${Object.entries(TABS).map(([k, v]) => `<button data-a="tab" data-v="${k}" ${k === tab ? 'aria-current="page"' : ''}>${k === 'home' && off() ? { review: 'Review', resign: 'Contracts', fa: 'Free agency', combine: 'Combine', draft: 'Draft room', camp: 'Camp' }[L.phase] : v}${k === 'home' && L.inbox.length ? ` (${L.inbox.length})` : ''}</button>`).join('')}</div></nav><main class="wrap pad">${body}</main>`;
    if (!run) save();
  }

  // ---------- front office ----------
  const assetList = l => `<ul>${l.map(a => { const x = E.asset(L, a); return !x ? '' : a[0] === 'p' ? `<li>${lnk(x)} ${x.pos}, ${ov(x.ovr)} age ${x.age}, ${$m(x.c.s)} for ${x.c.y} yr</li>` : `<li><b>${E.label(L, a)}</b>${L.d && x.y === E.draftYear(L) ? '' : `, about #${Math.round(E.pickNo(L, x))} overall`}</li>`; }).join('')}</ul>`;
  const offerBox = (o, act, i) => { const c = T(o.c); return `<div class="msg"><b>The ${c.name} (${rec(c.rec)}) offer a trade</b><div class="gridc" style="gap:10px"><div><span class="muted sm">You get</span>${assetList(o.get)}</div><div><span class="muted sm">You send</span>${assetList(o.give)}</div></div><div class="row">${btn(act, 'Accept', i, 'sm')}${btn('counter', 'Counter', `${act}:${i}`, 'alt sm')}${act === 'mailyes' ? btn('mailno', 'Decline', i, 'alt sm') : ''}</div></div>`; };
  function mailBox() {
    return L.inbox.map(m => {
      if (m.k === 'trade') return offerBox(m, 'mailyes', m.id);
      const w = m.p && who(m.p); if (m.p && !w) return '';
      const s = m.k === 'extend' ? `${w.p.n}'s agent says his client has outplayed his deal and wants an extension.` : m.k === 'mad' ? `${w.p.n} (${w.p.pos}) is unhappy and wants to be moved.` : m.s;
      return `<div class="msg"><p>${s}</p><div class="row">${m.p ? btn('card', m.k === 'mad' ? 'See his card' : 'Open talks', m.p, 'sm') : ''}${m.k === 'seat' ? btn('tab', 'Go to coaches', 'staff', 'sm') : ''}${btn('mailno', 'Dismiss', m.id, 'alt sm')}</div></div>`;
    }).join('');
  }
  function lastGame() {
    const g = L.last; if (!g) return ''; const s = g.ids.indexOf(L.me); if (s < 0) return ''; const st = g.st.map(x => ({ p: (who(x.id) || {}).p, v: x.v })).filter(x => x.p), top = (k, n, f = () => 1) => st.filter(x => x.v[k] && f(x.p)).sort((a, b) => b.v[k] - a.v[k]).slice(0, n), l = [...top('py', 1), ...top('ry', 1, p => p.pos === 'RB'), ...top('rey', 1, p => p.pos !== 'RB'), ...top('sk', 1), ...top('tk', 1)].filter((x, i, a) => a.findIndex(y => y.p === x.p) === i);
    const r = (n, f) => `<tr><td>${n}</td>${[1, 0].map(i => `<td class="r">${f(g.ts[i])}</td>`).join('')}</tr>`;
    return `<section class="pane"><div class="row"><h2>Last game</h2>${L.reel && L.reel.length ? btn('film', 'Watch highlights', '', 'sm push') : ''}</div><table><thead><tr><th>${[1, 0].map(i => `<th class="r">${T(g.ids[i]).name}`).join('')}</tr></thead><tbody><tr><td><b>Score</b></td>${[1, 0].map(i => `<td class="r"><b>${g.sc[i]}</b></td>`).join('')}</tr>${r('Rushing yards', t => t.rush)}${r('Passing yards', t => t.pass)}${r('Turnovers', t => t.to)}</tbody></table><ul class="sm">${l.map(x => `<li>${x.p.n}: ${STAT[x.p.pos](x.v)}</li>`).join('')}</ul></section>`;
  }
  const standTable = (list, cut) => `<table><tbody>${list.map((x, i) => `<tr class="${x.id === L.me ? 'me' : ''} ${i === cut ? 'cut' : ''}"><td>${x.city} <span class="hide">${x.name}</span></td><td class="r">${rec(x.rec)}</td></tr>`).join('')}</tbody></table>`;
  const newsBox = n => `<section class="pane"><h2>Around the league</h2><ul class="sm">${L.news.slice(0, n || 9).map(x => `<li${x.hot ? ' style="font-weight:600"' : ''}>${x.s}</li>`).join('')}</ul></section>`;
  function campNews() { const c = L.camp; if (!c || L.week > 1) return ''; const f = l => l.map(x => { const w = who(x.id); return w ? `<li>${lnk(w.p)} ${w.p.pos}, <span class="${x.d > 0 ? 'up' : 'dn'}">${x.d > 0 ? '+' : ''}${x.d}</span> to ${w.p.ovr}</li>` : ''; }).join(''); return `<section class="pane"><h2>Camp report</h2><div class="gridc"><div><b>Improved</b><ul class="sm">${f(c.up) || '<li>Nobody of note</li>'}</ul></div><div><b>Slipped</b><ul class="sm">${f(c.dn) || '<li>Nobody of note</li>'}</ul></div></div></section>`; }
  function officeS() {
    const t = me(), g = E.myGame(L), po = L.phase === 'playoffs', hurt = t.ros.filter(p => p.inj), box = mailBox(); let main;
    const go = `<div class="row">${btn('adv', po ? `Play the ${roundName().toLowerCase()}` : `Play week ${L.week + 1}`, 1, 'go')}${!po && L.week < E.DEADLINE - 1 ? btn('adv', 'Sim to the trade deadline', E.DEADLINE - 1 - L.week, 'alt') : ''}${btn('adv', po ? 'Sim the playoffs' : 'Sim the rest of the season', po ? 9 : E.WEEKS - L.week, 'alt')}</div>`;
    if (g) main = `<h2>${po ? roundName() : 'This week'}</h2><div class="vs">${[[T(g[1]), 0], [T(g[0]), 1]].map(([x, h]) => { const o = E.strength(x); return `<div>${helm(x, h)}<b>${x.name}</b><span class="muted">${rec(x.rec)}, ${h ? 'home' : 'away'}</span><div class="sm">Offense ${ov(o.off)} Defense ${ov(o.def)}</div></div>`; }).join('<b>at</b>')}</div>${go}`;
    else main = `<h2>${L.po && L.po.bye && L.po.bye.includes(L.me) ? 'You have the first-round bye' : 'Your season is over'}</h2>${go}`;
    const nd = E.needs(t).slice(0, 3);
    return `<div class="gridc"><section class="pane" style="grid-column:1/-1">${main}</section>${box ? `<section class="pane"><h2>Inbox</h2>${box}</section>` : ''}${campNews()}${lastGame()}
      <section class="pane"><h2>State of the franchise</h2><div><div class="kv"><span>Owner trust</span><b>${Math.round(t.trust)}</b></div>${meter(t.trust)}</div><div class="kv"><span>Owner expects</span><b>${L.goal} wins</b><span>Head coach</span><b>${t.staff.hc.n}</b><span>Thinnest spots</span><b>${nd.join(', ')}</b><span>Roster</span><b>${t.ros.length} of ${E.MAXR}</b></div>
        <div class="sm"><b>Injured:</b> ${hurt.length ? hurt.map(p => `${last(p)} (${p.pos}, ${p.inj} wk)`).join(', ') : 'nobody'}</div><label for="plan">Your message to the coach<select id="plan" data-c="plan">${opts(Object.entries(PLAN).map(([k, v]) => [k, v[0]]), t.plan)}</select></label><p class="sm muted">${PLAN[t.plan][1]}</p></section>
      <section class="pane"><h2>${E.DIVS[t.div]}</h2>${standTable(E.division(L, t.div), 0)}</section>
      ${L.reports.length ? `<section class="pane"><h2>From your scouts</h2>${reportList(5)}</section>` : ''}${newsBox()}</div>`;
  }
  const reportList = n => L.reports.map(r => ({ r, w: who(r.p) })).filter(x => x.w && x.w.cls).slice(0, n).map(({ r, w }) => `<div class="sm">${lnk(w.p)} ${w.p.pos}, ${w.p.col}<br>${r.s} <span class="muted">${r.by}</span></div>`).join('');

  // ---------- player card ----------
  function skillBars(p, v) {
    return `<div class="sk">${E.SKILLS[p.pos].map((n, i) => { const x = v ? v.sk[i] : p.sk[i], s = v ? v.s : 0, a = Math.max(0, (x - s - 40) / 59 * 100), b = Math.min(100, (x + s - 40) / 59 * 100); return `<span>${n}</span><div class="bar">${v ? `<i class="fz" style="left:${a}%;width:${b - a}%"></i><i class="pt" style="left:${(x - 40) / 59 * 100}%"></i>` : `<i style="left:0;width:${Math.max(2, (x - 40) / 59 * 100)}%"></i>`}</div><span class="num">${v ? `${Math.max(35, x - s)} to ${Math.min(99, x + s)}` : x}</span>`; }).join('')}</div>`;
  }
  const fact = (l, v) => `<div><b>${v}</b><span class="sm muted">${l}</span></div>`;
  function openCard(id) { neg = null; ui.card = +id; stop(); dlg.className = ''; drawCard(); if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
  function drawCard() {
    const w = who(ui.card); if (!w) { dlg.close(); return; } const { p, t, cls } = w, mine = t && t.id === L.me, k = t || (cls ? { c1: '#13211a' } : { c1: '#53635a' });
    const head = `<div class="chead" style="--k:${k.c1};--kt:${on(k.c1)}"><div><h2 id="dt">${p.n}</h2><span>${p.pos}, ${cls ? `${p.col} (${p.reg})` : t ? `${t.city} ${t.name}` : 'free agent'}, age ${p.age}</span></div>${btn('close', 'Close', '', 'alt sm push')}</div>`;
    let b;
    if (cls) {
      const v = E.view(p), meas = ['combine', 'draft'].includes(L.phase) && p.rk <= 220, clock_ = L.phase === 'draft' && E.onClock(L).t === L.me;
      b = `<div class="facts">${fact('Your grade', E.letter(v.g))}${fact('Now', `${v.ovr} ±${v.s}`)}${fact('Ceiling', `${v.pot} ±${v.s}`)}${fact('Public rank', p.rk)}${fact('Scouted', p.k + '%')}</div>
        <p>${ht(p.ht)}, ${p.wt} lb. ${meas ? `Ran a ${p.forty.toFixed(2)} forty. ` : ''}${E.college(L, p)}.</p>${skillBars(p, v)}<p class="sm muted">Dark marks are your scouts' best guess. The light band shows how unsure they are.</p>
        <div class="kv"><span>Character</span><b>${E.knowChar(p) ? E.CHAR[p.chr][0] : 'Unknown. Interview him or scout past 55%'}</b><span>Durability</span><b>${E.knowMed(p) ? (p.frag > 1.6 ? 'Medical red flag' : p.frag > 1.15 ? 'Some history' : 'Clean') : 'Unknown. Work him out or scout past 70%'}</b><span>Fit in your scheme</span><b>${E.knowChar(p) ? fitWord(me(), p) : 'Needs more scouting'}</b></div>
        <div class="row">${clock_ ? btn('draft', `Draft ${last(p)}`, p.id, 'go') : ''}${btn('star', p.star ? 'Remove star' : 'Star him', p.id, 'alt')}${L.phase === 'season' ? btn('send', 'Send a scout', p.id, '', L.scouts.some(s => s.f.m === 'p' && s.f.v === p.id) ? 'A scout is on him' : '') : ''}${btn('ivw', `Interview (${L.iv} left)`, p.id, 'alt', p.ivd ? 'Done' : L.iv ? '' : 'None left')}${L.phase === 'combine' ? btn('work', `Private workout (${L.wo} left)`, p.id, 'alt', p.wod ? 'Done' : L.wo ? '' : 'None left') : ''}</div>`;
    } else {
      const can = mine || !t, talk = can && !(mine && L.phase === 'review') && L.phase !== 'draft' ? negBox(p, mine) : '';
      b = `<div class="facts">${fact('Rating', p.ovr)}${fact(p.age > 27 ? 'Ceiling' : 'Ceiling (est.)', E.potView(p))}${p.c ? fact('Salary', $m(p.c.s)) + fact('Years left', p.c.y) : fact('Wants about', $m(E.want(L, p)))}${mine ? fact('Mood', mood(p.mor)) : ''}</div>${skillBars(p)}
        <div class="kv"><span>This season</span><b>${STAT[p.pos](p.s)}</b><span>Health</span><b>${p.inj ? `<span class="dn">Out ${p.inj} weeks</span>` : p.frag > 1.6 && mine ? 'Healthy, injury prone' : 'Healthy'}</b>${mine ? `<span>Character</span><b>${E.CHAR[p.chr][0]}</b><span>Fit in your scheme</span><b>${fitWord(me(), p)}</b><span>Cost to release</span><b>${p.c.y > 0 ? $m(p.c.g * p.c.y) + ' dead money' : 'Nothing'}</b>` : ''}${p.dr ? `<span>Drafted</span><b>${p.dr.y}, #${p.dr.n} by ${T(p.dr.t).ab}</b>` : ''}</div>
        ${p.log ? `<div class="scroll"><table><tbody>${p.log.map(x => `<tr><td>${x.y}</td><td>${x.t}</td><td>${ov(x.o)}</td><td>${STAT[p.pos](x.s)}</td></tr>`).join('')}</tbody></table></div>` : ''}${talk}
        <div class="row">${mine ? btn('shopp', 'Shop him for offers', p.id, 'alt', p.c.y < 1 ? 'Contract expired' : '') + btn('addgive', 'Add to a trade', p.id, 'alt') + btn('cut', 'Release', p.id, 'alt') : t ? btn('addget', 'Trade for him', p.id, 'go') : ''}${mine && p.c.y <= 0 && L.phase === 'resign' ? btn('tag', `Tag him, one year at ${$m(E.tagCost(p))}`, p.id, 'alt', L.tag ? 'Tag already used' : '') : ''}</div>`;
    }
    dlg.innerHTML = `${head}<div class="card">${b}</div>`; if (neg) negUp();
  }
  const fitWord = (t, p) => { const f = E.fit(t, p); return f > 1.5 ? 'Great fit' : f > .4 ? 'Good fit' : f < -1.5 ? 'Poor fit' : f < -.4 ? 'Awkward fit' : 'Neutral'; };
  function negBox(p, mine) {
    const m = E.market(p), base = mine ? m : E.want(L, p), hi = Math.max(3, Math.ceil(base * 1.8 * 2) / 2); if (!neg || neg.id !== p.id) neg = { id: p.id, s: Math.round(base * 10) / 10, y: E.prefers(p), g: .4 };
    return `<section class="msg"><h3>${mine ? 'Extend his contract' : 'Make an offer'}</h3><div class="sl"><label for="ns">Salary per year</label><b id="nsv"></b><input type="range" id="ns" data-n="s" min=".9" max="${hi}" step=".1" value="${neg.s}"></div><div class="sl"><label for="ny">Years</label><b id="nyv"></b><input type="range" id="ny" data-n="y" min="1" max="5" step="1" value="${neg.y}"></div><div class="sl"><label for="ng">Guaranteed</label><b id="ngv"></b><input type="range" id="ng" data-n="g" min="0" max="1" step=".05" value="${neg.g}"></div>
      <div><div class="kv"><span>His interest</span><b id="niv"></b></div><div id="nib"></div></div><div class="row">${btn('offer', 'Make the offer', p.id, 'go')}<span class="sm muted">${3 - (L.neg[p.id] || 0)} offers before he stops listening. Cap room ${$m(E.room(me()))}.</span></div></section>`;
  }
  function negUp() { const w = who(neg.id); if (!w || !$('#ns')) return; const i = E.interest(L, w.p, neg.s, neg.y, neg.g); $('#nsv').textContent = $m(neg.s); $('#nyv').textContent = neg.y; $('#ngv').textContent = `${Math.round(neg.g * 100)}%, ${$m(neg.s * neg.y * neg.g)}`; $('#niv').textContent = i >= .995 ? 'He would sign' : i > .93 ? 'Close' : i > .8 ? 'Listening' : 'Not interested'; $('#nib').innerHTML = meter(i * 75, i >= .995 ? 'ok' : i > .8 ? ' ' : 'low'); }

  // ---------- roster ----------
  function rosterS() {
    const t = me(), o = E.strength(t);
    return `<section class="pane"><div class="row"><h2>Roster</h2><span>Offense ${ov(o.off)} Defense ${ov(o.def)}</span><span class="push muted">${t.ros.length} players, ${$m(E.payroll(t))} of $${E.CAP}M${t.dead ? `, ${$m(t.dead)} dead` : ''}</span></div>${posBar('rpos', ui.pos)}
      <div class="scroll"><table><thead><tr><th>Player<th>Rating<th class="hide">Ceiling<th>Age<th>Salary<th>Years<th class="hide">Mood<th class="hide">This season</tr></thead><tbody>${(ui.pos === 'All' ? E.POS : [ui.pos]).flatMap(pos => E.depth(t, pos).map((p, i) => `<tr><td>${lnk(p)}<div class="sm muted">${pos}${i < E.START[pos] ? ', starter' : ''}${p.inj ? `, <span class="dn">out ${p.inj} wk</span>` : ''}</div></td><td>${ov(p.ovr)}</td><td class="hide">${E.potView(p)}</td><td>${p.age}</td><td>${$m(p.c.s)}</td><td class="${p.c.y <= 1 ? 'dn' : ''}">${p.c.y}</td><td class="hide">${mood(p.mor)}</td><td class="hide sm">${STAT[pos](p.s)}</td></tr>`)).join('')}</tbody></table></div><p class="sm muted">The coaches set the lineup. Pick a player to extend, shop, trade or release him.</p></section>`;
  }
  function marketS() {
    const l = L.fa.filter(p => !p.inj && (ui.fpos === 'All' || p.pos === ui.fpos)).sort((a, b) => b.ovr - a.ovr).slice(0, 50), t = me();
    return `<section class="pane"><h2>Free agents</h2>${posBar('fpos', ui.fpos)}<div class="scroll"><table><thead><tr><th>Player<th>Rating<th class="hide">Ceiling<th>Age<th>Wants<th>Vs. your starter<th></tr></thead><tbody>${l.map(p => { const st = E.starters(t, p.pos).slice(-1)[0], d = st ? p.ovr - st.ovr : 99; return `<tr><td>${lnk(p)}<div class="sm muted">${p.pos}</div></td><td>${ov(p.ovr)}</td><td class="hide">${E.potView(p)}</td><td>${p.age}</td><td>${$m(E.want(L, p))}</td><td class="${d > 0 ? 'up' : ''}">${d === 99 ? 'empty' : (d > 0 ? '+' : '') + d}</td><td class="r">${btn('card', 'Talk', p.id, 'sm')}</td></tr>`; }).join('') || '<tr><td>Nobody left at this position.</td></tr>'}</tbody></table></div></section>`;
  }

  // ---------- scouting ----------
  const measured = () => ['combine', 'draft'].includes(L.phase);
  function boardList() { return L.cls.filter(p => (ui.bpos === 'All' || p.pos === ui.bpos) && (!ui.bstar || p.star)).map(p => ({ p, v: E.view(p) })).sort((a, b) => ui.bsort === 'public' ? a.p.rk - b.p.rk : ui.bsort === 'ceil' ? b.v.pot - a.v.pot : b.v.g - a.v.g); }
  function board() {
    const all = boardList(), mine = L.phase === 'draft' && E.onClock(L).t === L.me, m = measured();
    return `<section class="pane"><div class="row"><h2>Your board</h2><span class="push"></span>${seg('bsort', [['mine', 'My grades'], ['public', 'Public rank'], ['ceil', 'Ceiling']], ui.bsort, 'Sort')}${btn('bstar', ui.bstar ? 'Show all' : 'Starred only', '', 'alt sm')}</div>${posBar('bpos', ui.bpos)}
      <div class="scroll"><table><thead><tr><th><th>Prospect<th>Grade<th>Now<th>Ceiling<th>Public<th class="hide">${m ? 'Forty' : 'Season'}<th class="hide">Scouted<th></tr></thead><tbody>${all.slice(0, ui.n).map(({ p, v }) => `<tr><td><button class="star" data-a="star" data-v="${p.id}" aria-pressed="${!!p.star}" aria-label="Star ${p.n}">${p.star ? '★' : '☆'}</button></td><td>${lnk(p)}<div class="sm muted">${p.pos}, ${p.col}</div></td><td><b>${E.letter(v.g)}</b></td><td class="num">${v.ovr}<span class="muted sm hide"> ±${v.s}</span></td><td class="num">${v.pot}<span class="muted sm hide"> ±${v.s}</span></td><td class="num">${p.rk}</td><td class="hide sm">${m ? (p.rk <= 220 ? p.forty.toFixed(2) : 'not invited') : E.college(L, p)}</td><td class="hide num">${p.k}%</td><td class="r mv">${mine ? btn('draft', 'Draft', p.id, 'sm go') : ui.bsort === 'mine' ? `${btn('up', '↑', p.id)} ${btn('down', '↓', p.id)}` : ''}</td></tr>`).join('') || '<tr><td>Nobody matches.</td></tr>'}</tbody></table></div>${all.length > ui.n ? btn('more', 'Show more', '', 'alt') : ''}</section>`;
  }
  function scoutS() {
    if (!L.cls.length) return `<section class="pane"><h2>The next class arrives when the season starts</h2><p>${L.phase === 'camp' ? 'Undrafted players are on the free agent list.' : ''}</p></section>`;
    const foc = s => opts([['pos:All', 'Top prospects'], ['star:1', 'My starred players'], ...E.POS.map(p => ['pos:' + p, p + 's']), ...Object.keys(E.REGIONS).map(r => ['reg:' + r, r]), ...(s.f.m === 'p' && who(s.f.v) ? [['p:' + s.f.v, `Only ${who(s.f.v).p.n}`]] : [])], `${s.f.m}:${s.f.v}`);
    return `<div class="gridc"><section class="pane"><h2>Your scouts</h2>${L.phase === 'season' ? '<p class="sm muted">Each week every scout looks at six players in his area, or takes one long look at a single player.</p>' : '<p class="sm muted">Scouts are home for the offseason. Interviews and workouts are what you have left.</p>'}${L.scouts.map(s => `<label for="sc${s.id}"><span class="kv"><span>${s.n}</span><span>Eye ${ov(s.r)}</span></span><select id="sc${s.id}" data-c="focus" data-v="${s.id}" ${L.phase === 'season' ? '' : 'disabled'}>${foc(s)}</select></label>`).join('')}</section>
      <section class="pane"><h2>Latest reports</h2>${reportList(8) || '<p class="muted">Reports come in after each week.</p>'}</section></div>${board()}`;
  }

  // ---------- trades ----------
  function tradeS() {
    if (ui.other == null || ui.other === L.me) ui.other = (L.me + 1) % 32; const o = T(ui.other), nd = E.needs(o).slice(0, 3);
    ui.give = ui.give.filter(a => held(a, L.me)); ui.get = ui.get.filter(a => held(a, ui.other));
    const side = (t, key) => `<div class="assets"><table><tbody>${E.picksOf(L, t).map(k => ['k' + k.id, `<b>${E.label(L, 'k' + k.id)}</b> <span class="sm muted">about #${Math.round(E.pickNo(L, k))}</span>`, '', '']).concat(t.ros.slice().sort((a, b) => b.ovr - a.ovr).map(p => ['p' + p.id, `${lnk(p)} <span class="sm muted">${p.pos}, ${p.age}</span>`, ov(p.ovr), `${$m(p.c.s)}, ${p.c.y} yr`])).map(([id, n, r, c]) => `<tr><td><label><input type="checkbox" id="${key}-${id}" data-c="${key}" data-v="${id}" ${ui[key].includes(id) ? 'checked' : ''} aria-label="${E.label(L, id)}"><span>${n}</span></label></td><td>${r}</td><td class="r sm">${c}</td></tr>`).join('')}</tbody></table></div>`;
    const dead = L.phase === 'playoffs' || L.phase === 'season' && L.week >= E.DEADLINE;
    return `${dead ? '<section class="pane"><b>The trade deadline has passed. Trades reopen after the season.</b></section>' : ''}${ui.shop ? `<section class="pane"><div class="row"><h2>Offers for ${E.label(L, ui.shop.a)}</h2>${btn('shopx', 'Clear', '', 'alt sm push')}</div>${ui.shop.o.map((x, i) => offerBox(x, 'shopyes', i)).join('') || '<p>Nobody made an offer.</p>'}</section>` : ''}
      <section class="pane"><div class="row"><h2>Trade desk</h2><b id="tv" class="push"></b></div><div id="tm"></div><div class="row">${btn('trade', 'Propose it', '', 'go')}${btn('sweet', 'What would it take?', '', '')}${btn('tclear', 'Clear', '', 'alt')}</div></section>
      <div class="gridc"><section class="pane"><h2>You send</h2><p class="sm muted" style="min-height:44px">${me().name}, cap room ${$m(E.room(me()))}</p>${side(me(), 'give')}</section><section class="pane"><h2>You get</h2><select id="other" data-c="other" aria-label="Trade partner">${opts(L.teams.filter(t => t.id !== L.me).sort((a, b) => a.city < b.city ? -1 : 1).map(t => [t.id, `${t.city} ${t.name} (${rec(t.rec)})`]), ui.other)}</select><p class="sm muted">They need ${nd.join(', ')}. Cap room ${$m(E.room(o))}.</p>${side(o, 'get')}</section></div>`;
  }
  const held = (a, t) => { const x = E.asset(L, a); return x && (a[0] === 'k' ? x.t === t : T(t).ros.includes(x)); };
  function tradeUp() { if (!$('#tv')) return; const v = E.verdict(L, T(ui.other), ui.give, ui.get); $('#tv').textContent = v.why; $('#tm').innerHTML = meter(v.r * 75, v.ok ? 'ok' : v.r > .6 ? ' ' : 'low'); }

  // ---------- coaches ----------
  const cBars = (c, k) => { const v = E.coachView(c, k); return ['Game planning', 'Player development', 'Leadership'].map((n, i) => `<div class="kv sm"><span>${n}</span><span>${k || c.k ? ov(v[i]) : `about ${ov(v[i])}`}</span></div>`).join(''); };
  const sch = c => c.role === 'oc' ? `Runs the ${E.OFFS[c.sch][0].toLowerCase()}` : c.role === 'dc' ? `Runs the ${E.DEFS[c.sch][0].toLowerCase()}` : '';
  function staffS() {
    const s = me().staff;
    return `<section class="pane"><div class="row"><h2>Staff budget</h2><b class="push">${$m(E.staffCost(L))} of $${E.BUDGET}M</b></div>${meter(E.staffCost(L) / E.BUDGET * 100, E.staffCost(L) > E.BUDGET - 1 ? 'low' : ' ')}<p class="sm muted">Firing someone under contract keeps part of his pay on your budget${L.buy ? `. You are paying ${$m(L.buy)} to people you let go` : ''}. A scheme change shifts which players fit.</p></section>
      <div class="gridc">${Object.keys(E.ROLE).map(r => { const c = s[r]; return `<section class="pane"><h2>${E.ROLE[r]}</h2><div><b>${c.n}</b>${c.int ? ' (interim)' : ''}<div class="sm muted">Age ${c.age}. ${sch(c)}${r === 'hc' ? `${c.w}-${c.l} with you` : ''}. ${$m(c.s)}, ${Math.max(0, c.y)} yr left</div></div>${cBars(c, 1)}<div class="row">${c.int ? (r === 'hc' ? btn('keepint', 'Give him the job', '', 'sm') : '') : btn('fire', 'Fire', r, 'alt sm')}${r !== 'hc' && s.hc.int && !c.int ? btn('promote', 'Promote to head coach', r, 'sm') : ''}</div></section>`; }).join('')}</div>
      <section class="pane"><div class="row"><h2>Coaches available</h2><span class="muted">${L.ci} interviews left</span></div>${seg('role', Object.entries(E.ROLE), ui.role, 'Role')}<div class="gridc">${L.pool.filter(c => c.role === ui.role).map(c => `<div class="msg" style="border-top:1px solid var(--line);padding-top:12px"><div><b>${c.n}</b><div class="sm muted">Age ${c.age}. ${sch(c)}${sch(c) ? '. ' : ''}Wants ${$m(E.coachPay(c))}</div></div>${cBars(c)}<div class="row">${c.k ? '' : btn('meet', 'Interview', c.id, 'alt sm', L.ci ? '' : 'None left')}${btn('hire', 'Hire', c.id, 'sm', s[ui.role].int ? '' : 'Fire your current one first')}</div></div>`).join('')}</div><p class="sm muted">Ratings are rough until you interview a coach. You can hire once the job is open or held by an interim.</p></section>
      <div class="gridc"><section class="pane"><h2>Scouts</h2>${L.scouts.map(x => `<div class="row"><span>${x.n} ${ov(x.r)} <span class="sm muted">${$m(x.s)}</span></span>${btn('sfire', 'Let go', x.id, 'alt sm push', L.scouts.length < 2 ? 'Keep at least one' : '')}</div>`).join('')}</section><section class="pane"><h2>Scouts for hire</h2>${L.spool.map(x => `<div class="row"><span>${x.n} ${ov(x.r)} <span class="sm muted">${$m(x.s)}</span></span>${btn('shire', 'Hire', x.id, 'sm push')}</div>`).join('') || '<p class="muted">Nobody right now.</p>'}</section></div>`;
  }

  // ---------- league and history ----------
  const LEAD = { py: 'Passing yards', ptd: 'Touchdown passes', ry: 'Rushing yards', rey: 'Receiving yards', retd: 'Receiving touchdowns', sk: 'Sacks', di: 'Interceptions', tk: 'Tackles' };
  function leagueS() {
    const all = L.teams.flatMap(t => t.ros.map(p => [p, t])).filter(([p]) => p.s[ui.stat]).sort((a, b) => b[0].s[ui.stat] - a[0].s[ui.stat]).slice(0, 12), P = L.po;
    return `${P ? `<section class="pane"><h2>Playoff field</h2><div class="gridc">${P.seeds.map((s, c) => `<div><b>${E.CONFS[c]}</b><ol style="margin:0;padding-left:22px">${s.map(i => `<li${P.alive[c].includes(i) ? ' style="font-weight:700"' : ' class="muted"'}>${T(i).name} (${rec(T(i).rec)})</li>`).join('')}</ol></div>`).join('')}</div></section>` : ''}<div class="gridc">${E.DIVS.map((n, d) => `<section class="pane"><h3>${n}</h3>${standTable(E.division(L, d), 0)}</section>`).join('')}
      <section class="pane"><h2>Leaders</h2><select id="stat" data-c="stat" aria-label="Statistic">${opts(Object.entries(LEAD), ui.stat)}</select><table><tbody>${all.map(([p, t]) => `<tr class="${t.id === L.me ? 'me' : ''}"><td>${lnk(p)} <span class="sm muted">${p.pos}, ${t.ab}</span></td><td class="r">${p.s[ui.stat]}</td></tr>`).join('') || '<tr><td>No games played yet.</td></tr>'}</tbody></table></section>
      <section class="pane"><h2>Your schedule</h2><table><tbody>${L.sched.map((w, i) => { const g = w.find(x => x.includes(L.me)), h = g[0] === L.me, o = T(g[h ? 1 : 0]), r = L.res.find(x => x.w === i && !x.po && x.ids.includes(L.me)), a = r && r.sc[h ? 0 : 1], b = r && r.sc[h ? 1 : 0]; return `<tr class="${i === L.week && L.phase === 'season' ? 'me' : ''}"><td>${i + 1}</td><td>${h ? 'vs' : 'at'} ${o.name}</td><td class="r">${r ? `<span class="${a > b ? 'up' : a < b ? 'dn' : ''}">${a > b ? 'W' : a < b ? 'L' : 'T'}</span> ${a}-${b}` : rec(o.rec)}</td></tr>`; }).join('')}</tbody></table></section>${newsBox(20)}</div>`;
  }
  function historyS() {
    const g = L.gm, d = E.draftees(L), ys = [...new Set(d.map(x => x.p.dr.y))].sort((a, b) => b - a);
    return `<div class="gridc"><section class="pane"><h2>${esc(g.n)}, GM</h2><div class="facts">${fact('Career record', `${g.w}-${g.l}${g.t ? '-' + g.t : ''}`)}${fact('Titles', g.titles)}${fact('Seasons', g.yrs)}</div><table><tbody>${L.hist.map(h => `<tr><td>${h.y}</td><td>${T(h.me).ab} ${h.rec}</td><td class="sm">Champion: ${T(h.champ).name}</td></tr>`).join('') || '<tr><td>Your first season is under way.</td></tr>'}</tbody></table></section>
      <section class="pane"><h2>Your save</h2><p class="sm muted">The game saves in this browser as you play. Copy a save code to move it somewhere else.</p><div class="row">${btn('export', 'Copy save code', '', 'alt')}${btn('quit', 'Main menu', '', 'alt')}</div><textarea id="out" rows="3" readonly hidden aria-label="Save code"></textarea></section></div>
      <section class="pane"><h2>How your draft picks turned out</h2>${ys.map(y => `<h3>${y}</h3><div class="scroll"><table><tbody>${d.filter(x => x.p.dr.y === y).sort((a, b) => a.p.dr.n - b.p.dr.n).map(({ p, t }) => `<tr><td>#${p.dr.n}</td><td>${lnk(p)} <span class="sm muted">${p.pos}</span></td><td>${ov(p.ovr)}</td><td class="sm">${t ? t.id === L.me ? 'With you' : t.name : 'Free agent'}</td></tr>`).join('')}</tbody></table></div>`).join('') || '<p class="muted">Your first draft is still ahead of you.</p>'}</section>`;
  }

  // ---------- offseason ----------
  function reviewS() {
    const r = L.review, c = T(L.champ), a = L.awards, aw = (n, x) => x ? `<div class="kv"><span>${n}</span><b>${x.n}, ${x.pos}, ${T(x.t).ab}</b></div>` : '';
    return `<div class="gridc"><section class="pane" style="grid-column:1/-1"><h2>${r.fired ? 'The owner has let you go' : r.won ? 'You built a champion!' : `${c.city} wins the title`}</h2><p>You finished ${r.w}-${r.l}${r.t ? '-' + r.t : ''} against a goal of ${r.goal} wins${r.won ? ' and won it all' : r.made ? ' and made the playoffs' : ' and missed the playoffs'}. Owner trust is ${Math.round(me().trust)}.</p>
      ${r.fired ? `<p>Four teams want to talk.</p><div class="row">${L.offers.map(i => btn('job', `${T(i).city} (${rec(T(i).rec)})`, i, 'go')).join('')}</div>` : `<p>This is the time to change coaches. Once you move on, other teams start hiring.</p><div class="row">${btn('toresign', 'On to contracts', '', 'go')}${btn('tab', 'Review your coaches', 'staff', 'alt')}</div>`}</section>
      <section class="pane"><h2>Awards</h2>${aw('Most valuable player', a.mvp)}${aw('Defensive player', a.dpoy)}${aw('Rookie of the year', a.roy)}</section>${r.gone.length ? `<section class="pane"><h2>Retired</h2><ul class="sm">${r.gone.slice(0, 14).map(x => `<li>${x}</li>`).join('')}</ul></section>` : ''}${newsBox()}</div>`;
  }
  function resignS() {
    const l = me().ros.filter(p => p.c.y <= 0).sort((a, b) => b.ovr - a.ovr);
    return `<section class="pane"><div class="row"><h2>Expiring contracts</h2><span class="push"></span>${btn('tofa', 'Open free agency', '', 'go')}</div><p class="muted">Anyone you do not sign or tag hits the market. Your cap room of ${$m(E.room(me()))} still counts their old salaries.</p><div class="scroll"><table><thead><tr><th>Player<th>Rating<th>Age<th class="hide">Mood<th>Made<th>Market<th></tr></thead><tbody>${l.map(p => `<tr><td>${lnk(p)}<div class="sm muted">${p.pos}</div></td><td>${ov(p.ovr)}</td><td>${p.age}</td><td class="hide">${mood(p.mor)}</td><td>${$m(p.c.s)}</td><td>${$m(E.market(p))}</td><td class="r">${btn('card', 'Talk', p.id, 'sm')}</td></tr>`).join('') || '<tr><td>Everyone is signed.</td></tr>'}</tbody></table></div></section>`;
  }
  const faS = () => `<section class="pane"><div class="row"><h2>Free agency, day ${L.day} of 5</h2><span class="push"></span>${btn('faday', L.day < 5 ? 'End the day' : 'Close free agency', '', 'go')}</div><p class="muted">Prices start high and fall every day, but other teams sign players each night. Thinnest spots: ${E.needs(me()).slice(0, 4).join(', ')}.</p></section>${marketS()}${newsBox(12)}`;
  const combineS = () => `<section class="pane"><div class="row"><h2>Combine and private workouts</h2><span class="push"></span>${btn('todraft', 'Start the draft', '', 'go')}</div><p>Times are in. You have <b>${L.iv} interviews</b> to learn about character and <b>${L.wo} private workouts</b> for a long look at a player. Open a prospect to use them. You pick ${E.picksOf(L, me()).filter(k => k.y === L.year + 1).slice(0, 4).map(k => '#' + Math.round(E.pickNo(L, k))).join(', ')}.</p></section>${board()}`;
  function draftS() {
    const k = E.onClock(L), mine = k.t === L.me, d = L.d, r0 = (k.r - 1) * 32, next = d.order.findIndex((id, i) => i >= d.i && L.pk.find(x => x.id === id).t === L.me), my = d.done.filter(x => x.t === L.me);
    const wall = Array.from({ length: 32 }, (_, i) => { const n = r0 + i, x = d.done[n], o = L.pk.find(q => q.id === d.order[n]); return x ? magnet(x.n, T(x.t), x, x.t === L.me ? 'mine' : '') : `<div class="mag ${n === d.i ? 'now' : 'empty'}"><small>${n + 1}</small><b>${T(o.t).ab}</b></div>`; }).join('');
    return `<section class="pane"><div class="row"><h2>Round ${k.r}, pick ${d.i + 1}</h2><b>${mine ? 'You are on the clock' : `${T(k.t).city} is on the clock`}</b><span class="push"></span>${mine ? btn('auto', 'Let the scouts pick', '', 'alt') : `${btn('run', run ? 'Pause' : 'Run the draft', '', 'go')}${btn('tomine', next < 0 ? 'Finish the draft' : `Skip to my pick (${next - d.i})`, '', 'alt')}`}</div>
      <div class="wall">${wall}</div><p class="sm muted">Thinnest spots: ${E.needs(me()).slice(0, 4).join(', ')}. ${next < 0 ? 'You have no picks left.' : ''} ${mine ? '' : `Want to move up? ${btn('callup', `Call ${T(k.t).city} about this pick`, k.t, 'alt sm')}`}</p>${my.length ? `<p class="sm"><b>Your picks:</b> ${my.map(x => `#${x.n} ${x.nm} (${x.pos})`).join(', ')}</p>` : ''}</section>
      ${mine && L.offersIn.length ? `<section class="pane"><h2>Teams want to trade up</h2>${L.offersIn.map((o, i) => offerBox(o, 'downyes', i)).join('')}</section>` : ''}${board()}`;
  }
  function campS() {
    const c = L.card, why = E.campCheck(L), t = me(), cut = t.ros.filter(p => !p.dr || p.dr.y !== L.year + 1).sort((a, b) => a.ovr - b.ovr).slice(0, 14);
    return `<div class="gridc"><section class="pane"><h2>Training camp</h2><p>Get to ${E.MAXR} players and under the cap, then open the season. Undrafted rookies are on the free agent list.</p>${why ? `<p class="dn"><b>${why}</b></p>` : ''}<div class="row">${btn('newseason', `Start the ${L.year + 1} season`, '', 'go', why)}${t.ros.length > E.MAXR ? btn('autocut', 'Let the coaches make the cuts', '', 'alt') : ''}</div></section>
      <section class="pane"><h2>Draft report card: ${c.g}</h2><p class="sm muted">Graded against the public rankings. The real answer takes a few years.</p><table><tbody>${c.picks.map(x => { const w = who(x.id); return `<tr><td>#${x.n}</td><td>${w ? lnk(w.p) : x.nm} <span class="sm muted">${x.pos}</span></td><td class="r sm">public rank ${x.rk}</td></tr>`; }).join('') || '<tr><td>You traded every pick away.</td></tr>'}</tbody></table></section>
      <section class="pane"><h2>On the bubble</h2><table><tbody>${cut.map(p => `<tr><td>${lnk(p)} <span class="sm muted">${p.pos}, ${p.age}</span></td><td>${ov(p.ovr)}</td><td class="r">${btn('cutnow', 'Release', p.id, 'alt sm')}</td></tr>`).join('')}</tbody></table></section></div>`;
  }

  // ---------- highlight film ----------
  function film() {
    const [h, a] = L.last.ids.map(T), reel = L.reel; let i = 0; stop(); dlg.className = 'film'; ui.card = null;
    dlg.innerHTML = `<div class="chead"><div><h2 id="dt">${a.name} at ${h.name}</h2><span id="fs"></span></div>${btn('close', 'Close', '', 'alt sm push')}</div><div class="stage"><canvas id="cv" role="img" aria-label="Highlight on the field"></canvas><div class="call"><p id="say"></p></div></div><div class="card"><div class="row">${btn('fnext', 'Next play')}<span class="sm muted" id="fn"></span></div></div>`;
    if (!dlg.open) dlg.showModal(); F = FieldView($('#cv')); F.speed = 1.1;
    const show = () => {
      clearTimeout(timer); if (!F) return; if (i >= reel.length) { $('#say').textContent = `Final: ${a.name} ${L.last.sc[1]}, ${h.name} ${L.last.sc[0]}`; $('#say').hidden = false; $('#fn').textContent = 'End of film'; i = 0; return; }
      const { was, ev, now } = reel[i++], kick = ev.k === 'kickoff', tr = was.phase === 'try'; $('#fs').textContent = `${was.q > 4 ? 'OT' : ord(was.q)} ${clock(ev.c)}, ${a.ab} ${was.score[1]} ${h.ab} ${was.score[0]}`; $('#fn').textContent = `Play ${i} of ${reel.length}`; $('#say').hidden = true;
      F.scene({ home: h.c1, c: [h.c1, '#f4f4ef'], c2: [h.c2, a.c1], hat: [h.c1, a.c1], off: ev.off, ball: ev.from, dist: ev.dist || 10, k: ev.k === 'fg' || tr ? 'fg' : ev.k, plain: kick || tr, call: ev.call, def: ev.def, snap: 1 });
      timer = setTimeout(() => F && F.play(ev, () => { if (!F) return; $('#say').textContent = ev.txt; $('#say').hidden = false; $('#fs').textContent = `${was.q > 4 ? 'OT' : ord(was.q)}, ${a.ab} ${now[1]} ${h.ab} ${now[0]}`; timer = setTimeout(show, 2600); }), 900);
    }; ui.next = show; show();
  }

  // ---------- actions ----------
  let sure = ''; const twice = (k, m) => { if (sure === k) { sure = ''; return true; } sure = k; toast(m); setTimeout(() => { if (sure === k) sure = ''; }, 4500); return false; };
  const b64 = s => btoa(unescape(encodeURIComponent(s))), un64 = s => decodeURIComponent(escape(atob(s)));
  const top = () => scrollTo(0, 0), redo = () => { render(); if (dlg.open && ui.card) drawCard(); return 1; };
  const doTrade = (c, give, get) => { const v = E.verdict(L, T(c), give, get); if (!v.ok) { toast(v.why); return false; } E.swap(L, T(c), give, get); ui.give = []; ui.get = []; ui.shop = null; if (L.phase === 'draft') clockUp(); toast('Trade done.'); return true; };
  const clockUp = () => { if (L.phase === 'draft') L.offersIn = E.onClock(L).t === L.me ? E.downOffers(L) : []; };
  const pause = () => { if (run) { clearTimeout(run); run = 0; } };
  function tick() { if (!L || L.phase !== 'draft' || E.onClock(L).t === L.me) { run = 0; if (L) { clockUp(); render(); } return; } E.cpuTake(L); if (L.phase !== 'draft' || E.onClock(L).t === L.me) { run = 0; clockUp(); if (L.phase === 'draft') toast('You are on the clock.'); render(); return; } run = setTimeout(tick, 420); if (tab === 'home') render(); }
  const boardMove = (id, d) => { const l = L.cls.map(p => ({ p, g: E.view(p).g })).filter(x => (ui.bpos === 'All' || x.p.pos === ui.bpos) && (!ui.bstar || x.p.star)).sort((a, b) => b.g - a.g), i = l.findIndex(x => x.p.id === +id), n = l[i + d]; if (i >= 0 && n) l[i].p.adj += n.g - l[i].g - d * .01; };
  const A = {
    pickteam(v) { title.team = +v; document.querySelectorAll('.teams button').forEach((b, i) => b.setAttribute('aria-pressed', i === title.team)); return 1; },
    new() { if (has() && !twice('new', 'This replaces your saved franchise. Press Start again to confirm.')) return 1; title.name = $('#gm').value.trim(); L = E.newLeague(title.name || 'Riley', title.team); tab = 'home'; ui = fresh(); top(); },
    continue() { try { load(localStorage.getItem(KEY)); top(); } catch (e) { L = null; toast('That save could not be read.'); return 1; } },
    import() { try { load(un64($('#code').value.trim())); toast('Franchise loaded.'); top(); } catch (e) { L = null; toast('That is not a valid save code.'); return 1; } },
    export() { const c = b64(pack()), o = $('#out'); o.hidden = false; o.value = c; o.select(); if (navigator.clipboard) navigator.clipboard.writeText(c).then(() => toast('Save code copied.'), () => toast('Copy the code from the box.')); return 1; },
    quit() { pause(); save(); L = null; top(); }, tab(v) { tab = v; ui.n = 40; if (dlg.open) dlg.close(); },
    rpos(v) { ui.pos = v; }, fpos(v) { ui.fpos = v; }, bpos(v) { ui.bpos = v; ui.n = 40; }, bsort(v) { ui.bsort = v; }, bstar() { ui.bstar = !ui.bstar; }, more() { ui.n += 60; }, role(v) { ui.role = v; },
    adv(v) { const ph = L.phase, f = []; let n = +v; while (n-- > 0 && L.phase === ph) { f.push(...E.autoFill(L)); E.advance(L); } if (f.length) toast(`Emergency moves: ${f.slice(0, 3).join(', ')}`); if (off()) tab = 'home'; top(); },
    card(v) { openCard(v); return 1; }, close() { dlg.close(); return 1; }, film() { film(); return 1; }, fnext() { ui.next(); return 1; },
    star(v) { const w = who(v); w.p.star = w.p.star ? 0 : 1; return redo(); }, up(v) { boardMove(v, -1); }, down(v) { boardMove(v, 1); },
    send(v) { const s = L.scouts.filter(x => x.f.m !== 'p').sort((a, b) => b.r - a.r)[0]; if (!s) { toast('Every scout is already on a single player.'); return 1; } s.f = { m: 'p', v: +v }; toast(`${s.n} is on him until the book is done.`); return redo(); },
    ivw(v) { E.interview(L, who(v).p); return redo(); }, work(v) { E.workout(L, who(v).p); return redo(); },
    offer(v) { const p = who(v).p, r = E.offer(L, p, neg.s, neg.y, neg.g); if (r.ok) { toast(`${p.n} signs.`); neg = null; L.inbox = L.inbox.filter(m => m.p !== p.id); } else toast(r.no); return redo(); },
    tag(v) { const w = E.useTag(L, who(v).p); toast(w || 'Tagged.'); return redo(); },
    cut(v) { const p = who(v).p; if (!twice('cut' + v, `Press Release again to cut ${p.n}.`)) return 1; E.release(L, me(), p); toast(`${p.n} released.`); dlg.close(); }, cutnow(v) { const p = who(v).p; E.release(L, me(), p); toast(`${p.n} released.`); },
    autocut() { const t = me(); let n = 0; while (t.ros.length > E.MAXR && n++ < 40) { const p = t.ros.filter(q => E.byPos(t, q.pos).length > E.TEMPLATE[q.pos]).sort((a, b) => a.ovr * .6 + a.pot * .4 - b.ovr * .6 - b.pot * .4)[0]; if (!p) break; E.release(L, t, p); } },
    shopp(v) { ui.shop = { a: 'p' + v, o: E.shop(L, 'p' + v) }; tab = 'trades'; dlg.close(); top(); if (!ui.shop.o.length) toast('Nobody made an offer.'); }, shopx() { ui.shop = null; },
    shopyes(v) { const o = ui.shop.o[v]; if (!doTrade(o.c, o.give, o.get)) return 1; },
    addgive(v) { ui.give = [...new Set([...ui.give, 'p' + v])]; tab = 'trades'; dlg.close(); top(); }, addget(v) { const w = who(v); if (ui.other !== w.t.id) ui.get = []; ui.other = w.t.id; ui.get = [...new Set([...ui.get, 'p' + v])]; tab = 'trades'; dlg.close(); top(); },
    trade() { if (!doTrade(ui.other, ui.give, ui.get)) return 1; }, tclear() { ui.give = []; ui.get = []; },
    sweet() { if (!ui.get.length) { toast('Pick what you want from them first.'); return 1; } const g = E.sweeten(L, T(ui.other), ui.give, ui.get); if (!g) { const w = ui.give.length && E.tradeProblem(L, T(ui.other), ui.give, ui.get); toast(w || 'They do not see a deal here.'); return 1; } const add = g.filter(a => !ui.give.includes(a)); ui.give = g; toast(add.length ? `They want ${add.map(a => E.label(L, a)).join(', ')}.` : 'They already like it.'); },
    mailyes(v) { const m = L.inbox.find(x => x.id === +v); if (doTrade(m.c, m.give, m.get)) L.inbox = L.inbox.filter(x => x !== m); }, mailno(v) { L.inbox = L.inbox.filter(x => x.id !== +v); },
    counter(v) { const [k, i] = v.split(':'), o = k === 'mailyes' ? L.inbox.find(x => x.id === +i) : k === 'shopyes' ? ui.shop.o[i] : L.offersIn[i]; ui.other = o.c; ui.give = o.give.slice(); ui.get = o.get.slice(); ui.shop = null; tab = 'trades'; top(); },
    downyes(v) { const o = L.offersIn[v]; if (!doTrade(o.c, o.give, o.get)) return 1; }, callup(v) { pause(); ui.other = +v; ui.give = []; ui.get = ['k' + E.onClock(L).id]; tab = 'trades'; top(); },
    fire(v) { const c = me().staff[v]; if (!twice('fire' + v, `Press Fire again to let ${c.n} go.`)) return 1; E.fire(L, v); ui.role = v; }, meet(v) { E.meet(L, L.pool.find(c => c.id === +v)); }, hire(v) { const c = L.pool.find(x => x.id === +v), w = E.hire(L, c); toast(w || `${c.n} is hired.`); if (w) return 1; },
    promote(v) { const w = E.promote(L, v); toast(w || 'Promoted. You need a new coordinator.'); if (!w) ui.role = v; }, keepint() { toast(E.keepInterim(L) || 'He has the job.'); },
    sfire(v) { L.scouts = L.scouts.filter(s => s.id !== +v); }, shire(v) { const s = L.spool.find(x => x.id === +v); toast(E.hireScout(L, s) || `${s.n} joins your scouts.`); },
    job(v) { E.takeJob(L, +v); ui.give = []; ui.get = []; top(); }, toresign() { E.toResign(L); top(); }, tofa() { const n = me().ros.filter(p => p.c.y <= 0 && p.ovr >= 78).length; if (n && !twice('fa', `${n} good player${n > 1 ? 's' : ''} would leave. Press again to go ahead.`)) return 1; E.toFA(L); top(); }, faday() { E.faDay(L); top(); }, todraft() { E.toDraft(L); clockUp(); ui.bsort = 'mine'; top(); },
    draft(v) { const p = who(v).p; if (E.onClock(L).t !== L.me) return 1; E.take(L, p); toast(`You take ${p.n}, ${p.pos}.`); if (dlg.open) dlg.close(); clockUp(); top(); }, auto() { A.draft(E.myBest(L).id); }, run() { if (run) pause(); else run = setTimeout(tick, 50); },
    tomine() { pause(); while (L.phase === 'draft' && E.onClock(L).t !== L.me) E.cpuTake(L); clockUp(); }, newseason() { E.nextSeason(L); tab = 'home'; ui = fresh(); top(); }
  };
  const C = {
    plan(v, el) { me().plan = el.value; render(); $('#plan').focus(); }, other(v, el) { ui.other = +el.value; ui.get = []; render(); $('#other').focus(); }, stat(v, el) { ui.stat = el.value; render(); $('#stat').focus(); },
    give(v, el) { tog('give', v, el.checked); }, get(v, el) { tog('get', v, el.checked); }, focus(v, el) { const s = L.scouts.find(x => x.id === +v), [m, ...r] = el.value.split(':'); s.f = { m, v: m === 'p' ? +r[0] : r.join(':') }; save(); }
  };
  const tog = (k, a, o) => { ui[k] = ui[k].filter(x => x !== a).concat(o ? a : []); tradeUp(); };
  const click = e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; if (b.closest('label')) e.preventDefault(); if (!A[b.dataset.a](b.dataset.v)) { render(); tradeUp(); } else tradeUp(); };
  app.addEventListener('click', click); dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); else click(e); }); dlg.addEventListener('close', () => { stop(); ui.card = null; neg = null; });
  dlg.addEventListener('input', e => { const k = e.target.dataset.n; if (k && neg) { neg[k] = +e.target.value; negUp(); } });
  app.addEventListener('change', e => { const b = e.target.closest('[data-c]'); if (b) { C[b.dataset.c](b.dataset.v, b); tradeUp(); } });
  // A republished page reloads: go straight back into the franchise that was open.
  let resume = false; try { resume = sessionStorage.getItem('warroom-open') === '1'; } catch (e) { /* no storage */ }
  addEventListener('pagehide', () => { if (L && run) save(); try { sessionStorage.setItem('warroom-open', L ? '1' : '0'); } catch (e) { /* no storage */ } });
  if (resume) try { load(localStorage.getItem(KEY)); } catch (e) { L = null; }
  render();
}
