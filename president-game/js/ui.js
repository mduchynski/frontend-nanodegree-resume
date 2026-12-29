/* Interface. Renders the whole screen from state after every action. */
(function () {
  const PG = window.PG, E = PG.engine, $app = document.getElementById('app'), KEY = 'road-to-the-oval';
  let s = null, screen = 'title', sel = null, tab = 'bills', result = null, night = null, err = null, quitting = false, deal = null, blocSel = null;

  const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const btn = (act, label, o = {}) => `<button class="btn ${o.cls || ''}" data-act="${act}" ${o.arg !== undefined ? `data-arg="${o.arg}"` : ''} ${o.off ? 'disabled' : ''} ${o.title ? `title="${esc(o.title)}"` : ''}>${label}</button>`;
  const nm = c => PG.UNITS[c].name, sh = c => PG.DISPLAY[c] || c, pct = x => Math.round(x * 100) + '%';
  const partyName = p => PG.PARTY[p].name;
  // Storage names stay as they were first chosen, so that renaming the game never loses a save.
  const RECORDS = 'executive-branch-records';
  const records = () => { try { return JSON.parse(localStorage.getItem(RECORDS)) || []; } catch (e) { return []; } };
  // Your finished presidencies outlive the campaign they came from.
  function keepRecords() { const mine = (s.legacies || []).filter(x => x.mine), old = records(), add = mine.filter(x => !old.some(o => o.id === x.id)); if (add.length) localStorage.setItem(RECORDS, JSON.stringify([...old, ...add])); }
  const graded = n => `${n} out of 100, ${E.grade(n)}`;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); keepRecords(); } catch (e) { /* storage unavailable */ } };
  const load = () => { try { const x = JSON.parse(localStorage.getItem(KEY)); return x && x.v === 1 ? x : null; } catch (e) { return null; } };
  const CC = ['#c98a12', '#3f6f8f', '#8a4f7d', '#5b8a4a', '#a4533a', '#6b6f7a', '#2f8079']; // candidate colours; you are gold

  /* ---------- shared pieces ---------- */
  function mixTo(rgb, k) { const g = [226, 228, 221]; return `rgb(${rgb.map((v, i) => Math.round(g[i] + (v - g[i]) * k)).join(',')})`; }
  const marginColor = m => mixTo(m > 0 ? [43, 95, 158] : [184, 58, 53], Math.min(1, 0.22 + Math.abs(m) / 14));
  const marginText = m => (Math.abs(m) < 0.5 ? 'Even' : (m > 0 ? 'D+' : 'R+') + Math.abs(m).toFixed(m > 9.5 || m < -9.5 ? 0 : 1));
  function map(paint) {
    return `<div class="map">${Object.values(PG.UNITS).map(u => {
      const t = paint(u); if (!t) return '';
      return `<button class="tile ${t.cls || ''} ${sel === u.code ? 'on' : ''}" style="grid-column:${u.col + 1};grid-row:${u.row + 1};background:${t.bg || ''}" data-act="sel" data-arg="${u.code}" aria-label="${esc(u.name + ', ' + t.sub)}" title="${esc(u.name + ' · ' + t.sub)}">${sh(u.code)}<span>${t.sub}</span></button>`;
    }).join('')}</div>`;
  }
  const raceBar = (a, b, ca, cb, total, mark) => `<div class="race" style="--mark:${mark}%"><i style="width:${100 * a / total}%;background:${ca}"></i><i style="width:${100 * (total - a - b) / total}%"></i><i style="width:${100 * b / total}%;background:${cb}"></i></div>`;
  function top(title, stats) {
    return `<header class="top"><h1>${title}</h1>${stats.map(([l, v]) => `<span class="stat">${l} <b>${v}</b></span>`).join('')}${btn('menu', 'Menu')}</header>`;
  }
  const notice = t => `<div role="status">${t ? `<div class="notice">${esc(t)}</div>` : ''}</div>`;
  const logBox = () => `<div class="sheet"><h3>Campaign diary</h3><div class="log">${s.log.map(l => `<div>${esc(l)}</div>`).join('')}</div></div>`;
  const trailModal = () => {
    const h = s.phase === 'primary' ? s.primary : s.general; if (h.event === null || h.event === undefined) return '';
    const e = PG.TRAIL[h.event];
    return `<div class="modal" role="dialog" aria-modal="true"><div><h2>${e.title}</h2><p>${e.text}</p>${e.choices.map((c, i) => btn('trail', c.label + (c.risk ? '<small>Risky</small>' : ''), { arg: i, cls: 'choice' })).join('')}</div></div>`;
  };

  /* ---------- title and setup ---------- */
  function vTitle() {
    return `<div class="hero">${PG.whiteHouse}<div><h1>Path to the Oval Office</h1><p>Win your party’s 2028 nomination, take the general election, then govern with the Congress voters give you.</p>
      <div class="row">${btn('setup', 'New campaign', { cls: 'main' })}${load() ? btn('continue', 'Continue saved game') : ''}${records().length ? btn('records', 'Past presidencies') : ''}</div></div></div>`;
  }
  const legacyTable = l => `<table><tr><th>President</th><th>Years</th><th>How it ended</th><th class="n">Laws</th><th class="n">Score</th><th class="n">Grade</th></tr>${l.map(x => `<tr><td><b class="${x.party}">${esc(x.name)}</b> <small>${x.party}</small></td><td>${x.from}–${x.to}</td><td>${x.how}</td><td class="n">${x.laws}</td><td class="n">${x.score}</td><td class="n"><b>${E.grade(x.score)}</b></td></tr>`).join('')}</table>`;
  function vRecords() {
    const l = records().sort((a, b) => b.score - a.score);
    return top('Past presidencies', []) + `<main class="setup"><div class="sheet"><h1>Your legacy scores</h1><p class="soft">Every presidency you finish on this device, best first. Scores are out of 100.</p><div class="scroll">${legacyTable(l)}</div></div></main>`;
  }
  function vSetup() {
    const radio = (n, v, l, d, on) => `<label><input type="radio" name="${n}" value="${v}" ${on ? 'checked' : ''}> <b>${l}</b><small>${d}</small></label>`;
    const card = x => radio('candidate', esc(x.name), x.name, `${x.title}, ${nm(x.home).replace(' (statewide)', '')}. ${PG.LANES[x.lane].name}. ${x.note}`);
    const lineup = party => `<fieldset data-party="${party}" ${party === 'D' ? '' : 'hidden disabled'}><legend>Candidate</legend><div class="opts wide">${PG.PEOPLE.filter(x => x.party === party).map(card).join('')}${radio('candidate', '', 'Create your own', 'Choose a name, home state, background and positions.')}</div></fieldset>`.replaceAll('name="candidate"', 'name="candidate" required');
    return `<main class="setup"><form id="setup" class="sheet"><h1>Choose your candidate</h1><p class="soft">The candidates are real public figures. Their positions are simplified from public records, and everything that happens in the game is made up. No one shown here is connected with the game. Senators and most cabinet picks are invented people.</p>
      <fieldset><legend>Party</legend><div class="opts">${radio('party', 'D', 'Democrat', 'Your party holds Congress, 260 House seats and 56 in the Senate.', true)}${radio('party', 'R', 'Republican', 'Your party has 175 House seats and 44 in the Senate.')}</div></fieldset>
      ${lineup('D')}${lineup('R')}<div id="record" role="status"></div>
      <fieldset id="own" hidden disabled><div class="fields"><label class="f">Name<input name="name" maxlength="40" required value="Alex Morgan"></label>
      <label class="f">Home state<select name="home">${PG.STATES.map(c => `<option value="${c}" ${c === 'PA' ? 'selected' : ''}>${nm(c).replace(' (statewide)', '')}</option>`).join('')}</select></label></div>
      <fieldset><legend>Background</legend><div class="opts">${Object.entries(PG.BACKGROUNDS).map(([k, b], i) => radio('background', k, b.name, b.desc, !i)).join('')}</div></fieldset>
      <fieldset><legend>Where you stand</legend><p class="soft">Your positions win or lose voters state by state, set your wing of the party, and decide which laws and orders you can push as president. ${btn('typical', 'Use my party’s typical positions')}</p>
      ${PG.ISSUES.map(i => `<div class="issue" role="radiogroup" aria-label="${esc(i.name)}"><b>${i.name}</b>${[-1, 0, 1].map(x => `<label><input type="radio" name="st_${i.id}" value="${x}" required> ${i.positions[x]}</label>`).join('')}</div>`).join('')}<p id="wing" class="notice" role="status">8 positions left to choose.</p></fieldset></fieldset>
      <fieldset><legend>Difficulty</legend><div class="opts">${radio('difficulty', 'easy', 'Easy', 'A tailwind all year.')}${radio('difficulty', 'normal', 'Normal', 'A fair fight.', true)}${radio('difficulty', 'hard', 'Hard', 'You start behind.')}</div></fieldset>
      <fieldset><legend>Start from</legend><div class="opts">${radio('mode', 'full', 'The primary', 'The full campaign, then the presidency.', true)}${radio('mode', 'office', 'Inauguration Day', 'Skip the campaign and govern with the Congress elected in 2026.')}</div></fieldset>
      <div class="row" style="margin-top:20px"><button class="btn main">Start</button>${btn('menu', 'Back')}</div></form></main>`;
  }

  /* ---------- primary ---------- */
  function vPrimary() {
    const p = s.primary, rounds = E.rounds(s), over = p.winner !== undefined, r = rounds[Math.min(p.round, rounds.length - 1)], me = p.cands[0];
    if (!sel || PG.UNITS[sel].district || !r.states.includes(sel)) sel = r.states[0];
    const done = {}; p.results.forEach(x => x.states.forEach(y => { done[y.st] = y.shares[0].id; }));
    const win = E.toWin(s.me.party), nat = Object.fromEntries(E.nationalPoll(s).map(x => [x.id, x.share]));
    const a = (act, label, cost, off) => btn(act, `<span>${label}</span><small>${cost}</small>`, { cls: 'act', off });
    const h = p.hours < 1, name = nm(sel).replace(' (statewide)', '');
    return top(`${s.year} ${partyName(s.me.party)} primary`, [['Money', `$${p.money.toFixed(1)}M`], ['Campaign days', p.hours], ['Delegates', `${me.delegates.toLocaleString()} of ${win.toLocaleString()}`]]) + `<main>${notice(err || p.notice)}<div class="cols"><div>
      <div class="sheet"><div class="row between"><h2>${r.label ? r.label + ', ' : ''}${PG.dateText(r.date)}: ${r.states.length > 1 ? r.states.length + ' states vote' : name + ' votes'}</h2><small>${r.confirmed && s.year === 2028 ? 'Date set by the party' : 'Projected date'}</small></div>
      ${map(u => {
        if (u.district) return null;
        if (u.code in done) return { bg: CC[done[u.code]], sub: 'done', cls: 'dim lt' };
        if (!r.states.includes(u.code)) return { sub: '' };
        const L = E.primaryPoll(s, u.code)[0]; return { bg: CC[L.id], sub: Math.round(L.share) + '%', cls: 'lt' };
      })}
      <div class="key">${p.cands.filter(c => c.active || c.delegates).map(c => `<span><i style="background:${CC[c.id]}"></i>${esc(c.me ? 'You' : c.name)}</span>`).join('')}<span>Bright states vote now. Faded states have voted.</span></div></div>
      <div class="sheet"><h3>Delegates and national support</h3><table><tr><th>Candidate</th><th class="n">Delegates</th><th class="n">National poll</th></tr>${[...p.cands].sort((x, y) => y.delegates - x.delegates || (nat[y.id] || 0) - (nat[x.id] || 0)).map(c => `<tr><td><b style="color:${CC[c.id]}">■</b> ${c.me ? '<b>' + esc(c.name) + '</b>' : c.name} <small>${c.title}, ${c.home}</small></td><td class="n">${c.delegates.toLocaleString()}${!c.active && c.delegates ? ` <small>${(p.pending || []).includes(c.id) ? 'undecided' : 'still bound'}</small>` : ''}</td><td class="n">${c.active ? Math.round(nat[c.id]) + '%' : 'Out'}</td></tr>`).join('')}</table></div>
      </div><div>
      <div class="sheet"><h2>${name}</h2><p class="soft">${E.delegates(s.me.party, sel)} delegates. Click a bright state to switch.</p>${wants(sel, E.myStances(s))}${E.primaryPoll(s, sel).map(x => { const c = p.cands[x.id]; return `<div class="poll"><span>${c.me ? 'You' : esc(c.name)}</span><div class="bar"><i style="width:${x.share}%;background:${CC[c.id]}"></i></div><span>${Math.round(x.share)}%</span></div>`; }).join('')}
      <div class="stack" style="margin-top:12px">${a('ground', 'Open field offices', '1 day, $1M', h || p.money < 1)}${a('rally', 'Hold a rally', '1 day, $0.3M', h || p.money < .3)}${a('ads', 'Buy ads', `$${E.adCost(sel)}M`, p.money < E.adCost(sel))}</div></div>
      <div class="sheet"><h3>National campaign</h3><div class="stack">${a('fundraise', 'Raise money', '1 day', h)}${a('media', 'Do national interviews', '1 day', h)}${a('prep', `Prepare for debates${E.debateThisRound(s) ? ' (debate this round)' : ''}`, '1 day', h)}${a('attack', 'Attack the leading rival', '1 day, $0.5M, risky', h || p.money < .5)}</div></div>
      <div class="row">${over ? '' : btn('vote', r.states.length > 1 ? 'Go to primary day' : 'Go to election day', { cls: 'main' })}${btn('quitrace', 'Drop out', { cls: 'link' })}</div>
      </div></div></main>` + (result ? vPrimaryResult() : deal ? vDeal() : E.pendingQuitter(s) ? vBargain() : over ? vNominee() : quitting ? `<div class="modal" role="dialog" aria-modal="true"><div><h2>Drop out of the race?</h2><p>You can watch the winner’s campaign, but you cannot rejoin.</p><div class="row">${btn('stay', 'Stay in', { cls: 'main' })}${btn('reallyquit', 'Drop out')}</div></div></div>` : trailModal());
  }
  function vPrimaryResult() {
    const p = s.primary;
    return `<div class="modal" role="dialog" aria-modal="true"><div><h2>${result.label || PG.dateText(result.date)} results</h2>${result.notes.map(n => `<p>${esc(n)}</p>`).join('')}<table><tr><th>State</th><th>Winner</th><th class="n">You</th><th class="n">Your delegates</th></tr>${result.states.map(x => { const w = x.shares[0], m = x.shares.find(y => y.id === 0); return `<tr><td>${nm(x.st).replace(' (statewide)', '')}</td><td><b style="color:${CC[w.id]}">■</b> ${w.id ? p.cands[w.id].name : 'You'}, ${Math.round(w.share)}%</td><td class="n">${m ? Math.round(m.share) + '%' : ''}</td><td class="n">${x.award[0] || 0}</td></tr>`; }).join('')}</table><div class="row" style="margin-top:16px">${btn('closeresult', 'Continue', { cls: 'main' })}</div></div></div>`;
  }
  function vBargain() {
    const p = s.primary, c = E.pendingQuitter(s), gap = Math.abs(p.cands[0].lane - c.lane);
    const why = [['Same wing of the party as you.', 'A different wing of the party from you.', 'The opposite wing of the party from you.'][gap]];
    if (c.grudge) why.push(`Still sore about your attack${c.grudge > 1 ? 's' : ''}.`);
    return `<div class="modal" role="dialog" aria-modal="true"><div><h2>${c.name} is out. Make an offer?</h2><p>${c.title} from ${nm(c.home).replace(' (statewide)', '')}, ${c.delegates} delegate${c.delegates === 1 ? '' : 's'}. ${why.join(' ')} If they say no, they may endorse a rival or stay neutral.</p>${PG.OFFERS.map(o => { const no = E.offerBlocked(s, o.id); return btn('offer', `<b>${o.name}: ${pct(E.offerChance(s, o.id))} chance</b><small>${no ? esc(no) : o.desc}</small>`, { arg: o.id, cls: 'choice', off: !!no }); }).join('')}</div></div>`;
  }
  const vDeal = () => `<div class="modal" role="dialog" aria-modal="true"><div><h2>${deal[0]}</h2>${deal.slice(1).map(l => `<p>${esc(l)}</p>`).join('')}<div class="row">${btn('closedeal', 'Continue', { cls: 'main' })}</div></div></div>`;
  function vNominee() {
    const w = s.primary.cands[s.primary.winner];
    return `<div class="modal" role="dialog" aria-modal="true"><div><h2>${w.me ? 'You are the nominee' : esc(w.name) + ' wins the nomination'}</h2><p>${w.me ? 'The convention is yours. Next, choose a running mate.' : s.primary.incumbent ? 'Your own party has turned you out, and you will leave office in January. You can start again, or watch the general election and see who replaces you.' : 'Your campaign is over. You can start again, or watch the general election and see how the winner governs.'}</p><div class="row">${btn('togeneral', w.me ? 'Go to the convention' : 'Watch the rest unfold', { cls: 'main' })}${w.me ? '' : btn('setup', 'New campaign')}</div></div></div>`;
  }

  /* ---------- general ---------- */
  function vConvention() {
    const g = s.general;
    return top('The convention', []) + `<main class="setup"><div class="sheet"><h1>Choose a running mate</h1><p>You will face ${esc(g.opp.name)} in November. A running mate helps at home, and one from a different wing of the party adds broader appeal.</p>${g.veeps.map((v, i) => btn('vp', `<b>${v.name}</b><small>${v.title}, ${nm(v.home)}. ${PG.LANES[v.lane].name}${v.lane !== g.me.lane ? ', balances the ticket' : ', same wing as you'}.${v.promised ? ' You promised them the job.' : g.veeps.some(x => x.promised) ? ' Breaks your promise and costs 1.5 points.' : ''}</small>`, { arg: i, cls: 'choice' })).join('')}</div></main>`;
  }
  const genMap = (f, bloc) => {
    const only = bloc ? PG.BLOCS.find(b => b.id === bloc).states : null;
    return map(u => { const m = f(u.code), dim = only && !only.includes(u.code) ? ' dim' : ''; return m === null ? { sub: u.ev } : { bg: marginColor(m), sub: marginText(m), cls: (Math.abs(m) > 8 ? 'lt' : '') + dim }; });
  };
  // What voters in a state want, and whether you agree.
  function wants(c, st) {
    const l = E.votersWant(c); if (!l.length || !st) return '';
    return `<div class="wants"><b>Voters here want to</b>${l.map(w => { const a = E.agree(st[w.issue], w.side), pos = PG.ISSUES.find(i => i.id === w.issue).positions[w.side]; return `<div>${pos[0].toLowerCase() + pos.slice(1)} <small class="${a > 0 ? 'good' : a < 0 ? 'bad' : ''}">${a === 1 ? 'You agree' : a === -1 ? 'You oppose this' : a < 0 ? 'You differ' : 'You are in between'}</small></div>`; }).join('')}</div>`;
  }
  const blocsOf = c => { const b = PG.BLOCS.filter(x => x.states.includes(c)).map(x => x.name); return b.length ? ` Part of the ${b.join(' and the ')}.` : ''; };
  // Blocs with progress for the player's side. The holder shown is the one whose perk is active now.
  function blocPanel(lead, P) {
    const g = s.general, held = g.blocs || {}, rank = b => (held[b.id] === P ? 0 : held[b.id] ? 2 : 1);
    return `<div class="sheet"><h3>State blocs</h3><p class="soft">Lead the polls in enough of a bloc to earn its perk. Holdings update at the end of each turn. Click a bloc to see it on the map.</p><div class="blocs">${[...PG.BLOCS].sort((a, b) => rank(a) - rank(b)).map(b => {
      const mine = b.states.filter(c => lead(c) * E.sgn(P) > 0).length, h = held[b.id];
      return `<button class="btn bloc ${h || ''}" data-act="bloc" data-arg="${b.id}" aria-pressed="${blocSel === b.id}"><span><b>${b.name}</b> <small>${h === P ? 'You hold it' : h ? 'Opponent holds it' : 'Open'}</small></span><small>${b.perk}</small><small>You lead ${mine} of ${b.states.length}, need ${b.need}</small></button>`;
    }).join('')}</div></div>`;
  }
  function platformNote(g, c) {
    if (!g.me.stances) return '';
    const x = E.platformPoints(g.me.stances, g.me.party, c);
    return `<p><small>${Math.abs(x) < 0.05 ? 'Your positions play here like any nominee of your party.' : `Your positions ${x > 0 ? 'gain' : 'cost'} you ${Math.abs(x).toFixed(1)} points here compared with a typical nominee of your party.`}</small></p>`;
  }
  const versus = g => (g.me.stances && g.opp.stances ? `<div class="sheet"><details><summary><b>Compare positions with ${esc(g.opp.name)}</b></summary><table class="versus"><tr><th>Issue</th><th>You</th><th>Opponent</th></tr>${PG.ISSUES.map(i => `<tr><td>${i.name}</td><td>${i.positions[g.me.stances[i.id]]}</td><td>${i.positions[g.opp.stances[i.id]]}</td></tr>`).join('')}</table></details></div>` : '');
  function vGeneral() {
    const g = s.general, P = s.me.party, bg = E.battlegrounds(s); sel = sel && PG.UNITS[sel] ? sel : bg[0];
    let d = 0, r = 0; Object.values(PG.UNITS).forEach(u => { const m = E.margin(s, u.code); if (m > 3) d += u.ev; else if (m < -3) r += u.ev; });
    const cost = E.adPrice(s, sel), h = g.hours < 1, u = PG.UNITS[sel], m = E.margin(s, sel);
    const a = (act, label, c, off) => btn('g-' + act, `<span>${label}</span><small>${c}</small>`, { cls: 'act', off });
    const Dn = P === 'D' ? g.me : g.opp, Rn = P === 'D' ? g.opp : g.me;
    return top(`${s.year} general election: ${E.TURNS[g.turn]}`, [['Money', `$${g.money.toFixed(0)}M`], ['Campaign days', g.hours], ['Chance to win', pct(E.winChance(s))]]) + `<main>${notice(err || g.notice)}${(g.report || []).map(notice).join('')}<div class="cols"><div>
      <div class="sheet"><div class="row between"><span class="D"><b>${esc(Dn.name)}</b> ${d} safe or leaning</span><span class="R">${r} safe or leaning <b>${esc(Rn.name)}</b></span></div>${raceBar(d, r, 'var(--d)', 'var(--r)', 538, 50)}<small>270 to win. National polls: ${marginText(E.natPoll(s))}</small></div>
      <div class="sheet">${genMap(c => E.margin(s, c), blocSel)}<div class="key"><span><i style="background:var(--d)"></i>Democratic lead</span><span><i style="background:var(--r)"></i>Republican lead</span><span>Maine and Nebraska award votes by district.</span></div></div>${blocPanel(c => E.margin(s, c), P)}</div><div>
      <div class="sheet"><h2>${u.name}</h2><p>${u.ev} electoral vote${u.ev > 1 ? 's' : ''}. Polls: <b class="${m > 0 ? 'D' : 'R'}">${marginText(m)}</b>. In 2024: ${marginText(u.m24)}.${blocsOf(sel)}</p>${wants(sel, g.me.stances)}${platformNote(g, sel)}<div class="stack">${a('ground', 'Expand turnout operation', '1 day, $3M', h || g.money < 3)}${a('rally', 'Hold a rally', '1 day, $1M', h || g.money < 1)}${a('ads', 'Buy ads', `$${cost.toFixed(1)}M`, g.money < cost)}</div></div>
      <div class="sheet"><h3>Closest states</h3><div class="row">${bg.map(c => btn('sel', `${sh(c)} ${marginText(E.margin(s, c))}`, { arg: c })).join('')}</div></div>
      <div class="sheet"><h3>National campaign</h3><div class="stack">${a('fundraise', 'Raise money', '1 day', h)}${a('media', 'Do national interviews', '1 day', h)}${a('prep', 'Prepare for debates', '1 day', h)}${a('attack', 'Attack your opponent', '1 day, $2M, risky', h || g.money < 2)}</div></div>
      ${versus(g)}<div class="row">${btn('g-end', g.turn === 7 ? 'Go to election night' : 'Next week', { cls: 'main' })}${btn('g-auto', 'Let staff plan this turn')}</div></div></div></main>` + trailModal();
  }

  /* ---------- election night ---------- */
  function wonBlocs(n) {
    const h = E.blocHolders(c => n.margins[c]), names = PG.BLOCS.filter(b => h[b.id] === n.winner).map(b => b.name);
    return names.length ? `<p>Blocs carried: ${names.join(', ')}.</p>` : '';
  }
  function vNight() {
    const n = s.night, g = s.general, shown = night === null ? PG.WAVES.length : night, on = new Set(PG.WAVES.slice(0, shown).flat()), done = shown >= PG.WAVES.length;
    let d = 0, r = 0; on.forEach(c => { if (n.margins[c] > 0) d += PG.UNITS[c].ev; else r += PG.UNITS[c].ev; });
    const P = g.me.party, Dn = P === 'D' ? g.me : g.opp, Rn = P === 'D' ? g.opp : g.me, w = n.winner === P ? g.me : g.opp, c = s.congress, sd = E.senateD(c);
    const lostOffice = s.pres && s.pres.name !== w.name, delta = x => (x > 0 ? '+' + x : x < 0 ? '−' + -x : 'no change');
    return top(`Election night ${s.year}`, []) + `<main><div class="cols"><div><div class="sheet"><div class="big"><div class="D"><b>${d}</b>${esc(Dn.name)}</div><small>270 to win</small><div class="R"><b>${r}</b>${esc(Rn.name)}</div></div>${raceBar(d, r, 'var(--d)', 'var(--r)', 538, 50)}</div>
      <div class="sheet">${genMap(x => (on.has(x) ? n.margins[x] : null))}</div></div><div>${done ? `<div class="sheet"><h1>${esc(w.name)} wins the presidency</h1><p>National popular vote: ${marginText(n.pop)}.</p>${wonBlocs(n)}${n.contingent !== null ? `<p>The Electoral College tied at 269. The House decided it, with ${n.contingent} state delegations for the Democrat.</p>` : ''}${lostOffice ? `<p>President ${esc(s.pres.name)} leaves office with ${Math.round(s.pres.approval)}% approval. Legacy score: <b>${graded(E.score(s))}</b>. ${E.verdict(E.score(s))}.</p>` : ''}</div>
      <div class="sheet"><h2>The new Congress</h2>${seatBars()}<p>Democrats in the House: ${delta(c.houseD - n.before.houseD)}. In the Senate: ${delta(sd - n.before.senateD)}.</p>${c.flips.length ? `<p class="soft">Senate seats that changed hands: ${c.flips.map(f => `${nm(f[0]).replace(' (statewide)', '')} (to ${f[1]})`).join(', ')}.</p>` : ''}</div>
      <div class="row">${btn('inaugurate', n.winner === P && !s.spectator ? 'Take the oath' : `Watch ${esc(w.name)} govern`, { cls: 'main' })}${btn('setup', 'New campaign')}</div>` : `<div class="sheet"><h2>Results are coming in</h2><p>Polls have closed in ${on.size ? [...on].length : 0} of 56 contests.</p>${btn('skipnight', 'Show the final result')}</div>`}</div></div></main>`;
  }
  function seatBars() {
    const c = s.congress, sd = E.senateD(c);
    const line = (l, d, t, need) => `<div class="row between"><b>${l}</b><span><span class="D">D ${d}</span> · <span class="R">R ${t - d}</span></span></div>${raceBar(d, t - d, 'var(--d)', 'var(--r)', t, 50)}`;
    return line('House', c.houseD, 435) + line('Senate', sd, 100);
  }

  /* ---------- presidency ---------- */
  function vPresident() {
    const p = s.pres, mine = p.mine && !s.spectator, e = p.econ, yr = E.presYear(s);
    const g = (l, v, note) => `<div><small>${l}</small><b>${v}</b>${note ? `<small>${note}</small>` : ''}</div>`;
    const prevA = p.trend[p.trend.length - 2], dA = prevA === undefined ? 0 : p.approval - prevA;
    const first = mine && p.term === 1, adv = mine && !p.event ? E.advise(s) : null, left = E.left(s), rv = mine && !p.event ? E.rivalInfo(s) : null;
    const tabs = [['bills', 'Legislation'], ['orders', 'Executive orders'], ['platform', 'Promises'], ['cabinet', 'Cabinet'], ['other', 'Activities']], open = E.cabinetOpen(s).length, count = { bills: `${left.law} left`, orders: `${left.order} left`, other: `${left.act} left`, ...(open ? { cabinet: `${open} open` } : {}) };
    const body = {
      bills: () => {
        const paid = b => E.billCost(b, false), cool = b => p.cooldown[b.id] > p.q, kinds = b => ['party', 'compromise', ...(b.fiscal && p.reconYear !== yr ? ['recon'] : [])];
        const alive = b => !cool(b) && Math.max(...kinds(b).map(k => E.forecast(s, b, k, false).chance)) >= .1;
        const card = b => {
          const cost = paid(b), f = E.forecast(s, b, 'party', false), rival = b.party === E.other(p.party);
          const opt = (st, label) => { const q = E.forecast(s, b, st, false), m = E.whipCeiling(s, b, st), far = m.most < m.need; return btn('bill', `${label}: ${q.blocked.length ? 'blocked' : far ? 'out of reach' : pct(q.chance)}`, { arg: b.id + '|' + st, off: left.law < 1 || cool(b) || q.blocked.length > 0 || far || cost > p.capital || (st === 'recon' && p.reconYear === yr), title: q.blocked.length ? `Leaders in the ${E.chambers(q.blocked)} would refuse a vote` : far ? `At most ${m.most} senators, and you need ${m.need}` : `House ${q.house.yes} of 218 needed, Senate ${q.senate.yes} of ${q.senate.need} needed` }); };
          return `<div class="bill"><div class="row between"><h3>${b.name}</h3><small>${rival ? `Backed by ${PG.PARTY[b.party].noun}` : b.party === 'B' ? 'Bipartisan' : 'Party agenda'}, ${cost} capital</small></div><div>${b.desc}</div><small>If passed: ${E.fxText(E.effects(s, b))}</small><div><small>${f.blocked.length ? `Leaders in the ${E.chambers(f.blocked)} will not allow a vote on the full bill.` : `Expected votes: House ${f.house.yes} (needs 218), Senate ${f.senate.yes} (needs ${f.senate.need}).`}${cool(b) ? ' Congress will not take this up again yet.' : ''}</small></div><div class="row">${opt('party', 'Full bill')}${opt('compromise', 'Compromise')}${b.fiscal ? opt('recon', 'Reconciliation') : ''}</div></div>`;
        };
        const all = E.bills(s).sort((x, y) => alive(y) - alive(x)), part = (t, l) => (l.length ? `<h2 class="part">${t}</h2>${l.map(card).join('')}` : '');
        return '<p class="soft">Bringing a bill to the floor opens the whip count, where you can work undecided senators before the vote.</p>' + part('What you ran on', all.filter(b => b.issue)) + part('Everything else', all.filter(b => !b.issue));
      },
      platform: () => {
        const st = E.stances(s), label = { law: ['Kept in law', 'good'], order: ['Kept by order', 'good'], broken: ['Broken', 'bad'] };
        return `<p class="soft">Your positions decide which bills and orders you can push. Kept promises help you win re-election. Changing one costs 10 capital and counts as broken.</p>${PG.ISSUES.map(i => {
          const k = (p.kept || {})[i.id], [t, c] = label[k] || ['Not yet', 'soft'];
          return `<div class="bill"><div class="row between"><h3>${i.name}</h3><small class="${c}">${t}</small></div><div>${i.positions[st[i.id]]}</div>${k === 'broken' ? '' : `<details><summary>Change position</summary><div class="row">${[-1, 0, 1].filter(x => x !== st[i.id]).map(x => btn('stance', i.positions[x], { arg: i.id + '|' + x, off: p.capital < 10 })).join('')}</div></details>`}</div>`;
        }).join('')}`;
      },
      orders: () => `<p class="soft">Orders skip Congress but cost 6 capital and can be struck down.</p>` + (E.orders(s).map(o => `<div class="bill"><div class="row between"><h3>${o.name}</h3><small>${pct(E.strikeRisk(s, o))} chance courts block it</small></div><small>${o.issue ? 'You ran on this. ' : ''}${E.fxText(E.effects(s, o))}</small><div class="row">${btn('order', 'Sign the order', { arg: o.id, off: left.order < 1 || p.capital < 6 })}</div></div>`).join('') || '<p>You have signed every order available this term.</p>'),
      cabinet: () => `<p class="soft">Secretaries work every quarter. The riskier they are, the more they can do for you, and the more they can embarrass you.</p>${vCabinet()}`,
      other: () => `<div class="stack">${btn('simple', '<span>Speaking tour</span><small>Raises approval</small>', { arg: 'barnstorm', cls: 'act', off: left.act < 1 })}${btn('simple', '<span>Meet members of Congress</span><small>+14 capital</small>', { arg: 'court', cls: 'act', off: left.act < 1 })}${btn('simple', '<span>Foreign trip</span><small>Raises world standing</small>', { arg: 'trip', cls: 'act', off: left.act < 1 })}${p.filibuster ? btn('simple', '<span>Abolish the filibuster</span><small>30 capital, needs 50 senators</small>', { arg: 'filibuster', cls: 'act', off: left.act < 1 || p.capital < 30 || E.control(s, 'senate') !== p.party }) : '<p>The filibuster is gone. Bills need 50 votes in the Senate.</p>'}</div>`
    };
    const advText = a => !a ? '' : `Your chief of staff suggests ${a.type === 'bill' ? `<b>${a.name}</b> as ${{ party: 'a full bill', compromise: 'a compromise', recon: 'a reconciliation bill' }[a.strategy]}${a.lobby ? ', and work the votes hard' : ''}` : a.type === 'order' ? `the order <b>${a.name}</b>, with a ${pct(a.chance)} chance of surviving in court` : `<b>${a.name}</b>`}.`;
    return top(`${p.mine ? 'President ' : 'Watching President '}${esc(p.name)}`, [['', `Q${E.quarter(s)} ${yr}`], ['Term', p.term], ...(mine ? [['Capital', Math.round(p.capital)]] : []), ['Legacy so far', `${E.score(s)}/100 ${E.grade(E.score(s))}`]]) + `<main>${notice(err)}<div class="cols"><div>
      <div class="sheet"><div class="gauges">${g('Approval', Math.round(p.approval) + '%', [dA ? `${dA > 0 ? 'up' : 'down'} ${Math.abs(dA).toFixed(1)}` : '', first && p.approval < E.RENOM.approval + 5 ? `Below ${E.RENOM.approval}% draws primary challengers` : ''].filter(Boolean).join('. '))}${g('GDP growth', e.growth.toFixed(1) + '%')}${g('Inflation', e.infl.toFixed(1) + '%')}${g('Unemployment', e.unemp.toFixed(1) + '%')}${g('Party unity', Math.round(p.unity), first && p.unity <= E.RENOM.unity + 10 ? `Need over ${E.RENOM.unity} to run again` : '')}${g('World standing', Math.round(p.standing))}${g('Deficit', e.deficit.toFixed(1) + '%', 'of GDP')}${g('Scandal', Math.round(p.scandal), p.scandal > 50 ? 'impeachment risk' : '')}</div></div>
      ${p.report.length ? `<div class="sheet"><h2>Latest</h2>${p.report.slice(0, 7).map(r => `<p><b class="${r.good ? 'good' : 'bad'}">${esc(r.title)}.</b> ${esc(r.text)}</p>`).join('')}</div>` : ''}
      ${rv ? vRival(rv) : ''}
      ${mine ? `<div class="sheet"><div class="tabs" role="tablist">${tabs.map(t => `<button role="tab" aria-selected="${tab === t[0]}" data-act="tab" data-arg="${t[0]}">${t[1]}${t[0] in count ? ` <small>${count[t[0]]}</small>` : ''}</button>`).join('')}</div>${body[tab]()}</div>` : ''}</div><div>
      <div class="sheet"><h2>${s.congress.number}th Congress</h2>${seatBars()}<p style="margin-top:8px">${mine ? E.situation(s) : E.situation(s).replace(/Your party/, 'The president’s party').replace(/your own|you need/g, x => (x === 'you need' ? 'it needs' : 'its own'))}</p><small>Supreme Court: ${s.court.R} justices appointed by Republicans, ${s.court.D} by Democrats${p.vacancy ? ', one seat open' : ''}.</small></div>
      ${p.vacancy && mine ? `<div class="sheet"><h2>Fill the Supreme Court seat</h2><p class="soft">8 capital. One try per quarter. No action needed. You can work undecided senators before the vote.</p><div class="stack">${E.NOMINEES.map((n, i) => btn('nominate', `<span>${n.name}</span><small>${pct(E.confirmChance(s, n))}</small>`, { arg: i, cls: 'act', off: p.capital < 8 || p.nomTried === p.q })).join('')}</div></div>` : ''}
      ${mine ? `${adv ? `<div class="sheet"><h3>Advice</h3><p>${advText(adv)}</p>${btn('advice', 'Follow the advice')}</div>` : ''}<div class="row" style="margin-bottom:16px">${rv ? btn('rival', 'Go to the vote', { cls: 'main' }) : btn('endq', 'End the quarter', { cls: 'main' })}${btn('autoq', 'Let staff run the quarter')}</div>` : `<div class="sheet"><p>The president decides each quarter by weighing approval, the economy and what this Congress would pass.</p><div class="row">${btn('autoq', 'Next quarter', { cls: 'main' })}${btn('autoyear', 'Skip a year')}</div></div>`}
      <div class="sheet"><h3>Laws passed (${p.passed.length})</h3>${p.passed.length ? p.passed.map(id => `<div>${E.lawName(id)}</div>`).join('') : '<small>None yet.</small>'}</div>${logBox().replace('Campaign diary', 'History')}</div></div></main>` + (mine ? (p.whip ? vWhip() : p.forming ? vForming() : vEvent()) : '');
  }
  /* ---------- cabinet ---------- */
  function vCabinet() {
    const p = s.pres, low = t => t.charAt(0).toUpperCase() + t.slice(1);
    return PG.CABINET.map(c => {
      const x = E.cabinetSeat(s, c.id), v = (p.cabVote || {})[c.id], tried = (p.cabTried || {})[c.id] === p.q;
      const head = (r) => `<div class="row between"><h3>${c.name}</h3><small>${r}</small></div>`;
      if (x) return `<div class="bill">${head(PG.PICKS[x.kind].name)}<div><b>${x.name}</b>${tried && v && v.ok ? `, confirmed ${v.n}–${100 - v.n}` : ''}</div><small>${low(E.fxText(x.perk))} each quarter. ${pct(x.risk)} chance ${PG.PICKS[x.kind].quits ? 'they quit over policy' : 'of a scandal'} before this term ends.</small></div>`;
      if (tried) return `<div class="bill">${head('Open')}<div class="bad">The Senate rejected ${v.name}, ${v.n}–${100 - v.n}.</div><small>You can name someone else next quarter.</small></div>`;
      return `<div class="bill">${head(c.helps ? `Also helps with ${c.helps}` : '')}<div class="picks">${E.cabinetPicks(s, c.id).map(k => `<div class="pick"><b>${k.name}</b><small>${k.type}. ${k.desc}</small><small class="good">${low(E.fxText(k.perk))} each quarter${E.fxText(k.fx) ? `. Once confirmed: ${E.fxText(k.fx)}` : ''}${c.helps && k.skill ? `. Improves your odds with ${c.helps}` : ''}</small><small class="bad">${pct(k.risk)} chance ${PG.PICKS[k.kind].quits ? 'they quit over policy' : 'of a scandal'} this term</small><div class="row">${btn('name', `Nominate: ${pct(k.chance)} <small>3</small>`, { arg: `${c.id}|${k.kind}|`, off: p.capital < E.NOMINATE.normal })}${btn('name', `Push hard: ${pct(k.pushed)} <small>10</small>`, { arg: `${c.id}|${k.kind}|1`, off: p.capital < E.NOMINATE.push })}</div></div>`).join('')}</div></div>`;
    }).join('');
  }
  function vForming() {
    const p = s.pres, seats = E.seats(s.congress, 'senate', p.party), open = E.cabinetOpen(s).length, owed = (p.promises || []);
    return `<div class="modal wide" role="dialog" aria-modal="true"><div><h2>${p.term === 2 ? 'Rebuild your cabinet' : 'Form your cabinet'}</h2>${notice(err)}<p>Each secretary needs 50 Senate votes, and your party holds ${seats} seats. ${seats >= 50 ? 'Your party can confirm most people on its own.' : 'You will need votes from the other party, so partisan picks are a long shot.'} You have <b>${Math.round(p.capital)} capital</b>. A rejected nominee costs you, and the post stays open until next quarter.</p>${p.leaving && p.leaving.length ? `<p>Leaving after four years: ${p.leaving.map(esc).join(', ')}.</p>` : ''}${owed.length ? `<p><b>You promised ${owed.map(esc).join(' and ')} a job.</b> Passing them over costs party unity.</p>` : ''}${vCabinet()}<div class="row" style="margin-top:14px">${btn('formed', open ? `Start governing with ${open} post${open > 1 ? 's' : ''} open` : 'Start governing', { cls: 'main' })}</div></div></div>`;
  }
  const fitText = f => (f ? `${f.text}${E.fxText(f.fx) ? ` (${E.fxText(f.fx)})` : ''}. ` : '');
  function vRival(r) {
    const p = s.pres, can = r.chambers.length > 0;
    return `<div class="sheet rival"><div class="row between"><h2>Up for a vote: ${r.b.name}</h2><small>Backed by ${PG.PARTY[r.b.party].noun}</small></div>${r.b.desc ? `<div>${r.b.desc}</div>` : ''}<small>If you sign it: ${E.fxText(r.choice.fx)}. ${fitText(E.stanceFit(s, r.choice))}</small>
      <p><b>${pct(r.pass)} chance to pass Congress this quarter.</b> If it does, you can sign it or veto it.</p>
      <div class="row">${btn('rival', 'Work the votes')}${btn('bury', `Have your leaders bury it <small>${E.BURY} capital</small>`, { off: !can || p.capital < E.BURY, title: can ? '' : 'Your party does not control either chamber' })}</div></div>`;
  }
  function vWhip() {
    const p = s.pres, w = p.whip, who = x => `${x.party}–${nm(x.st).replace(' (statewide)', '')}`, need = w.need;
    const shell = b => `<div class="modal wide" role="dialog" aria-modal="true"><div>${b}</div></div>`;
    if (w.done) {
      const d = w.done;
      if (w.kind === 'rival') return shell(`<h2>${w.title}: ${d.ok ? 'blocked' : 'passed'}</h2><p>House ${435 - d.h} to ${d.h}. Senate ${100 - d.n} to ${d.n}, with ${100 - need + 1} yes votes needed.${d.ok ? '' : ' The bill is now on your desk.'}</p><table>${w.list.map((x, i) => `<tr><td>${x.name} <small>${who(x)}</small></td><td class="n"><b class="${d.votes[i] ? 'good' : 'bad'}">${d.votes[i] ? 'No, with you' : 'Yes'}</b></td></tr>`).join('')}</table><div class="row" style="margin-top:16px">${btn('closewhip', 'Continue', { cls: 'main' })}</div>`);
      return shell(`<h2>${w.title}: ${d.ok ? (w.kind === 'court' ? 'confirmed' : 'passed') : (w.kind === 'court' ? 'rejected' : 'failed')}</h2><p>${d.h === null ? '' : `House ${d.h} to ${435 - d.h}. `}Senate ${d.n} to ${100 - d.n}, with ${need} needed.</p><table>${w.list.map((x, i) => `<tr><td>${x.name} <small>${who(x)}</small></td><td class="n"><b class="${d.votes[i] ? 'good' : 'bad'}">${d.votes[i] ? 'Yes' : 'No'}</b></td></tr>`).join('')}</table><div class="row" style="margin-top:16px">${btn('closewhip', 'Continue', { cls: 'main' })}</div>`);
    }
    const rival = w.kind === 'rival', c = E.whipChance(s), n = w.list.length, exp = w.firm + w.list.reduce((t, x) => t + x.p, 0);
    const b = (i, x, how, label) => btn('sway', label, { arg: i + '|' + how, off: x.used.includes(how) || p.capital < E.SWAY[how].cost });
    return shell(`<h2>${rival ? 'Blocking' : 'Working the Senate:'} ${w.title}</h2>${notice(err)}<p>${w.firm} senators are firm ${rival ? 'no' : 'yes'} votes and ${n} are undecided. You need ${need}${rival ? ' no votes to block it' : ''}, so ${w.firm >= need ? 'you already have the votes' : w.firm + n < need ? 'even all of them would not be enough' : `win over at least ${need - w.firm} of them`}. You have <b>${Math.round(p.capital)} capital</b>.</p>
      <div class="race" style="--mark:${need}%"><i style="width:${w.firm}%;background:var(--green)"></i><i style="width:${exp - w.firm}%;background:var(--gold)"></i></div><p><small>Green is firm, gold is what you can expect from the undecided${rival ? ', whose percentages show the chance they vote no with you' : ''}, and the line marks ${need}.</small></p>
      <div class="sens">${w.list.map((x, i) => `<div class="sen"><div><b>${x.name}</b> <small class="${x.party}">${who(x)}</small><small class="line">${x.note || `Wants ${x.want}`}</small></div><div class="lean"><span class="bar"><i style="width:${x.p * 100}%"></i></span>${pct(x.p)}</div><div class="row">${b(i, x, 'call', 'Call <small>3</small>')}${b(i, x, 'deal', 'Fund project <small>7</small>')}${b(i, x, 'press', `Pressure <small>${pct(E.pressChance(s, x))}</small>`)}</div></div>`).join('')}</div>
      <p><small>Calls help a little. Funding a project back home helps a lot. Public pressure is free but can backfire, and they will remember it.</small></p>
      <div class="row">${btn('hold', `Hold the vote: ${pct(c.both)}${rival ? ' to block it' : ''}`, { cls: 'main' })}${w.house ? btn('house', `Lobby the House <small>8</small>`, { off: w.lobbied || p.capital < 8 }) : ''}${rival ? btn('laterrival', 'Come back later', { cls: 'link' }) : ''}${w.kind === 'bill' ? btn('pull', 'Pull the bill', { cls: 'link' }) : ''}</div>${w.house ? `<p><small>${rival ? 'Either chamber can block it. ' : ''}Senate ${pct(c.senate)}, House ${pct(c.house)}.</small></p>` : ''}`);
  }
  function vEvent() {
    const ev = E.eventData(s); if (!ev) return '';
    const best = E.adviseChoice(s).i;
    return `<div class="modal" role="dialog" aria-modal="true"><div><h2>${ev.title}</h2>${ev.step ? `<p class="soft">${ev.major ? '<b class="bad">Major crisis.</b> ' : ''}Decision ${ev.step}</p>` : ''}${ev.lead ? `<p><b>${ev.lead}</b></p>` : ''}<p>${ev.text}</p>${ev.choices.some(c => c.vote) ? `<p class="soft">House ${E.seats(s.congress, 'house', s.pres.party)} of 435 and Senate ${E.seats(s.congress, 'senate', s.pres.party)} of 100 in your party.</p>` : ''}${ev.choices.map((c, i) => {
      const f = c.win ? null : E.choiceForecast(s, c), bits = [];
      if (s.pres.event.kind === 'outcome') return btn('event', c.label, { arg: i, cls: 'main' });
      if (c.fx && E.fxText(c.fx)) bits.push(E.fxText(c.fx));
      if (c.then) bits.push(['No gamble', E.fxText(c.then.fx || {}), c.then.next ? 'then another decision' : ''].filter(Boolean).join(', '));
      if (c.win) { const o = r => (E.fxText(r.fx || {}) || 'no direct effect') + (r.next ? ', then another decision' : ''); bits.push(`${pct(E.crisisOdds(s, c))} chance ${c.vote ? 'Congress agrees' : 'it works'}${c.skill ? `, with your ${PG.CABINET.find(x => x.id === c.skill).name}${E.cabinetSeat(s, c.skill) ? '' : ' post empty'}` : ''}`, `If it works: ${o(c.win)}`, `If not: ${o(c.lose)}`); }
      if (f) bits.push(f.blocked.length ? 'Leaders in Congress will block a vote' : `${pct(f.chance)} chance to pass Congress. If it passes: ${E.fxText(c.pass)}`);
      const fit = E.stanceFit(s, c); if (fit) bits.push(fit.text + (E.fxText(fit.fx) ? ` (${E.fxText(fit.fx)})` : ''));
      if (c.risk) bits.push(`${pct(c.risk.p)} risk of it going wrong`);
      if (c.override !== undefined) bits.push(`${pct(c.override)} chance Congress overrides you`);
      return btn('event', `<b>${c.label}</b><small>${bits.join('. ')}${bits.length ? '.' : ''}${i === best ? ' Recommended by your chief of staff.' : ''}</small>`, { arg: i, cls: 'choice' });
    }).join('')}</div></div>`;
  }
  function vReelect() {
    const p = s.pres, mine = p.mine && !s.spectator, r = E.renomination(s), R = E.RENOM, ours = p.party === s.me.party;
    const out = !mine && p.renom && p.renom !== 'yes', noun = PG.PARTY[p.party].noun;
    const head = mine ? (r.allowed ? 'Will you run again?' : 'Your party will not renominate you') : out ? `${noun} ${p.renom === 'barred' ? 'will not renominate' : 'have dumped'} President ${esc(p.name)}` : `President ${esc(p.name)} is seeking a second term`;
    const why = mine ? (!r.allowed ? `Party unity is ${Math.round(p.unity)}, and you need more than ${R.unity} to run again. You will leave office in January.` : r.challengers ? `Your approval is below ${R.approval}%, so ${r.challengers > 1 ? 'two challengers are' : 'a challenger is'} running against you. You must win your party’s primary again before the general election.` : 'Your party is behind you, and no one is challenging you for the nomination.')
      : out ? (p.renom === 'barred' ? 'The party is too divided to back a second term, so the nomination is open.' : 'They lost the primary to a challenger.') : '';
    return top(`Election year ${s.year}`, []) + `<main class="setup"><div class="sheet"><h1>${head}</h1>${why ? `<p>${why}</p>` : ''}<p>Approval is ${Math.round(p.approval)}%, party unity is ${Math.round(p.unity)}, growth is ${p.econ.growth.toFixed(1)}% and inflation is ${p.econ.infl.toFixed(1)}%. ${p.passed.length} major laws have passed.</p><div class="row">${mine && !r.allowed ? '' : btn('runagain', mine ? (r.challengers ? 'Fight for the nomination' : 'Run for re-election') : p.party === s.me.party ? 'Watch the election' : 'Watch your party’s nominee run', { cls: 'main' })}${mine ? btn('retire', r.allowed ? 'Retire after one term' : 'Leave office', { cls: r.allowed ? '' : 'main' }) : !ours ? btn('challenge', out ? 'Run for president yourself' : 'Run against the president yourself') : p.renom === 'barred' ? btn('challenge', 'Run for the open nomination yourself') : ''}</div></div></main>`;
  }
  function vEnd() {
    const p = s.pres, e = p.econ;
    return top('The verdict of history', []) + `<main class="setup"><div class="sheet"><h1>${esc(p.name)}: ${s.end.removed ? 'Removed from office' : E.verdict(E.score(s))}</h1><p>${s.end.reason}.</p><div class="grade"><b>${E.grade(E.score(s))}</b><span>Legacy score <strong>${E.score(s)}</strong> out of 100</span></div><h2>How the score adds up</h2><table>${E.scoreParts(s).map(x => `<tr><td>${x[0]}</td><td class="n">${x[1] < 0 ? '−' : '+'}${Math.abs(x[1]).toFixed(1)}</td></tr>`).join('')}</table><h2 style="margin-top:18px">The record</h2><table>${[['Final approval', Math.round(p.approval) + '%'], ['Growth', e.growth.toFixed(1) + '%'], ['Unemployment', e.unemp.toFixed(1) + '%'], ['Deficit', e.deficit.toFixed(1) + '% of GDP'], ['World standing', Math.round(p.standing)], ['Major laws', p.passed.length ? p.passed.map(E.lawName).join(', ') : 'None'], ['Supreme Court', `${s.court.R} appointed by Republicans, ${s.court.D} by Democrats`]].map(r => `<tr><th>${r[0]}</th><td>${r[1]}</td></tr>`).join('')}</table><div class="row" style="margin-top:16px">${btn('setup', 'New campaign', { cls: 'main' })}</div></div>${(s.legacies || []).length > 1 ? `<div class="sheet"><h2>Presidents in this game</h2><div class="scroll">${legacyTable(s.legacies)}</div></div>` : ''}${logBox().replace('Campaign diary', 'History')}</main>`;
  }

  /* ---------- controller ---------- */
  const views = { primary: vPrimary, convention: vConvention, general: vGeneral, night: vNight, president: vPresident, reelect: vReelect, end: vEnd };
  let lastView = '';
  function render() {
    const view = screen === 'game' ? s.phase : screen, act = document.activeElement && document.activeElement.dataset ? { ...document.activeElement.dataset } : {};
    const box = document.querySelector('.modal > div'), scroll = box ? box.scrollTop : null, title = box ? box.querySelector('h2').textContent : '';
    $app.innerHTML = screen === 'title' ? vTitle() : screen === 'setup' ? vSetup() : screen === 'records' ? vRecords() : views[s.phase]();
    if (screen === 'game') save();
    if (view !== lastView) window.scrollTo(0, 0);
    lastView = view;
    // Keep keyboard focus where it was, or move it into a new dialog.
    const modal = $app.querySelector('.modal');
    $app.querySelectorAll('header.top, main').forEach(n => { n.inert = !!modal; });
    const again = modal && modal.querySelector('h2').textContent === title; // same dialog, redrawn
    if (again) modal.firstElementChild.scrollTop = scroll;
    const same = (!modal || again) && act.act && [...(modal || $app).querySelectorAll('[data-act]')].find(b => b.dataset.act === act.act && b.dataset.arg === act.arg && !b.disabled);
    const t = same || (modal ? modal.querySelector('button:not(:disabled)') : null); if (t) t.focus({ preventScroll: !modal || again });
    err = null;
  }
  let timer = null;
  function runNight() {
    clearInterval(timer); night = 0;
    timer = setInterval(() => { if (screen !== 'game' || s.phase !== 'night') return clearInterval(timer); night++; if (night >= PG.WAVES.length) { night = null; clearInterval(timer); } render(); }, 1300);
  }
  function autoGeneralAll() { while (s.phase === 'general') { E.autoGeneral(s); E.endGeneralTurn(s); } runNight(); }
  const acts = {
    menu() { clearInterval(timer); night = null; result = null; deal = null; quitting = false; screen = 'title'; },
    setup() { clearInterval(timer); night = null; result = null; deal = null; quitting = false; sel = null; screen = 'setup'; },
    records() { screen = 'records'; }, name(a) { const [post, kind, push] = a.split('|'); err = E.nominateCabinet(s, post, kind, !!push); }, formed() { E.closeForming(s); },
    continue() { s = load(); if (s) screen = 'game'; },
    sel(c) { if (s.phase === 'primary' && !E.rounds(s)[Math.min(s.primary.round, E.rounds(s).length - 1)].states.includes(c)) return; sel = c; },
    vote() { result = E.primaryVote(s); sel = null; }, closeresult() { result = null; }, offer(id) { deal = E.bargain(s, id); }, closedeal() { deal = null; }, trail(i) { E.trailChoice(s, +i); },
    quitrace() { quitting = true; }, stay() { quitting = false; }, reallyquit() { quitting = false; E.withdraw(s); },
    togeneral() { sel = null; E.afterPrimary(s); if (s.spectator) autoGeneralAll(); },
    vp(i) { blocSel = null; E.pickVP(s, +i); },
    bloc(id) { blocSel = blocSel === id ? null : id; },
    'g-end'() { E.endGeneralTurn(s); if (s.phase === 'night') runNight(); }, 'g-auto'() { E.autoGeneral(s); s.general.notice = 'Your staff filled the schedule.'; },
    skipnight() { clearInterval(timer); night = null; },
    inaugurate() { E.afterNight(s); tab = 'bills'; },
    tab(t) { tab = t; }, bill(a) { const [id, st] = a.split('|'); err = E.startWhip(s, id, st); }, sway(a) { const [i, how] = a.split('|'); err = E.sway(s, +i, how); }, house() { err = E.lobbyHouse(s); }, hold() { E.holdVote(s); }, rival() { err = E.startRival(s); }, bury() { err = E.buryRival(s); }, laterrival() { E.pauseRival(s); }, pull() { err = E.pullBill(s); }, closewhip() { E.closeWhip(s); }, stance(a) { const [i, x] = a.split('|'); err = E.changeStance(s, i, +x); }, order(id) { err = E.order(s, id); }, simple(a) { err = E.simple(s, a); },
    nominate(i) { err = E.startConfirmation(s, +i); }, advice() { const a = E.advise(s); if (a) err = a.type === 'bill' ? E.startWhip(s, a.id, a.strategy) : E.doAdvice(s, a); }, event(i) { E.choose(s, +i); },
    endq() { err = E.endQuarter(s); }, autoq() { E.autoQuarter(s); }, autoyear() { for (let i = 0; i < 4 && s.phase === 'president'; i++) E.autoQuarter(s); },
    runagain() { sel = null; err = E.runAgain(s) || null; if (s.spectator && s.phase === 'convention') E.pickVP(s, 0); if (s.spectator) autoGeneralAll(); }, retire() { E.retire(s); }, challenge() { sel = null; E.challenge(s); }
  };
  ['fundraise', 'rally', 'ads', 'ground', 'media', 'prep', 'attack'].forEach(a => { acts[a] = () => { err = E.primaryAct(s, a, sel); }; acts['g-' + a] = () => { err = E.generalAct(s, a, sel); }; });
  $app.addEventListener('click', ev => { const b = ev.target.closest('[data-act]'); if (!b || b.disabled) return; ev.preventDefault();
    if (b.dataset.act === 'typical') { const f = b.closest('form'), t = PG.TYPICAL[f.elements.party.value]; PG.ISSUES.forEach(i => { f.elements['st_' + i.id].value = String(t[i.id]); }); return showWing(f); } acts[b.dataset.act](b.dataset.arg); render(); });
  // Setup form: read the eight positions, and show which wing of the party they add up to.
  const readStances = f => Object.fromEntries(PG.ISSUES.map(i => [i.id, f.elements['st_' + i.id].value === '' ? null : +f.elements['st_' + i.id].value]));
  function showWing(f) {
    const st = readStances(f), left = Object.values(st).filter(x => x === null).length, L = left ? null : PG.LANES[E.laneOf(f.elements.party.value, st)];
    document.getElementById('wing').innerHTML = left ? `${left} position${left > 1 ? 's' : ''} left to choose.` : `<b>${L.name}.</b> ${L.desc}`;
  }
  // Show the chosen party's candidates, then either that person's positions or the form for making your own.
  function showCandidate(f) {
    const party = f.elements.party.value; let pick = null;
    f.querySelectorAll('[data-party]').forEach(x => { x.hidden = x.disabled = x.dataset.party !== party; });
    f.querySelectorAll('[name=candidate]').forEach(x => { if (x.checked && !x.closest('[data-party]').hidden) pick = x.value; });
    const own = document.getElementById('own'), who = pick && PG.person(pick);
    own.hidden = own.disabled = pick !== '';
    document.getElementById('record').innerHTML = who ? `<fieldset><legend>Where ${esc(who.name)} stands</legend><table>${PG.ISSUES.map(i => `<tr><th scope="row">${i.name}</th><td>${i.positions[who.stances[i.id]]}</td></tr>`).join('')}</table></fieldset>` : '';
  }
  $app.addEventListener('change', ev => {
    const f = ev.target.closest('#setup'); if (!f) return;
    // Both parties' cards share one choice, so switching party keeps "Create your own" but clears a person.
    if (ev.target.name === 'party') { const old = [...f.querySelectorAll('[name=candidate]')].find(x => x.checked), own = old && old.value === ''; if (old) old.checked = false; if (own) f.querySelector(`[data-party="${ev.target.value}"] [value=""]`).checked = true; }
    showCandidate(f); showWing(f);
  });
  $app.addEventListener('submit', ev => { ev.preventDefault(); const o = Object.fromEntries(new FormData(ev.target)); if (!o.candidate) { o.stances = readStances(ev.target); o.name = o.name.trim() || 'Alex Morgan'; } s = E.newGame(o); screen = 'game'; tab = 'bills'; sel = null; render(); });
  render();
})();
