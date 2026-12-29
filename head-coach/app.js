/* Screens and input. All rules live in engine.js. */
{
  const E = Engine, KEY = 'headset-save-1', $ = s => document.querySelector(s), app = $('#app');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let L = null, G = null, tab = 'office', ui = { pos: 'QB', fpos: 'All', dpos: 'All', gv: [], gt: [], other: null, stat: 'py' }, title = { team: 0, name: '' };
  let S = { off: true, def: true, speed: 1.4, tempo: 'normal' }, F = null, busy = false, lastEv = null, talk = null, rec = null, timer = 0, storeOk = true;

  // ---------- saving ----------
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ L, G, S })); } catch (e) { if (storeOk) { storeOk = false; toast('This browser is not saving. Copy your save code under Staff.'); } } };
  const load = txt => { const d = JSON.parse(txt); if (!d || !d.L || !Array.isArray(d.L.teams) || d.L.v !== 1) throw 0; L = d.L; G = d.G || null; S = { ...S, ...d.S }; E.setNid(L); };
  let tt; const toast = m => { if (!m) return; const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3200); };

  // ---------- bits ----------
  const me = () => L.teams[L.me], T = id => L.teams[id];
  const dark = h => { const n = parseInt(h.slice(1), 16); return (n >> 16) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114 < 150; };
  const on = h => dark(h) ? '#fff' : '#13211a';
  const helm = (t, flip) => `<svg class="helm" viewBox="0 0 60 50" aria-hidden="true"${flip ? ' style="transform:scaleX(-1)"' : ''}><path d="M6 30C4 12 17 3 31 3c14 0 23 9 24 22l-13 3c-3 1-4 3-3 6l1 6c-9 4-21 4-27 0-4-2-6-5-7-10z" fill="${t.c1}"/><path d="M31 3c14 0 23 9 24 22l-5 1C48 14 40 7 27 7 19 7 12 11 8 18 11 8 21 3 31 3z" fill="#fff" opacity=".18"/><path d="M12 11C20 5 40 3 49 14" fill="none" stroke="${t.c2}" stroke-width="4"/><circle cx="29" cy="30" r="4" fill="${t.c2}"/><path d="M40 33h17M41 40h14M55 26l2 7-2 7" fill="none" stroke="#7d8a83" stroke-width="2.6" stroke-linecap="round"/></svg>`;
  const ov = n => `<span class="ov ${n >= 84 ? 'a' : n >= 76 ? 'b' : n < 64 ? 'd' : ''}">${n}</span>`;
  const btn = (a, label, v = '', c = '', dis = '') => `<button data-a="${a}" data-v="${v}" class="${c}" ${dis ? `disabled title="${dis}"` : ''}>${label}</button>`;
  const rec3 = r => `${r.w}-${r.l}${r.t ? '-' + r.t : ''}`, $m = n => `$${n.toFixed(1)}M`;
  const mood = m => m >= 80 ? 'Fired up' : m >= 64 ? 'Good' : m >= 48 ? 'Flat' : 'Unhappy';
  const meter = (v, low = 35) => `<div class="meter ${v < low ? 'low' : ''}"><i style="width:${v}%"></i></div>`;
  const PER = { praise: 'Responds to praise', push: 'Responds to a challenge', steady: 'Even keel' };
  const ord = n => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
  const clock = c => `${Math.floor(c / 60)}:${String(Math.floor(c % 60)).padStart(2, '0')}`;
  const qn = q => q <= 4 ? ord(q) : 'OT' + (q > 5 ? q - 4 : '');
  const opts = (list, cur) => list.map(([v, l]) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${l}</option>`).join('');
  const setTeam = t => { const s = document.documentElement.style; s.setProperty('--c1', t.c1); s.setProperty('--c2', t.c2); s.setProperty('--on', on(t.c1)); };
  const roundName = () => ['Conference semifinal', 'Conference final', 'Championship'][L.playoffs.round];
  const colors = (h, a) => ({ home: h.c1, c: [h.c1, '#f4f4ef'], c2: [h.c2, a.c1], hat: [h.c1, a.c1] });
  const stopField = () => { clearTimeout(timer); if (F) { F.stop(); F = null; } };

  // ---------- title ----------
  let demo = null;
  function titleScreen() {
    stopField(); let has = false; try { has = !!localStorage.getItem(KEY); } catch (e) { /* no storage */ }
    app.innerHTML = `<div class="hero"><canvas id="cv" aria-hidden="true"></canvas><div><h1>Headset</h1><p>Plan the week. Call the plays. Keep your job.</p></div></div>
    <div class="wrap pad">${has ? `<div class="pane row"><h2>Your career is saved in this browser</h2><span class="push"></span>${btn('continue', 'Continue career', '', 'go')}</div>` : ''}
    <div class="pane"><h2>Take over a team</h2><div class="row"><label style="flex:1 1 220px" for="coach">Coach name<input id="coach" maxlength="28" autocomplete="off" placeholder="Coach" value="${esc(title.name)}"></label>${btn('new', 'Start career', '', 'go')}</div>
    <div class="teams">${E.TEAMS.map((t, i) => `<button data-a="pickteam" data-v="${i}" aria-pressed="${i === title.team}">${helm({ c1: t[3], c2: t[4] })}<b>${t[0]}</b><span>${t[1]}</span></button>`).join('')}</div>
    <p class="sm muted">Every team and player is fictional. ${has ? 'Starting a new career replaces the saved one.' : ''}</p>
    <details><summary>Load a save code</summary><div style="display:grid;gap:8px;padding-top:8px"><textarea id="code" rows="3" aria-label="Save code"></textarea>${btn('import', 'Load it', '', 'alt')}</div></details></div></div>`;
    F = FieldView($('#cv')); F.speed = 1;
    const D = E.newLeague('demo', 0); const loop = () => {
      if (!F || !$('.hero')) return; const h = E.ri(0, 7), a = E.ri(8, 15), g = E.newGame(D, h, a); g.phase = 'play'; g.ball = E.ri(28, 60); g.poss = E.ri(0, 1);
      const off = E.pick(['zone', 'toss', 'slants', 'curls', 'pa', 'verts', 'flood', 'power']), from = g.ball, s = g.poss, ev = E.step(D, g, { off }); if (ev.k === 'flag') return loop();
      const base = { ...colors(D.teams[h], D.teams[a]), off: s, ball: from, dist: 10, call: off, def: ev.def, snap: 1 }; F.scene(base); timer = setTimeout(() => F && F.play(ev, () => timer = setTimeout(loop, 1300)), 1300);
    }; loop();
  }

  // ---------- shell ----------
  const TABS = { office: 'Office', roster: 'Roster', market: 'Free agents', trade: 'Trades', staff: 'Staff', league: 'League' };
  function render() {
    if (!L) return titleScreen();
    if (G) return gameScreen();
    stopField(); setTeam(me()); const t = me(), P = { review: reviewS, resign: resignS, fa: faS, draft: draftS, camp: campS };
    const body = P[L.phase] && tab === 'office' ? P[L.phase]() : ({ office: officeS, roster: rosterS, market: marketS, trade: tradeS, staff: staffS, league: leagueS }[tab] || officeS)();
    const when = L.phase === 'season' ? `Week ${L.week + 1} of ${E.WEEKS}` : L.phase === 'playoffs' ? 'Playoffs' : 'Offseason';
    app.innerHTML = `<header class="top"><div class="wrap"><b>${t.city} ${t.name}</b><span>${rec3(t.rec)}</span><span>${L.year}, ${when}</span><span class="push">Cap space ${$m(E.CAP - E.payroll(t))}</span></div></header>
      <nav aria-label="Sections"><div class="wrap">${Object.entries(TABS).map(([k, v]) => `<button data-a="tab" data-v="${k}" ${k === tab ? 'aria-current="page"' : ''}>${k === 'office' && P[L.phase] ? { review: 'Season review', resign: 'Contracts', fa: 'Offseason', draft: 'Draft', camp: 'Camp' }[L.phase] : v}${k === 'staff' && L.coach.pts ? ` (${L.coach.pts})` : ''}</button>`).join('')}</div></nav>
      <main class="wrap pad">${body}</main>`;
    save();
  }

  // ---------- office ----------
  function officeS() {
    const g = E.myGame(L), t = me(), e = E.eventOf(L), hurt = t.ros.filter(p => p.inj), short = E.short(t);
    let main;
    if (!g) main = `<section class="pane"><h2>${L.phase === 'playoffs' ? 'Your season is over' : 'Open week'}</h2><p>${L.phase === 'playoffs' ? 'The playoffs go on without you.' : ''}</p>${btn('simweek', L.phase === 'playoffs' ? `Play the ${roundName().toLowerCase()} round` : 'Next week', '', 'go')}</section>`;
    else {
      const [h, a] = g.map(T), oh = E.teamOvr(h), oa = E.teamOvr(a), opp = h.id === L.me ? a : h;
      main = `<section class="pane" style="grid-column:1/-1"><h2>${L.phase === 'playoffs' ? roundName() : 'Sunday'}</h2><div class="vs">${[[a, oa, 0], [h, oh, 1]].map(([x, o, f]) => `<div>${helm(x, f)}<b>${x.name}</b><span class="muted">${rec3(x.rec)}${f ? ', home' : ', away'}</span><div class="sm">Offense ${ov(o.off)} Defense ${ov(o.def)}</div></div>`).join('<b>at</b>')}</div>
      <h3>Your practice week</h3><div class="days">${['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].map((d, i) => `<label for="d${i}">${d}<select id="d${i}" data-c="plan" data-v="${i}" ${L.prepped ? 'disabled' : ''}>${opts(Object.entries(E.PLAN).map(([k, v]) => [k, v[0]]), L.plan[i])}</select></label>`).join('')}</div>
      <div class="sm muted">${[...new Set(L.plan)].map(k => `<div><b>${E.PLAN[k][0]}:</b> ${E.PLAN[k][1]}</div>`).join('')}</div>
      ${short.length ? `<p class="dn"><b>You do not have enough healthy players at ${short.join(', ')}.</b> Sign someone first.</p>` : ''}
      <div class="row">${btn('kick', L.prepped ? 'Go to the stadium' : 'Run practice and coach the game', '', 'go', short.length ? 'Roster is short' : '')}${btn('simweek', 'Sim this game', '', 'alt', short.length ? 'Roster is short' : '')}<span class="muted sm">${opp.name}: ${opp.tend.run > .47 ? 'run first' : opp.tend.run < .41 ? 'pass happy' : 'balanced'}, ${opp.tend.blitz > .25 ? 'blitz a lot' : opp.tend.blitz < .17 ? 'rarely blitz' : 'mix their pressure'}</span></div></section>`;
    }
    const st = E.standings(L, t.conf);
    return `<div class="gridc">${main}
      ${e ? `<section class="pane"><h2>On your desk</h2><p>${e.t}</p><div class="row">${e.o.map((o, i) => btn('event', o[0], i, 'alt')).join('')}</div></section>` : ''}
      <section class="pane"><h2>State of the team</h2><div><div class="kv"><span>Owner trust</span><b>${Math.round(t.trust)}</b></div>${meter(t.trust)}</div><div><div class="kv"><span>Condition</span><b>${Math.round(t.cond)}</b></div>${meter(t.cond, 65)}</div>
        <div class="kv"><span>Team morale</span><b>${mood(t.ros.reduce((s, p) => s + p.mor, 0) / t.ros.length)}</b><span>Owner wants</span><b>${L.goal} wins</b></div>
        <div class="sm"><b>Injuries:</b> ${hurt.length ? hurt.map(p => `${E.last(p)} (${p.pos}, ${p.inj} wk)`).join(', ') : 'none'}</div></section>
      <section class="pane"><h2>${E.CONFS[t.conf]} standings</h2><table><tbody>${st.map((x, i) => `<tr class="${x.id === L.me ? 'me' : ''} ${i === 3 ? 'cut' : ''}"><td>${x.name}</td><td class="r">${rec3(x.rec)}</td></tr>`).join('')}</tbody></table><p class="sm muted">Top four make the playoffs.</p></section>
      <section class="pane"><h2>Around the league</h2><ul class="sm">${L.news.map(n => `<li>${n}</li>`).join('')}</ul></section></div>`;
  }

  // ---------- roster ----------
  const LINE = { QB: s => `${s.pc || 0}/${s.pa || 0}, ${s.py || 0} yds, ${s.ptd || 0} TD, ${s.int || 0} INT`, RB: s => `${s.ra || 0} car, ${s.ry || 0} yds, ${s.rtd || 0} TD`, WR: s => `${s.rc || 0} rec, ${s.rey || 0} yds, ${s.retd || 0} TD`, OL: () => '', K: s => `${s.fgm || 0}/${s.fga || 0} FG`, D: s => `${s.tk || 0} tkl, ${s.sk || 0} sk, ${s.di || 0} INT` };
  LINE.TE = LINE.WR; for (const p of ['DL', 'LB', 'CB', 'S']) LINE[p] = LINE.D;
  const posBar = (key, cur, all) => `<div class="row" style="gap:6px">${(all ? ['All'] : []).concat(E.POS).map(p => btn(key, p, p, 'sm ' + (p === cur ? '' : 'alt'))).join('')}</div>`;
  function rosterS() {
    const t = me(), o = E.teamOvr(t);
    return `<section class="pane"><div class="row"><h2>Roster</h2><span>Offense ${ov(o.off)} Defense ${ov(o.def)}</span><span class="push muted">${t.ros.length} of ${E.MAXROSTER} players, payroll ${$m(E.payroll(t))} of $${E.CAP}M</span></div>${posBar('rpos', ui.pos, true)}
      <div class="scroll"><table><thead><tr><th>Player<th>Rating<th class="hide">Ceiling<th class="hide">Age<th class="hide">Mood<th class="hide">Season<th>Contract<th></tr></thead><tbody>${(ui.pos === 'All' ? E.POS : [ui.pos]).flatMap(pos => E.depth(t, pos).map((p, i) => `<tr><td><b>${p.n}</b><div class="sm muted">${pos}${i < E.START[pos] ? ', starter' : ''}${p.inj ? `, <span class="dn">out ${p.inj} wk</span>` : ''}</div></td><td>${ov(p.ovr)}</td><td class="hide">${p.pot}</td><td class="hide">${p.age}</td><td class="hide">${mood(p.mor)}<div class="sm muted">${p.known ? PER[p.per] : ''}</div></td><td class="hide sm">${LINE[pos](p.s)}</td><td class="sm">${$m(p.sal)}, ${p.yrs} yr</td><td class="r">${i >= E.START[pos] ? btn('start', 'Start', p.id, 'alt sm', p.inj ? 'Injured' : '') : ''} ${btn('cut', 'Release', p.id, 'alt sm')}</td></tr>`)).join('')}</tbody></table></div></section>`;
  }
  const faRows = (list, act = 'sign') => `<div class="scroll"><table><thead><tr><th>Player<th>Rating<th class="hide">Ceiling<th>Age<th>Asks<th class="hide">Your worst starter<th></tr></thead><tbody>${list.map(p => { const st = E.starters(me(), p.pos).slice(-1)[0]; return `<tr><td><b>${p.n}</b><div class="sm muted">${p.pos}</div></td><td>${ov(p.ovr)}</td><td class="hide">${p.pot}</td><td>${p.age}</td><td>${$m(E.ask(p))}</td><td class="hide">${st ? st.ovr : 'none'}</td><td class="r">${btn(act, 'Sign', p.id, 'sm', E.canSign(L, me(), p))}</td></tr>`; }).join('') || '<tr><td>Nobody left at this position.</td></tr>'}</tbody></table></div>`;
  function marketS() {
    const l = L.fa.filter(p => !p.inj && (ui.fpos === 'All' || p.pos === ui.fpos)).sort((a, b) => b.ovr - a.ovr).slice(0, 40);
    return `<section class="pane"><h2>Free agents</h2>${posBar('fpos', ui.fpos, true)}<p class="sm muted">${L.phase === 'fa' ? 'Deals run two years.' : 'Deals run through this season.'} Cap space ${$m(E.CAP - E.payroll(me()))}.</p>${faRows(l)}</section>`;
  }
  function tradeS() {
    if (ui.other == null || ui.other === L.me) ui.other = (L.me + 1) % 16;
    const o = T(ui.other), side = (t, key) => `<div class="scroll" style="max-height:420px;overflow-y:auto"><table><tbody>${E.POS.flatMap(pos => E.depth(t, pos)).map(p => `<tr><td><label style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="${key}${p.id}" data-c="${key}" data-v="${p.id}" ${ui[key].includes(p.id) ? 'checked' : ''}><span><b>${p.n}</b> <span class="sm muted">${p.pos}, ${p.age}</span></span></label></td><td>${ov(p.ovr)}</td><td class="r sm">${$m(p.sal)}</td></tr>`).join('')}</tbody></table></div>`;
    return `<div class="gridc"><section class="pane"><h2>You send</h2><p class="sm muted" style="min-height:44px">Trades close after week 9 and reopen in the offseason.</p>${side(me(), 'gv')}</section><section class="pane"><h2>You get</h2><select id="other" data-c="other" aria-label="Trade partner">${opts(L.teams.filter(t => t.id !== L.me).map(t => [t.id, `${t.city} ${t.name}`]), ui.other)}</select>${side(o, 'gt')}</section>
      <section class="pane" style="grid-column:1/-1"><div class="row"><b id="tv">${tradeCheck().why}</b><span class="push"></span>${btn('trade', 'Make the trade', '', 'go')}</div></section></div>`;
  }
  const tradeCheck = dry => E.trade(L, T(ui.other), me().ros.filter(p => ui.gv.includes(p.id)), T(ui.other).ros.filter(p => ui.gt.includes(p.id)), dry !== false);
  function staffS() {
    const c = L.coach;
    return `<div class="gridc"><section class="pane"><h2>Coach ${esc(c.n)}</h2><p>${c.w}-${c.l}${c.t ? '-' + c.t : ''} career, ${c.titles} title${c.titles === 1 ? '' : 's'}</p><p><b>${c.pts} coaching point${c.pts === 1 ? '' : 's'} to spend.</b> <span class="muted">You earn them by coaching games, faster if you win.</span></p>
      ${Object.entries(E.SKILLS).map(([k, [n, d]]) => `<div class="row"><div style="flex:1"><b>${n}</b> ${c.sk[k]} of 5<div class="sm muted">${d}</div></div>${btn('skill', 'Improve', k, 'sm', c.pts < 1 ? 'No points' : c.sk[k] >= 5 ? 'Maxed out' : '')}</div>`).join('')}</section>
      <section class="pane"><h2>Your staff</h2>${Object.entries(E.JOBS).map(([k, n]) => `<div class="kv"><span>${me().staff[k].n}<div class="sm muted">${n}</div></span><span>${ov(me().staff[k].r)}</span></div>`).join('')}<p class="sm muted">You can hire new staff at the start of the offseason.</p></section>
      <section class="pane"><h2>Your career</h2><p class="sm muted">The game saves in this browser after every snap. Copy a save code to move it elsewhere.</p><div class="row">${btn('export', 'Copy save code', '', 'alt')}${btn('quit', 'Main menu', '', 'alt')}</div><textarea id="out" rows="3" readonly hidden aria-label="Save code"></textarea></section></div>`;
  }
  const LEAD = { py: ['Passing yards', 'pa'], ptd: ['Touchdown passes'], ry: ['Rushing yards'], rey: ['Receiving yards'], retd: ['Receiving touchdowns'], sk: ['Sacks'], di: ['Interceptions'], tk: ['Tackles'] };
  function leagueS() {
    const all = L.teams.flatMap(t => t.ros.map(p => [p, t])).filter(([p]) => p.s[ui.stat]).sort((a, b) => b[0].s[ui.stat] - a[0].s[ui.stat]).slice(0, 12);
    return `<div class="gridc">${[0, 1].map(c => `<section class="pane"><h2>${E.CONFS[c]}</h2><table><thead><tr><th>Team<th class="r">Record<th class="r">For<th class="r">Against</tr></thead><tbody>${E.standings(L, c).map((x, i) => `<tr class="${x.id === L.me ? 'me' : ''} ${i === 3 ? 'cut' : ''}"><td>${x.name}</td><td class="r">${rec3(x.rec)}</td><td class="r">${x.rec.pf}</td><td class="r">${x.rec.pa}</td></tr>`).join('')}</tbody></table></section>`).join('')}
      <section class="pane"><h2>Leaders</h2><select id="stat" data-c="stat" aria-label="Statistic">${opts(Object.entries(LEAD).map(([k, v]) => [k, v[0]]), ui.stat)}</select><table><tbody>${all.map(([p, t]) => `<tr class="${t.id === L.me ? 'me' : ''}"><td><b>${p.n}</b> <span class="sm muted">${p.pos}, ${t.ab}</span></td><td class="r">${p.s[ui.stat]}</td></tr>`).join('') || '<tr><td>No games played yet.</td></tr>'}</tbody></table></section>
      <section class="pane"><h2>Your schedule</h2><table><tbody>${L.sched.map((w, i) => { const g = w.find(x => x.includes(L.me)), h = g[0] === L.me, o = T(g[h ? 1 : 0]), r = L.res.find(x => x.w === i && !x.po && x.ids.includes(L.me)), a = r && r.sc[h ? 0 : 1], b = r && r.sc[h ? 1 : 0]; return `<tr class="${i === L.week && L.phase === 'season' ? 'me' : ''}"><td>${i + 1}</td><td>${h ? 'vs' : 'at'} ${o.name}</td><td class="r">${r ? `<span class="${a > b ? 'up' : a < b ? 'dn' : ''}">${a > b ? 'W' : a < b ? 'L' : 'T'}</span> ${a}-${b}` : rec3(o.rec)}</td></tr>`; }).join('')}</tbody></table></section>
      ${L.hist.length ? `<section class="pane"><h2>Champions</h2><table><tbody>${L.hist.map(h => `<tr><td>${h.y}</td><td>${T(h.champ).city} ${T(h.champ).name}</td></tr>`).join('')}</tbody></table></section>` : ''}</div>`;
  }

  // ---------- offseason ----------
  const list = (h, a) => a.length ? `<section class="pane"><h2>${h}</h2><ul>${a.map(x => `<li>${x}</li>`).join('')}</ul></section>` : '';
  function reviewS() {
    const r = L.review, c = T(L.champ);
    return `<div class="gridc"><section class="pane" style="grid-column:1/-1"><h2>${r.won ? 'You are the champions!' : r.fired ? 'The owner has let you go' : `${c.city} wins the title`}</h2><p>You finished ${r.w}-${r.l}${r.t ? '-' + r.t : ''} against a goal of ${r.goal} wins${r.won ? ' and won it all' : r.made ? ' and made the playoffs' : ' and missed the playoffs'}. Owner trust is ${Math.round(me().trust)}.</p>
      ${r.fired ? `<p>Three teams want to talk.</p><div class="row">${L.offers.map(i => btn('job', `${T(i).city} ${T(i).name} (${rec3(T(i).rec)})`, i, 'go')).join('')}</div>` : `<div class="row">${btn('toresign', 'On to contracts', '', 'go')}</div>`}</section>${list('Big risers', r.up)}${list('Slipping', r.down)}${list('Retired', r.gone)}</div>`;
  }
  function resignS() {
    const l = me().ros.filter(p => p.yrs <= 0).sort((a, b) => b.ovr - a.ovr);
    return `<section class="pane"><div class="row"><h2>Expiring contracts</h2><span class="push"></span>${btn('tofa', 'Let the rest walk, open free agency', '', 'go')}</div><p class="muted">Happy players ask for a little less. Unhappy ones may refuse. Cap space ${$m(E.CAP - E.payroll(me()))}, which already counts last year's salaries for this group.</p>
      <div class="scroll"><table><thead><tr><th>Player<th>Rating<th>Age<th class="hide">Mood<th>Was<th>Asks about<th></tr></thead><tbody>${l.map(p => `<tr><td><b>${p.n}</b><div class="sm muted">${p.pos}</div></td><td>${ov(p.ovr)}</td><td>${p.age}</td><td class="hide">${mood(p.mor)}</td><td>${$m(p.sal)}</td><td>${$m(E.ask(p) * (p.mor < 50 ? 1.2 : p.mor > 80 ? .93 : 1))}</td><td class="r">${[1, 3].map(y => btn('resign', y + ' yr', p.id + ':' + y, 'sm')).join(' ')}</td></tr>`).join('') || '<tr><td>Everyone is under contract.</td></tr>'}</tbody></table></div></section>`;
  }
  function faS() {
    return `<section class="pane"><div class="row"><h2>Free agency, day ${L.day} of 3</h2><span class="push"></span>${btn('faday', L.day < 3 ? 'End the day' : 'End free agency, start the draft', '', 'go')}</div><p class="muted">Other teams sign players every time you end a day.</p>${L.news.length ? `<p class="sm">${L.news.join('. ')}</p>` : ''}</section>
      <section class="pane"><h2>Staff candidates</h2><div class="gridc">${Object.entries(E.JOBS).map(([k, n]) => `<div><b>${n}</b><div class="sm muted">Now: ${me().staff[k].n} ${ov(me().staff[k].r)}</div>${L.cands[k].map((s, i) => `<div class="row" style="padding-top:6px"><span>${s.n} ${ov(s.r)}</span>${btn('hire', 'Hire', k + ':' + i, 'alt sm push')}</div>`).join('')}</div>`).join('')}</div></section>${marketS()}`;
  }
  function draftS() {
    const mine = E.onClock(L) === L.me, r = Math.floor(L.pick / 16) + 1, next = mine ? 0 : L.order.indexOf(L.me) - L.pick % 16, wait = next < 0 ? next + 16 : next, over = r === E.DRAFT_ROUNDS && next < 0;
    const need = E.POS.map(p => [p, E.starters(me(), p).reduce((s, x) => s + x.ovr, 0) / E.START[p]]).sort((a, b) => a[1] - b[1]).slice(0, 4).map(x => x[0]);
    const c = L.cls.filter(p => ui.dpos === 'All' || p.pos === ui.dpos).map(p => [p, E.grade(L, p)]).sort((a, b) => b[1].ovr * .4 + b[1].pot * .6 - a[1].ovr * .4 - a[1].pot * .6).slice(0, 40);
    return `<section class="pane"><div class="row"><h2>Round ${r}, pick ${L.pick % 16 + 1}</h2><b>${mine ? 'You are on the clock' : `${T(E.onClock(L)).city} is picking`}</b><span class="push"></span>${mine ? btn('autopick', 'Let the scouts pick', '', 'alt') : btn('tomypick', over ? 'Finish the draft' : `Sim to my pick (${wait})`, '', 'go')}</div>
      <p class="muted">Grades are your scouts' best guess, off by about ${Math.round(E.sigma(L))} points either way. Thinnest spots: ${need.join(', ')}.</p>${L.picks.length ? `<p class="sm"><b>Last picks:</b> ${L.picks.slice(-6).reverse().map(p => `${T(p.t).ab} ${p.n} (${p.pos})`).join(', ')}</p>` : ''}</section>
      <section class="pane"><h2>Prospects</h2>${posBar('dpos', ui.dpos, true)}<div class="scroll"><table><thead><tr><th>Player<th>Now<th>Ceiling<th class="hide">Age<th></tr></thead><tbody>${c.map(([p, g]) => `<tr><td><b>${p.n}</b><div class="sm muted">${p.pos}</div></td><td>${ov(g.ovr)}</td><td>${ov(g.pot)}</td><td class="hide">${p.age}</td><td class="r">${btn('draft', 'Draft', p.id, 'sm', mine ? '' : 'Not your pick')}</td></tr>`).join('')}</tbody></table></div></section>`;
  }
  function campS() {
    const my = L.picks.filter(p => p.t === L.me);
    return `<div class="gridc"><section class="pane"><h2>Training camp</h2><p>The draft is done. Fill any holes from the free agent list, then open the season. Undrafted rookies are available now.</p><div class="row">${btn('newseason', `Start the ${L.year + 1} season`, '', 'go', E.payroll(me()) > E.CAP ? 'Over the cap' : me().ros.length > E.MAXROSTER ? 'Too many players' : '')}</div>${E.payroll(me()) > E.CAP ? `<p class="dn">You are ${$m(E.payroll(me()) - E.CAP)} over the cap. Release someone.</p>` : ''}${me().ros.length > E.MAXROSTER ? `<p class="dn">You have ${me().ros.length} players. The limit is ${E.MAXROSTER}.</p>` : ''}</section>${list('Your draft class', my.map(p => `Round ${Math.floor(p.k / 16) + 1}: ${p.n}, ${p.pos}`))}</div>`;
  }

  // ---------- game day ----------
  const side = () => G.ids.indexOf(L.me);
  const special = o => ['punt', 'fg', 'kneel', 'spike'].includes(o);
  function need() { // what the user must decide now
    const s = side(), mine = G.poss === s;
    if (G.phase === 'over') return 'over'; if (G.half && !G.adjd) return 'half';
    if (G.phase === 'try') return mine && S.off ? 'try' : ''; if (G.phase === 'kickoff') return mine && S.off && G.q >= 4 && E.margin(G, s) < 0 ? 'kick' : '';
    if (mine) return S.off ? 'off' : ''; if (!G.cpu) G.cpu = E.pickOff(L, G); return S.def && !special(G.cpu.off) ? 'def' : '';
  }
  function gameScreen() {
    if (!$('#cv') || !$('.board')) {
      stopField(); setTeam(me()); const [h, a] = G.ids.map(T);
      app.innerHTML = `<div class="bug" id="bug"></div><div class="stage"><canvas id="cv" role="img" aria-label="Football field"></canvas><div class="call"><p id="say" hidden></p></div></div><div class="wrap board"><div id="sheet"></div><div style="display:grid;gap:14px"><div id="talk"></div><section class="pane"><h3>Game control</h3><div class="row">${['off', 'def'].map(k => `<label class="row" style="gap:8px"><input type="checkbox" id="c${k}" data-c="calls" data-v="${k}" ${S[k] ? 'checked' : ''}>I call the ${k === 'off' ? 'offense' : 'defense'}</label>`).join('')}</div>
        <label class="sm" for="speed">Speed<select id="speed" data-c="speed">${opts([[.9, 'Real time'], [1.4, 'Quick'], [2.4, 'Fast'], [99, 'Results only']], S.speed)}</select></label><div class="row">${btn('simdrive', 'Sim drive', '', 'alt sm')}${btn('simgame', 'Sim to the end', '', 'alt sm')}</div></section><section class="pane"><h3>Play by play</h3><div class="log" id="log" tabindex="0"></div></section></div></div>`;
      F = FieldView($('#cv')); F.speed = S.speed; F.snap = 1;
    }
    paint(); cont();
  }
  function bug(g = G) {
    const [h, a] = G.ids.map(T), d = g.phase === 'play' ? `${ord(g.down)} & ${g.ball + g.dist >= 100 ? 'goal' : g.dist}` : g.phase === 'over' ? 'Final' : g.phase === 'try' ? 'Try' : 'Kickoff';
    const cell = (t, s) => `<div class="t${s ? 1 : 0}" style="background:${t.c1};color:${on(t.c1)}"><span>${innerWidth < 760 ? t.ab : t.name}</span>${g.poss === s && g.phase !== 'over' ? '<i class="ballm" title="Has the ball"></i>' : ''}<span class="tos" aria-label="${g.to[s]} timeouts">${[0, 1, 2].map(i => `<i class="${i < g.to[s] ? 'on' : ''}"></i>`).join('')}</span><span class="sc">${g.score[s]}</span></div>`;
    $('#bug').innerHTML = cell(a, 1).replace('class="t1"', 'class="t1 aw"') + `<div class="mid"><span>${g.phase === 'over' ? 'Final' : `${qn(g.q)} ${clock(g.clock)}`}</span><small>${g.phase === 'over' ? (g.q > 4 ? 'Overtime' : 'Full time') : `${d}${g.phase === 'play' ? `, ${E.spot(g.ball)}` : ''}`}</small></div>` + cell(h, 0).replace('class="t0"', 'class="t0"');
  }
  const say = (t, hot) => { const p = $('#say'); p.hidden = !t; p.textContent = t || ''; p.className = hot ? 'hot' : ''; };
  function paint() {
    bug(); $('#log').innerHTML = G.log.slice(-60).reverse().map(l => `<p class="${l.hot ? 'hot' : ''}"><span class="muted">${qn(l.q)} ${clock(l.c)}</span> ${l.t}</p>`).join('');
    const n = need(), [h, a] = G.ids.map(T);
    F.scene({ ...colors(h, a), off: G.poss, ball: G.phase === 'try' ? 85 : G.phase === 'kickoff' ? 35 : G.ball, dist: G.dist, k: G.phase === 'try' ? 'fg' : G.phase === 'kickoff' ? 'kickoff' : 'line', plain: G.phase !== 'play', call: G.poss === side() ? 'curls' : 'zone', def: 'c3', snap: F.snap }); F.snap = 0;
    talkBox(); sheet(n);
  }
  function talkBox() {
    const p = talk && me().ros.find(x => x.id === talk.p); if (!p) { $('#talk').innerHTML = ''; return; }
    $('#talk').innerHTML = `<div class="talk"><h3>${p.n} (${p.pos}) comes to the sideline</h3><p class="sm">${talk.good ? 'He just made a big play.' : 'He is kicking himself over that one.'} ${p.known ? PER[p.per] + '.' : 'You do not know yet what gets through to him.'}</p><div class="row">${btn('talk', 'Encourage', 'praise', 'sm')}${btn('talk', 'Challenge', 'push', 'sm')}${btn('talk', 'Chew him out', 'chew', 'sm')}</div></div>`;
  }
  const ADJ = { run: ['Lean on the run', { run: 4 }], prot: ['Fix the protection', { prot: 5 }], pass: ['Attack through the air', { pass: 3 }], drun: ['Load up on the run', { drun: 5 }], dpass: ['Tighten the coverage', { dpass: 4 }], rush: ['Bring more heat', { rush: 5 }] };
  const cards = (book, call, stale) => { const g = {}; for (const k in book) (g[book[k].g] = g[book[k].g] || []).push(k); return `<div class="plays">${Object.entries(g).map(([n, ks]) => `<section><h3>${n}</h3>${ks.map(k => `<button class="play ${rec === k ? 'rec' : ''} ${stale(k) ? 'stale' : ''}" data-a="${call}" data-v="${k}">${book[k].n}<span>${stale(k) ? 'They have seen this. Less effective' : book[k].tip}</span></button>`).join('')}</section>`).join('')}</div>`; };
  function sheet(n) {
    const s = side(), el = $('#sheet'), st = me().staff;
    if (n === 'off') {
      const a = E.pickOff(L, G); rec = a.off; const h = G.hist[s].slice(-6), d = E.fgDist(G), pc = Math.round(E.fgPct(E.line(L, G, s, 'K')[0].ovr, d) * 100);
      el.innerHTML = `<div class="sheet"><div class="row"><h2>Your ball: ${ord(G.down)} and ${G.ball + G.dist >= 100 ? 'goal' : G.dist}</h2><span class="push"></span><div class="seg" role="group" aria-label="Tempo">${['hurry', 'normal', 'milk'].map(t => `<button data-a="tempo" data-v="${t}" aria-pressed="${S.tempo === t}">${{ hurry: 'Hurry up', normal: 'Normal', milk: 'Milk clock' }[t]}</button>`).join('')}</div></div>
        ${cards(E.OFF, 'off', k => k !== 'sneak' && h.filter(x => x === k).length >= 2)}
        <div class="row">${btn('off', `Punt`, 'punt', 'alt sm' + (rec === 'punt' ? ' go' : ''))}${d <= 68 ? btn('off', `Kick ${d}-yard field goal (${pc}%)`, 'fg', 'alt sm' + (rec === 'fg' ? ' go' : '')) : ''}${btn('off', 'Spike', 'spike', 'alt sm', G.down === 4 ? 'Not on 4th down' : '')}${btn('off', 'Take a knee', 'kneel', 'alt sm')}${G.run ? btn('to', `Timeout (${G.to[s]})`, '', 'alt sm', G.to[s] ? '' : 'None left') : ''}<span class="sm muted">${G.run ? 'Clock is running' : 'Clock is stopped'}</span></div></div>`;
    } else if (n === 'def') {
      rec = E.pickDef(L, G); let film = '<p class="sm muted">You watched no film this week, so you are guessing. Add film study to your practice week.</p>';
      if (L.film) { const c = [0, 0, 0]; for (let i = 0; i < 150; i++) { const o = E.OFF[E.pickOff(L, G).off]; if (o) c[o.k === 'run' ? 0 : o.d === 'deep' || o.d === 'hail' ? 2 : 1]++; } const t = c[0] + c[1] + c[2] || 1, p = c.map(v => Math.round(v / t * 100)); film = `<div><p class="sm" style="margin-bottom:4px">Film says, in this spot:</p><div class="film">${(L.film > 1 ? [['x', 'Run', p[0]], ['y', 'Short or medium', p[1]], ['z', 'Deep', p[2]]] : [['x', 'Run', p[0]], ['y', 'Pass', p[1] + p[2]]]).map(([k, l, v]) => v ? `<span class="${k}" style="width:${v}%" title="${l} ${v}%">${v > 14 ? `${l} ${v}%` : ''}</span>` : '').join('')}</div></div>`; }
      el.innerHTML = `<div class="sheet"><div class="row"><h2>Their ball: ${ord(G.down)} and ${G.ball + G.dist >= 100 ? 'goal' : G.dist}</h2><span class="push"></span>${G.run ? btn('to', `Timeout (${G.to[s]})`, '', 'alt sm', G.to[s] ? '' : 'None left') : ''}</div>${film}${cards(E.DEF, 'def', () => false)}</div>`;
    } else if (n === 'try') el.innerHTML = `<div class="sheet"><h2>Touchdown. One or two?</h2><div class="row">${btn('off', 'Kick the extra point', 'xp', 'go')}${btn('off', 'Go for two', 'two', 'alt')}</div></div>`;
    else if (n === 'kick') el.innerHTML = `<div class="sheet"><h2>You are behind. How do you kick it?</h2><div class="row">${btn('off', 'Kick deep', 'kick', 'go')}${btn('off', 'Onside kick (about 1 in 9)', 'onside', 'alt')}</div></div>`;
    else if (n === 'half') el.innerHTML = `<div class="sheet"><h2>Halftime. Pick one adjustment.</h2>${box()}<div class="row">${Object.entries(ADJ).map(([k, v]) => btn('adj', v[0], k, 'alt')).join('')}</div></div>`;
    else if (n === 'over') { const m = E.margin(G, s); el.innerHTML = `<div class="sheet"><div class="row"><h2>${m > 0 ? 'You win' : m < 0 ? 'You lose' : 'It ends in a tie'}, ${G.score[s]}-${G.score[1 - s]}</h2><span class="push"></span>${btn('final', 'Back to the office', '', 'go')}</div>${box()}${stars()}</div>`; }
    else el.innerHTML = `<div class="sheet"><div class="row"><h2>${G.phase === 'kickoff' ? 'Kickoff' : G.poss === s ? `${st.oc.n} has the call` : S.def ? 'Special teams' : `${st.dc.n} has the call`}</h2><span class="push"></span>${btn('skip', 'Skip ahead', '', 'alt sm')}</div></div>`;
  }
  function box() {
    const q = G.lines[0].length, o = [1, 0], r = (n, f) => `<tr><td>${n}</td>${o.map(s => `<td class="r">${f(G.ts[s], s)}</td>`).join('')}</tr>`;
    return `<div class="scroll"><table><thead><tr><th>Team${Array.from({ length: q }, (_, i) => `<th class="r">${qn(i + 1)}`).join('')}<th class="r">Total</tr></thead><tbody>${o.map(s => `<tr><td><b>${T(G.ids[s]).name}</b></td>${G.lines[s].map(v => `<td class="r">${v || 0}</td>`).join('')}<td class="r"><b>${G.score[s]}</b></td></tr>`).join('')}</tbody></table></div>
      <table><thead><tr><th>${o.map(s => `<th class="r">${T(G.ids[s]).ab}`).join('')}</tr></thead><tbody>${r('First downs', t => t.fd)}${r('Rushing yards', t => t.rush)}${r('Passing yards', t => t.pass)}${r('Turnovers', t => t.to)}${r('Possession', t => clock(t.top))}</tbody></table>`;
  }
  function stars() {
    const all = me().ros.filter(p => G.st[p.id]).map(p => [p, G.st[p.id]]), top = (k, n) => all.filter(x => x[1][k]).sort((a, b) => b[1][k] - a[1][k]).slice(0, n);
    const l = [...top('py', 1), ...top('ry', 1).filter(x => x[0].pos === 'RB'), ...top('rey', 2).filter(x => x[0].pos !== 'RB'), ...top('tk', 2)];
    const hurt = me().ros.filter(p => G.out[p.id] >= 1);
    return `<div><h3>Your leaders</h3><ul>${l.map(([p, s]) => `<li>${p.n}: ${LINE[p.pos](s)}</li>`).join('')}</ul>${hurt.length ? `<p class="dn">Injured: ${hurt.map(p => `${p.n} (${p.pos}, ${G.out[p.id]} wk)`).join(', ')}</p>` : ''}</div>`;
  }
  function cont() { clearTimeout(timer); if (G && !busy && !need()) timer = setTimeout(() => snap({}), S.speed > 9 ? 350 : lastEv ? 900 / S.speed + 500 : 700); }
  function apply(call) { // one snap through the engine
    const s = side();
    if (G.poss !== s && G.phase === 'play') { const c = G.cpu || E.pickOff(L, G); call = { off: c.off, tempo: c.tempo, def: call.def }; }
    G.cpu = null; const ev = E.step(L, G, call); if (!ev) return null;
    if (G.half && G.q === 3) { G.adjd = 0; G.adj[1 - s] = { ...ADJ[E.pick(Object.keys(ADJ))][1] }; }
    lastEv = ev; return ev;
  }
  function snap(call) {
    if (busy || !G) return; busy = true; clearTimeout(timer); talk = null; say('');
    const before = { ...G, score: G.score.slice(), to: G.to.slice() }, ev = apply(call); if (!ev) { busy = false; return; }
    save(); talkBox(); bug({ ...before, phase: before.phase, clock: ev.c, q: ev.q, run: 0 });
    const w = $('#sheet'); w.inert = true; w.style.opacity = .55;
    F.play(ev, () => {
      if (!G || !$('#sheet')) { busy = false; return; } busy = false; w.inert = false; w.style.opacity = 1;
      if (ev.moment && me().ros.some(p => p.id === ev.moment.p)) talk = ev.moment;
      if (S.speed > 9) F.snap = 1; paint(); say(ev.txt, ev.hot); cont();
    });
  }
  function simUntil(stop) { if (busy) F.skip(); clearTimeout(timer); talk = null; let n = 0; do { if (G.half && !G.adjd) { G.adj[side()] = { ...ADJ[E.pick(Object.keys(ADJ))][1] }; G.adjd = 1; } if (!apply({})) break; } while (G.phase !== 'over' && !stop() && n++ < 600); F.snap = 1; save(); paint(); say(lastEv && lastEv.txt, lastEv && lastEv.hot); cont(); }

  // ---------- actions ----------
  const find = v => me().ros.find(p => p.id === +v), fa = v => L.fa.find(p => p.id === +v);
  let sure = ''; const confirm2 = (k, m) => { if (sure === k) { sure = ''; return true; } sure = k; toast(m); setTimeout(() => { if (sure === k) sure = ''; }, 4000); return false; };
  const A = {
    pickteam(v) { title.team = +v; title.name = $('#coach').value; document.querySelectorAll('.teams button').forEach((b, i) => b.setAttribute('aria-pressed', i === title.team)); return 1; },
    new() { let has = false; try { has = !!localStorage.getItem(KEY); } catch (e) { /* no storage */ } if (has && !confirm2('new', 'This replaces your saved career. Press Start again to confirm.')) return 1; L = E.newLeague($('#coach').value.trim() || 'Riley', title.team); G = null; tab = 'office'; ui.gv = []; ui.gt = []; ui.other = null; scrollTo(0, 0); },
    continue() { try { load(localStorage.getItem(KEY)); } catch (e) { toast('That save could not be read.'); return 1; } },
    import() { try { load(decodeURIComponent(escape(atob($('#code').value.trim())))); toast('Career loaded.'); } catch (e) { toast('That is not a valid save code.'); return 1; } },
    export() { const c = btoa(unescape(encodeURIComponent(JSON.stringify({ L, G, S })))), o = $('#out'); o.hidden = false; o.value = c; o.select(); if (navigator.clipboard) navigator.clipboard.writeText(c).then(() => toast('Save code copied.'), () => toast('Copy the code from the box.')); return 1; },
    quit() { save(); L = null; G = null; },
    tab(v) { tab = v; },
    rpos(v) { ui.pos = v; }, fpos(v) { ui.fpos = v; }, dpos(v) { ui.dpos = v; },
    event(v) { toast(E.answerEvent(L, +v)); },
    start(v) { const p = find(v), d = E.byPos(me(), p.pos); const top = Math.max(0, ...d.map(q => q.pri || 0)); p.pri = top + 1; const st = E.starters(me(), p.pos); toast(`${E.last(p)} is now a starter at ${p.pos}.`); return void st; },
    cut(v) { const p = find(v); if (!confirm2('cut' + v, `Press Release again to cut ${p.n}.`)) return 1; E.release(L, me(), p); toast(`${p.n} released.`); },
    sign(v) { const p = fa(v), w = E.canSign(L, me(), p); if (w) { toast(w); return 1; } E.sign(L, me(), p, L.phase === 'fa' ? 2 : 1); toast(`${p.n} signed.`); },
    trade() { const r = tradeCheck(false); toast(r.ok ? 'Trade done.' : r.why); if (r.ok) { ui.gv = []; ui.gt = []; } else return 1; },
    skill(v) { const c = L.coach; if (c.pts > 0 && c.sk[v] < 5) { c.pts--; c.sk[v]++; } },
    kick() { if (!L.prepped) practice(); const g = E.myGame(L); G = E.newGame(L, g[0], g[1], L.phase === 'playoffs'); G.adjd = 0; lastEv = null; talk = null; busy = false; scrollTo(0, 0); },
    simweek() { if (E.myGame(L) && !L.prepped) practice(); E.finishWeek(L); const r = L.res.slice().reverse().find(x => x.ids.includes(L.me)); if (r && r.w === L.week - 1 || L.phase === 'review') { const s = r.ids.indexOf(L.me); if (r.w === L.week - 1) toast(`${r.sc[s] > r.sc[1 - s] ? 'Won' : r.sc[s] < r.sc[1 - s] ? 'Lost' : 'Tied'} ${r.sc[s]}-${r.sc[1 - s]}`); } scrollTo(0, 0); },
    final() { const g = G; G = null; E.finishWeek(L, g); scrollTo(0, 0); },
    job(v) { E.takeJob(L, +v); }, toresign() { E.toResign(L); }, resign(v) { const [i, y] = v.split(':'), p = find(i), w = E.resign(L, p, +y); toast(w || `${p.n} is back for ${y} year${y > 1 ? 's' : ''}.`); if (w) return 1; },
    tofa() { E.toFA(L); L.news = []; }, faday() { E.faDay(L); scrollTo(0, 0); },
    hire(v) { const [k, i] = v.split(':'); me().staff[k] = L.cands[k].splice(+i, 1)[0]; toast(`${me().staff[k].n} hired.`); },
    draft(v) { const p = L.cls.find(q => q.id === +v); if (p && E.onClock(L) === L.me) { E.draftPick(L, p); toast(`You take ${p.n}, ${p.pos}.`); toMine(); } },
    autopick() { E.cpuPick(L); const p = L.picks[L.picks.length - 1]; toast(`Your scouts take ${p.n}, ${p.pos}.`); toMine(); }, tomypick() { toMine(); },
    newseason() { E.nextSeason(L); tab = 'office'; scrollTo(0, 0); },
    // game
    tempo(v) { S.tempo = v; document.querySelectorAll('[data-a=tempo]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); return 1; },
    off(v) { snap({ off: v, tempo: S.tempo }); return 1; }, def(v) { snap({ def: v }); return 1; },
    to() { if (E.timeout(G, side())) { say('You call timeout.'); G.log.push({ q: G.q, c: G.clock, t: `${me().name} call timeout.` }); save(); paint(); } return 1; },
    adj(v) { G.adj[side()] = { ...ADJ[v][1] }; G.adjd = 1; save(); paint(); say(ADJ[v][0] + '. Second half coming up.'); cont(); return 1; },
    talk(v) { const p = me().ros.find(x => x.id === talk.p), d = E.talk(L, G, p, v); talk = null; talkBox(); toast(d >= 3 ? `${E.last(p)} is fired up.` : d > 0 ? `${E.last(p)} nods and gets back to work.` : d === 0 ? `That did nothing for ${E.last(p)}.` : `${E.last(p)} did not take that well.`); save(); return 1; },
    skip() { if (busy) F.skip(); else snap({}); return 1; },
    simdrive() { if (G.phase === 'over') return 1; if (busy) F.skip(); const p = G.poss, ph = G.phase; let moved = ph === 'play'; simUntil(() => { if (G.phase === 'play') { if (!moved) { moved = true; return false; } return G.poss !== p || ph !== 'play'; } return moved && G.phase !== 'try'; }); return 1; },
    simgame() { if (G.phase !== 'over') { if (!confirm2('simg', 'Press again to sim the rest of the game.')) return 1; simUntil(() => false); } return 1; }
  };
  const practice = () => { const o = E.applyPlan(L); if (o.length) toast(o[0]); };
  const toMine = () => { while (L.phase === 'draft' && E.onClock(L) !== L.me) E.cpuPick(L); };
  const C = {
    plan(v, el) { L.plan[+v] = el.value; render(); $('#d' + v).focus(); }, other(v, el) { ui.other = +el.value; ui.gt = []; render(); $('#other').focus(); }, stat(v, el) { ui.stat = el.value; render(); $('#stat').focus(); },
    gv(v, el) { tog('gv', +v, el.checked); }, gt(v, el) { tog('gt', +v, el.checked); }, calls(v, el) { S[v] = el.checked; save(); if (!busy) { paint(); cont(); } }, speed(v, el) { S.speed = +el.value; F.speed = S.speed; save(); }
  };
  const tog = (k, id, onn) => { ui[k] = ui[k].filter(x => x !== id).concat(onn ? id : []); $('#tv').textContent = tradeCheck().why; };
  app.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; if (!A[b.dataset.a](b.dataset.v)) render(); });
  app.addEventListener('change', e => { const b = e.target.closest('[data-c]'); if (b) C[b.dataset.c](b.dataset.v, b); });
  // A republished page reloads: go straight back into the career that was open.
  let resume = false; try { resume = sessionStorage.getItem('headset-open') === '1'; } catch (e) { /* no storage */ }
  addEventListener('pagehide', () => { try { sessionStorage.setItem('headset-open', L ? '1' : '0'); } catch (e) { /* no storage */ } });
  if (resume) try { load(localStorage.getItem(KEY)); } catch (e) { L = null; }
  render();
}
