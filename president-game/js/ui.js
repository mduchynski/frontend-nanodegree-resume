/* Interface. Renders the whole screen from state after every action. */
(function () {
  const PG = window.PG, E = PG.engine, $app = document.getElementById('app'), KEY = 'road-to-the-oval';
  let s = null, screen = 'title', sel = null, tab = 'bills', result = null, night = null, err = null, quitting = false, deal = null, blocSel = null, slot = 1, removing = null, tipAt = 0, paused = false, fast = false, halt = false, nonstop = false, sound = null;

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
  // Five saved games. The first keeps the original storage name, so a save from before slots is simply game 1.
  const SLOTS = [1, 2, 3, 4, 5], slotKey = n => (n === 1 ? KEY : `${KEY}-${n}`), TIMES = KEY + '-times';
  const times = () => { try { return JSON.parse(localStorage.getItem(TIMES)) || {}; } catch (e) { return {}; } };
  const stamp = n => localStorage.setItem(TIMES, JSON.stringify({ ...times(), [n]: Date.now() }));
  const load = n => { try { const x = JSON.parse(localStorage.getItem(slotKey(n))); return x && x.v === 1 ? x : null; } catch (e) { return null; } };
  const save = () => { try { localStorage.setItem(slotKey(slot), JSON.stringify(s)); stamp(slot); keepRecords(); } catch (e) { /* storage unavailable */ } };
  const latest = () => { const t = times(); return SLOTS.filter(load).sort((a, b) => (t[b] || 0) - (t[a] || 0) || a - b)[0] || null; };
  const emptySlot = () => SLOTS.find(n => !load(n)) || null;
  // Options live apart from saved games. seen = tips already read.
  const OPTIONS = KEY + '-options', opts = { music: 0.5, fx: 0.6, mute: false, tips: true, seen: {} };
  try { Object.assign(opts, JSON.parse(localStorage.getItem(OPTIONS)) || {}); } catch (e) { /* keep the defaults */ }
  const keepOptions = () => { try { localStorage.setItem(OPTIONS, JSON.stringify(opts)); } catch (e) { /* storage unavailable */ } setVolume(); };
  const setVolume = () => { if (hail) { hail.volume = opts.music; hail.muted = opts.mute; } if (sound) sound.volume(opts.mute ? 0 : opts.music, opts.mute ? 0 : opts.fx); };
  // Browsers only allow sound after a click, so it starts with the first one.
  function wakeSound() { const A = window.AudioContext || window.webkitAudioContext; if (!A || sound || !PG.makeSound) return; try { const c = new A(); sound = PG.makeSound(c, c.destination); setVolume(); } catch (e) { sound = null; } }
  /* The recording for taking the oath. It is optional: without the file, sound.js plays its own march instead. */
  const HAIL = 'audio/hail-to-the-chief.mp3'; let hail = null;
  const stopHail = () => { if (hail) { hail.pause(); hail = null; } };
  function playHail() {
    stopHail(); if (!window.Audio || opts.mute || !opts.music) return; const a = hail = new window.Audio(HAIL); a.volume = opts.music;
    const over = scene => () => { if (hail !== a) return; hail = null; if (sound) sound.scene(scene || mood()); }; a.onended = over(); a.onerror = over('oath'); const go = a.play(); if (go && go.catch) go.catch(over('oath'));
  }
  const play = name => { if (sound) sound.play(name); };
  function mood() {
    if (screen !== 'game') return 'calm';
    if (s.phase === 'night') return night === null ? 'calm' : 'night';
    if (['primary', 'convention', 'general'].includes(s.phase)) return 'campaign';
    if (s.phase === 'president' && s.pres.event && s.pres.event.kind === 'crisis') return 'crisis';
    return 'calm';
  }
  const CC = ['#c98a12', '#3f6f8f', '#8a4f7d', '#5b8a4a', '#a4533a', '#6b6f7a', '#2f8079']; // candidate colours; you are gold

  /* ---------- shared pieces ---------- */
  function mixTo(rgb, k) { const g = [226, 228, 221]; return `rgb(${rgb.map((v, i) => Math.round(g[i] + (v - g[i]) * k)).join(',')})`; }
  const marginColor = m => mixTo(m > 0 ? [43, 95, 158] : [184, 58, 53], Math.min(1, 0.22 + Math.abs(m) / 14));
  const marginText = m => (Math.abs(m) < 0.5 ? 'Even' : (m > 0 ? 'D+' : 'R+') + Math.abs(m).toFixed(m > 9.5 || m < -9.5 ? 0 : 1));
  /* The country, drawn from js/map.js. Small states get a labelled box at the side, and so do the votes that
     Maine and Nebraska award by district. paint(unit) gives colour, text and class, or null to leave a unit out.
     still = a printed map: nothing to click, and no figures. */
  const BESIDE = ['VT', 'NH', 'MA', 'RI', 'CT', 'NJ', 'DE', 'MD', 'DC'], SPLIT = { ME: ['M1', 'M2'], NE: ['N1', 'N2', 'N3'] };
  const NUDGE = { HI: [248, 580], FL: [792, 533], LA: [558, 455], MI: [690, 192], ID: [196, 176], M2: [920, 90], M1: null, N1: null, N2: null };
  function map(paint, still) {
    const shown = {}; Object.values(PG.UNITS).forEach(u => { const t = paint(u); if (t) shown[u.code] = t; });
    const split = 'M1' in shown, boxes = [...BESIDE.map((c, i) => [c, 978, 150 + i * 34]), ...(split ? Object.values({ ME: ['ME', ...SPLIT.ME], NE: ['NE', ...SPLIT.NE] }).flatMap((l, x) => l.map((c, y) => [c, 872 + x * 106, 474 + y * 34])) : [])];
    const tag = (c, body, cls = '') => { const t = shown[c], u = PG.UNITS[c], what = esc(`${u.name}${t.sub === '' ? '' : `: ${t.sub}`}${t.note ? `. ${t.note}` : ''}`); return `<g class="st ${t.cls || ''} ${cls}" ${still ? '' : `role="button" tabindex="${cls || !boxes.some(b => b[0] === c) ? 0 : -1}" data-act="sel" data-arg="${c}" aria-label="${what}"`}>${still ? '' : `<title>${what}</title>`}${body}</g>`; };
    const fill = c => (shown[c].bg ? ` style="fill:${shown[c].bg}"` : ''), sub = c => (still || shown[c].sub === '' ? '' : shown[c].sub);
    const land = Object.keys(shown).filter(c => !(split && SPLIT[c])).sort((a, b) => /fresh/.test(shown[a].cls) - /fresh/.test(shown[b].cls)), side = c => BESIDE.includes(c);
    const flag = (c, x, y) => (shown[c].mark ? `<g class="flag ${shown[c].mark}"><circle cx="${x}" cy="${y}" r="11"/>${shown[c].mark === 'visit' ? `<path d="M${x - 3},${y + 6}v-12l9,3.5l-9,3.5"/>` : `<path d="M${x - 6},${y - 4}h12v8h-12z"/>`}</g>` : '');
    const words = (c, x, y) => `<text x="${x}" y="${y + (sub(c) === '' ? 6 : -1)}">${sh(c)}</text>${sub(c) === '' ? '' : `<text class="sub" x="${x}" y="${y + 15}">${sub(c)}</text>`}`;
    const states = land.map(c => { const [d, x, y] = PG.MAP[c], at = c in NUDGE ? NUDGE[c] : [x, y]; return tag(c, `<path d="${d}"${fill(c)}/>${side(c) || !at ? '' : words(c, ...at) + flag(c, at[0] + 27, at[1] - 17)}`, c === 'HI' ? 'sea' : ''); });
    const lines = BESIDE.map((c, i) => `<path class="lead" d="M${PG.MAP[c][1]},${PG.MAP[c][2]}L970,${165 + i * 34}h8"/>`).join('');
    const box = ([c, x, y]) => tag(c, `<rect x="${x}" y="${y}" width="98" height="30" rx="3"${fill(c)}/><text class="${sub(c) === '' ? '' : 'left'}" x="${x + (sub(c) === '' ? 49 : 7)}" y="${y + 21}">${sh(c)}</text>${sub(c) === '' ? '' : `<text class="sub right" x="${x + 92}" y="${y + 20}">${sub(c)}</text>`}${flag(c, x - 6, y + 15)}`, 'box');
    const on = !still && sel && shown[sel] ? `${split && SPLIT[sel] ? SPLIT[sel].map(c => `<path class="on" d="${PG.MAP[c][0]}"/>`).join('') : `<path class="on" d="${PG.MAP[sel][0]}"/>`}${boxes.filter(b => b[0] === sel).map(b => `<rect class="on" x="${b[1]}" y="${b[2]}" width="98" height="30" rx="3"/>`).join('')}` : '';
    return `<svg class="map${still ? ' still' : ''}" viewBox="0 0 1076 612" ${still ? 'role="img" aria-label="Map of the result by state"' : 'role="group" aria-label="Map of the United States"'}>${states.join('')}${lines}${boxes.map(box).join('')}${on}</svg>`;
  }
  const raceBar = (a, b, ca, cb, total, mark) => `<div class="race" style="--mark:${mark}%"><i style="width:${100 * a / total}%;background:${ca}"></i><i style="width:${100 * (total - a - b) / total}%"></i><i style="width:${100 * b / total}%;background:${cb}"></i></div>`;
  function top(title, stats) {
    return `<header class="top"><h1>${title}</h1>${stats.map(([l, v]) => `<span class="stat">${l} <b>${v}</b></span>`).join('')}<span class="row">${btn('mute', opts.mute ? 'Sound off' : 'Sound on')}${btn('menu', 'Menu')}</span></header>`;
  }
  const notice = t => `<div role="status">${t ? `<div class="notice">${esc(t)}</div>` : ''}</div>`;
  const logBox = () => `<div class="sheet"><h3>Campaign diary</h3><div class="log">${s.log.map(l => `<div>${esc(l)}</div>`).join('')}</div></div>`;
  /* ---------- campaign staff ---------- */
  let crew = {}, firing = null;
  const ACTS = { fundraise: 'Raise money', rally: 'Hold a rally', ads: 'Buy ads', ground: 'Build turnout', media: 'Do national interviews', prep: 'Prepare for the debate', attack: 'Attack your rival' };
  const cash = n => `$${n % 1 ? n.toFixed(1) : n}M`;
  // Someone sensible is picked to start with: the middle choice if you can afford it, or the free one.
  function crewPicks(jobs) {
    const h = s.phase === 'primary' ? s.primary : s.general; let left = h.money * 0.5;
    jobs.forEach(j => { const l = E.staffPool(s, j); let x = l.find(y => y.type === crew[j]); if (!x) x = l[1].cost <= left ? l[1] : l[0]; crew[j] = x.type; left -= x.cost; });
    return crew;
  }
  function vHire() {
    const jobs = E.hiringFor(s); if (!jobs.length) return ''; const h = s.phase === 'primary' ? s.primary : s.general, all = s.staff.hiring; crewPicks(jobs);
    const total = jobs.reduce((n, j) => n + E.staffPool(s, j).find(x => x.type === crew[j]).cost, 0), pay = jobs.reduce((n, j) => n + E.staffPool(s, j).find(x => x.type === crew[j]).wage, 0), per = s.phase === 'primary' ? 'round' : 'week';
    return `<div class="modal wide" role="dialog" aria-modal="true"><div><h2>${all ? 'Hire your campaign team' : `Hire a new ${PG.STAFF[jobs[0]].name.toLowerCase()}`}</h2>${notice(err)}<p>You have ${cash(h.money)}. Each person has a signing cost and is paid every ${per}.${all ? ' Your rivals are hiring too.' : ' A new arrival needs a round to settle in before they help.'}</p>${jobs.map(j => `<h3>${PG.STAFF[j].name} <small>${PG.STAFF[j].what}</small></h3><div class="crew">${E.staffPool(s, j).map(x => `<button class="btn choice ${crew[j] === x.type ? 'picked' : ''}" data-act="crew" data-arg="${j}|${x.type}" aria-pressed="${crew[j] === x.type}"><b>${x.name}</b><small><b>${x.title}.</b> ${x.cost ? `${cash(x.cost)} to sign, ${cash(x.wage)} a ${per}` : 'Works for free'}</small><small>${x.text}</small></button>`).join('')}</div>`).join('')}<div class="row" style="margin-top:14px">${btn('hire', total ? `Hire for ${cash(total)}${pay ? ` and ${cash(+pay.toFixed(2))} a ${per}` : ''}` : 'Hire for free', { cls: 'main', off: total > h.money })}${all ? '' : btn('skiphire', 'Leave the job open')}</div></div></div>`;
  }
  function vIssue() {
    const q = E.staffIssue(s); if (!q) return ''; const h = s.phase === 'primary' ? s.primary : s.general, poor = h.money < E.severance(s);
    return `<div class="modal" role="dialog" aria-modal="true"><div><h2>${q.title}</h2>${notice(err)}<p>${q.text}</p>${q.choices.map(([l, d], i) => btn('issue', `<b>${l}</b><small>${d}.</small>`, { arg: i, cls: 'choice', off: (l.startsWith('Let ') && poor) || (l.startsWith('Spend a day') && h.hours < 1) })).join('')}</div></div>`;
  }
  function vSmear() {
    const q = E.smear(s); if (!q) return '';
    return `<div class="modal" role="dialog" aria-modal="true"><div><h2>${esc(q.title)}</h2>${notice(err)}<p>${esc(q.text)}</p>${q.choices.map(c => btn('smear', `<b>${c.label}</b><small>${c.desc}.</small>`, { arg: c.id, cls: 'choice', off: c.off })).join('')}</div></div>`;
  }
  const staffModal = () => vHire() || vIssue();
  function vStaff(h) {
    const t = E.team(s), where = c => (c ? ` in ${nm(c).replace(' (statewide)', '')}` : '');
    if (!t) return s.staff && s.staff.hiring ? '' : `<div class="sheet"><h3>Your team</h3><p class="soft">You are running without a manager, a speechwriter or a strategist.</p>${btn('openteam', 'Hire a team')}</div>`;
    const m = t.people.manager, tips = h.tips || [];
    const advice = !m ? '' : `<div class="sheet advice"><h3>${m.name} advises</h3>${tips.length ? tips.map((x, i) => `<div class="tiprow"><div><b>${ACTS[x.act]}${where(x.st)}</b><small>“${x.why}”</small></div>${x.done ? '<small class="good">Done</small>' : btn('follow', 'Do it', { arg: i })}</div>`).join('') : '<p class="soft">Nothing this time.</p>'}</div>`;
    return `${advice}<div class="sheet team"><h3>Your team</h3>${Object.keys(PG.STAFF).map(j => {
      const x = t.people[j], J = PG.STAFF[j]; if (!x) return `<div class="member"><div><b>${J.name}</b><small>No one has this job.</small></div>${btn('openhire', 'Hire', { arg: j })}</div>`;
      const word = E.moodWord(x.mood), ask = firing === j;
      return `<div class="member"><div><b>${x.name}</b> <small>${J.name}, ${J.types[x.type].title.toLowerCase()}</small><div class="mood" title="${word}"><i style="width:${x.mood}%" class="${x.mood < 30 ? 'low' : x.mood < 50 ? 'mid' : ''}"></i></div><small><b class="${x.mood < 30 ? 'bad' : x.mood >= 75 ? 'good' : ''}">${word}.</b> ${x.from > t.clock ? 'Settling in, and will start helping next round.' : x.mood < 40 ? `${x.why || ''} Doing half as much as they could.` : x.why || `They ${J.wants.replace('wants', 'want')}.`}</small></div>${ask ? `<span class="row">${btn('fire', `Pay ${cash(E.severance(s))}, let go`, { arg: j, off: h.money < E.severance(s) })}${btn('keepon', 'Keep')}</span>` : btn('askfire', 'Let go', { arg: j, cls: 'link' })}</div>`;
    }).join('')}<small>They cost ${cash(E.payroll(s))} a ${s.phase === 'primary' ? 'round' : 'week'}.</small></div>`;
  }
  const courtLine = () => { const c = E.courtLean(s), x = E.courtTilt(s); return `<b>The Supreme Court ${c.lean > 0 ? `leans your way, ${c.mine} to ${c.theirs}` : c.lean < 0 ? `leans against you, ${c.theirs} to ${c.mine}` : 'is evenly split'}.</b> ${c.lean > 0 ? `It blocks your orders ${Math.round((1 - x) * 100)}% less often than an even court would.` : c.lean < 0 ? `It blocks your orders ${Math.round((x - 1) * 100)}% more often than an even court would.` : ''}`; };
  const worthText = (act, c) => { const w = E.moveWorth(s, act, c); return w === null ? '' : `, about +${w.toFixed(1)} points`; };
  /* ---------- chief of staff ---------- */
  const FX = { capital: 'capital', unity: 'party unity', approval: 'approval', scandal: 'scandal' };
  const chiefFx = fx => Object.entries(fx).filter(x => x[1]).map(([k, v]) => `${v > 0 ? '+' : '−'}${Math.abs(v)} ${FX[k]}`).join(', ');
  function vChief() {
    const p = s.pres, first = !!p.needChief;
    return `<div class="modal wide" role="dialog" aria-modal="true"><div><h2>${first ? 'Choose your chief of staff' : 'Replace your chief of staff'}</h2>${notice(err)}<p>They run the White House, advise you every quarter, and need no vote in the Senate.${first ? '' : ` Changing costs ${E.CHIEF_SWAP} capital.`}</p>${E.chiefChoices(s).map(c => { const a = first ? chiefFx(c.start) : '', u = first && p.manager && c.id !== 'manager' && c.id !== 'keep' ? PG.CHIEFS[p.manager.type].passed : 0; return btn('chief', `<b>${c.name}</b><small><b>${c.title}.</b> ${c.text}</small><small>${a ? `At the start: ${a}. ` : ''}Every quarter: ${chiefFx(c.fx)}.${u ? ` Passing over ${p.manager.name} costs ${-u} party unity.` : ''}</small>`, { arg: c.id, cls: 'choice' }); }).join('')}${first ? '' : `<div class="row">${btn('closechief', 'Go back')}</div>`}</div></div>`;
  }
  const trailModal = () => {
    const h = s.phase === 'primary' ? s.primary : s.general; if (h.event === null || h.event === undefined) return '';
    const e = PG.TRAIL[h.event];
    return `<div class="modal" role="dialog" aria-modal="true"><div><h2>${e.title}</h2><p>${e.text}</p>${e.choices.map((c, i) => btn('trail', c.label + (c.risk ? '<small>Risky</small>' : ''), { arg: i, cls: 'choice' })).join('')}</div></div>`;
  };

  /* ---------- title and setup ---------- */
  function vTitle() {
    return `<div class="hero">${PG.whiteHouse}<div><h1>Path to the Oval Office</h1><p>Win your party’s 2028 nomination, take the general election, then govern with the Congress voters give you.</p>
      <div class="row">${btn('setup', 'New campaign', { cls: 'main' })}${latest() ? btn('continue', 'Continue your last game') + btn('saves', 'Saved games') : ''}${btn('records', 'Past presidencies')}${btn('options', 'Options')}</div></div></div>`;
  }
  function vOptions() {
    const vol = (k, l) => `<label class="f">${l}<input type="range" name="${k}" min="0" max="1" step="0.05" value="${opts[k]}" data-option></label>`;
    return top('Options', []) + `<main class="setup"><div class="sheet"><h1>Options</h1><h2>Sound</h2><div class="fields">${vol('music', 'Music')}${vol('fx', 'Sound effects')}</div><div class="row" style="margin:12px 0 22px">${btn('mute', opts.mute ? 'Turn sound on' : 'Turn all sound off')}</div>
      <h2>Tips</h2><p class="soft">Short explanations the first time you reach each part of the game.</p><div class="row">${btn('tipsonoff', opts.tips ? 'Turn tips off' : 'Turn tips on')}${btn('tipsagain', 'Show every tip again', { off: !Object.keys(opts.seen).length && opts.tips })}</div></div></main>`;
  }

  /* ---------- guided start ----------
     at = what to point to: a selector, or "in " and a selector for the panel around it. */
  const TIPS = {
    primary: [['svg.map', 'Winning the nomination', 'Bright states vote this round. The number is the leader’s share in the polls. Click a state to work on it.'], ['in [data-act=ground]', 'Win states one at a time', 'Field offices do the most. You have four campaign days a round, so pick two states and work them hard.'], ['in [data-act=fundraise]', 'Mind the money', 'Ads cost money but no days. Raise money before you run out, and prepare when a debate is coming.'], ['.advice', 'Listen, but think', 'Your manager suggests two moves a round. They are not always right. Ignore them too often and they will get unhappy.'], ['[data-act=vote]', 'Then let them vote', 'You need a majority of delegates. Rivals who fall behind will quit, and you can bargain for their support.']],
    smear: [['.modal h2', 'You are under attack', 'Each answer shows what it costs and its odds. Saying nothing is free, but most attacks stick.']],
    mid: [['svg.map', 'Halfway through', 'These races decide what you can pass for the next two years. Each button shows what that visit or money is worth.'], ['[data-act=midhold]', 'Then let them vote', 'Days and money you do not use are lost.']],
    hire: [['.modal h2', 'Good help costs money', 'Stars do more, but they take money from ads and get upset when you ignore them. Free staff add little and forgive a lot.']],
    chief: [['.modal h2', 'Your right hand', 'Your campaign manager wants this job. They know you, but others know Washington better.']],
    debate: [['.modal h2', 'Read the room', 'Your rival does one of three things on each question. The line under the table tells you what answers it best.'], ['[data-act=say]', 'Mix it up', 'The percentage is your chance of a good answer. Doing the same thing twice works less well.']],
    bargain: [['.modal h2', 'A rival is out', 'Their endorsement brings delegates and voters. Bigger offers work more often, but a promised job has to be kept, or it costs you.']],
    convention: [['[data-act=vp]', 'Choose with November in mind', 'A running mate from another wing of the party helps everywhere. One from a close state helps there.']],
    general: [['svg.map', 'Now you need 270', 'Blue states lean Democratic and red ones Republican. The pale ones will decide it, so spend your time there.'], ['.rivalplan', 'Watch your opponent', 'You can see where they are going this week. Hold a rally or build turnout in the same state and you cut what they gain.'], ['.blocs', 'Blocs give you perks', 'Lead in enough of a region and you earn a lasting advantage, such as extra days or cheaper ads.'], ['[data-act=g-end]', 'Eight weeks', 'Unused days are lost. If you get stuck, your staff can plan the week.']],
    night: [['svg.map', 'The votes come in', 'Pale states are still counting, and strong colors have been called. Early leads can disappear, so do not celebrate yet.'], ['.calls .row:last-child', 'Your pace', 'The count stops each time states are called. Press Continue when you are ready, or skip to the result.']],
    forming: [['.modal h2', 'Pick your team', 'The percentage is the chance the Senate says yes. Bold people do more for you, and are more likely to end in scandal.']],
    office: [['.gauges', 'How you are doing', 'Watch approval and party unity. You need unity above 50 to run again, and approval decides most of the rest.'], ['.tabs', 'What you can do', 'Each quarter you get two laws, two executive orders and one activity. Laws last, and orders are quick but courts can block them.'], ['in .hemi, in .race', 'Count your votes', 'This is your Congress. Most bills need 60 senators, but budget bills can pass with 50 through reconciliation.'], ['[data-act=endq], [data-act=rival]', 'Then move on', 'Capital grows a little each quarter, more if you are popular. The advice box shows what your chief of staff would do.']],
    whip: [['.sens', 'Work the undecided', 'Each bar is the chance of a yes. Calls are cheap, projects back home work best, and pressure can backfire.'], ['[data-act=hold]', 'Know when to stop', 'You do not need everyone. Hold the vote when the odds look good, or pull the bill and lose less.']],
    rivalbill: [['.rival', 'The other party’s bill', 'It gets a vote this quarter whether you like it or not. Win senators against it, or wait and use your veto.']],
    voters: [['.group', 'Everyone wants something', 'Most laws please some people and anger others. Each group helps or hurts you once its feelings run strong enough. You can spend a week with one to win it back.']],
    leaders: [['.tabs', 'People with long memories', 'A friendly leader finds you votes in every fight. Only promise their bill if you can pass it within a year.']],
    crisis: [['.modal h2', 'A crisis', 'Most crises take several decisions, and a bad result makes the next one harder. Each choice shows its odds and both outcomes.']],
    heirs: [['.bill', 'Someone has to follow you', 'You can play as any of these people when you leave. Backing one early helps them most, but the others will resent it while you still need their friends in Congress.']],
    tie: [['[data-act=tie]', 'Friend or stranger?', 'If the president is popular, stand close. If not, keep your distance. The numbers show what each choice is worth today.']],
    reelect: [['main h1', 'Time to face the voters', 'Your approval, the economy and the promises you kept all count in November.']]
  };
  function tipKey() {
    if (tale || !opts.tips || screen !== 'game' || s.spectator) return null;
    const p = s.pres, h = s.phase === 'primary' ? s.primary : s.phase === 'general' ? s.general : null; let k = null;
    if (h && h.debate) k = 'debate'; else if (s.phase === 'primary') k = result || deal ? null : E.pendingQuitter(s) ? 'bargain' : h.winner !== undefined || quitting ? null : E.hiringFor(s).length ? 'hire' : E.staffIssue(s) ? null : h.event === null && h.smear ? 'smear' : 'primary';
    else if (s.phase === 'general') k = E.hiringFor(s).length ? 'hire' : E.staffIssue(s) || (h.event !== null && h.event !== undefined) ? null : h.smear ? 'smear' : 'general';
    else if (s.phase === 'night') k = night === null ? null : 'night';
    else if (s.phase === 'president') k = p.mid && !p.mid.done ? 'mid' : p.whip ? (p.whip.done ? null : 'whip') : p.swapChief ? null : p.forming && p.needChief && !paper() ? 'chief' : paper() ? null : p.forming ? 'forming' : p.event ? (p.event.kind === 'crisis' ? 'crisis' : null) : !opts.seen.office ? 'office' : tab === 'leaders' ? 'leaders' : tab === 'voters' ? 'voters' : tab === 'heirs' && p.heirs ? 'heirs' : s.pres.rival ? 'rivalbill' : null;
    else if (TIPS[s.phase]) k = s.phase === 'convention' && s.general.tie && !opts.seen.tie ? 'tie' : s.phase;
    return k && !opts.seen[k] ? k : null;
  }
  function vTip(k) {
    const l = TIPS[k], i = Math.min(tipAt, l.length - 1);
    return `<aside class="guide" aria-label="Tip"><h3>${l[i][1]}</h3><p>${l[i][2]}</p><div class="row between"><span class="row">${btn('tipnext', i < l.length - 1 ? 'Next' : 'Got it', { cls: 'main' })}${btn('tipsonoff', 'Turn tips off', { cls: 'link' })}</span><small>${l.length > 1 ? `${i + 1} of ${l.length}` : ''}</small></div></aside>`;
  }
  function pointAt(k, move) {
    const at = TIPS[k][Math.min(tipAt, TIPS[k].length - 1)][0].split(', ').map(x => { const e = $app.querySelector(x.replace(/^in /, '')); return e && x.startsWith('in ') ? e.closest('.sheet') : e; }).find(Boolean);
    if (!at) return; at.classList.add('pointed'); if (move && at.scrollIntoView) at.scrollIntoView({ block: 'center', behavior: 'auto' });
  }
  // One line on where a saved game stands.
  function progress(x) {
    const p = x.pres, over = { primary: `${x.year} primary`, convention: `${x.year} convention`, general: `${x.year} general election`, night: `Election night ${x.year}`, reelect: `Election year ${x.year}`, handoff: `Choosing who runs in ${x.year}`, end: 'Finished' }[x.phase];
    return p && ['president', 'reelect', 'end'].includes(x.phase) ? `${x.phase === 'president' ? `Q${E.quarter(x)} ${E.presYear(x)}, term ${p.term}` : over}. ${Math.round(p.approval)}% approval, legacy ${E.score(x)}/100` : over;
  }
  const slotName = x => `${esc(x.me.name)}, ${PG.PARTY[x.me.party].name}`;
  function vSaves() {
    const t = times(), full = !emptySlot();
    return top('Saved games', []) + `<main class="setup"><div class="sheet"><h1>Saved games</h1><p class="soft">Games save themselves as you play. ${full ? 'All five places are in use, so delete one to make room.' : 'Copy a game to keep a point you can come back to.'}</p>${SLOTS.map(n => {
      const x = load(n); if (!x) return `<div class="bill"><div class="row between"><h3>Game ${n}</h3><small>Empty</small></div></div>`;
      const what = `<div class="row between"><h3>Game ${n}: ${slotName(x)}</h3><small>${t[n] ? `Played ${new Date(t[n]).toLocaleDateString()}` : ''}</small></div><div>${progress(x)}</div>`;
      return `<div class="bill">${what}<div class="row">${removing === n ? `<b>Delete this game for good?</b>${btn('delslot', 'Yes, delete it', { arg: n })}${btn('keepslot', 'Keep it')}` : `${btn('loadslot', 'Play', { arg: n, cls: 'main' })}${btn('copyslot', 'Copy', { arg: n, off: full })}${btn('askdel', 'Delete', { arg: n })}`}</div></div>`;
    }).join('')}</div></main>`;
  }
  const slotPicker = () => { const e = emptySlot(); return `<fieldset><legend>Save as</legend><label class="f"><select name="slot" required aria-label="Save as">${e ? '' : '<option value="">Choose a game to replace</option>'}${SLOTS.map(n => { const x = load(n); return `<option value="${n}" ${n === e ? 'selected' : ''}>Game ${n}: ${x ? `replace ${slotName(x)}` : 'empty'}</option>`; }).join('')}</select></label></fieldset>`; };
  const legacyTable = l => `<table><tr><th>President</th><th>Years</th><th>How it ended</th><th class="n">Laws</th><th class="n">Score</th><th class="n">Grade</th><th></th></tr>${l.map(x => `<tr><td><b class="${x.party}">${esc(x.name)}</b> <small>${x.party}</small></td><td>${x.from}–${x.to}</td><td>${x.how}</td><td class="n">${x.laws}</td><td class="n">${x.score}</td><td class="n"><b>${E.grade(x.score)}</b></td><td>${storyBtn(x, 'Story', { cls: 'link' })}</td></tr>`).join('')}</table>`;
  const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
  const rankLine = (name, n) => { const c = E.compare(n); return `<p>Next to the real presidents, <b>${esc(name)} would rank ${nth(c.rank)} of ${c.of}</b>, ${[c.ahead ? `just behind ${c.ahead.name} (${c.ahead.score})` : '', c.behind ? `just ahead of ${c.behind.name} (${c.behind.score})` : ''].filter(Boolean).join(' and ')}. <small>Real presidents’ scores are this game’s estimates.</small></p>`; };
  // Yours and the real presidents in one list. Ties go to the real president.
  function realTable(mine) {
    const l = [...PG.PRESIDENTS.filter(x => x.score !== null), ...mine.map(x => ({ name: x.name, party: PG.PARTY[x.party].name === 'Democratic' ? 'Democrat' : 'Republican', years: `${x.from}–${x.to}`, score: x.score, you: true }))].sort((a, b) => b.score - a.score || !!a.you - !!b.you);
    const color = p => (p === 'Democrat' ? 'D' : p === 'Republican' ? 'R' : '');
    return `<table><tr><th class="n">Rank</th><th>President</th><th>Years</th><th class="n">Score</th><th class="n">Grade</th></tr>${l.map((x, i) => `<tr class="${x.you ? 'you' : ''}"><td class="n">${i + 1}</td><td><b class="${color(x.party)}">${esc(x.name)}</b>${x.you ? ' <b>(you)</b>' : ''} <small>${x.party}</small></td><td>${x.years}</td><td class="n">${x.score}</td><td class="n"><b>${E.grade(x.score)}</b></td></tr>`).join('')}</table>`;
  }
  function vRecords() {
    const l = records().sort((a, b) => b.score - a.score);
    return top('Past presidencies', []) + `<main class="setup"><div class="sheet"><h1>Your legacy scores</h1><p class="soft">Every presidency you finish on this device, best first. Scores are out of 100.</p>${l.length ? `<div class="scroll">${legacyTable(l)}</div>` : '<p>You have not finished a presidency yet. When you do, it will be listed here.</p>'}</div>
      <div class="sheet"><h2>How you compare with the real presidents</h2>${l.length ? rankLine(l[0].name, l[0].score) : ''}<p class="soft">The real presidents’ scores are estimates made for this game. They loosely follow the order in surveys of historians, and people disagree about many of them.</p><div class="scroll">${realTable(l)}</div><p class="soft" style="margin-top:12px"><small>Not scored: ${E.listed(PG.PRESIDENTS.filter(x => x.score === null).map(x => `${x.name} (${x.why})`))}.</small></p></div></main>`;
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
      <fieldset><legend>Difficulty</legend><div class="opts">${radio('difficulty', 'easy', 'Easy', 'A tailwind all year, and a forgiving Congress.')}${radio('difficulty', 'normal', 'Normal', 'A fair fight. Laws are costly, and some go wrong.', true)}${radio('difficulty', 'hard', 'Hard', 'You start behind, and governing is an uphill climb.')}</div></fieldset>
      <fieldset><legend>Start from</legend><div class="opts">${radio('mode', 'full', 'The primary', 'The full campaign, then the presidency.', true)}${radio('mode', 'office', 'Inauguration Day', 'Skip the campaign and govern with the Congress elected in 2026.')}</div></fieldset>
      ${slotPicker()}<div class="row" style="margin-top:20px"><button class="btn main">Start</button>${btn('menu', 'Back')}</div></form></main>`;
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
      <div class="sheet"><h2>${name}</h2><p class="soft">${E.delegates(s.me.party, sel)} delegates. Click a bright state to switch.</p>${E.rivalsIn(s, sel).length ? `<p><b>Also working ${name} this round:</b> ${E.listed(E.rivalsIn(s, sel).map(c => esc(c.name)))}.</p>` : ''}${wants(sel, E.myStances(s))}${E.primaryPoll(s, sel).map(x => { const c = p.cands[x.id]; return `<div class="poll"><span>${c.me ? 'You' : esc(c.name)}</span><div class="bar"><i style="width:${x.share}%;background:${CC[c.id]}"></i></div><span>${Math.round(x.share)}%</span></div>`; }).join('')}
      <div class="stack" style="margin-top:12px">${a('ground', 'Open field offices', `1 day, $1M${worthText('ground', sel)}`, h || p.money < 1)}${a('rally', 'Hold a rally', `1 day, $0.3M${worthText('rally', sel)}`, h || p.money < .3)}${a('ads', 'Buy ads', `$${E.primaryAd(s, sel)}M${worthText('ads', sel)}`, p.money < E.primaryAd(s, sel))}</div></div>
      ${vStaff(p)}
      <div class="sheet"><h3>National campaign</h3><div class="stack">${a('fundraise', 'Raise money', '1 day', h)}${a('media', 'Do national interviews', '1 day', h)}${a('prep', `Prepare for debates${E.debateThisRound(s) ? ' (debate this round)' : ''}`, '1 day', h)}${a('attack', 'Attack the leading rival', '1 day, $0.5M, risky', h || p.money < .5)}</div></div>
      <div class="row">${over ? '' : btn('vote', E.debateDue(s) ? 'Go to the debate' : r.states.length > 1 ? 'Go to primary day' : 'Go to election day', { cls: 'main' })}${btn('quitrace', 'Drop out', { cls: 'link' })}</div>
      </div></div></main>` + (p.debate ? vDebate(p) : result ? vPrimaryResult() : deal ? vDeal() : E.pendingQuitter(s) ? vBargain() : over ? paper() || vNominee() : quitting ? `<div class="modal" role="dialog" aria-modal="true"><div><h2>Drop out of the race?</h2><p>You can watch the winner’s campaign, but you cannot rejoin.</p><div class="row">${btn('stay', 'Stay in', { cls: 'main' })}${btn('reallyquit', 'Drop out')}</div></div></div>` : staffModal() || trailModal() || vSmear());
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

  /* ---------- debates ---------- */
  const lowName = i => (i.id === 'foreign' ? i.name : i.name.toLowerCase());
  function vDebate(h) {
    const d = h.debate, last = d.step >= d.topics.length, lead = d.me - d.them, issue = last ? null : PG.ISSUES.find(i => i.id === d.topics[d.step]), move = last ? null : PG.MOVES[d.moves[d.step]];
    const feel = lead > 1.5 ? 'You are running away with it' : lead > 0.4 ? 'You are ahead' : lead > -0.4 ? 'It is even' : lead > -1.5 ? 'You are behind' : 'You are being beaten badly';
    const said = d.log.map(l => `<div class="said"><b class="${l.ok ? 'good' : 'bad'}">${l.ok ? 'Good' : 'Bad'}</b><span><b>${l.on}.</b> ${l.said}. ${l.text}</span></div>`).join('');
    const meter = `<div class="room"><span>You</span><div class="race" style="--mark:50%"><i style="width:${E.clamp(50 + lead * 9, 4, 96)}%;background:var(--gold)"></i></div><span>${esc(d.foe.split(' ').pop())}</span></div>`;
    const shell = b => `<div class="modal wide" role="dialog" aria-modal="true"><div>${b}</div></div>`;
    if (d.done) return shell(`<h2>${lead > 0.4 ? 'You won the night' : lead < -0.4 ? 'Not your night' : 'A draw'}</h2>${meter}${said}<p class="soft">${s.phase === 'primary' ? 'The other candidates had their moments too, so the polls will have the last word.' : 'The polls will move over the next few days.'}</p><div class="row">${btn('debatedone', 'Leave the stage', { cls: 'main' })}</div>`);
    const mine = !last && issue.positions[d.mine[d.step]], theirs = !last && issue.positions[d.theirs[d.step]];
    return shell(`<h2>${last ? 'Closing statement' : `Question ${d.step + 1}: ${lowName(issue)}`}</h2>${meter}<p><small>${feel}.</small></p>${last ? '<p>The moderator turns to you. You have one minute, and most viewers will remember only this.</p>' : `<table class="versus"><tr><th>You</th><th>${esc(d.foe)}</th></tr><tr><td>${mine}</td><td>${theirs}</td></tr></table><p style="margin-top:12px"><b>${move.text.replace('{O}', esc(d.foe)).replace('{I}', lowName(issue))}</b> ${move.tip}</p>`}
      ${E.debateOptions(s).map(o => btn('say', `<b>${o.label}: ${pct(o.odds)}</b><small>${o.win >= 1.5 ? 'Big gain or big loss' : o.win >= 0.9 ? 'Solid gain, modest loss' : 'Small gain, small loss'}${o.why.length ? `. ${o.why.join('. ')}` : ''}.</small>`, { arg: o.id, cls: 'choice' })).join('')}${said ? `<div style="margin-top:14px">${said}</div>` : ''}${d.step ? '' : `<div class="row" style="margin-top:12px">${btn('skipdebate', 'Skip it and let your preparation decide', { cls: 'link' })}</div>`}`);
  }

  /* ---------- front pages ---------- */
  const PICTURE = { law: 'capitol', midterm: 'capitol', impeach: 'capitol', oath: 'house', court: 'court', world: 'world', home: 'town', convention: 'rally', election: 'house' };
  function vPaper(x) {
    const units = Object.values(PG.UNITS), art = x.map ? map(u => ({ bg: x.map[units.indexOf(u)] === 'D' ? '#46648a' : '#a14d47', sub: '', cls: 'lt' }), true) : PG.press[PICTURE[x.kind] || 'house'];
    return `<div class="modal wide" role="dialog" aria-modal="true"><div class="paper"><div class="mast">The Federal Lantern</div><div class="dateline"><span>${x.when}</span><span>Washington</span><span>Fiction, printed for this game</span></div><h2>${esc(x.head)}</h2><p class="deck">${esc(x.deck).replace(/(\d)–(\d)/g, '$1\u2060–\u2060$2')}</p><figure>${art}</figure><div class="columns">${x.side.map(([h, t]) => `<div><h3>${esc(h)}</h3><p>${esc(t)}</p></div>`).join('')}</div><div class="row">${btn('closepaper', 'Put the paper down', { cls: 'main' })}</div></div></div>`;
  }
  // A paper waits until votes, results and outcomes on screen have been read. Presidents you only watch make the news less often.
  const paper = () => (s.front && (!s.spectator || s.front.rank >= 6 || s.front.reread) ? vPaper(s.front) : '');
  const archive = () => (s.papers && s.papers.length ? `<div class="sheet"><h3>Front pages</h3><div class="stack">${s.papers.map((x, i) => btn('openpaper', `<span>${esc(x.head)}</span><small>${x.when}</small>`, { arg: i, cls: 'act wrap' })).join('')}</div></div>` : '');

  /* ---------- charts ---------- one line each, because the scales differ */
  const CHARTS = [['a', 'Approval', '%', 0, [20, 40, 60]], ['g', 'GDP growth', '%', 1, [0, 2, 4]], ['i', 'Inflation', '%', 1, [0, 2, 4]], ['u', 'Unemployment', '%', 1, [2, 4, 6]], ['l', 'Legacy score', '', 0, [0, 50, 100]]];
  const W0 = 400, H0 = 170, L0 = 34, R0 = 48, T0 = 12, B0 = 24;
  function chart([k, name, unit, dp, base]) {
    const all = E.history(s).filter(x => x[k] !== undefined); if (all.length < 2) return `<div class="chart"><h3>${name}</h3><p class="soft">The line starts after your first full quarter.</p></div>`;
    const v = all.map(x => x[k]), step = base[1] - base[0]; let lo = base[0], hi = base[2]; while (Math.min(...v) < lo) lo -= step; while (Math.max(...v) > hi) hi += step;
    const X = i => L0 + i * (W0 - L0 - R0) / (all.length - 1), Y = n => T0 + (hi - n) * (H0 - T0 - B0) / (hi - lo), show = n => (n < 0 ? '−' : '') + Math.abs(n).toFixed(dp) + unit, ticks = []; for (let n = lo; n <= hi; n += step) ticks.push(n);
    const years = all.map((x, i) => [x, i]).filter(([x], i) => x.q === 1 || !i), every = years.length > 5 ? 2 : 1, pts = all.map((x, i) => [+X(i).toFixed(1), +Y(x[k]).toFixed(1), show(x[k]), `Q${x.q} ${x.y}`]), end = pts[pts.length - 1];
    const line = k === 'a' && s.pres.term === 1 ? E.RENOM.approval : null;
    return `<div class="chart" data-chart="${esc(JSON.stringify(pts))}"><h3>${name}</h3><svg viewBox="0 0 ${W0} ${H0}" role="img" aria-label="${name} by quarter, from ${pts[0][2]} to ${end[2]}">${ticks.map(n => `<line x1="${L0}" x2="${W0 - R0}" y1="${Y(n)}" y2="${Y(n)}" class="grid"/><text x="${L0 - 6}" y="${Y(n) + 4}" text-anchor="end">${n < 0 ? '−' + -n : n}</text>`).join('')}${years.filter((_, i) => i % every === 0).map(([x, i]) => `<text x="${X(i)}" y="${H0 - 6}" text-anchor="${i ? 'middle' : 'start'}">${x.y}</text>`).join('')}
      ${line ? `<line x1="${L0}" x2="${W0 - R0}" y1="${Y(line)}" y2="${Y(line)}" class="ref"/><text x="${L0 + 4}" y="${Y(line) + 13}">Below ${line}% draws challengers</text>` : ''}<polyline points="${pts.map(p => p[0] + ',' + p[1]).join(' ')}"/><circle cx="${end[0]}" cy="${end[1]}" r="4.5"/><text class="end" x="${end[0] + 9}" y="${end[1] + 4}">${end[2]}</text><g class="cross" visibility="hidden"><line y1="${T0}" y2="${H0 - B0}"/><circle r="4.5"/></g></svg><div class="tip" hidden><b></b> <span></span></div></div>`;
  }
  const charts = () => `<div class="charts">${CHARTS.map(chart).join('')}</div><details><summary>Show the numbers as a table</summary><div class="scroll"><table><tr><th>Quarter</th>${CHARTS.map(c => `<th class="n">${c[1]}</th>`).join('')}</tr>${E.history(s).map(x => `<tr><td>Q${x.q} ${x.y}</td>${CHARTS.map(c => `<td class="n">${x[c[0]] === undefined ? '' : x[c[0]].toFixed(c[3]) + c[2]}</td>`).join('')}</tr>`).join('')}</table></div></details>`;

  /* ---------- leaders of Congress ---------- */
  const warmth = r => (r >= 75 ? 'Close ally' : r >= 58 ? 'Friendly' : r >= 42 ? 'Cordial' : r >= 25 ? 'Cold' : 'Hostile');
  function vLeaders() {
    const p = s.pres, now = (p.term - 1) * 16 + p.q;
    return `<p class="soft">A leader who likes you finds you votes in their chamber, and one who does not loses them. You can deal with each of them once a quarter, and they remember.</p>${['house', 'senate'].map(ch => {
      const L = E.leader(s, ch), used = L.did === now, want = L.want && PG.BILLS.find(b => b.id === L.want), need = E.favorNeeds(L), left = L.owe ? L.owe.by - now : 0;
      return `<div class="bill"><div class="row between"><h3>${L.name} <small class="${L.party}">${L.party}–${nm(L.st).replace(' (statewide)', '')}</small></h3><small>${L.title}</small></div><div><b>${L.style.name}.</b> ${L.style.desc}</div>
        <div class="lean" style="margin:8px 0"><span class="bar"><i style="width:${L.rel}%"></i></span>${warmth(L.rel)}, ${Math.round(L.rel)}</div>
        ${L.favor === now ? `<div class="good">Finding you extra votes this quarter.</div>` : ''}${L.owe ? `<div><b>You owe them the ${E.lawName(L.owe.id)}</b>, ${left > 0 ? `within ${left} more quarter${left > 1 ? 's' : ''}` : 'by the end of this quarter'}.</div>` : want ? `<div>Most wants to pass: ${want.name}.</div>` : ''}
        <div class="row">${btn('leader', `Dinner <small>${E.DEAL.dinner} capital</small>`, { arg: ch + '|dinner', off: used || p.capital < E.DEAL.dinner })}${btn('leader', 'Promise their bill <small>1 year</small>', { arg: ch + '|promise', off: used || !L.want || !!L.owe, title: L.owe ? 'You already owe them a vote' : '' })}${btn('leader', `Call in a favor <small>needs ${need}</small>`, { arg: ch + '|favor', off: used || L.rel < need })}${btn('leader', `Pressure in public <small>${pct(E.threatChance(s, L))}</small>`, { arg: ch + '|threat', off: used })}</div>
        ${used ? '<small>You have dealt with them this quarter.</small>' : ''}${L.log.length ? `<details><summary>What they remember</summary>${L.log.map(l => `<div class="row between"><span>${esc(l.why)}</span><small class="${l.d >= 0 ? 'good' : 'bad'}">${l.t}, ${l.d >= 0 ? '+' : '−'}${Math.abs(l.d)}</small></div>`).join('')}</details>` : ''}</div>`;
    }).join('')}`;
  }

  /* ---------- general ---------- */
  function vConvention() {
    const g = s.general;
    return top('The convention', []) + `<main class="setup"><div class="sheet"><h1>${g.tie ? 'Set up your campaign' : 'Choose a running mate'}</h1>${vTie(g)}<p>You will face ${esc(g.opp.name)} in November. A running mate helps at home, and one from a different wing of the party adds broader appeal.</p>${g.veeps.map((v, i) => btn('vp', `<b>${v.name}</b><small>${v.title}, ${nm(v.home)}. ${PG.LANES[v.lane].name}${v.lane !== g.me.lane ? ', balances the ticket' : ', same wing as you'}.${v.promised ? ' You promised them the job.' : g.veeps.some(x => x.promised) ? ' Breaks your promise and costs 1.5 points.' : ''}</small>`, { arg: i, cls: 'choice' })).join('')}</div></main>`;
  }
  const genMap = (f, bloc, plan, foe) => {
    const only = bloc ? PG.BLOCS.find(b => b.id === bloc).states : null;
    return map(u => { const m = f(u.code), dim = only && !only.includes(u.code) ? ' dim' : ''; return m === null ? { sub: u.ev } : { bg: marginColor(m), sub: marginText(m), cls: (Math.abs(m) > 8 ? 'lt' : '') + dim, ...(plan && plan.visits.includes(u.code) ? { mark: 'visit', note: `${foe} is visiting` } : plan && plan.stops[u.code] ? { mark: 'ads', note: `${foe} is advertising` } : {}) }; });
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
  // What the last four years are worth here, because of who lives in the state.
  function recordNote(g, c) {
    const x = g.record && g.record[c], l = E.groupsIn(c); if (x === undefined || !l.length || !s.pres) return '';
    const P = g.me.party === 'D' ? 1 : -1, mine = x * P, whose = s.pres.name === g.me.name ? 'Your record' : `President ${esc(s.pres.name)}’s record`;
    return `<p><small>${E.listed(l.map((v, i) => (i ? v.name.toLowerCase() : v.name)))} have a big say here. ${whose} with them ${Math.abs(mine) < 0.1 ? 'makes little difference' : `${mine > 0 ? 'gains' : 'costs'} you ${Math.abs(mine).toFixed(1)} points`}.</small></p>`;
  }
  // The opponent's coming week, and where they have spent the most so far.
  function vPlan(g, plan) {
    const go = l => l.map(c => btn('sel', `${sh(c)}${(g.mine || {})[c] ? ' <small>you are there</small>' : ''}`, { arg: c })).join(''), spent = Object.entries(g.spent || {}).sort((a, b) => b[1] - a[1]).slice(0, 4);
    return `<div class="sheet rivalplan"><h3>${esc(g.opp.name)} this week</h3><div class="row"><small>Visiting</small>${go(plan.visits)}</div><div class="row" style="margin-top:8px"><small>Advertising</small>${go(plan.ads)}</div>${spent.length ? `<p style="margin:10px 0 0"><small>Most effort so far: ${E.listed(spent.map(([c]) => nm(c).replace(' (statewide)', '')))}.</small></p>` : ''}</div>`;
  }
  function vGeneral() {
    const g = s.general, P = s.me.party, bg = E.battlegrounds(s); sel = sel && PG.UNITS[sel] ? sel : bg[0];
    let d = 0, r = 0; Object.values(PG.UNITS).forEach(u => { const m = E.margin(s, u.code); if (m > 3) d += u.ev; else if (m < -3) r += u.ev; });
    const cost = E.adPrice(s, sel), h = g.hours < 1, u = PG.UNITS[sel], m = E.margin(s, sel);
    const a = (act, label, c, off) => btn('g-' + act, `<span>${label}</span><small>${c}</small>`, { cls: 'act', off });
    const Dn = P === 'D' ? g.me : g.opp, Rn = P === 'D' ? g.opp : g.me, plan = E.rivalPlan(s), sur = g.opp.name.split(' ').pop();
    return top(`${s.year} general election: ${E.TURNS[g.turn]}`, [['Money', `$${g.money.toFixed(0)}M`], ['Campaign days', g.hours], ['Chance to win', pct(E.winChance(s))]]) + `<main>${notice(err || g.notice)}${(g.report || []).map(notice).join('')}<div class="cols"><div>
      <div class="sheet"><div class="row between"><span class="D"><b>${esc(Dn.name)}</b> ${d} safe or leaning</span><span class="R">${r} safe or leaning <b>${esc(Rn.name)}</b></span></div>${raceBar(d, r, 'var(--d)', 'var(--r)', 538, 50)}<small>270 to win. National polls: ${marginText(E.natPoll(s))}</small></div>
      <div class="sheet">${genMap(c => E.margin(s, c), blocSel, plan, sur)}<div class="key"><span><i style="background:var(--d)"></i>Democratic lead</span><span><i style="background:var(--r)"></i>Republican lead</span>${plan ? `<span><b class="pin visit">▶</b>${esc(sur)} visiting</span><span><b class="pin">▬</b>${esc(sur)} advertising</span>` : ''}<span>Maine and Nebraska award votes by district.</span></div></div>${blocPanel(c => E.margin(s, c), P)}</div><div>
      <div class="sheet"><h2>${u.name}</h2><p>${u.ev} electoral vote${u.ev > 1 ? 's' : ''}. Polls: <b class="${m > 0 ? 'D' : 'R'}">${marginText(m)}</b>. In 2024: ${marginText(u.m24)}.${blocsOf(sel)}</p>${plan && plan.stops[sel] ? `<p><b>${esc(g.opp.name)} is ${plan.visits.includes(sel) ? 'visiting' : 'advertising here'} this week.</b> ${(g.mine || {})[sel] ? 'You are here too, so they will gain about half as much.' : 'A rally or turnout work here would cut what they gain by about half.'}</p>` : ''}${recordNote(g, sel)}${wants(sel, g.me.stances)}${platformNote(g, sel)}<div class="stack">${a('ground', 'Expand turnout operation', `1 day, $3M${worthText('ground', sel)}`, h || g.money < 3)}${a('rally', 'Hold a rally', `1 day, $1M${worthText('rally', sel)}`, h || g.money < 1)}${a('ads', 'Buy ads', `$${cost.toFixed(1)}M${worthText('ads', sel)}`, g.money < cost)}</div></div>
      ${vStaff(g)}
      <div class="sheet"><h3>Closest states</h3><div class="row">${bg.map(c => btn('sel', `${sh(c)} ${marginText(E.margin(s, c))}`, { arg: c })).join('')}</div></div>
      ${plan ? vPlan(g, plan) : ''}
      <div class="sheet"><h3>National campaign</h3><div class="stack">${a('fundraise', 'Raise money', '1 day', h)}${a('media', 'Do national interviews', '1 day', h)}${a('prep', 'Prepare for debates', '1 day', h)}${a('attack', 'Attack your opponent', '1 day, $2M, risky', h || g.money < 2)}</div></div>
      ${versus(g)}<div class="row">${btn('g-end', E.debateDue(s) ? 'Go to the debate' : g.turn === 7 ? 'Go to election night' : 'Next week', { cls: 'main' })}${btn('g-auto', 'Let staff plan this turn')}</div></div></div></main>` + (g.debate ? vDebate(g) : staffModal() || trailModal() || vSmear());
  }

  /* ---------- election night ---------- */
  function wonBlocs(n) {
    const h = E.blocHolders(c => n.margins[c]), names = PG.BLOCS.filter(b => h[b.id] === n.winner).map(b => b.name);
    return names.length ? `<p>Blocs carried: ${names.join(', ')}.</p>` : '';
  }
  // Everything that has happened so far, newest first: calls, leads changing hands, and the moment someone reaches 270.
  function nightFeed(n, plan, upTo, Dn, Rn) {
    const out = [], ev = { D: 0, R: 0 }, side = m => (m > 0 ? 'D' : 'R'), who = p => (p === 'D' ? Dn : Rn).name.split(' ').pop(); let won = false;
    for (let t = 0; t <= upTo; t++) for (const c in plan.at) {
      const x = E.nightState(n, plan, c, t), was = E.nightState(n, plan, c, t - 1), p = x && side(x.lead); if (!x) continue;
      if (x.called && !(was && was.called)) { ev[p] += PG.UNITS[c].ev; out.unshift({ t, c, kind: 'call', p, text: `<b>${nm(c)}</b> goes to ${esc(who(p))}, ${PG.UNITS[c].ev} electoral vote${PG.UNITS[c].ev > 1 ? 's' : ''}.` }); if (!won && ev[p] >= 270) { won = true; out.unshift({ t, kind: 'won', p, text: `<b>${esc(who(p))} passes 270.</b>` }); } }
      else if (was && side(was.lead) !== p) out.unshift({ t, c, kind: 'flip', p, text: `${esc(who(p))} takes the lead in <b>${nm(c)}</b>.` });
    }
    return out;
  }
  // The call panel: the count stops here whenever states are called, and waits for the player.
  function callPanel(n, plan, d, r, Dn, Rn) {
    const last = p => esc((p === 'D' ? Dn : Rn).name.split(' ').pop()), codes = Object.keys(PG.UNITS), h = s.history, prev = h.length > 1 && h[h.length - 2].map, was = c => (prev ? prev[codes.indexOf(c)] : PG.UNITS[c].m24 > 0 ? 'D' : 'R');
    const fresh = nightFeed(n, plan, night, Dn, Rn).filter(f => f.t === night), calls = fresh.filter(f => f.kind === 'call').sort((a, b) => PG.UNITS[b.c].ev - PG.UNITS[a.c].ev), won = fresh.find(f => f.kind === 'won'), stopped = halt && calls.length;
    const list = p => { const l = calls.filter(f => f.p === p); return l.length ? `<div class="callside ${p}"><h3>${last(p)} wins <span>+${l.reduce((x, f) => x + PG.UNITS[f.c].ev, 0)}</span></h3><ul>${l.map(f => `<li><b>${nm(f.c).replace(' (statewide)', '')}</b> <span>${PG.UNITS[f.c].ev}</span>${was(f.c) !== p ? ' <em>Flipped</em>' : ''}</li>`).join('')}</ul></div>` : ''; };
    return `<div class="calls ${stopped ? 'stopped' : ''} ${won ? 'won ' + won.p : ''}"><div class="row between"><h2 role="status">${won ? `${esc((won.p === 'D' ? Dn : Rn).name)} is projected to win the presidency` : stopped ? (calls.length === 1 ? `We can now call ${nm(calls[0].c).replace(' (statewide)', '')}` : `We can now call ${calls.length} races`) : 'The votes are coming in'}</h2><b>${E.nightClock(night)}</b></div>
      ${stopped ? `<div class="callsides">${list('D')}${list('R')}</div>` : ''}<p>${d === r ? `Tied at ${d}` : `${last(d > r ? 'D' : 'R')} leads ${Math.max(d, r)} to ${Math.min(d, r)}`}. ${538 - d - r ? `${538 - d - r} electoral votes are still to be decided.` : 'Every state is called.'}</p>
      <div class="row">${stopped ? btn('nextcall', night >= plan.last ? 'See the final result' : 'Continue', { cls: 'main' }) : btn('pausenight', paused ? 'Resume' : 'Pause') + btn('fastnight', fast ? 'Slow down' : 'Speed up')}${btn('nonstop', nonstop ? 'Stop at each call' : 'Do not stop at calls')}${btn('skipnight', 'Skip to the result')}</div></div>`;
  }
  function liveNight(n, plan, now, units, d, r, Dn, Rn) {
    const feed = nightFeed(n, plan, night, Dn, Rn), won = feed.find(f => f.kind === 'won'), open = units.map(c => [c, now(c)]).filter(([, x]) => x && !x.called).sort((a, b) => PG.UNITS[b[0]].ev - PG.UNITS[a[0]].ev), shut = units.filter(c => !now(c)), next = shut.length ? Math.min(...shut.map(c => plan.at[c].close)) : null;
    return `<div class="sheet"><div class="row between"><h2>${won ? `Projected winner: ${esc((won.p === 'D' ? Dn : Rn).name)}` : open.length || shut.length ? 'Too early to say' : 'All states are called'}</h2></div><p class="soft">${next === null ? 'All polls are closed.' : `Next polls close at ${E.nightClock(next)}`}${won ? ' The rest of the map is still coming in.' : ''}</p></div>
      ${open.length ? `<div class="sheet"><h3>Still counting</h3>${open.slice(0, 7).map(([c, x]) => `<div class="poll"><span>${nm(c).replace(' (statewide)', '')} <small>${PG.UNITS[c].ev}</small></span><div class="bar" title="${pct(x.counted)} counted"><i style="width:${x.counted * 100}%;background:#7b8490"></i></div><span class="${x.lead > 0 ? 'D' : 'R'}">${marginText(x.lead)}</span></div>`).join('')}<small>Bars show how much of the vote is counted.</small></div>` : ''}
      <div class="sheet"><h3>Latest calls</h3><div class="log">${feed.slice(0, 30).map(f => `<div class="${f.kind}"><i class="dot ${f.p}"></i><small>${E.nightClock(f.t)}</small> ${f.text}</div>`).join('') || '<div>Waiting for the first polls to close.</div>'}</div></div>`;
  }
  function vNight() {
    const n = s.night, g = s.general, done = night === null, plan = E.nightPlan(n), now = c => (done ? { lead: n.margins[c], counted: 1, called: true } : E.nightState(n, plan, c, night)), units = Object.keys(PG.UNITS), on = units.filter(c => (now(c) || {}).called);
    let d = 0, r = 0; on.forEach(c => { if (n.margins[c] > 0) d += PG.UNITS[c].ev; else r += PG.UNITS[c].ev; });
    const P = g.me.party, Dn = P === 'D' ? g.me : g.opp, Rn = P === 'D' ? g.opp : g.me, w = n.winner === P ? g.me : g.opp, c = s.congress, sd = E.senateD(c);
    const lostOffice = s.pres && s.pres.name !== w.name, delta = x => (x > 0 ? '+' + x : x < 0 ? '−' + -x : 'no change');
    return top(`Election night ${s.year}`, []) + `<main>${done ? '' : callPanel(n, plan, d, r, Dn, Rn)}<div class="cols"><div><div class="sheet"><div class="big"><div class="D"><b>${d}</b>${esc(Dn.name)}</div><small>270 to win</small><div class="R"><b>${r}</b>${esc(Rn.name)}</div></div>${raceBar(d, r, 'var(--d)', 'var(--r)', 538, 50)}</div>
      <div class="sheet">${done ? genMap(x => n.margins[x]) : `${map(u => { const x = now(u.code); return !x ? { sub: u.ev } : x.called ? { bg: mixTo(x.lead > 0 ? [43, 95, 158] : [184, 58, 53], 1), sub: marginText(x.lead), cls: halt && plan.at[u.code].call === night ? 'lt fresh' : 'lt', note: 'Called' } : { bg: mixTo(x.lead > 0 ? [43, 95, 158] : [184, 58, 53], .3), sub: marginText(x.lead), note: `${pct(x.counted)} counted` }; })}<div class="key"><span>Strong color: called</span><span>Pale: still counting</span><span>Gray: polls still open</span>${halt ? '<span>Gold outline: just called</span>' : ''}</div>`}</div></div><div>${done ? `<div class="sheet"><h1>${esc(w.name)} wins the presidency</h1><p>National popular vote: ${marginText(n.pop)}.</p>${wonBlocs(n)}${n.contingent !== null ? `<p>The Electoral College tied at 269. The House decided it, with ${n.contingent} state delegations for the Democrat.</p>` : ''}${lostOffice ? `<p>President ${esc(s.pres.name)} leaves office with ${Math.round(s.pres.approval)}% approval. Legacy score: <b>${graded(E.score(s))}</b>. ${E.verdict(E.score(s))}.</p>` : ''}</div>
      <div class="sheet"><h2>The new Congress</h2>${seatBars()}<p>Democrats in the House: ${delta(c.houseD - n.before.houseD)}. In the Senate: ${delta(sd - n.before.senateD)}.</p>${c.flips.length ? `<p class="soft">Senate seats that changed hands: ${c.flips.map(f => `${nm(f[0]).replace(' (statewide)', '')} (to ${f[1]})`).join(', ')}.</p>` : ''}</div>
      <div class="row">${btn('inaugurate', n.winner === P && !s.spectator ? 'Take the oath' : `Watch ${esc(w.name)} govern`, { cls: 'main' })}${lostOffice && s.pres.mine ? storyBtn(myTale(), 'Read the story of your presidency') : ''}${btn('setup', 'New campaign')}</div>` : liveNight(n, plan, now, units, d, r, Dn, Rn)}</div></div></main>` + (done ? paper() : '');
  }
  function seatBars() {
    const c = s.congress, sd = E.senateD(c);
    const line = (l, d, t, need) => `<div class="row between"><b>${l}</b><span><span class="D">D ${d}</span> · <span class="R">R ${t - d}</span></span></div>${raceBar(d, t - d, 'var(--d)', 'var(--r)', t, 50)}`;
    return line('House', c.houseD, 435) + line('Senate', sd, 100);
  }

  /* ---------- the midterm campaign ---------- */
  function vMidterm() {
    const p = s.pres, m = p.mid, own = p.party, them = own === 'D' ? 'R' : 'D', lead = x => marginText(x * E.sgn(own)), v = E.vicePresident(s), at = Object.fromEntries(m.races.map(r => [r.st, r])); if (!at[sel]) sel = m.races[0].st;
    const pts = (x, w) => (x === 0 ? '0' : `${x > 0 ? '+' : '−'}${Math.abs(x).toFixed(1)}${w in PG.REGIONS ? ' seats' : ''}`);
    const acts3 = w => `<div class="row">${btn('mid', `You go <small class="${E.midWorth(s, 'you', w) < 0 ? 'bad' : ''}">${pts(E.midWorth(s, 'you', w), w)}</small>`, { arg: `you|${w}`, off: m.days < 1 })}${v ? btn('mid', `Send ${esc(v.name.split(' ').pop())} <small>${pts(E.midWorth(s, 'vp', w), w)}</small>`, { arg: `vp|${w}`, off: m.vp < 1 }) : ''}${btn('mid', `Spend $${E.midCost(w)}M <small>${pts(E.midWorth(s, 'money', w), w)}</small>`, { arg: `money|${w}`, off: m.money < E.midCost(w) })}</div>`;
    const seats = c => E.seats(s.congress, c, own);
    return top(`The ${p.startYear + 1} midterms`, [['Your days', m.days], ...(v ? [['Vice president’s days', m.vp]] : []), ['Party money', `$${m.money}M`]]) + `<main>${notice(err)}<div class="cols"><div>
      <div class="sheet"><h2>Fight for Congress</h2><p>Your party holds ${seats('house')} of 435 House seats and ${seats('senate')} of 100 in the Senate. ${p.approval >= 47 ? 'You are popular enough to help almost anywhere.' : p.approval >= 40 ? 'Your approval is middling, so you help in some places and hurt in others.' : 'You are unpopular. In many states, candidates would rather you stayed away.'}</p>${map(u => (u.district ? null : at[u.code] ? { bg: marginColor(E.midLead(s, at[u.code]) * E.sgn(own)), sub: lead(E.midLead(s, at[u.code])), cls: Math.abs(E.midLead(s, at[u.code])) > 8 ? 'lt' : '', ...(m.theirs.includes(u.code) ? { mark: 'ads', note: `${PG.PARTY[them].noun} are spending here` } : {}) } : { sub: '' }))}<div class="key"><span>Colored states have the closest Senate races.</span><span><b class="pin">▬</b>The ${PG.PARTY[them].noun} are spending here</span></div></div>
      <div class="sheet"><h2>House districts</h2><p class="soft">Worked by region. The numbers are seats.</p>${Object.entries(PG.REGIONS).map(([k, n]) => `<div class="bill"><div class="row between"><h3>${n}</h3><small>${m.house[k] ? `${pts(m.house[k], k)} so far` : 'Nothing yet'}</small></div>${acts3(k)}</div>`).join('')}</div></div><div>
      <div class="sheet"><h2>Closest Senate races</h2>${m.races.map(r => `<div class="bill ${sel === r.st ? 'picked' : ''}"><div class="row between"><h3>${nm(r.st).replace(' (statewide)', '')} <small>${r.held === own ? 'You hold it' : 'They hold it'}</small></h3><b class="${Math.abs(E.midLead(s, r)) < 0.05 ? '' : E.midLead(s, r) > 0 ? own : them}">${lead(E.midLead(s, r))}</b></div>${acts3(r.st)}</div>`).join('')}</div>
      <div class="row">${btn('midhold', 'Hold the election', { cls: 'main' })}${btn('midauto', 'Let staff plan the rest', { off: m.days < 1 && m.vp < 1 && m.money < 6 })}</div></div></div></main>`;
  }
  /* ---------- the vice president ---------- */
  function vVice() {
    const p = s.pres, v = E.vicePresident(s); if (!v) return '';
    const word = v.rep >= 65 ? 'Admired' : v.rep >= 45 ? 'Respected' : v.rep >= 30 ? 'Shaky' : 'Struggling';
    return `<div class="bill vice"><div class="row between"><h3>${esc(v.name)}</h3><small>Vice president</small></div><div class="mood" title="${word}"><i style="width:${v.rep}%" class="${v.rep < 30 ? 'low' : v.rep < 45 ? 'mid' : ''}"></i></div><div>${word}. ${v.job ? `Their job: ${PG.VP_JOBS[v.job].name.charAt(0).toLowerCase() + PG.VP_JOBS[v.job].name.slice(1)}.` : '<b>They have nothing to do</b>, and it is starting to show.'}</div><small>How well they do decides how much they help in the midterms, and how strong they are if they run to follow you.${v.job ? ` A new job costs ${E.VP_SWAP} capital.` : ''}</small><div class="jobs">${Object.entries(PG.VP_JOBS).map(([id, j]) => { const o = E.vpOdds(s, id); return btn('vpjob', `<b>${j.name}</b><small>${j.text} Every quarter: ${E.fxText(j.fx)}.</small><small>${E.vpFits(s, id) ? 'Suits their background. ' : ''}${pct(o.good)} chance of a triumph each quarter, ${pct(o.flop)} of a blunder.</small>`, { arg: id, cls: `choice ${v.job === id ? 'picked' : ''}`, off: v.job === id || (!!v.job && p.capital < E.VP_SWAP) }); }).join('')}</div></div>`;
  }
  /* ---------- the story of a presidency ---------- */
  let tale = null, copied = '';
  const findTale = id => [...((s && s.legacies) || []), ...records()].find(x => x.id === id && x.story);
  const taleText = x => `${x.story.title}\n${x.from}–${x.to}\n\n${x.story.parts.map(([h, t]) => `${h}\n${t}`).join('\n\n')}\n\nPath to the Oval Office`;
  function vStory(x) {
    const units = Object.values(PG.UNITS), still = m => map(u => ({ bg: m[units.indexOf(u)] === 'D' ? '#46648a' : '#a14d47', sub: '', cls: 'lt' }), true);
    return top('The story', []) + `<main class="setup"><article class="sheet story"><h1 class="${x.party}">${esc(x.story.title)}</h1><p class="soft">${x.from}–${x.to}. ${PG.PARTY[x.party].name}.</p>${x.story.maps.length ? `<div class="maps">${x.story.maps.map(([y, m]) => `<figure>${still(m)}<figcaption>${y}</figcaption></figure>`).join('')}</div>` : ''}${x.story.parts.map(([h, t]) => `<h2>${h}</h2><p>${esc(t)}</p>`).join('')}<div class="row" style="margin-top:18px">${btn('copystory', 'Copy the story', { cls: 'main' })}${btn('closestory', 'Go back')}</div>${copied === 'yes' ? notice('Copied. You can paste it anywhere.') : copied === 'no' ? `<p>Your browser would not allow copying. Select the text below and copy it.</p><textarea class="copybox" readonly rows="8">${esc(taleText(x))}</textarea>` : ''}</article></main>`;
  }
  const storyBtn = (x, label, o) => (x && x.story ? btn('story', label, { arg: x.id, ...o }) : '');
  const myTale = () => (s.legacies || []).filter(x => x.name === s.pres.name && x.mine).pop();

  /* ---------- presidency ---------- */
  function vPresident() {
    if (s.pres.mine && !s.spectator && s.pres.mid && !s.pres.mid.done) return vMidterm();
    const p = s.pres, mine = p.mine && !s.spectator, e = p.econ, yr = E.presYear(s);
    const g = (l, v, note) => `<div><small>${l}</small><b>${v}</b>${note ? `<small>${note}</small>` : ''}</div>`;
    const prevA = p.trend[p.trend.length - 2], dA = prevA === undefined ? 0 : p.approval - prevA;
    const first = mine && !E.lastTerm(s), adv = mine && !p.event ? E.advise(s) : null, left = E.left(s), rv = mine && !p.event ? E.rivalInfo(s) : null;
    const tabs = [['bills', 'Legislation'], ['orders', 'Executive orders'], ['platform', 'Promises'], ['voters', 'Voters'], ['cabinet', 'Cabinet'], ['leaders', 'Congress leaders'], ['other', 'Activities'], ['charts', 'Charts'], ...(p.heirs ? [['heirs', 'Successor']] : [])], open = E.cabinetOpen(s).length, count = { bills: `${left.law} left`, orders: `${left.order} left`, other: `${left.act} left`, ...(open ? { cabinet: `${open} open` } : E.vicePresident(s) && !p.vpJob ? { cabinet: 'VP idle' } : {}), ...(p.heirs && !p.backed ? { heirs: 'open' } : {}) };
    if (!tabs.some(t => t[0] === tab)) tab = 'bills';
    const body = {
      bills: () => {
        const paid = b => E.billCost(s, b, false), cool = b => p.cooldown[b.id] > p.q, kinds = b => ['party', 'compromise', ...(b.fiscal && p.reconYear !== yr ? ['recon'] : [])];
        const alive = b => !cool(b) && Math.max(...kinds(b).map(k => E.forecast(s, b, k, false).chance)) >= .1;
        const card = b => {
          const cost = paid(b), f = E.forecast(s, b, 'party', false), rival = b.party === E.other(p.party);
          const opt = (st, label) => { const q = E.forecast(s, b, st, false), m = E.whipCeiling(s, b, st), far = m.most < m.need; return btn('bill', `${label}: ${q.blocked.length ? 'blocked' : far ? 'out of reach' : pct(q.chance)}`, { arg: b.id + '|' + st, off: left.law < 1 || cool(b) || q.blocked.length > 0 || far || cost > p.capital || (st === 'recon' && p.reconYear === yr), title: q.blocked.length ? `Leaders in the ${E.chambers(q.blocked)} would refuse a vote` : far ? `At most ${m.most} senators, and you need ${m.need}` : `House ${q.house.yes} of 218 needed, Senate ${q.senate.yes} of ${q.senate.need} needed` }); };
          return `<div class="bill"><div class="row between"><h3>${b.name}</h3><small>${rival ? `Backed by ${PG.PARTY[b.party].noun}` : b.party === 'B' ? 'Bipartisan' : 'Party agenda'}, ${cost} capital</small></div><div>${b.desc}</div>${E.onBooks(s, b.id) ? `<div class="soft">Renews the law ${esc(s.book[b.id].by)} signed.</div>` : ''}<small>If passed: ${E.fxText(E.effects(s, b))}. ${pct(E.backfireRisk(s, b, 'party'))} chance it goes wrong later, or ${pct(E.backfireRisk(s, b, 'compromise'))} as a compromise.</small>${feelLine(b.id)}<div><small>${f.blocked.length ? `Leaders in the ${E.chambers(f.blocked)} will not allow a vote on the full bill.` : `Expected votes: House ${f.house.yes} (needs 218), Senate ${f.senate.yes} (needs ${f.senate.need}).`}${cool(b) ? ' Congress will not take this up again yet.' : ''}</small></div><div class="row">${opt('party', 'Full bill')}${opt('compromise', 'Compromise')}${b.fiscal ? opt('recon', 'Reconciliation') : ''}</div></div>`;
        };
        const all = E.bills(s).sort((x, y) => alive(y) - alive(x)), part = (t, l) => (l.length ? `<h2 class="part">${t}</h2>${l.map(card).join('')}` : '');
        return '<p class="soft">Bringing a bill to the floor opens the whip count, where you can work undecided senators before the vote.</p>' + part('What you ran on', all.filter(b => b.issue)) + part('Everything else', all.filter(b => !b.issue));
      },
      platform: () => {
        const st = E.stances(s), label = { law: ['Kept in law', 'good'], order: ['Kept by order', 'good'], broken: ['Broken', 'bad'], inherited: ['Already law', 'good'] };
        return `<p class="soft">Your positions decide which bills and orders you can push. Kept promises help you win re-election. Changing one costs 10 capital and counts as broken.</p>${PG.ISSUES.map(i => {
          const k = (p.kept || {})[i.id], [t, c] = label[k] || ['Not yet', 'soft'];
          return `<div class="bill"><div class="row between"><h3>${i.name}</h3><small class="${c}">${t}</small></div><div>${i.positions[st[i.id]]}</div>${k === 'broken' ? '' : `<details><summary>Change position</summary><div class="row">${[-1, 0, 1].filter(x => x !== st[i.id]).map(x => btn('stance', i.positions[x], { arg: i.id + '|' + x, off: p.capital < 10 })).join('')}</div></details>`}</div>`;
        }).join('')}`;
      },
      orders: () => `<p class="soft">Orders skip Congress but cost 6 capital and can be struck down.</p><p>${courtLine()}</p>` + (E.orders(s).map(o => `<div class="bill"><div class="row between"><h3>${o.name}</h3><small>${pct(E.strikeRisk(s, o))} chance courts block it</small></div><small>${o.issue ? 'You ran on this. ' : ''}${E.fxText(E.effects(s, o))}</small>${feelLine(o.id)}<div class="row">${btn('order', 'Sign the order', { arg: o.id, off: left.order < 1 || p.capital < 6 })}</div></div>`).join('') || '<p>You have signed every order available this term.</p>'),
      cabinet: () => `${vVice()}<div class="bill"><div class="row between"><h3>${p.chief ? p.chief.name : 'No chief of staff'}</h3><small>Chief of staff</small></div>${p.chief ? `<div>${PG.CHIEFS[p.chief.type].text}</div><small>Every quarter: ${chiefFx(PG.CHIEFS[p.chief.type].fx)}.</small>` : '<div>Staff are sharing the work.</div>'}<div class="row">${btn('openchief', `${p.chief ? 'Replace' : 'Choose one'} for ${E.CHIEF_SWAP} capital`, { off: p.capital < E.CHIEF_SWAP })}</div></div><p class="soft">Secretaries work every quarter. The riskier they are, the more they can do for you, and the more they can embarrass you.</p>${vCabinet()}`,
      leaders: vLeaders, voters: vVoters, charts, heirs: vHeirs,
      other: () => `<div class="stack">${btn('simple', '<span>Speaking tour</span><small>Raises approval</small>', { arg: 'barnstorm', cls: 'act', off: left.act < 1 })}${btn('simple', '<span>Meet members of Congress</span><small>+14 capital</small>', { arg: 'court', cls: 'act', off: left.act < 1 })}${btn('simple', '<span>Foreign trip</span><small>Raises world standing</small>', { arg: 'trip', cls: 'act', off: left.act < 1 })}${p.filibuster ? btn('simple', '<span>Abolish the filibuster</span><small>30 capital, needs 50 senators</small>', { arg: 'filibuster', cls: 'act', off: left.act < 1 || p.capital < 30 || E.control(s, 'senate') !== p.party }) : '<p>The filibuster is gone. Bills need 50 votes in the Senate.</p>'}</div>`
    };
    const advText = a => !a ? '' : `${p.chief ? `${p.chief.name}, your chief of staff,` : 'Your chief of staff'} suggests ${a.type === 'bill' ? `<b>${a.name}</b> as ${{ party: 'a full bill', compromise: 'a compromise', recon: 'a reconciliation bill' }[a.strategy]}${a.lobby ? ', and work the votes hard' : ''}` : a.type === 'order' ? `the order <b>${a.name}</b>, with a ${pct(a.chance)} chance of surviving in court` : `<b>${a.name}</b>`}.`;
    return top(`${p.mine ? 'President ' : 'Watching President '}${esc(p.name)}`, [['', `Q${E.quarter(s)} ${yr}`], ['Term', p.term], ...(mine ? [['Capital', Math.round(p.capital)]] : []), ['Legacy so far', `${E.score(s)}/100 ${E.grade(E.score(s))}`]]) + `<main>${notice(err)}<div class="cols"><div>
      <div class="sheet"><div class="gauges">${g('Approval', Math.round(p.approval) + '%', [dA ? `${dA > 0 ? 'up' : 'down'} ${Math.abs(dA).toFixed(1)}` : '', first && p.approval < E.RENOM.approval + 5 ? `Below ${E.RENOM.approval}% draws primary challengers` : ''].filter(Boolean).join('. '))}${g('GDP growth', e.growth.toFixed(1) + '%')}${g('Inflation', e.infl.toFixed(1) + '%')}${g('Unemployment', e.unemp.toFixed(1) + '%')}${g('Party unity', Math.round(p.unity), first && p.unity <= E.RENOM.unity + 10 ? `Need over ${E.RENOM.unity} to run again` : '')}${g('World standing', Math.round(p.standing))}${g('Deficit', e.deficit.toFixed(1) + '%', 'of GDP')}${g('Scandal', Math.round(p.scandal), p.scandal > 50 ? 'impeachment risk' : '')}</div>${moodLine()}</div>${mine ? '' : `<div class="sheet"><h2>Voters</h2>${E.voters(s).sort((a, b) => b.at - a.at).map(groupRow).join('')}</div>`}
      ${p.report.length ? `<div class="sheet"><h2>Latest</h2>${p.report.slice(0, 7).map(r => `<p><b class="${r.good ? 'good' : 'bad'}">${esc(r.title)}.</b> ${esc(r.text)}</p>`).join('')}</div>` : ''}
      ${rv ? vRival(rv) : ''}
      ${mine ? `<div class="sheet"><div class="tabs" role="tablist">${tabs.map(t => `<button role="tab" aria-selected="${tab === t[0]}" data-act="tab" data-arg="${t[0]}">${t[1]}${t[0] in count ? ` <small>${count[t[0]]}</small>` : ''}</button>`).join('')}</div>${body[tab]()}</div>` : ''}</div><div>
      <div class="sheet"><h2>${s.congress.number}th Congress</h2>${seatBars()}<p style="margin-top:8px">${mine ? E.situation(s) : E.situation(s).replace(/Your party/, 'The president’s party').replace(/your own|you need/g, x => (x === 'you need' ? 'it needs' : 'its own'))}</p><small>Supreme Court: ${s.court.R} justices appointed by Republicans, ${s.court.D} by Democrats${p.vacancy ? ', one seat open' : ''}.</small></div>
      ${p.vacancy && mine ? `<div class="sheet"><h2>Fill the Supreme Court seat</h2><p class="soft">8 capital. One try per quarter. No action needed. You can work undecided senators before the vote.</p><div class="stack">${E.NOMINEES.map((n, i) => btn('nominate', `<span>${n.name}</span><small>${pct(E.confirmChance(s, n))}</small>`, { arg: i, cls: 'act', off: p.capital < 8 || p.nomTried === p.q })).join('')}</div></div>` : ''}
      ${mine ? `${adv ? `<div class="sheet"><h3>Advice</h3><p>${advText(adv)}</p>${btn('advice', 'Follow the advice')}</div>` : ''}<div class="row" style="margin-bottom:16px">${rv ? btn('rival', 'Go to the vote', { cls: 'main' }) : btn('endq', 'End the quarter', { cls: 'main' })}${btn('autoq', 'Let staff run the quarter')}</div>` : `<div class="sheet"><p>The president decides each quarter by weighing approval, the economy and what this Congress would pass.</p><div class="row">${btn('autoq', 'Next quarter', { cls: 'main' })}${btn('autoyear', 'Skip a year')}</div></div>`}
      <div class="sheet"><h3>Laws passed (${p.passed.length})</h3>${p.passed.length ? p.passed.map(id => `<div>${E.lawName(id)}</div>`).join('') : '<small>None yet.</small>'}</div>${mine ? '' : `<div class="sheet"><h2>Charts</h2>${charts()}</div>`}${archive()}${logBox().replace('Campaign diary', 'History')}</div></div></main>` + (mine ? (p.whip ? vWhip() : p.event && p.event.kind === 'outcome' ? vEvent() : p.swapChief ? vChief() : paper() || (p.forming ? (p.needChief ? vChief() : vForming()) : vEvent())) : paper());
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
  // Who a decision pleases and angers, compared with everyone else.
  const listGroups = l => E.listed(l.slice(0, 3).map((g, i) => (i ? g.name.toLowerCase() : g.name.charAt(0).toLowerCase() + g.name.slice(1))));
  const feelings = (key, k) => { const r = E.reaction(key, k); return r && (r.up.length || r.down.length) ? [r.up.length ? `Pleases ${listGroups(r.up)}` : '', r.down.length ? `${r.up.length ? 'angers' : 'Angers'} ${listGroups(r.down)}` : ''].filter(Boolean).join(', ') + '.' : ''; };
  const feelLine = (key, k) => { const t = feelings(key, k); return t ? `<small class="feel">${t}</small>` : ''; };
  // One row per group: approval now, the usual level for this party (the tick), and the change over the last quarter.
  const groupRow = v => `<div class="group"><b>${v.name}</b><div class="bar" role="img" aria-label="${Math.round(v.at)} percent approve, usually ${Math.round(v.usual)}"><i class="${v.state}" style="width:${v.at}%"></i><u style="left:${v.usual}%"></u></div><span><b>${Math.round(v.at)}%</b> <small>${Math.abs(v.change) < 0.5 ? 'steady' : `${v.change > 0 ? '▲' : '▼'} ${Math.abs(v.change).toFixed(0) === '0' ? 1 : Math.abs(v.change).toFixed(0)}`}</small></span></div>`;
  /* ---------- the next president ---------- */
  const plural = l => E.listed(l.map(x => (x === 'America’s role abroad' ? x : x.charAt(0).toLowerCase() + x.slice(1))));
  function heirCard(h, share, body) {
    const d = E.heirBreaks(s, h.name), x = s.pres.backed && s.pres.backed.name === h.name;
    return `<div class="bill"><div class="row between"><h3>${esc(h.name)}${x ? ' <small class="good">Has your backing</small>' : ''}</h3><small>${esc(h.title)}, ${nm(h.home).replace(' (statewide)', '')}</small></div><div>${PG.LANES[h.lane].name}. ${share === null ? PG.LANES[h.lane].desc : d.length === 0 ? `Agrees with ${s.pres.mine ? 'you' : 'the president'} on everything.` : d.length <= 2 ? `Would carry on ${s.pres.mine ? 'your' : 'the president’s'} work, but differs on ${plural(d)}.` : `Would change course on ${plural(d)}.`}</div>${share === null ? '' : `<div class="poll"><span>Early support</span><div class="bar"><i style="width:${share}%;background:#3f6f8f"></i></div><span>${Math.round(share)}%</span></div>`}<div class="row">${body}</div></div>`;
  }
  const boostText = b => (b > 0.2 ? `lifts them by ${b.toFixed(1)} points` : b < -0.2 ? `costs them ${(-b).toFixed(1)} points, because you are unpopular` : 'makes little difference at your current approval');
  function vHeirs() {
    const p = s.pres, w = E.heirShares(p.heirs), x = E.endorsement(s);
    return `<p class="soft">These people want your job in ${p.startYear + 3}. When you leave office you can play as any of them, or watch.</p><p>${p.backed ? `You are backing <b>${esc(p.backed.name)}</b>.` : `Your backing ${boostText(x.boost)} right now. It costs ${-x.unity} party unity, and 2 more if you pass over your vice president. You can only do it once. It is worth more early, and you can also wait until you leave.`}</p>${p.heirs.map((h, i) => heirCard(h, w[i], p.backed ? '' : btn('endorse', 'Back them', { arg: i }))).join('')}`;
  }
  // Every finished presidency in order, one box for each unbroken run by a party.
  function familyTree() {
    const l = E.lineage(s); if (!l.length) return '';
    return `<div class="sheet"><h2>The line of presidents</h2>${l.map(r => `<div class="run ${r.party}"><div class="row between"><b>${PG.PARTY[r.party].noun}, ${r.from}–${r.to}</b><span>${r.list.length > 1 ? `${r.to - r.from} years in a row, ` : ''}combined legacy <b>${r.total}</b></span></div><ol>${r.list.map(x => `<li><b>${esc(x.name)}</b>${x.mine ? ' <small>played by you</small>' : ''} <span>${x.score} <small>${E.grade(x.score)}</small></span><small>${x.from}–${x.to}. ${x.how}. ${x.laws} law${x.laws === 1 ? '' : 's'}${x.undone ? `, ${x.undone} later repealed` : ''}.${x.backed ? ` Backed ${esc(x.backed)} to follow.` : ''}</small>${storyBtn(x, 'Read the story', { cls: 'link' })}</li>`).join('')}</ol></div>`).join('')}<p class="soft"><small>A run’s total adds up its legacy scores and takes off 2 points for each law later repealed.</small></p></div>`;
  }
  function vHandoff() {
    const p = s.pres, h = s.hand, heirs = h.kind === 'heirs', l = E.handList(s), w = heirs ? E.heirShares(l) : null, x = heirs && p.mine && !p.backed ? E.endorsement(s) : null;
    const head = heirs ? 'Who comes next?' : `Who will take on the ${PG.PARTY[p.party].noun}?`;
    return top(`The ${s.year} race`, []) + `<main class="setup"><div class="sheet"><h1>${head}</h1><p>${heirs ? `Go back to the start of ${s.year}, when the race to follow President ${esc(p.name)} began. The nominee inherits the country, Congress, the courts and the laws as they are now.` : `Pick someone new to run for the ${PG.PARTY[s.me.party].noun} in ${s.year}. They must win the primary first.`}</p>${x ? `<p>President ${esc(p.name)} has not backed anyone. Backing someone now ${boostText(x.boost)}. You can also stay neutral.</p>` : ''}
      ${l.map((c, i) => heirCard(c, w && w[i], btn('playas', `Play as ${esc(c.name)}`, { arg: i, cls: 'main' }) + (x ? btn('endorse', 'Back them', { arg: i }) : ''))).join('')}<div class="row" style="margin-top:16px">${heirs ? btn('watchnext', 'Watch what happens instead') : ''}${btn('closehand', 'Go back')}</div></div>${familyTree()}</main>`;
  }
  // On the ticket of the president's party: how close to stand to the record.
  function vTie(g) {
    if (!g.tie) return '';
    return `<h2>How close will you stand to President ${esc(g.tie.of)}?</h2><p class="soft">Choose this before your running mate. It sets how much of the president’s standing, good and bad, comes with you.</p>${Object.entries(E.TIES).map(([id, x]) => { const n = E.tieWorth(s, id); return `<button class="btn choice ${g.tie.id === id ? 'picked' : ''}" data-act="tie" data-arg="${id}" aria-pressed="${g.tie.id === id}"><b>${x.name}</b><small>${x.text} National effect: ${Math.abs(n) < 0.05 ? 'none' : `${n > 0 ? '+' : '−'}${Math.abs(n).toFixed(1)} points`}. ${{ close: 'Voter groups treat you much as they treat the president', some: 'Voter groups half remember the record', apart: 'Voter groups mostly judge you afresh' }[id]}.${x.unity ? ` Party unity ${x.unity > 0 ? '+' : '−'}${Math.abs(x.unity)} if you win.` : ''}</small></button>`; }).join('')}<h2 style="margin-top:18px">Running mate</h2>`;
  }
  const moodLine = () => { const l = E.voters(s).sort((a, b) => b.at - a.at), a = l[0], z = l[l.length - 1]; return `<p class="moods"><small>Happiest: <b>${a.name.toLowerCase()}</b> ${Math.round(a.at)}%. Unhappiest: <b>${z.name.toLowerCase()}</b> ${Math.round(z.at)}%.</small></p>`; };
  function vVoters() {
    const l = E.voters(s).sort((a, b) => b.at - a.at), left = E.left(s), can = [...E.bills(s).filter(b => !(s.pres.cooldown[b.id] > s.pres.q)), ...E.orders(s)];
    return `<p class="soft">Groups overlap, and together they average out to your national approval. They matter most when votes are cast: seniors, suburbs and business owners in the midterms, and whoever is strong in the swing states when you run again.</p><p class="soft"><small>The mark on each bar is where the group usually stands with a ${PG.PARTY[s.pres.party].name} president at your approval. Blue-green means they are helping you, and orange means they are working against you.</small></p>${l.map(v => {
      const likes = can.map(b => [b, E.tilt(b.id)]).filter(([b, t]) => t && t[v.id] >= 2.5 && E.reaction(b.id).up.some(g => g.id === v.id)).sort((a, b) => b[1][v.id] - a[1][v.id]).slice(0, 3);
      return `<div class="bill">${groupRow(v)}${v.state ? `<div class="${v.state === 'happy' ? 'good' : 'bad'}">${(v.state === 'happy' ? v.good : v.bad)[0]}.</div>` : ''}${v.why.length ? `<small>${v.why.map(w => `<span class="${w.up ? 'good' : 'bad'}">${w.up ? '▲' : '▼'}</span> ${w.t}`).join(' &nbsp; ')}</small>` : ''}${likes.length ? `<small>Would like: ${likes.map(([b]) => b.name).join(', ')}</small>` : ''}<div class="row">${btn('meet', 'Spend a week with them <small>1 activity</small>', { arg: v.id, off: left.act < 1 })}</div></div>`;
    }).join('')}`;
  }
  const fitText = f => (f ? `${f.text}${E.fxText(f.fx) ? ` (${E.fxText(f.fx)})` : ''}. ` : '');
  function vRival(r) {
    const p = s.pres, can = r.chambers.length > 0;
    return `<div class="sheet rival"><div class="row between"><h2>Up for a vote: ${r.b.name}</h2><small>Backed by ${PG.PARTY[r.b.party].noun}</small></div>${r.b.desc ? `<div>${r.b.desc}</div>` : ''}<small>If you sign it: ${E.fxText(r.choice.fx)}. ${fitText(E.stanceFit(s, r.choice))}${feelings(r.b.id)}</small>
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
    return `<div class="modal" role="dialog" aria-modal="true"><div><h2>${ev.title}</h2>${ev.step ? `<p class="soft">${ev.major ? '<b class="bad">Major crisis.</b> ' : ev.home ? '<b>Crisis at home.</b> ' : ''}Decision ${ev.step}</p>` : ''}${ev.from ? `<p class="soft">${ev.from}</p>` : ''}${ev.lead ? `<p><b>${ev.lead}</b></p>` : ''}<p>${ev.text}</p>${ev.choices.some(c => c.vote) ? `<p class="soft">House ${E.seats(s.congress, 'house', s.pres.party)} of 435 and Senate ${E.seats(s.congress, 'senate', s.pres.party)} of 100 in your party.</p>` : ''}${ev.choices.map((c, i) => {
      const f = c.win ? null : E.choiceForecast(s, c), bits = [];
      if (s.pres.event.kind === 'outcome') return btn('event', c.label, { arg: i, cls: 'main' });
      if (c.fx && E.fxText(c.fx)) bits.push(E.fxText(c.fx));
      if (c.rel) bits.push(`They will like you ${c.rel > 0 ? 'more' : 'less'} (${c.rel > 0 ? '+' : '−'}${Math.abs(c.rel)})`);
      if (c.then) bits.push(['No gamble', E.fxText(c.then.fx || {}), c.then.next ? 'then another decision' : ''].filter(Boolean).join(', '));
      if (c.win) { const o = r => (E.fxText(r.fx || {}) || 'no direct effect') + (r.next ? ', then another decision' : ''); bits.push(`${pct(E.crisisOdds(s, c))} chance ${c.vote ? 'Congress agrees' : 'it works'}${c.skill ? `, with your ${PG.CABINET.find(x => x.id === c.skill).name}${E.cabinetSeat(s, c.skill) ? '' : ' post empty'}` : ''}`, `If it works: ${o(c.win)}`, `If not: ${o(c.lose)}`); }
      if (f) bits.push(f.blocked.length ? 'Leaders in Congress will block a vote' : `${pct(f.chance)} chance to pass Congress. If it passes: ${E.fxText(c.pass)}`);
      const fit = E.stanceFit(s, c); if (fit) bits.push(fit.text + (E.fxText(fit.fx) ? ` (${E.fxText(fit.fx)})` : ''));
      const key = E.choiceKey(s, i), mood = key && feelings(...key); if (mood) bits.push(mood.slice(0, -1));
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
    return top(`Election year ${s.year}`, []) + `<main class="setup"><div class="sheet"><h1>${head}</h1>${why ? `<p>${why}</p>` : ''}<p>Approval is ${Math.round(p.approval)}%, party unity is ${Math.round(p.unity)}, growth is ${p.econ.growth.toFixed(1)}% and inflation is ${p.econ.infl.toFixed(1)}%. ${p.passed.length} major laws have passed.</p><h2>How each group sees ${mine ? 'you' : 'the president'}</h2>${E.voters(s).sort((a, b) => b.at - a.at).map(groupRow).join('')}<p class="soft" style="margin-top:10px">Groups have the most say in the states where they are strong, so this will shape the map in November.</p><div class="row">${mine && !r.allowed ? '' : btn('runagain', mine ? (r.challengers ? 'Fight for the nomination' : 'Run for re-election') : p.party === s.me.party ? 'Watch the election' : 'Watch your party’s nominee run', { cls: 'main' })}${mine ? btn('retire', r.allowed ? 'Retire after one term' : 'Leave office', { cls: r.allowed ? '' : 'main' }) : !ours ? btn('challenge', out ? 'Run for president yourself' : 'Run against the president yourself') + btn('handoff', 'Run with a new candidate') : p.renom === 'barred' ? btn('challenge', 'Run for the open nomination yourself') : ''}</div></div></main>` + paper();
  }
  function vEnd() {
    const p = s.pres, e = p.econ;
    return top('The verdict of history', []) + `<main class="setup"><div class="sheet"><h1>${esc(p.name)}: ${s.end.removed ? 'Removed from office' : E.verdict(E.score(s))}</h1><p>${s.end.reason}.</p><div class="grade"><b>${E.grade(E.score(s))}</b><span>Legacy score <strong>${E.score(s)}</strong> out of 100</span></div>${rankLine(p.name, E.score(s))}<h2>How the score adds up</h2><table>${E.scoreParts(s).map(x => `<tr><td>${x[0]}</td><td class="n">${x[1] < 0 ? '−' : '+'}${Math.abs(x[1]).toFixed(1)}</td></tr>`).join('')}</table><h2 style="margin-top:18px">The record</h2><table>${[['Final approval', Math.round(p.approval) + '%'], ['Growth', e.growth.toFixed(1) + '%'], ['Unemployment', e.unemp.toFixed(1) + '%'], ['Deficit', e.deficit.toFixed(1) + '% of GDP'], ['World standing', Math.round(p.standing)], ['Major laws', p.passed.length ? p.passed.map(E.lawName).join(', ') : 'None'], ['Supreme Court', `${s.court.R} appointed by Republicans, ${s.court.D} by Democrats`]].map(r => `<tr><th>${r[0]}</th><td>${r[1]}</td></tr>`).join('')}</table><h2 style="margin-top:18px">The years in office</h2>${charts()}<div class="row" style="margin-top:16px">${btn('handoff', s.pres.party === s.me.party ? 'Choose who comes next' : 'Return with a new candidate', { cls: 'main' })}${storyBtn(myTale(), 'Read the story')}${btn('setup', 'New campaign')}</div></div>${familyTree()}${archive()}${logBox().replace('Campaign diary', 'History')}</main>` + paper();
  }

  /* ---------- controller ---------- */
  const views = { primary: vPrimary, convention: vConvention, general: vGeneral, night: vNight, president: vPresident, reelect: vReelect, end: vEnd, handoff: vHandoff };
  let lastView = '', lastTip = null, lastAt = 0, lastNews = null, oath = false;
  function render() {
    const view = screen === 'game' ? s.phase : screen, act = document.activeElement && document.activeElement.dataset ? { ...document.activeElement.dataset } : {};
    const box = document.querySelector('.modal > div'), scroll = box ? box.scrollTop : null, title = box ? box.querySelector('h2').textContent : '';
    $app.innerHTML = tale ? vStory(tale) : screen === 'title' ? vTitle() : screen === 'setup' ? vSetup() : screen === 'records' ? vRecords() : screen === 'saves' ? vSaves() : screen === 'options' ? vOptions() : views[s.phase]();
    if (screen === 'game') save();
    const tip = tipKey(); if (tip !== lastTip) tipAt = 0;
    if (tip) { $app.innerHTML += vTip(tip); pointAt(tip, tip === lastTip && tipAt !== lastAt); }
    lastTip = tip; lastAt = tipAt;
    const news = screen === 'game' && s.front && $app.innerHTML.includes('class="paper"') ? s.front.head : null; if (news && news !== lastNews) play('paper'); lastNews = news;
    if (oath) playHail(); else if (hail && (screen !== 'game' || s.phase !== 'president' || mood() === 'crisis')) stopHail();
    if (sound) sound.scene(hail ? null : oath ? 'oath' : mood()); oath = false;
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
  function runNight() { night = 0; paused = false; halt = false; sel = null; checkCalls(); beat(); }
  // Sounds for this step, and a stop if any state was just called.
  function checkCalls() {
    const g = s.general, D = s.me.party === 'D' ? g.me : g.opp, R = s.me.party === 'D' ? g.opp : g.me, f = nightFeed(s.night, E.nightPlan(s.night), night, D, R).filter(x => x.t === night), any = f.some(x => x.kind === 'call');
    if (f.some(x => x.kind === 'won')) play(s.night.winner === s.me.party ? 'win' : 'lose'); else if (any) play('call');
    halt = any && !nonstop; if (halt) clearInterval(timer);
  }
  function beat() { // one step of the count
    clearInterval(timer); if (paused || halt) return;
    timer = setInterval(() => {
      if (screen !== 'game' || s.phase !== 'night') return clearInterval(timer);
      const plan = E.nightPlan(s.night); night++;
      if (night > plan.last + 2) endNight(); else checkCalls();
      render(); if (halt) { const b = document.querySelector('[data-act=nextcall]'); if (b && !document.querySelector('.guide')) b.focus({ preventScroll: true }); }
    }, fast ? 600 : 1500);
  }
  function endNight() { clearInterval(timer); night = null; halt = false; }
  function autoGeneralAll() { while (s.phase === 'general') { E.autoGeneral(s); E.endGeneralTurn(s); } runNight(); }
  const crisisSound = () => { const e = s.phase === 'president' && s.pres.event; if (e && e.kind === 'crisis' && e.step === 1) play('alarm'); };
  function leaveStage(skip) { E.endDebate(s, skip); acts[s.phase === 'primary' ? 'vote' : 'g-end'](); }
  function open(n) { const x = n && load(n); if (!x) return; clearInterval(timer); s = x; slot = n; night = null; result = null; deal = null; quitting = false; sel = null; screen = 'game'; }
  const acts = {
    story(id) { tale = findTale(id) || null; copied = ''; window.scrollTo(0, 0); }, closestory() { tale = null; }, copystory() { const x = tale, nav = typeof navigator !== 'undefined' && navigator.clipboard; const no = () => { copied = 'no'; render(); }; if (!nav) { copied = 'no'; return; } nav.writeText(taleText(x)).then(() => { if (tale === x) { copied = 'yes'; render(); } }, no); },
    menu() { tale = null; clearInterval(timer); night = null; result = null; deal = null; quitting = false; screen = 'title'; },
    setup() { clearInterval(timer); night = null; result = null; deal = null; quitting = false; sel = null; screen = 'setup'; },
    records() { screen = 'records'; }, options() { screen = 'options'; }, mute() { opts.mute = !opts.mute; keepOptions(); },
    tipnext() { if (tipAt < TIPS[lastTip].length - 1) tipAt++; else { opts.seen = { ...opts.seen, [lastTip]: 1 }; keepOptions(); } }, tipsonoff() { opts.tips = !opts.tips; keepOptions(); }, tipsagain() { opts.tips = true; opts.seen = {}; keepOptions(); }, saves() { removing = null; screen = 'saves'; }, askdel(n) { removing = +n; }, keepslot() { removing = null; }, delslot(n) { localStorage.removeItem(slotKey(+n)); removing = null; if (!latest()) screen = 'title'; },
    copyslot(n) { const to = emptySlot(); if (to) { localStorage.setItem(slotKey(to), localStorage.getItem(slotKey(+n))); stamp(to); } }, loadslot(n) { open(+n); },
    name(a) { const [post, kind, push] = a.split('|'); err = E.nominateCabinet(s, post, kind, !!push); }, formed() { E.closeForming(s); },
    continue() { open(latest()); },
    sel(c) { if (s.phase === 'primary' && !E.rounds(s)[Math.min(s.primary.round, E.rounds(s).length - 1)].states.includes(c)) return; sel = c; },
    vote() { if (E.debateDue(s)) return E.startDebate(s); result = E.primaryVote(s); sel = null; }, say(id) { E.debateSay(s, id); const h = s.primary && s.phase === 'primary' ? s.primary : s.general, l = h.debate.log; play(l[l.length - 1].ok ? 'cheer' : 'groan'); }, debatedone() { leaveStage(false); }, skipdebate() { leaveStage(true); },
    closepaper() { E.closeFront(s); }, openpaper(i) { s.front = { ...s.papers[+i], reread: true }; }, leader(a) { const [ch, how] = a.split('|'); err = E.dealWith(s, ch, how); },
    closeresult() { result = null; }, offer(id) { deal = E.bargain(s, id); }, closedeal() { deal = null; }, trail(i) { E.trailChoice(s, +i); },
    quitrace() { quitting = true; }, stay() { quitting = false; }, reallyquit() { quitting = false; E.withdraw(s); },
    togeneral() { sel = null; E.afterPrimary(s); if (s.spectator) autoGeneralAll(); },
    vp(i) { blocSel = null; E.pickVP(s, +i); },
    crew(a) { const [j, x] = a.split('|'); crew = { ...crew, [j]: x }; }, hire() { err = E.hire(s, crewPicks(E.hiringFor(s))); if (!err) crew = {}; }, skiphire() { E.skipHire(s); }, openhire(j) { crew = {}; E.openHire(s, j); }, openteam() { crew = {}; E.openTeam(s); },
    issue(i) { err = E.staffChoice(s, +i); }, smear(id) { err = E.answerSmear(s, id); }, vpjob(id) { err = E.giveJob(s, id); }, mid(a) { const [who, w] = a.split('|'); if (!(w in PG.REGIONS)) sel = w; err = E.midAct(s, who, w); }, midauto() { const m = s.pres.mid; E.midAuto(s); if (m.days) err = 'Your staff would rather you stayed home. Another visit from you would hurt more than it helps.'; }, midhold() { E.holdMidterm(s); sel = null; crisisSound(); }, askfire(j) { firing = j; }, keepon() { firing = null; }, fire(j) { firing = null; crew = {}; err = E.fire(s, j); }, follow(i) { const h = s.phase === 'primary' ? s.primary : s.general, x = (h.tips || [])[+i]; if (x && x.st) sel = x.st; err = E.followTip(s, +i); },
    chief(id) { err = E.pickChief(s, id); }, openchief() { err = E.openChief(s); }, closechief() { E.closeChief(s); },
    bloc(id) { blocSel = blocSel === id ? null : id; },
    meet(id) { err = E.meetGroup(s, id); },
    'g-end'() { if (E.debateDue(s)) return E.startDebate(s); E.endGeneralTurn(s); if (s.phase === 'night') runNight(); }, 'g-auto'() { E.autoGeneral(s); s.general.notice = 'Your staff filled the schedule.'; },
    skipnight() { endNight(); }, nextcall() { if (night === null) return; if (night >= E.nightPlan(s.night).last) return endNight(); halt = false; beat(); }, nonstop() { nonstop = !nonstop; if (nonstop) halt = false; beat(); }, pausenight() { paused = !paused; beat(); }, fastnight() { fast = !fast; beat(); },
    inaugurate() { E.afterNight(s); tab = 'bills'; oath = !s.spectator; },
    tab(t) { tab = t; }, bill(a) { const [id, st] = a.split('|'); err = E.startWhip(s, id, st); }, sway(a) { const [i, how] = a.split('|'); err = E.sway(s, +i, how); }, house() { err = E.lobbyHouse(s); }, hold() { E.holdVote(s); play('gavel'); }, rival() { err = E.startRival(s); }, bury() { err = E.buryRival(s); }, laterrival() { E.pauseRival(s); }, pull() { err = E.pullBill(s); }, closewhip() { E.closeWhip(s); }, stance(a) { const [i, x] = a.split('|'); err = E.changeStance(s, i, +x); }, order(id) { err = E.order(s, id); }, simple(a) { err = E.simple(s, a); },
    nominate(i) { err = E.startConfirmation(s, +i); }, advice() { const a = E.advise(s); if (a) err = a.type === 'bill' ? E.startWhip(s, a.id, a.strategy) : E.doAdvice(s, a); }, event(i) { E.choose(s, +i); },
    endq() { err = E.endQuarter(s); crisisSound(); }, autoq() { E.autoQuarter(s); }, autoyear() { for (let i = 0; i < 4 && s.phase === 'president'; i++) E.autoQuarter(s); },
    runagain() { sel = null; err = E.runAgain(s) || null; if (s.spectator && s.phase === 'convention') E.pickVP(s, 0); if (s.spectator) autoGeneralAll(); }, retire() { E.retire(s); }, endorse(i) { err = E.endorse(s, +i); }, handoff() { E.openHandoff(s); }, closehand() { E.closeHandoff(s); }, playas(i) { sel = null; tab = 'bills'; E.playAs(s, +i); }, watchnext() { sel = null; E.watchNext(s); if (s.phase === 'convention') E.pickVP(s, 0); autoGeneralAll(); }, tie(id) { E.setTie(s, id); }, challenge() { sel = null; E.challenge(s); }
  };
  ['fundraise', 'rally', 'ads', 'ground', 'media', 'prep', 'attack'].forEach(a => { acts[a] = () => { err = E.primaryAct(s, a, sel); }; acts['g-' + a] = () => { err = E.generalAct(s, a, sel); }; });
  $app.addEventListener('click', ev => { const b = ev.target.closest('[data-act]'); if (!b || b.disabled) return; ev.preventDefault(); wakeSound();
    if (b.dataset.act === 'typical') { const f = b.closest('form'), t = PG.TYPICAL[f.elements.party.value]; PG.ISSUES.forEach(i => { f.elements['st_' + i.id].value = String(t[i.id]); }); return showWing(f); } acts[b.dataset.act](b.dataset.arg); render(); });
  // Charts: the crosshair snaps to the nearest quarter.
  $app.addEventListener('pointermove', ev => {
    const c = ev.target.closest('[data-chart]'); hideTips(c); if (!c) return;
    const svg = c.querySelector('svg'), box = svg.getBoundingClientRect(), x = (ev.clientX - box.left) * W0 / box.width, pts = JSON.parse(c.dataset.chart), p = pts.reduce((a, b) => (Math.abs(b[0] - x) < Math.abs(a[0] - x) ? b : a));
    const g = c.querySelector('.cross'), l = g.querySelector('line'), o = g.querySelector('circle'), tip = c.querySelector('.tip');
    l.setAttribute('x1', p[0]); l.setAttribute('x2', p[0]); o.setAttribute('cx', p[0]); o.setAttribute('cy', p[1]); g.setAttribute('visibility', 'visible');
    tip.querySelector('b').textContent = p[2]; tip.querySelector('span').textContent = p[3]; tip.hidden = false;
    const k = box.width / W0, w = tip.offsetWidth; tip.style.left = Math.max(0, Math.min(box.width - w, p[0] * k - w / 2)) + 'px'; tip.style.top = box.top - c.getBoundingClientRect().top + Math.max(0, p[1] * k - 42) + 'px';
  });
  const hideTips = but => $app.querySelectorAll('[data-chart]').forEach(c => { if (c !== but) { c.querySelector('.tip').hidden = true; c.querySelector('.cross').setAttribute('visibility', 'hidden'); } });
  $app.addEventListener('pointerleave', () => hideTips(null));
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
  // States on the map are drawings, not buttons, so give them a button's keys.
  $app.addEventListener('keydown', ev => { const g = ev.target.closest && ev.target.closest('g[data-act]'); if (g && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); acts[g.dataset.act](g.dataset.arg); render(); } });
  $app.addEventListener('input', ev => { if (ev.target.dataset.option === undefined) return; opts[ev.target.name] = +ev.target.value; opts.mute = false; wakeSound(); keepOptions(); if (ev.target.name === 'fx') play('call'); });
  if (document.addEventListener) document.addEventListener('visibilitychange', () => { if (sound) document.hidden ? sound.ctx.suspend() : sound.ctx.resume(); });
  $app.addEventListener('submit', ev => { ev.preventDefault(); const o = Object.fromEntries(new FormData(ev.target)); if (!o.candidate) { o.stances = readStances(ev.target); o.name = o.name.trim() || 'Alex Morgan'; } slot = +o.slot || emptySlot() || 1; delete o.slot; s = E.newGame(o); screen = 'game'; wakeSound(); if (o.mode === 'office') oath = true; tab = 'bills'; sel = null; render(); });
  render();
})();
